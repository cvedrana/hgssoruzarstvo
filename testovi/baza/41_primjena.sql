-- Zapis primjene sheme (korak 67): svaka primjena upisuje verziju i vrijeme.
select t.ok((select count(*) >= 2 from privatno.primjene
  where verzija = (select (vrijednost #>> '{}')::int from public.postavke where kljuc = 'verzija_sheme')), 'svaka primjena sheme je zapisana (pokrenuta je dvaput)');
