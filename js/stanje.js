"use strict";
/* Stanje aplikacije i izvedena stanja (sigurnosna oprema, Zona 0, rokovi). */

/* ---------- stanje ---------- */
const STATUSI = ["NA STANJU", "ZADUŽENO", "U AKCIJI", "NA SERVISU", "NA PREGLEDU", "KARANTENA", "RASHODOVANO"];
const STATUS_NAZIV = {"NA STANJU": "Na mjestu", "ZADUŽENO": "Zaduženo", "U AKCIJI": "U akciji", "NA SERVISU": "Na servisu",
  "NA PREGLEDU": "Na pregledu", "KARANTENA": "Karantena", "RASHODOVANO": "Rashodovano"};
const NALAZI = ["ISPRAVNO", "ISPRAVNO S NAPOMENOM", "ZA SERVIS", "ZA RASHOD"];
const NALAZ_NAZIV = {"ISPRAVNO": "Ispravno", "ISPRAVNO S NAPOMENOM": "Ispravno, uz napomenu", "ZA SERVIS": "Za servis", "ZA RASHOD": "Za rashod",
  "KOMPLET POTPUN": "Komplet potpun", "KOMPLET NEPOTPUN": "Komplet nepotpun",
  "OŠTEĆENO": "Nije u redu", "PRIJAVLJEN DOGAĐAJ": "Prijavljeno oštećenje"};   // zadnja dva samo kod povrata
const PRAG = {pregled_dana: 45, rok_dana: 60, zaduzenje_dana: 14, servis_dana: 30};
const ULOGE = {oruzar: "oružar", procelnik: "admin", clan: "član", stanica: "tablet u stanici"};
let JA = null, KAT = {}, KATPSA = {}, ZONE = [], MJ = [], CL = [], POST = {};
/* Glagol u prošlom vremenu prema spolu člana: uzeo ili uzela. Dok spol nije upisan, piše uzeo/la. */
const clanPo = id => CL.find(c => c.id === id) || (JA && JA.id === id ? JA : null);
const clanPoImenu = ime => ime ? (CL.find(c => c.ime === ime) || (JA && JA.ime === ime ? JA : null)) : null;
const rod = (c, m) => c && c.spol === "Z" ? m.slice(0, -1) + "la" : c && c.spol === "M" ? m : m + "/la";
/* Vrste spašavanja (tehničko, voda, zima...) i zadana vrsta po kategoriji. */
let VRSTE = [], KATVRSTA = {};
/* Roba: artikli, zaliha po veličini (ROBA.zal[artikl][velicina]), izdano i zahtjevi. MOJE_VEL su veličine prijavljenog člana. */
let ROBA = {art: [], zal: {}, izd: [], zah: []}, MOJE_VEL = {};
/* Plan nabave: oprema koju treba kupiti. UNOS_PLAN je stavka plana koja se upravo upisuje u inventar. */
let PLAN = [], UNOS_PLAN = null;
/* Blagajna i dežurstva (samo uz pravo na blagajnu): upisi knjige, popisi gotovine, dežurstva i imena članova. */
let BLAG = {stavke: [], popisi: [], dez: [], clanovi: null, greskaBl: false, greskaDz: false};
// kao u bazi (smije_blagajnu): član s pravom tek kad zamijeni početnu lozinku svojom, i ne PIN-om na tabletu (korak 40)
const smijeBlagajnu = () => !!JA && !KAO_CLAN && !naStanici() && (JA.uloga === "procelnik" || (!!JA.blagajna && !JA.pocetnaLozinka));
let S = {items: [], loans: [], cons: [], rokovi: [], vani: {}};
let IDX = new Map(), DJECA = {};
let TAB = "ploca", ZADNJE_UCITANO = 0, KAO_CLAN = false;
let filt = {q: "", zona: "", kat: "", status: "", dost: false, vrsta: ""}, sortKey = {};
let KARTA = {pogled: "", sel: ""};
let KOS = [];
/* Admin ima ista prava kao oružar. "Pogled člana" samo skriva oružarske radnje u sučelju. */
const pravaOruzara = () => !!JA && (JA.uloga === "oruzar" || JA.uloga === "procelnik");
const jeOruzar = () => pravaOruzara() && !KAO_CLAN;
/* Admin ima sva prava oružara, a uz to odobrava zahtjeve za nabavu. */
const jeProcelnik = () => !!JA && JA.uloga === "procelnik" && !KAO_CLAN;
const komada = n => n + " " + ((n % 10 === 1 && n % 100 !== 11) ? "komad" : "komada");

