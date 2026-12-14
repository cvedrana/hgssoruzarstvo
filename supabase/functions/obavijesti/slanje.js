// Slanje reda obavijesti (korak 72: izdvojeno iz index.ts, da se može testirati protiv lažnog push servisa).
// Za svaku preuzetu obavijest šalje na sve uređaje člana. Pretplata koju servis više ne poznaje (404, 410) briše se.
// Kad nijedan uređaj nije primio, a greška je privremena (429, 5xx, nema veze), baza obavijest vraća u red.
// rest(put, opc) zove bazu, fetch šalje push servisu, a pripremi(poruka, pretplata, hitno) daje zaglavlja i šifrirano tijelo.
export async function posaljiRed({ rest, fetch, pripremi }) {
  const red = (await rest('rpc/uzmi_obavijesti', { method: 'POST', body: '{}' })) ?? [];
  if (!red.length) return { redova: 0, poslano: 0 };
  const clanovi = [...new Set(red.map((o) => o.clan_id))];
  const pretplate = (await rest('obavijesti_pretplate?select=id,clan_id,endpoint,p256dh,auth&clan_id=in.(' + clanovi.join(',') + ')')) ?? [];
  const enc = new TextEncoder();
  let poslano = 0;
  for (const o of red) {
    let ok = 0, prolazna = false;
    const greske = [];
    const poruka = enc.encode(JSON.stringify({ naslov: o.naslov, tekst: o.tekst, url: o.url, oznaka: o.oznaka }));
    for (const p of pretplate.filter((x) => x.clan_id === o.clan_id)) {
      try {
        const { zaglavlja, tijelo } = await pripremi(poruka, p, o.hitno);
        // push servis koji ne odgovara ne smije potrošiti vrijeme funkcije svima iza njega
        const r = await fetch(p.endpoint, { method: 'POST', headers: zaglavlja, body: tijelo, signal: AbortSignal.timeout(15000) });
        if (r.status === 404 || r.status === 410) await rest('obavijesti_pretplate?id=eq.' + p.id, { method: 'DELETE' });
        else if (r.ok) ok++;
        else {
          if (r.status === 429 || r.status >= 500) prolazna = true;
          greske.push(r.status + ' ' + (await r.text()).slice(0, 120));
        }
      } catch (e) { prolazna = true; greske.push(String(e).slice(0, 120)); }
    }
    poslano += ok;
    const greska = greske.join(' | ').slice(0, 500);
    // nijedan uređaj nije primio, a greška je privremena: baza je vraća u red za kasnije (najviše 5 pokušaja)
    if (ok === 0 && prolazna) await rest('rpc/vrati_u_red', { method: 'POST', body: JSON.stringify({ p_id: o.id, p_greska: greska }) });
    else await rest('obavijesti_red?id=eq.' + o.id, { method: 'PATCH', body: JSON.stringify({ uredaja: ok, greska }) });
  }
  return { redova: red.length, poslano };
}
