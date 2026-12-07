// Postavke veze na bazu. Oba podatka su javna po namjeni: pristup podacima
// brani sama baza (pravila u supabase/schema.sql), ne ovaj ključ.
// Vrijednosti su u Supabaseu pod Project Settings, API.
window.ORUZARNA = {
  SUPABASE_URL: "https://txiwvxniwqrsmynieixt.supabase.co",   // npr. "https://abcdefghijkl.supabase.co"
  SUPABASE_KEY: "sb_publishable_gMu_Brk-eiOZp2s6T2wFEA__nYydNyC",   // "Publishable key" (sb_publishable_...) ili stariji "anon public" ključ
  // Javni VAPID ključ za obavijesti na mobitel. Par mu je privatni ključ u tajnama Edge Functiona "obavijesti".
  VAPID_JAVNI: "BCkNseFqdPjysAdIeJANSTTRzkVYMuOIRM3Wl8sonyMrzO8vVGoG-UTlb3_VkRaX2Pe2muQ7frFE9N6vFEwuW-Q"
};