function mapirajOpremu(o){
  return {id: o.id, kat: o.kat, naziv: o.naziv, proiz: o.proizvodac, model: o.model, ser: o.serijski,
    zona: o.zona, mjId: o.mjesto_id || "", mjesto: o.mjesto || "", komplet: o.komplet || "", vrsta: o.vrsta || "", status: o.status, psa: !!o.psa, norma: o.norma,
    datProiz: o.dat_proiz, prvaUp: o.prva_uporaba, vijek: o.vijek, vijekUp: o.vijek_uporabe || 0, vrijednost: Number(o.vrijednost) || 0, nabava: o.nabava || null, rashodovano: o.rashodovano || null,
    nap: o.napomena, zadnjiPregled: o.zadnji_pregled, pregledao: o.pregledao, servisDo: o.servis_do || null,
    provjeraKompleta: o.zadnja_provjera_kompleta || null, nedostaje: o.nedostaje_u_kompletu || null,
    dobavljac: o.dobavljac || "", racun: o.racun || "", narudzba: o.narudzba || "", otpisGod: o.otpis_godina || null,
    pregledOd: o.pregled_od || null, nepregledano: o.nepregledano || "", prijava: o.prijava_opis ? {datum: o.prijava_datum, opis: o.prijava_opis, prijavio: o.prijava_tko || "",
      id: o.prijava_id || null, clan: o.prijava_clan || null, upisano: o.prijava_upisano || null} : null,
    // pravila računa baza (pogled oprema_stanje, korak 33): datum sljedećeg pregleda, rok uporabe i razlozi
    // baza starija od aplikacije nema te stupce: razlog je tada nepoznat (null), a ne "nema razloga"
    rokRashoda: o.rok_rashoda || null, sljPregl: o.slj_pregled || null,
    psaRazlog: "psa_razlog" in o ? o.psa_razlog || "" : null, zapreka: "zapreka" in o ? o.zapreka || "" : null};
}
const mapirajZad = z => ({id: z.id, opr: z.oprema_id, clanId: z.clan_id, clan: z.clan_ime, status: z.status,
  svrha: z.svrha, zatrazeno: z.zatrazeno, rok: z.rok, od: z.od, odlucio: z.odlucio, odluceno: z.odluceno,
  razlog: z.razlog, vrat: z.vrat, zaprimio: z.zaprimio, stanje: z.stanje_povrat, opis: z.povrat_opis || "", z: z.zaduznica || "", trajno: !!z.trajno,
  javljen: z.javljen_povrat || null, pnap: z.povrat_napomena || ""});

/* Rad bez signala: zadnje učitani podaci čuvaju se na uređaju (samo za prijavljenog člana, brišu se pri odjavi).
   Kad nema veze, aplikacija prikazuje njih, uz traku s vremenom, a izmjene se ne mogu spremiti. */
const PODACI_K = "oruzarna_podaci_v1";
let BEZ_VEZE = 0;   // vrijeme prikazanih podataka kad nema veze; 0 kad su podaci svježi
function spremiPodatke(d){
  if(!SES) return;   // odjava ili prijava drugog člana u drugoj kartici: ova se kartica upravo učitava ispočetka
  if(SES_KAO) return;   // podaci člana koji radi na tabletu u stanici ne ostaju na tabletu
  try{ localStorage.setItem(PODACI_K, JSON.stringify({ja: JA, kad: Date.now(), d})); }catch(e){}
}
function procitajPodatke(korisnik){
  let s = null; try{ s = JSON.parse(localStorage.getItem(PODACI_K) || "null"); }catch(e){}
  return s && s.ja && s.d && s.ja.user_id === korisnik ? s : null;
}
function zaboraviPodatke(){ try{ localStorage.removeItem(PODACI_K); }catch(e){} }

/* Učitavanja se preklapaju (pokretanje dok je prikazana spremljena kopija, povratak u aplikaciju, osvježavanje nakon
   radnje), a na slabom signalu starije može stići posljednje: ono se tada ne primjenjuje, da ne vrati stanje od prije radnje. */
/* Vrijedi najnovije učitavanje koje je uspjelo. Ono koje padne zbog veze samo pali traku "Nema veze" i podaci na zaslonu
   ostaju; tek kad na zaslonu još nema ničega, prikazuju se zadnji podaci s uređaja. PODACI_OD je vrijeme podataka na
   zaslonu (0: još ništa), UCITAVA broji učitavanja koja traju. */
let UCITAJ_BR = 0, UCITAJ_OK = 0, UCITAVA = 0, PODACI_OD = 0;
async function ucitaj(){
  const br = ++UCITAJ_BR;
  UCITAVA++;
  try{
    let d;
    try{ d = await dohvatiPodatke(); }
    catch(e){
      if(!e.mreza) throw e;
      if(br < UCITAJ_OK) return;   // novije je u međuvremenu uspjelo, pa veza radi
      if(PODACI_OD){ BEZ_VEZE = PODACI_OD; return; }
      const s = procitajPodatke(JA && JA.user_id);
      if(!s || !prikaziSpremljene(s)) throw e;
      BEZ_VEZE = s.kad;
      return;
    }
    if(br < UCITAJ_OK || !d) return;   // novije učitavanje je već na zaslonu, ili se prijavljeni u međuvremenu promijenio
    UCITAJ_OK = br; BEZ_VEZE = 0; STARI_PODACI = 0; PODACI_OD = Date.now();
    spremiPodatke(d);
    primijeniPodatke(d);
  }finally{ UCITAVA--; }
}
/* Zadnji podaci s uređaja na zaslon. Spremljeno u starijem obliku (nakon nove verzije aplikacije) ne smije srušiti
   pokretanje: tada se zaboravlja, a podaci se učitavaju ispočetka. */
function prikaziSpremljene(s){
  try{
    // spremljeno prije koraka 33 nema razloge iz baze: bez njih bi sva sigurnosna oprema izgledala kao da nema pregleda
    if(s.d.oprema.length && !("zapreka" in s.d.oprema[0])) throw new Error("Spremljeni podaci su u starijem obliku.");
    primijeniPodatke(s.d); PODACI_OD = s.kad; ZADNJE_UCITANO = s.kad; return true;
  }
  catch(e){ zaboraviPodatke(); return false; }
}
/* Odjava ili istek prijave: učitavanje koje još traje ne smije donijeti podatke na zaslon. PRIJAVA_BR se tada poveća,
   pa i pokretanje koje još čeka odgovor za prethodnog člana zna da više ne vrijedi. */
