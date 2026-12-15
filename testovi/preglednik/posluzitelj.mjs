// Testni poslužitelj: aplikacija iz repozitorija + zamjena za Supabase.
//   /rest/v1/*     -> pravi PostgREST nad testnom bazom (prava i pravila su prava)
//   /auth/v1/*     -> prijava lozinkom iz auth.users, potpisani JWT
//   /storage/v1/*  -> fotografije u memoriji
//   /config.js     -> pokazuje na ovaj poslužitelj
// Bez vanjskih paketa. Pokreće ga testovi/preglednik.sh.
import http from 'node:http';
import { createHmac } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { extname, join, normalize } from 'node:path';
import { obradi as clanovi, Greska } from '../../supabase/functions/clanovi/clanovi.js';

const KORIJEN = normalize(join(import.meta.dirname, '..', '..'));
const PORT = Number(process.env.TEST_PORT || 4173);
const POSTGREST = process.env.TEST_POSTGREST || 'http://127.0.0.1:3011';
const TAJNA = process.env.TEST_JWT_TAJNA || 'testna-tajna-za-jwt-najmanje-32-znaka';

const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
function jwt(claims) {
  const zag = b64({ alg: 'HS256', typ: 'JWT' }), tij = b64(claims);
  return `${zag}.${tij}.${createHmac('sha256', TAJNA).update(`${zag}.${tij}`).digest('base64url')}`;
}
function procitaj(tok) {
  try {
    const [z, t, p] = String(tok || '').split('.');
    if (createHmac('sha256', TAJNA).update(`${z}.${t}`).digest('base64url') !== p) return null;
    return JSON.parse(Buffer.from(t, 'base64url').toString());
  } catch { return null; }
}
const SERVIS = () => jwt({ role: 'service_role', exp: Math.floor(Date.now() / 1000) + 600 });

async function servisRpc(ime, arg) {
  const r = await fetch(`${POSTGREST}/rpc/${ime}`, {
    method: 'POST', body: JSON.stringify(arg),
    headers: { 'Content-Type': 'application/json', 'Content-Profile': 't', 'Accept-Profile': 't', Authorization: `Bearer ${SERVIS()}` },
  });
  if (!r.ok) throw new Error(`${ime}: ${r.status} ${await r.text()}`);
  const t = await r.text();          // funkcije koje ne vraćaju ništa daju prazan odgovor
  return t ? JSON.parse(t) : null;
}

// Sesije kao u Supabaseu (GoTrue): svako osvježavanje daje novi žeton za osvježavanje. Ponovno se smije poslati samo
// prethodni žeton (odgovor se izgubio) i tada vrijedi aktivni; stariji zatvara cijelu sesiju ("Already Used").
// Odjava bez scope=local zatvara sve sesije člana, na svim uređajima.
const SESIJE = new Map();
const KODOVI = new Map();   // adresa -> kod iz poruke za prijavu bez lozinke
const VEZE = new Map();     // jednokratna poveznica (hashed_token) -> id korisnika   // id sesije -> { korisnik, aktivni, prethodni, zatvorena }
const ZETONI = new Map();   // žeton za osvježavanje -> id sesije
function sesija(korisnik, sid, bezZamjene) {
  if (!sid) { sid = crypto.randomUUID(); SESIJE.set(sid, { korisnik: korisnik.id, aktivni: null, prethodni: null, zatvorena: false }); }
  const s = SESIJE.get(sid);
  if (!bezZamjene) { s.prethodni = s.aktivni; s.aktivni = `osvjezi.${crypto.randomUUID()}`; ZETONI.set(s.aktivni, sid); }
  const exp = Math.floor(Date.now() / 1000) + 3600;
  return {
    access_token: jwt({ sub: korisnik.id, email: korisnik.email, role: 'authenticated', aud: 'authenticated', exp, session_id: sid }),
    refresh_token: s.aktivni, token_type: 'bearer', expires_in: 3600, expires_at: exp,
    user: { id: korisnik.id, email: korisnik.email },
  };
}

