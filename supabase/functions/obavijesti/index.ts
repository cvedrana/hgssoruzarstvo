// Obavijesti na mobitel (Web Push).
// Baza upisuje obavijest u red public.obavijesti_red i poziva ovu funkciju (pg_net) s tajnom u zaglavlju.
// Funkcija preuzme neposlane obavijesti, šifrira ih za svaki uređaj člana i pošalje push servisu
// (Apple, Google, Mozilla). Pretplate koje više ne vrijede briše.
// Tajne funkcije (Edge Function secrets): OBAVIJESTI_TAJNA, VAPID_JAVNI, VAPID_PRIVATNI.
// SUPABASE_URL i ključ za bazu Supabase daje sam.
import { sifriraj, vapid } from "./sifra.js";
import { ocistiSlike } from "./ciscenje.js";
import { posaljiRed } from "./slanje.js";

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

type Pretplata = { id: number; clan_id: string; endpoint: string; p256dh: string; auth: string };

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
  // slanje je u slanje.js (korak 72), da ga testovi mogu pokrenuti protiv lažnog push servisa
  const pripremi = async (poruka: Uint8Array, p: Pretplata, hitno: boolean) => ({
    zaglavlja: {
      "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", "TTL": "86400",
      "Urgency": hitno ? "high" : "normal", "Authorization": await vapid(p.endpoint, VAPID_JAVNI, VAPID_PRIVATNI, SUB),
    },
    tijelo: await sifriraj(poruka, p.p256dh, p.auth),
  });
  return Response.json(await posaljiRed({ rest, fetch, pripremi }));
});