let PRIJAVA_BR = 0, STARI_PODACI = 0;
function zaboraviUcitavanja(){ UCITAJ_OK = ++UCITAJ_BR; PODACI_OD = 0; BEZ_VEZE = 0; STARI_PODACI = 0; PRIJAVA_BR++; }
/* Spremanje je uspjelo: učitavanja koja su krenula prije njega nose stanje od prije spremanja, pa se ne primjenjuju
   (ni kad osvježavanje nakon spremanja ne uspije: tada ostaju podaci na zaslonu i traka "Nema veze"). */
function nakonSpremanja(){ UCITAJ_OK = ++UCITAJ_BR; }
/* Cijelo stanje jednim pozivom (korak 32 plana): umjesto 18 do 22 zahtjeva jedan, a svi podaci su iz istog trenutka.
   Baza koja još nema funkciju stanje() (aplikacija je objavljena prije baze) učitava se kao prije, dio po dio; to se
   pamti do ponovnog otvaranja aplikacije, da svako učitavanje ne čeka prvo odbijeni poziv. */
let BEZ_STANJA = false;
async function dohvatiPodatke(){
  if(BEZ_STANJA) return dohvatiPodatkePoDijelovima();
  const za = JA;   // za koga se učitava: dok odgovor putuje, na tabletu se član može promijeniti (Gotovo, „Tko si?“)
  let s;
  try{ s = await rpc("stanje"); }
  catch(e){ if(e && e.status === 404){ BEZ_STANJA = true; return dohvatiPodatkePoDijelovima(); } throw e; }
  // podaci o sebi (pravo na blagajnu, početna lozinka) vrijede samo za onoga za koga je odgovor stigao
  const ja = JA === za ? s.ja || null : null;
  // pravo na blagajnu može se promijeniti dok je aplikacija otvorena (daje ga i oduzima admin)
  if(ja && typeof ja.blagajna === "boolean") JA.blagajna = ja.blagajna;
  // oznaka početne lozinke: ako je u bazi obrisana (npr. na drugom uređaju), briše se i ovdje; postavlja se samo pri prijavi
  if(ja && ja.mora_promijeniti_lozinku === false) JA.mora_promijeniti_lozinku = false;
  if(ja && typeof ja.mora_promijeniti_lozinku === "boolean") JA.pocetnaLozinka = ja.mora_promijeniti_lozinku;
  // blagajna: kad je aplikacija misli smjeti, a baza je ne da, knjiga se nije učitala (ne prazan obrazac za početno stanje)
  const bl = smijeBlagajnu() ? (s.bl || [null, null, null, null]) : null;
  // uloga se mogla promijeniti dok je aplikacija otvorena (npr. blagajnik je postao oružar): baza tada ne šalje imena
  // za blagajnu, a aplikacija ih još traži, pa ih dohvaća posebno, kao prije koraka 32
  if(bl && s.bl && bl[3] === null && !pravaOruzara()){
    try{ bl[3] = await rpc("clanovi_za_blagajnu"); }catch(e){ if(e && e.mreza) throw e; }
  }
  return {zone: s.zone, mj: s.mj, kat: s.kat, oprema: s.oprema, otvorena: s.otvorena, povijest: s.povijest, pot: s.pot, rok: s.rok,
    post: s.post, vani: s.vani, vrste: s.vrste, rArt: s.rArt, rZal: s.rZal, rIzd: s.rIzd, rZah: s.rZah, plan: s.plan, slz: s.slz, slp: s.slp || [],
    cl: pravaOruzara() ? (s.cl || []) : [], bl, vel: (ja && ja.velicine) || {}};
}
async function dohvatiPodatkePoDijelovima(){
  const za = JA;
  // tablice koje starija baza možda još nema; kad zahtjev padne zbog veze, pada cijelo osvježavanje, pa spremljena kopija
  // ostaje kakva je bila umjesto da se prepiše praznim popisima
  const neobavezno = p => p.catch(e => { if(e && e.mreza) throw e; return []; });
  const [zone, mj, kat, oprema, otvorena, povijest, pot, rok, post, vani, vrste, rArt, rZal, rIzd, rZah, plan, slzNove, slp] = await Promise.all([
    sve("zone", "select=*&order=redoslijed,id"),
    sve("mjesta", "select=*&order=redoslijed,id"),
    sve("kategorije", "select=*&order=kod"),
    sve("oprema_stanje", "select=*&order=id"),
    sve("zaduzenja", "select=*&status=in.(ZAHTJEV,AKTIVNO)&order=id"),
    rest("zaduzenja?select=*&status=in.(VRACENO,ODBIJENO,OTKAZANO)&order=id.desc&limit=300"),
    sve("potrosno", "select=*&order=id"),
    sve("rokovi", "select=*&order=rok,id"),
    rest("postavke?select=*"),
    rpc("vani"),
    neobavezno(sve("vrste", "select=*&order=redoslijed,id")),
    neobavezno(sve("roba_artikli", "select=*&order=redoslijed,id")),
    neobavezno(sve("roba_zaliha", "select=*")),
    neobavezno(sve("roba_izdano", "select=*&vraceno=is.null&order=datum.desc,id.desc")),
    neobavezno(rest("roba_zahtjevi?select=*&order=id.desc&limit=300")),
    neobavezno(rest("nabava_plan?select=*&order=id.desc&limit=300")),
    neobavezno(sve("zaduznice_slike", "select=*&order=id&dodano=gte." + new Date(Date.now() - 30 * 864e5).toISOString())),
    neobavezno(rest("proizvodi_slike?select=kljuc,put&order=kljuc"))]);
  // fotografije kao u stanje() (korak 64): zadnjih 30 dana i one uz otvorene zadužnice
  const zOtv = [...new Set((otvorena || []).map(z => z.zaduznica).filter(Boolean))];
  const slzOtv = zOtv.length ? await neobavezno(rest("zaduznice_slike?select=*&order=id&zaduznica=in.(" + zOtv.join(",") + ")")) : [];
  const slz = [...new Map([...(slzNove || []), ...(slzOtv || [])].map(x => [x.id, x])).values()].sort((a, b) => a.id - b.id);
  const cl = pravaOruzara() ? await sve("clanovi", "select=*&order=ime") : [];
  if(!za || JA !== za) return null;   // odjava ili drugi član usred učitavanja: ovi podaci ionako ne vrijede
  const nadji = pravaOruzara() ? cl.find(c => c.id === za.id) : ((await neobavezno(rest("clanovi?select=velicine,mora_promijeniti_lozinku,blagajna&id=eq." + encodeURIComponent(za.id)))) || [])[0];
  const ja = JA === za ? nadji : null;   // isto kao gore: samo za onoga za koga se učitavalo
  // pravo na blagajnu može se promijeniti dok je aplikacija otvorena (daje ga i oduzima admin)
  if(ja && typeof ja.blagajna === "boolean") JA.blagajna = ja.blagajna;
  // oznaka početne lozinke: ako je u bazi obrisana (npr. na drugom uređaju), briše se i ovdje; postavlja se samo pri prijavi
  if(ja && ja.mora_promijeniti_lozinku === false) JA.mora_promijeniti_lozinku = false;
  // za blagajnu vrijedi stanje iz baze i kad se oznaka postavi tijekom rada (npr. admin postavi novu početnu lozinku)
  if(ja && typeof ja.mora_promijeniti_lozinku === "boolean") JA.pocetnaLozinka = ja.mora_promijeniti_lozinku;
  // blagajna i dežurstva samo za admina i člana s pravom blagajne
  // ako se knjiga ne učita, vrijednost je null (ne prazan popis): aplikacija tada ne nudi upis početnog stanja
  const ili = p => p.catch(e => { if(e && e.mreza) throw e; return null; });
  const bl = smijeBlagajnu() ? await Promise.all([ili(sve("blagajna", "select=*&order=id")),
    ili(rest("blagajna_popisi?select=*&order=id.desc&limit=30")), ili(sve("dezurstva", "select=*&order=datum.desc,id.desc")),
    pravaOruzara() ? Promise.resolve(null) : neobavezno(rpc("clanovi_za_blagajnu"))]) : null;
  return {zone, mj, kat, oprema, otvorena, povijest, pot, rok, post, vani, vrste, rArt, rZal, rIzd, rZah, plan, slz, slp: slp || [], cl, bl, vel: (ja && ja.velicine) || {}};
}
function primijeniPodatke(d){
  const {zone, mj, kat, oprema, otvorena, povijest, pot, rok, post, vani, vrste, rArt, rZal, rIzd, rZah, plan, slz, slp, bl} = d;
  SLP = new Map((slp || []).map(x => [x.kljuc, x.put]));   // fotografije proizvoda (korak 60)
  // greska: knjiga se nije učitala (npr. starija baza), pa se ne nudi upis početnog stanja
  BLAG = bl ? {stavke: bl[0] || [], popisi: bl[1] || [], dez: bl[2] || [], clanovi: bl[3] || null, greskaBl: bl[0] === null, greskaDz: bl[2] === null}
            : {stavke: [], popisi: [], dez: [], clanovi: null, greskaBl: false, greskaDz: false};
  SLIKE_Z = {};
  (slz || []).forEach(x => { (SLIKE_Z[x.zaduznica] = SLIKE_Z[x.zaduznica] || []).push({id: x.id, put: x.put, vrsta: x.vrsta, dodano: x.dodano}); });
  PLAN = (plan || []).map(p => ({id: p.id, n: p.naziv, proiz: p.proizvodac || "", model: p.model || "", kat: p.kat || "", vrsta: p.vrsta || "",
    kol: p.kolicina, cijena: p.cijena === null || p.cijena === undefined ? null : Number(p.cijena), url: p.poveznica || "", nap: p.napomena || "",
    status: p.status, dodao: p.dodao || "", dodano: p.dodano, odlucio: p.odlucio || "", odluceno: p.odluceno, odgovor: p.odgovor || ""}));
  ZONE = zone.map(z => ({id: z.id, n: z.naziv, loc: z.lokacija, no: z.zabrana, posudiva: !!z.posudiva}));
  MJ = (mj || []).map(m => ({id: m.id, zona: m.zona, n: m.naziv, opis: m.opis || "", vrsta: m.vrsta || "",
    oblik: Array.isArray(m.oblik) ? m.oblik : [], natpis: Array.isArray(m.natpis) ? m.natpis : []}));
  KAT = {}; KATPSA = {}; KATVRSTA = {};
  kat.forEach(k => { KAT[k.kod] = k.naziv; KATPSA[k.kod] = !!k.psa; if(k.vrsta) KATVRSTA[k.kod] = k.vrsta; });
  VRSTE = (vrste || []).map(v => ({id: v.id, n: v.naziv, opis: v.opis || ""}));
  ROBA = {art: (rArt || []).map(a => ({id: a.id, n: a.naziv + (a.kroj ? " · " + KROJ[a.kroj] : ""), naziv: a.naziv, kroj: a.kroj || "",
      mjId: a.mjesto_id || "", polica: a.polica || "", mjera: a.mjera, vel: Array.isArray(a.velicine) ? a.velicine : [],
      min: a.min_kol || 0, aktivan: a.aktivan !== false})), zal: {},
    izd: (rIzd || []).map(x => ({id: x.id, clan: x.clan, art: x.artikl, vel: x.velicina, kol: x.kolicina, datum: x.datum, izdao: x.izdao || "", nap: x.napomena || ""})),
    zah: (rZah || []).map(x => ({id: x.id, clan: x.clan, art: x.artikl, vel: x.velicina, razlog: x.razlog || "", datum: x.zatrazeno,
      status: x.status, odlucio: x.odlucio || "", odluceno: x.odluceno, odgovor: x.odgovor || ""}))};
  (rZal || []).forEach(z => { (ROBA.zal[z.artikl] = ROBA.zal[z.artikl] || {})[z.velicina] = z.kolicina; });
  POST = {}; (post || []).forEach(p => { POST[p.kljuc] = p.vrijednost; });
  S.items = oprema.map(mapirajOpremu);
  IDX = new Map(S.items.map(i => [i.id, i]));
  DJECA = {};
  S.items.forEach(i => { if(i.komplet && i.status !== "RASHODOVANO") (DJECA[i.komplet] = DJECA[i.komplet] || []).push(i); });
  S.loans = otvorena.concat(povijest || []).map(mapirajZad);
  S.vani = {};
  (vani || []).forEach(v => { S.vani[v.oprema_id] = {clan: v.clan_ime, rok: v.rok, trajno: !!v.trajno, javljen: !!v.javljen}; });
  S.cons = pot.map(c => ({id: c.id, naziv: c.naziv, jed: c.jed, kol: c.kol, min: c.min_kol, zona: c.zona || "", mjesto: c.mjesto || ""}));
  S.rokovi = rok.map(r => ({id: r.id, naziv: r.naziv, vrsta: r.vrsta, kol: r.kol, rok: r.rok, zona: r.zona || "", opr: r.oprema_id || ""}));
  CL = d.cl || [];
  MOJE_VEL = d.vel || {};
  KOS = KOS.filter(id => IDX.has(id));
  ZADNJE_UCITANO = Date.now();
}
async function osvjezi(){ await ucitaj(); render(); }
async function rucnoOsvjezi(){
  try{
    await osvjezi();
    // bez veze osvježavanje ne javlja grešku (podaci na zaslonu ostaju), pa poruka mora reći kako je stvarno prošlo
    if(BEZ_VEZE) toast("Nema veze, pa podaci nisu osvježeni.", "warn", 4000); else toast("Podaci su osvježeni.", "ok", 1800);
  }catch(e){ greska(e); }
}
function greska(e){
  if(e && e.zastarjelo) return;   // odgovor za člana koji se u međuvremenu odjavio: ništa se ne javlja
  // korak 68: prijava je istekla ili ju je Supabase opozvao: podaci spremljeni na uređaju (kod oružara i adrese članova)
  // ne ostaju za onoga tko sljedeći uzme uređaj
  if(e && e.odjava){ JA = null; TAB = "ploca"; zaboraviPodatke(); zaboraviUcitavanja(); closeSheet(); ocistiOdabir(); prikaziPrijavu("Prijava je istekla. Prijavi se ponovno."); return; }
  toast(e && e.message ? e.message : "Nešto je pošlo po zlu.", "bad");
}
/* Zajednički omotač za radnje: poziv, zatvaranje lista, osvježenje, poruka.
   Dok radnja traje, druga se ne pokreće, a pritisnuti gumb je zaključan: na slabom signalu dvostruki dodir
   inače pošalje istu radnju dvaput. Ako je radnja uspjela, a osvježavanje nije, javlja se uspjeh,
   da je korisnik ne ponovi. Nakon greške podaci se ipak osvježe, da drugi oružar ne radi na starom stanju. */