const json = (res, status, tijelo) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(tijelo === undefined ? '' : JSON.stringify(tijelo)); };
const tijelo = (req) => new Promise((ok) => { const d = []; req.on('data', (c) => d.push(c)); req.on('end', () => ok(Buffer.concat(d))); });

const SLIKE = new Map();
let ZASTOJ = null;   // { put, bajtova }: postavlja ga test preko POST /test/zastoj
let VISI = new Set();   // statične datoteke na koje poslužitelj ne odgovara (mreža koja zapne): POST /test/visi
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkqPhfDwAFfgJ/y8SZ2gAAAABJRU5ErkJggg==', 'base64');
const VRSTE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.ico': 'image/x-icon' };

async function auth(req, res, put, url) {
  const b = await tijelo(req);
  const ulaz = b.length ? JSON.parse(b.toString()) : {};
  if (put === 'token' && url.searchParams.get('grant_type') === 'password') {
    const [k] = await servisRpc('prijava', { p_email: ulaz.email || '', p_lozinka: ulaz.password || '' });
    if (!k) return json(res, 400, { error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
    return json(res, 200, sesija(k));
  }
  if (put === 'token' && url.searchParams.get('grant_type') === 'refresh_token') {
    const zet = String(ulaz.refresh_token || ''), sid = ZETONI.get(zet), s = sid && SESIJE.get(sid);
    const [k] = s && !s.zatvorena ? await servisRpc('korisnik', { p_id: s.korisnik }) : [];
    if (!k) return json(res, 400, { error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token: Refresh Token Not Found' });
    if (zet === s.aktivni) return json(res, 200, sesija(k, sid));
    if (zet === s.prethodni) return json(res, 200, sesija(k, sid, true));
    s.zatvorena = true;
    return json(res, 400, { error_code: 'refresh_token_already_used', msg: 'Invalid Refresh Token: Already Used' });
  }
  if (put === 'verify' && ulaz.type === 'email' && ulaz.token) {
    const email = String(ulaz.email || '').toLowerCase(), ok = KODOVI.get(email) === String(ulaz.token);
    const [k] = ok ? await servisRpc('korisnik_email', { p_email: email }) : [];
    if (k) KODOVI.delete(email);
    return k ? json(res, 200, sesija(k)) : json(res, 403, { error_code: 'otp_expired', msg: 'Token has expired or is invalid' });
  }
  if (put === 'verify' && ulaz.token_hash) {
    const id = VEZE.get(String(ulaz.token_hash)); VEZE.delete(String(ulaz.token_hash));
    const [k] = id ? await servisRpc('korisnik', { p_id: id }) : [];
    return k ? json(res, 200, sesija(k)) : json(res, 403, { error_code: 'otp_expired', msg: 'Email link is invalid or has expired' });
  }
  const tvrdnje = procitaj((req.headers.authorization || '').replace(/^Bearer /, ''));
  if (put === 'admin/generate_link') {
    if (!tvrdnje || tvrdnje.role !== 'service_role') return json(res, 403, { msg: 'Admin API traži servisni ključ.' });
    const [k] = await servisRpc('korisnik_email', { p_email: String(ulaz.email || '') });
    if (!k) return json(res, 404, { error_code: 'user_not_found', msg: 'User not found' });
    const hash = crypto.randomUUID(); VEZE.set(hash, k.id);
    return json(res, 200, { id: k.id, email: k.email, hashed_token: hash, verification_type: 'magiclink' });
  }
  if (put.startsWith('admin/users')) {
    if (!tvrdnje || tvrdnje.role !== 'service_role') return json(res, 403, { msg: 'Admin API traži servisni ključ.' });
    const id = put.split('/')[2];
    if (req.method === 'POST') return json(res, 200, { id: await servisRpc('admin_novi', { p_email: ulaz.email, p_lozinka: ulaz.password || crypto.randomUUID() }) });
    if (req.method === 'PUT') { if (ulaz.password) await servisRpc('nova_lozinka', { p_id: id, p_lozinka: ulaz.password }); return json(res, 200, { id }); }
    if (req.method === 'DELETE') { await servisRpc('admin_brisi', { p_id: id }); return json(res, 200, {}); }
  }
  if (put === 'user') {
    if (!tvrdnje) return json(res, 401, { msg: 'Unauthorized' });
    if (req.method === 'PUT' && ulaz.password) {
      const [ista] = await servisRpc('prijava', { p_email: tvrdnje.email || '', p_lozinka: ulaz.password });
      if (ista) return json(res, 422, { code: 422, error_code: 'same_password', msg: 'New password should be different from the old password.' });
      await servisRpc('nova_lozinka', { p_id: tvrdnje.sub, p_lozinka: ulaz.password });
    }
    return json(res, 200, { id: tvrdnje.sub, email: tvrdnje.email });
  }
  if (put === 'logout') {
    const scope = url.searchParams.get('scope') || 'global';
    if (tvrdnje) for (const [sid, s] of SESIJE) if (scope === 'local' ? sid === tvrdnje.session_id : s.korisnik === tvrdnje.sub) s.zatvorena = true;
    return json(res, 204);
  }
  // prijava bez lozinke (korak 74): poruka "stiže" s kodom 123456; kod vrijedi jednom, za tu adresu
  if (put === 'otp') { KODOVI.set(String(ulaz.email || '').toLowerCase(), '123456'); return json(res, 200, {}); }
  return json(res, 404, { msg: `Testni poslužitelj ne zna /auth/v1/${put}` });
}

async function storage(req, res, put) {
  if (req.method === 'POST' && put.startsWith('object/sign/')) {
    const kanta = put.slice('object/sign/'.length);
    const { paths } = JSON.parse((await tijelo(req)).toString() || '{}');
    if (!paths) return json(res, 200, { signedURL: `/object/public/${decodeURIComponent(kanta)}?token=test` });   // jedna datoteka (dokument)
    return json(res, 200, paths.map((p) => ({ path: p, signedURL: `/object/public/${kanta}/${p}?token=test` })));
  }
  if (req.method === 'POST' && put.startsWith('object/')) {
    const kljuc = decodeURIComponent(put.slice('object/'.length));
    SLIKE.set(kljuc, await tijelo(req));
    // dokument uz pregled ili servis (korak 58): baza provjerava da je spremljen, pa ga upiši i u storage.objects
    const kanta = kljuc.split('/')[0];   // i fotografija proizvoda (korak 60)
    if (['dokumenti', 'proizvodi', 'racuni'].includes(kanta) && process.env.TEST_BAZA) {
      execFileSync('psql', ['-X', '-q', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-v', `ime=${kljuc.slice(kanta.length + 1)}`,
        '-v', `kanta=${kanta}`], { input: "insert into storage.objects (bucket_id, name) values (:'kanta', :'ime');" });   // -c ne zamjenjuje :'ime'
    }
    return json(res, 200, { Key: put.slice('object/'.length) });
  }
  if (req.method === 'GET' && put.startsWith('object/public/')) {
    const s = SLIKE.get(put.slice('object/public/'.length)) || PNG;
    res.writeHead(200, { 'Content-Type': 'image/jpeg' }); return res.end(s);
  }
  if (req.method === 'DELETE') return json(res, 200, []);
  return json(res, 404, {});
}

// PostgREST prima samo naziv tablice ili rpc/funkcija; sve ostalo se odbija prije prosljeđivanja.
const PUT_REST = /^(rpc\/)?[a-z_][a-z0-9_]{0,62}$/;
async function rest(req, res, put, url) {
  if (!PUT_REST.test(put)) return json(res, 404, { message: 'Nepoznata putanja.' });
  const zag = {};
  for (const k of ['authorization', 'content-type', 'prefer', 'range', 'range-unit', 'accept', 'content-profile', 'accept-profile']) {
    if (req.headers[k]) zag[k] = req.headers[k];
  }
  let siguranPut;
  try {
    siguranPut = decodeURIComponent(put);
  } catch {
    return json(res, 400, { message: 'Neispravna REST putanja.' });
  }
  if (
    siguranPut.startsWith('/') ||
    siguranPut.includes('\\') ||
    siguranPut.includes('//') ||
    /(^|\/)\.\.(\/|$)/.test(siguranPut) ||
    !/^[A-Za-z0-9._~!$&'()*+,;=:@/-]*$/.test(siguranPut)
  ) return json(res, 400, { message: 'Neispravna REST putanja.' });
  const tij = ['GET', 'HEAD'].includes(req.method) ? undefined : await tijelo(req);
  const r = await fetch(`${POSTGREST}/${siguranPut}${url.search}`, { method: req.method, headers: zag, body: tij });
  const van = {};
  for (const k of ['content-type', 'content-range', 'location']) if (r.headers.get(k)) van[k] = r.headers.get(k);
  const odgovor = Buffer.from(await r.arrayBuffer());
  res.writeHead(r.status, van);
  // slab signal u testovima: odgovor za zadanu tablicu pošalje samo početak tijela i zastane, kao veza koja visi
  if (ZASTOJ && siguranPut.startsWith(ZASTOJ.put)) { res.write(odgovor.subarray(0, ZASTOJ.bajtova)); ZASTOJ = null; return; }
  res.end(odgovor);
}

async function datoteka(res, put) {
  if (VISI.has(put)) return;   // zapela mreža: odgovor nikad ne stiže
  if (put === '/config.js') {
    res.writeHead(200, { 'Content-Type': 'text/javascript' });
    return res.end(`window.ORUZARNA = { SUPABASE_URL: location.origin, SUPABASE_KEY: "testni-javni-kljuc-za-lokalne-testove", VAPID_JAVNI: "" };`);
  }
  const p = normalize(join(KORIJEN, put === '/' ? 'index.html' : decodeURIComponent(put)));
  if (!p.startsWith(KORIJEN) || p.includes(`${KORIJEN}/supabase/`) || p.includes('/.git')) return json(res, 404, {});
  try {
    let s = await readFile(p);
    // kao pri objavi (.github/workflows/objava.yml): oznaka verzije umjesto "dev"
    if (p.endsWith('index.html')) s = Buffer.from(s.toString().replaceAll('?v=dev', '?v=test'));
    if (p.endsWith('sw.js')) s = Buffer.from(s.toString().replace('const VERZIJA = "dev"', 'const VERZIJA = "test"'));
    res.writeHead(200, { 'Content-Type': VRSTE[extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(s);
  } catch { json(res, 404, {}); }
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  try {
    if (url.pathname.startsWith('/auth/v1/')) return await auth(req, res, url.pathname.slice(9), url);
    if (url.pathname.startsWith('/rest/v1/')) return await rest(req, res, url.pathname.slice(9), url);
    if (url.pathname.startsWith('/storage/v1/')) return await storage(req, res, url.pathname.slice(12));
    if (url.pathname === '/functions/v1/clanovi') {
      try {
        const b = await tijelo(req);
        return json(res, 200, await clanovi({ metoda: req.method, zaglavlja: new Headers(req.headers), tijelo: b.length ? JSON.parse(b) : {} },
          { BAZA: `http://127.0.0.1:${PORT}`, KLJUC: SERVIS() }));
      } catch (e) {
        if (!(e instanceof Greska)) console.error(e);
        return json(res, e instanceof Greska ? e.status : 500, { message: e instanceof Greska ? e.message : 'Spremanje nije uspjelo.', izvor: 'clanovi' });
      }
    }
    if (url.pathname.startsWith('/functions/v1/')) return json(res, 200, {});
    if (url.pathname === '/test/zastoj' && req.method === 'POST') { ZASTOJ = JSON.parse((await tijelo(req)).toString()); return json(res, 200, {}); }
    if (url.pathname === '/test/visi' && req.method === 'POST') { VISI = new Set(JSON.parse((await tijelo(req)).toString()).putovi || []); return json(res, 200, {}); }
    return await datoteka(res, url.pathname);
  } catch (e) {
    console.error(e);
    json(res, 500, { msg: 'Interna greška poslužitelja.' });
  }
}).listen(PORT, '127.0.0.1', () => console.log(`testni poslužitelj: http://127.0.0.1:${PORT}`));
