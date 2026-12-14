// Čišćenje fotografija zadužnica (korak 69): baza daje popis (slike_za_brisanje: 6 mjeseci nakon zatvaranja zadužnice),
// a ovdje se datoteke brišu preko Storage API-ja i potom zapisi. Baza datoteke u spremištu ne smije brisati izravno.
// Ista logika radi u Edge Functionu (Deno) i u testovima (Node): fetch, adresa baze i servisni ključ dolaze izvana.
export async function ocistiSlike({ BAZA, zaglavlja, fetch }) {
  const zah = async (put, opc = {}) => {
    const r = await fetch(BAZA + put, { ...opc, headers: { ...zaglavlja, ...(opc.headers ?? {}) } });
    const t = await r.text();
    if (!r.ok) throw new Error('čišćenje ' + r.status + ': ' + t.slice(0, 200));
    return t ? JSON.parse(t) : null;
  };
  const popis = (await zah('/rest/v1/rpc/slike_za_brisanje', { method: 'POST', body: '{}' })) ?? [];
  if (!popis.length) return { obrisano: 0 };
  // prvo datoteke: ako to ne uspije, zapisi ostaju i sutra se pokušava ponovno
  await zah('/storage/v1/object/zaduznice', { method: 'DELETE', body: JSON.stringify({ prefixes: popis.map((x) => x.put) }) });
  await zah('/rest/v1/zaduznice_slike?id=in.(' + popis.map((x) => Number(x.id)).join(',') + ')', { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
  return { obrisano: popis.length };
}