let RADNJA_TECE = false;
const BEZ_PONISTI = {};   // posao to vrati kad se radnja ipak ne može poništiti
async function radnja(posao, poruka, ostaviList, ponisti){
  // tablet u stanici ništa ne mijenja sam: prije izmjene član odabere sebe i upiše PIN
  if(jeStanica()){ tkoSi("Prije izmjene odaberi sebe i upiši svoj PIN."); return false; }
  if(RADNJA_TECE){ toast("Pričekaj, prethodna radnja još traje.", "warn", 1800); return false; }
  RADNJA_TECE = true;
  const d = window.event && window.event.target, gumb = d && d.closest ? d.closest("button") : null;
  if(gumb) gumb.disabled = true;
  const pusti = () => { RADNJA_TECE = false; if(gumb) gumb.disabled = false; };
  if(BEZ_VEZE){
    // možda se veza upravo vratila: provjeri jednom (bez mreže odmah), a ako je nema, ne šalji ništa
    if(navigator.onLine !== false){
      try{ await ucitaj(); }
      catch(e){
        if(e.odjava){ pusti(); greska(e); return false; }   // prijava je istekla: na prijavu, a ne "nema veze"
        if(e.zastarjelo){ pusti(); return false; }          // u međuvremenu se prijavio drugi član: ova radnja nije njegova
      }
      render();
    }
    if(BEZ_VEZE){ pusti(); toast("Nema veze, pa ništa nije spremljeno. Pokušaj ponovno kad se veza vrati.", "warn", 6000); return false; }
  }
  let rez;
  try{ rez = await posao(); }
  catch(e){
    if(e && e.mreza) nakonSpremanja();   // spremanje je možda ipak stiglo do baze: ni tada starija učitavanja ne vrijede
    pusti(); greska(e); osvjezi().catch(() => {}); return false;
  }
  nakonSpremanja();
  if(rez === BEZ_PONISTI) ponisti = null;
  pusti();
  if(!ostaviList) closeSheet();
  try{ await osvjezi(); }catch(e){ /* radnja je spremljena; podaci se osvježe pri sljedećem otvaranju */ }
  if(poruka) toast(poruka, "ok", ponisti ? 8000 : 0, ponisti ? {t: "Poništi", f: ponisti} : null);
  return true;
}

