// Edge Function "clanovi": oružar sprema člana i postavlja mu lozinku (vidi clanovi.js).
// Objavljuje se s provjerom JWT-a (verify_jwt: true). SUPABASE_URL i servisni ključ Supabase daje sam.
import { Greska, obradi } from "./clanovi.js";

function servisniKljuc(): string {
  const k = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (k) return k;
  try {
    const j = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    return String(Object.values(j)[0] ?? "");
  } catch { return ""; }
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  try {
    const tijelo = await req.json().catch(() => ({}));
    const odg = await obradi({ metoda: req.method, zaglavlja: req.headers, tijelo },
      { BAZA: Deno.env.get("SUPABASE_URL") ?? "", KLJUC: servisniKljuc() });
    return Response.json(odg, { headers: CORS });
  } catch (e) {
    const status = e instanceof Greska ? e.status : 500;
    const poruka = e instanceof Greska ? e.message : "Spremanje nije uspjelo.";
    if (!(e instanceof Greska)) console.error(e);
    // izvor: aplikacija prepoznaje našu poruku i kad je status 502 (inače bi 502 shvatila kao prekid Supabasea)
    return Response.json({ message: poruka, izvor: "clanovi" }, { status, headers: CORS });
  }
});
