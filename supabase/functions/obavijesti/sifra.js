// Web Push bez vanjskih biblioteka: šifriranje poruke (RFC 8291, aes128gcm) i VAPID potpis (RFC 8292).
// Koristi samo WebCrypto, pa radi i u Denu (Supabase Edge Functions) i u pregledniku.
const enc = new TextEncoder();
export const b64u = {
  u(b){ let s = ""; for(const x of b) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); },
  b(s){ s = s.replace(/-/g, "+").replace(/_/g, "/"); while(s.length % 4) s += "="; const r = atob(s), o = new Uint8Array(r.length); for(let i = 0; i < r.length; i++) o[i] = r.charCodeAt(i); return o; }
};
const spoji = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for(const x of a){ o.set(x, i); i += x.length; } return o; };
async function hkdf(salt, ikm, info, n){
  const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({name: "HKDF", hash: "SHA-256", salt, info}, k, n * 8));
}
// Javni ključ P-256 je 65 bajtova: 0x04, x (32), y (32). Privatni ključ (d) dolazi kao base64url.
const jwk = (javni, d) => Object.assign({kty: "EC", crv: "P-256", x: b64u.u(javni.slice(1, 33)), y: b64u.u(javni.slice(33, 65)), ext: true}, d ? {d} : {});

// Šifrira poruku za jednu pretplatu. "test" služi samo za provjeru s primjerom iz RFC 8291 (Dodatak A).
export async function sifriraj(poruka, p256dh, auth, test){
  const uaJavni = b64u.b(p256dh), tajna = b64u.b(auth);
  let asPriv, asJavni;
  if(test){
    asJavni = b64u.b(test.asJavni);
    asPriv = await crypto.subtle.importKey("jwk", jwk(asJavni, test.asPrivatni), {name: "ECDH", namedCurve: "P-256"}, false, ["deriveBits"]);
  }else{
    const p = await crypto.subtle.generateKey({name: "ECDH", namedCurve: "P-256"}, true, ["deriveBits"]);
    asPriv = p.privateKey; asJavni = new Uint8Array(await crypto.subtle.exportKey("raw", p.publicKey));
  }
  const ua = await crypto.subtle.importKey("raw", uaJavni, {name: "ECDH", namedCurve: "P-256"}, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({name: "ECDH", public: ua}, asPriv, 256));
  const ikm = await hkdf(tajna, ecdh, spoji(enc.encode("WebPush: info\0"), uaJavni, asJavni), 32);
  const salt = test ? b64u.b(test.salt) : crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const k = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const sifrat = new Uint8Array(await crypto.subtle.encrypt({name: "AES-GCM", iv: nonce}, k, spoji(poruka, new Uint8Array([2]))));
  // zaglavlje: salt, veličina zapisa 4096, duljina i vrijednost javnog ključa poslužitelja
  return spoji(salt, new Uint8Array([0, 0, 16, 0, asJavni.length]), asJavni, sifrat);
}

// Zaglavlje Authorization s VAPID potpisom (ES256) za push servis kojem šaljemo.
export async function vapid(endpoint, javni, privatni, sub){
  const kljuc = await crypto.subtle.importKey("jwk", jwk(b64u.b(javni), privatni), {name: "ECDSA", namedCurve: "P-256"}, false, ["sign"]);
  const h = b64u.u(enc.encode(JSON.stringify({typ: "JWT", alg: "ES256"})));
  const c = b64u.u(enc.encode(JSON.stringify({aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub})));
  const potpis = new Uint8Array(await crypto.subtle.sign({name: "ECDSA", hash: "SHA-256"}, kljuc, enc.encode(h + "." + c)));
  return "vapid t=" + h + "." + c + "." + b64u.u(potpis) + ", k=" + javni;
}