/* ---------- izvedena stanja ---------- */
/* Sigurnosna oprema (u bazi stupac psa): užad, pojasevi, karabineri, kacige i slično.
   Rok rashoda teče od DATUMA PROIZVODNJE, a kad je upisan i vijek od prve uporabe, vrijedi raniji rok (korak 62, računa ga baza).
   Tekstil i plastika najviše 10 godina od proizvodnje, metal bez ograničenja. */
const rashod = it => it.rokRashoda || null;
const sljPregled = it => it.sljPregl || null;
/* Skupni pregled: sigurnosna oprema osim rashodovane i one u karanteni, koja se pregledava zasebno, na svojoj kartici.
   "Označi sve" i skupina jednakih komada uzimaju samo ono što je u oružarstvu; zadužen komad ili onaj u akciji
   ili na servisu nije pred oružarom, pa se označava samo pojedinačno. */
const zaSkupniPregled = it => it.psa && !["KARANTENA", "NA SERVISU", "RASHODOVANO"].includes(it.status);
/* U oružarstvu: na mjestu ili čeka pregled, i nije u kompletu koji je zadužen, u akciji ili na servisu
   (izdavanjem kompleta mijenja se samo status kompleta, sadržaj ostaje "na stanju"). */
const KOMPLET_VANI = ["ZADUŽENO", "U AKCIJI", "NA SERVISU"];
// i komplet u karanteni koji je još zadužen (prijava oštećenja dok je bio vani) je vani, zajedno sa sadržajem
const kompletVani = it => { const k = it.komplet ? byId(it.komplet) : null; return k && (KOMPLET_VANI.includes(k.status) || (k.status === "KARANTENA" && S.vani[k.id])) ? k : null; };
const uOruzarstvu = it => (it.status === "NA STANJU" || it.status === "NA PREGLEDU") && !kompletVani(it);
/* "a", "a i b", "a, b i c" */
const nabroji = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " i " + a[a.length - 1];
/* Zašto komad nije u oružarstvu: "zaduženo, Ana Članica", "u akciji", "na servisu". */
function gdjeJe(i){
  const k = (i.status === "NA STANJU" || i.status === "NA PREGLEDU") && kompletVani(i);
  if(k) return "u kompletu " + k.id + ", " + gdjeJe(k);
  if(i.status === "ZADUŽENO" && S.vani[i.id]) return "zaduženo, " + S.vani[i.id].clan;
  // prijavljeno oštećenje dok je bio vani: karantena, a zaduženje ostaje dok ga oružar ne zaprimi
  if(i.status === "KARANTENA" && S.vani[i.id]) return "u karanteni, još zaduženo: " + S.vani[i.id].clan;
  return i.status === "KARANTENA" ? "u karanteni" : (STATUS_NAZIV[i.status] || i.status).toLowerCase();
}
/* Sigurnosna oprema. Pravila (koji pregled vrijedi i koliko dugo, rok uporabe) računa baza: razlog, datum sljedećeg
   pregleda i rok uporabe dolaze iz pogleda oprema_stanje. Ovdje se ti datumi samo uspoređuju s današnjim, jer spremljeni
   podaci bez veze mogu biti od jučer, a pragovi upozorenja (PRAG) služe samo prikazu. */
