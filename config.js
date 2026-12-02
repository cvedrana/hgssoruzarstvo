// Postavke veze na bazu. Oba podatka su javna po namjeni: pristup podacima
// brani sama baza (pravila u supabase/schema.sql), ne ovaj ključ.
// Vrijednosti su u Supabaseu pod Project Settings, API.
window.ORUZARNA = {
  SUPABASE_URL: "",   // npr. "https://abcdefghijkl.supabase.co"
  SUPABASE_KEY: ""    // "Publishable key" (sb_publishable_...) ili stariji "anon public" ključ
};
