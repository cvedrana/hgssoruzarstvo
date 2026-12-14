// Obavijesti na mobitel (Web Push).
// Baza upisuje obavijest u red public.obavijesti_red i poziva ovu funkciju (pg_net) s tajnom u zaglavlju.
// Funkcija preuzme neposlane obavijesti, šifrira ih za svaki uređaj člana i pošalje push servisu
// (Apple, Google, Mozilla). Pretplate koje više ne vrijede briše.
// Tajne funkcije (Edge Function secrets): OBAVIJESTI_TAJNA, VAPID_JAVNI, VAPID_PRIVATNI.
// SUPABASE_URL i ključ za bazu Supabase daje sam.
import { sifriraj, vapid } from "./sifra.js";
import { ocistiSlike } from "./ciscenje.js";

const BAZA = Deno.env.get("SUPABASE_URL") ?? "";
const TAJNA = Deno.env.get("OBAVIJESTI_TAJNA") ?? "";
const VAPID_JAVNI = Deno.env.get("VAPID_JAVNI") ?? "";
const VAPID_PRIVATNI = Deno.env.get("VAPID_PRIVATNI") ?? "";
const SUB = "https://cvedrana.github.io/hgssoruzarstvo/";

function kljucBaze(): string {
  const k = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (k) return k;
  try {
    const j = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    return String(Object.values(j)[0] ?? "");
  } catch { return ""; }
}
const KLJUC = kljucBaze();
const zaglavlja = (): Record<string, string> => KLJUC.startsWith("sb_")
  ? { "apikey": KLJUC, "Content-Type": "application/json" }
  : { "apikey": KLJUC, "Authorization": "Bearer " + KLJUC, "Content-Type": "application/json" };

async function rest(put: string, opc: RequestInit = {}) {
  const r = await fetch(BAZA + "/rest/v1/" + put, { ...opc, headers: { ...zaglavlja(), ...(opc.headers ?? {}) } });
  const t = await r.text();
  if (!r.ok) throw new Error("baza " + r.status + ": " + t.slice(0, 200));
  return t ? JSON.parse(t) : null;
}

type Obavijest = { id: number; clan_id: string; naslov: string; tekst: string; url: string; oznaka: string; hitno: boolean; pokusaja: number };
type Pretplata = { id: number; clan_id: string; endpoint: string; p256dh: string; auth: string };
const enc = new TextEncoder();

Deno.serve(async (req) => {
  if (!TAJNA || req.headers.get("x-tajna") !== TAJNA) return new Response("Zabranjeno.", { status: 403 });
  // korak 69: jednom dnevno baza traži čišćenje starih fotografija zadužnica (ne treba VAPID)
  const tijelo = await req.json().catch(() => ({}));
  if (tijelo && tijelo.radnja === "ciscenje") {
    if (!KLJUC) return Response.json({ greska: "Nedostaje ključ baze." }, { status: 500 });
    try { return Response.json(await ocistiSlike({ BAZA, zaglavlja: zaglavlja(), fetch })); }
    catch (e) { return Response.json({ greska: String(e) }, { status: 500 }); }
  }
  if (!KLJUC || !VAPID_JAVNI || !VAPID_PRIVATNI) return Response.json({ greska: "Nedostaju tajne funkcije." }, { status: 500 });
  const red: Obavijest[] = await rest("rpc/uzmi_obavijesti", { method: "POST", body: "{}" }) ?? [];
  if (!red.length) return Response.json({ redova: 0, poslano: 0 });
  const clanovi = [...new Set(red.map((o) => o.clan_id))];
  const pretplate: Pretplata[] = await rest("obavijesti_pretplate?select=id,clan_id,endpoint,p256dh,auth&clan_id=in.(" + clanovi.join(",") + ")") ?? [];
  let poslano = 0;
  for (const o of red) {
    let ok = 0, prolazna = false;
    const greske: string[] = [];
    const poruka = enc.encode(JSON.stringify({ naslov: o.naslov, tekst: o.tekst, url: o.url, oznaka: o.oznaka }));
    for (const p of pretplate.filter((x) => x.clan_id === o.clan_id)) {
      try {
        const r = await fetch(p.endpoint, {
          method: "POST",
          headers: {
            "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", "TTL": "86400",
            "Urgency": o.hitno ? "high" : "normal", "Authorization": await vapid(p.endpoint, VAPID_JAVNI, VAPID_PRIVATNI, SUB),
          },
          body: await sifriraj(poruka, p.p256dh, p.auth),
        });
        if (r.status === 404 || r.status === 410) await rest("obavijesti_pretplate?id=eq." + p.id, { method: "DELETE" });
        else if (r.ok) ok++;
        else {
          if (r.status === 429 || r.status >= 500) prolazna = true;
          greske.push(r.status + " " + (await r.text()).slice(0, 120));
        }
      } catch (e) { prolazna = true; greske.push(String(e).slice(0, 120)); }
    }
    poslano += ok;
    const greska = greske.join(" | ").slice(0, 500);
    // Nijedan uređaj nije primio, a greška je privremena: baza je vraća u red za kasnije (najviše 5 pokušaja).
    if (ok === 0 && prolazna) await rest("rpc/vrati_u_red", { method: "POST", body: JSON.stringify({ p_id: o.id, p_greska: greska }) });
    else await rest("obavijesti_red?id=eq." + o.id, { method: "PATCH", body: JSON.stringify({ uredaja: ok, greska }) });
  }
  return Response.json({ redova: red.length, poslano });
});