const PSA_REDOSLIJED = {"Istekao rok uporabe": -9999, "Nema datuma proizvodnje": -9998, "Nema pregleda": -9997};
function psaStanje(it){
  if(!it.psa) return null;
  // baza još nije ažurirana: pravila (i datumi) iz nje nisu stigli, pa se stanje ne pogađa
  if(it.psaRazlog === null) return {k: "warn", t: "Stanje nije poznato", n: -9000};
  const r = rashod(it), s = sljPregled(it), n = s ? days(d(s), TODAY) : null;
  let razlog = it.psaRazlog;
  if(!razlog && r && d(r) <= TODAY) razlog = "Istekao rok uporabe";
  if(!razlog && n === null) razlog = "Nema pregleda";
  if(!razlog && n < 0) razlog = "Pregled istekao";
  if(razlog === "Pregled istekao" && n !== null && n < 0) return {k: "bad", t: "Pregled istekao prije " + (-n) + " d", n};
  if(razlog) return {k: "bad", t: razlog, n: PSA_REDOSLIJED[razlog] || -9996};
  if(n <= PRAG.pregled_dana) return {k: "warn", t: "Pregled za " + n + " d", n};
  if(r && days(d(r), TODAY) <= 365) return {k: "warn", t: "Rashod za " + Math.max(1, Math.round(days(d(r), TODAY) / 30)) + " mj", n: n - 1000};
  return {k: "ok", t: "Pregled vrijedi", n};
}
/* Servis prema uputama proizvođača: kad rok prođe, komad se ne izdaje. */
function servisStanje(it){
  if(!it.servisDo || it.status === "RASHODOVANO") return null;
  const n = days(d(it.servisDo), TODAY);
  if(n < 0) return {k: "bad", t: "Servis istekao prije " + Math.abs(n) + " d", n};
  if(n <= PRAG.servis_dana) return {k: "warn", t: "Servis za " + n + " d", n};
  return {k: "ok", t: "Servis do " + fmt(it.servisDo), n};
}
const servisAlerts = () => S.items.filter(i => i.status !== "NA SERVISU").map(i => ({i, s: servisStanje(i)})).filter(x => x.s && x.s.k !== "ok").sort((a, b) => a.s.n - b.s.n);
const servisPill = s => `<span class="pill ${s.k === "bad" ? "p-bad" : s.k === "warn" ? "p-warn" : "p-ok"}">${esc(s.t)}</span>`;
/* Komad nije za uporabu: sigurnosna oprema bez valjanog pregleda, istekao servis ili karantena. */
const nijeZaUporabu = i => { const p = psaStanje(i), s = servisStanje(i); return (p && p.k === "bad") || (s && s.k === "bad") || i.status === "KARANTENA"; };
const byId = id => IDX.get(id);
const aktivna = () => S.loans.filter(l => l.status === "AKTIVNO");
const zahtjevi = () => S.loans.filter(l => l.status === "ZAHTJEV");
const kasni = l => l.status === "AKTIVNO" && !l.trajno && !l.javljen && !!l.rok && d(l.rok) < TODAY;
const javljeni = () => aktivna().filter(l => l.javljen);
const danMj = t => { const x = new Date(t); return isNaN(x) ? "" : x.getDate() + ". " + (x.getMonth() + 1) + "."; };
const kasne = () => S.loans.filter(kasni);
const moja = l => !!JA && l.clanId === JA.id;
const vrstaOd = i => i.vrsta || KATVRSTA[i.kat] || "";
const vrstaNaziv = id => { const v = VRSTE.find(x => x.id === id); return v ? v.n : ""; };
const psaAlerts = () => S.items.filter(i => i.psa && i.status !== "RASHODOVANO").map(i => ({i, s: psaStanje(i)}))
  .filter(x => x.s.k !== "ok").sort((a, b) => a.s.n - b.s.n);
const toOrder = () => S.cons.filter(c => c.kol <= c.min);
const potreba = c => Math.max(0, c.min - c.kol);
const expAlerts = () => S.rokovi.map(r => ({r, n: days(d(r.rok), TODAY)})).filter(x => x.n <= PRAG.rok_dana).sort((a, b) => a.n - b.n);
const quarantine = () => S.items.filter(i => i.status === "KARANTENA");
/* Zadnja prijava oštećenja, npr. "28. 11., Marko Horvat: udar kamena". */
/* Zadnja prijava za komad u karanteni (iz pogleda oprema_stanje): "5. 12. 2026., Ana: Udar kamena". */
const prijavaTekst = i => { const p = i && i.prijava; return p ? [fmt(p.datum), p.prijavio].filter(Boolean).join(", ") + ": " + String(p.opis).replace(/\.+$/, "") : ""; };
/* Sigurnosna oprema u kompletu izvan uporabe koja još nema ispravan pregled od prijave nadalje: popis iz baze (pogled oprema_stanje). */
const nepregledaniSadrzaj = k => (k.nepregledano ? k.nepregledano.split(", ") : []).map(byId).filter(Boolean);
const zonaOd = id => ZONE.find(z => z.id === id);
const mjOd = id => id ? MJ.find(m => m.id === id) : null;
const jeKomplet = i => !!(DJECA[i.id] && DJECA[i.id].length);
/* Može li se komad trenutno tražiti ili izdati, i ako ne, zašto. Razlog računa baza (pogled oprema_stanje, ista pravila
   kao provjera prije izdavanja). Ovdje se dodaje samo istek pregleda, roka uporabe ili servisa od učitavanja, jer
   spremljeni podaci mogu biti od jučer; za sigurnosnu opremu tekst kaže i prije koliko je dana pregled istekao. */
function zapreka(i){
  // baza još nije ažurirana (nema razloga iz nje): aplikacija ne nudi posudbu dok baza ne dobije pravila
  if(i.zapreka === null) return "Baza još nije ažurirana";
  const ps = psaStanje(i), sv = servisStanje(i);
  if(i.zapreka) return ps && ps.k === "bad" && i.zapreka === i.psaRazlog ? ps.t : i.zapreka;
  if(ps && ps.k === "bad") return ps.t;
  if(sv && sv.k === "bad") return "Rok servisa je istekao";
  // i dio kompleta mogao je isteći od učitavanja (pregled, rok uporabe ili servis)
  if((DJECA[i.id] || []).some(x => { const p = psaStanje(x), s = servisStanje(x); return (p && p.k === "bad") || (s && s.k === "bad"); }))
    return "U kompletu je oprema koja nije za uporabu";
  return "";
}
function statusPrikaz(i){
  if(i.status === "NA STANJU"){
    if(i.komplet){
      const k = byId(i.komplet);
      return (k && k.status !== "NA STANJU") ? ["p-info", (STATUS_NAZIV[k.status] || k.status) + ", s kompletom"] : ["p-mute", "U kompletu"];
    }
    return zapreka(i) ? ["p-mute", "Na mjestu"] : ["p-ok", "Dostupno"];
  }
  const m = {"ZADUŽENO": "p-info", "U AKCIJI": "p-info", "NA SERVISU": "p-warn", "NA PREGLEDU": "p-warn", "KARANTENA": "p-bad", "RASHODOVANO": "p-mute"};
  return [m[i.status] || "p-mute", STATUS_NAZIV[i.status] || i.status];
}
function gdjeTekst(i, kratko){
  if(i.komplet){ const k = byId(i.komplet); return "u kompletu " + (k ? k.naziv : i.komplet); }
  const mj = mjOd(i.mjId), z = zonaOd(i.zona);
  const a = mj ? mj.n : (z ? z.n : i.zona);
  return (kratko && mj ? mj.n : a) + (i.mjesto ? " · " + i.mjesto : "");
}

/* Jednaki komadi na istom mjestu prikazuju se kao jedan redak s brojem. */
const grKljuc = i => [i.kat, i.naziv, i.proiz || "", i.model || "", i.mjId || i.zona, i.mjesto || "", i.komplet || ""].join("|");
const GRID = new Map(), GRK = {};
function regGrupu(k){
  if(!GRID.has(k)){ const g = "g" + GRID.size; GRID.set(k, g); GRK[g] = k; }
  return GRID.get(k);
}
function grupiraj(list){
  const m = new Map();
  for(const i of list){ const k = grKljuc(i); if(!m.has(k)) m.set(k, []); m.get(k).push(i); }
  return [...m.entries()].map(([k, a]) => ({k, a, i: a[0], n: a.length, dost: a.filter(x => !zapreka(x)).length}));
}
const grupaPoKljucu = k => { const a = S.items.filter(i => i.status !== "RASHODOVANO" && grKljuc(i) === k); return a.length ? grupiraj(a)[0] : null; };

/* Zadužnica: više komada traženih ili izdanih zajedno. Stari pojedinačni zapisi su zadužnica od jednog komada. */
const ZADREG = {};
function poZaduznici(list){
  const m = new Map();
  for(const l of list){ const k = l.z || ("s" + l.id); if(!m.has(k)) m.set(k, []); m.get(k).push(l); }
  return [...m.entries()].map(([k, a]) => { const g = {k, a, l: a[0]}; ZADREG[k] = g; return g; });
}

/* Spremnost Zone 0: sve što se ne posuđuje mora biti na mjestu, ispravno i u roku. */
function spremnost(){
  const z0 = ZONE.filter(z => !z.posudiva).map(z => z.id);
  const it = S.items.filter(i => z0.includes(i.zona) && i.status !== "RASHODOVANO");
  const prob = [], upoz = [];
  for(const i of it){
    if(i.status !== "NA STANJU" && !i.komplet) prob.push({id: i.id, n: i.naziv, t: STATUS_NAZIV[i.status] || i.status});
    // komplet kojem je u zadnjoj provjeri nešto falilo (korak 59)
    if(i.nedostaje && i.nedostaje.length) prob.push({id: i.id, n: i.naziv, t: "fali " + komada(i.nedostaje.length)});
    const ps = psaStanje(i), sv = servisStanje(i);
    if(ps && ps.k === "bad") prob.push({id: i.id, n: i.naziv, t: ps.t});
    else if(ps && ps.k === "warn") upoz.push({id: i.id, n: i.naziv, t: ps.t});
    if(sv && sv.k === "bad") prob.push({id: i.id, n: i.naziv, t: sv.t});
    else if(sv && sv.k === "warn") upoz.push({id: i.id, n: i.naziv, t: sv.t});
  }
  const ids = new Set(it.map(i => i.id));
  for(const r of S.rokovi){
    if(!(z0.includes(r.zona) || (r.opr && ids.has(r.opr)))) continue;
    const n = days(d(r.rok), TODAY), uz = r.opr && byId(r.opr) ? byId(r.opr).naziv : "";
    if(n < 0) prob.push({id: r.opr || "", rok: 1, n: r.naziv, t: "rok je istekao" + (uz ? " · " + uz : "")});
    else if(n <= 30) upoz.push({id: r.opr || "", rok: 1, n: r.naziv, t: "rok ističe za " + n + " d" + (uz ? " · " + uz : "")});
  }
  const kompleti = it.filter(jeKomplet);
  // zadnja provjera kompleta: potvrda da je potpun ili ispravan pregled (korak 41); stariji podaci bez nje: zadnji pregled
  const zadnja = kompleti.map(k => k.provjeraKompleta || k.zadnjiPregled).filter(Boolean).sort()[0] || null;
  return {ima: z0.length > 0 && it.length > 0, n: it.length, kompleti: kompleti.length, prob, upoz, zadnja};
}

/* Procjena vrijednosti: ravnomjerni otpis od datuma nabave (ili proizvodnje) kroz broj godina zadan za komad,
   inače za svu opremu (postavke). Prije nabave komad ne vrijedi ništa; bez datuma vodi se po nabavnoj cijeni. */
const otpisGodina = i => i.otpisGod || Number(POST.amortizacija_godina) || 5;
const datumNabave = i => i.nabava || i.datProiz || i.prvaUp || null;
function vrijednostNaDan(i, dan){
  if(!i.vrijednost) return 0;
  const od = datumNabave(i);
  if(!od) return i.vrijednost;
  if(d(od) > dan) return 0;
  return Math.max(0, i.vrijednost * (1 - days(dan, d(od)) / 365.25 / otpisGodina(i)));
}
const sadVrijednost = i => vrijednostNaDan(i, TODAY);
/* Otpis u razdoblju od-do (ISO datumi): vrijednost na početku, nabavljeno u razdoblju, otpis i vrijednost na kraju. */
function otpisURazdoblju(i, od, doDana){
  const nab = datumNabave(i), kupljeno = nab && nab >= od && nab <= doDana ? i.vrijednost : 0;
  const pocetak = kupljeno ? 0 : vrijednostNaDan(i, d(od)), kraj = vrijednostNaDan(i, d(doDana));
  return {pocetak, kupljeno, kraj, otpis: Math.max(0, pocetak + kupljeno - kraj)};
}
const eur = x => Math.round(x).toLocaleString("hr-HR") + " €";
