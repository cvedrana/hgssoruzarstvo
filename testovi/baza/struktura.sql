-- Struktura baze za usporedbu nadograđene i nove instalacije (testovi/baza.sh, korak 67): stupci, ograničenja,
-- indeksi, funkcije (s otiskom tijela), pravila pristupa, okidači i pogledi.
select 'stupac ' || table_schema || '.' || table_name || '.' || column_name || ' ' || data_type || ' null=' || is_nullable || ' def=' || coalesce(column_default, '')
  from information_schema.columns where table_schema in ('public', 'privatno')
union all select 'ogranicenje ' || n.nspname || '.' || c.relname || '.' || k.conname || ' ' || pg_get_constraintdef(k.oid)
  from pg_constraint k join pg_class c on c.oid = k.conrelid join pg_namespace n on n.oid = c.relnamespace where n.nspname in ('public', 'privatno')
union all select 'indeks ' || schemaname || '.' || indexname || ' ' || indexdef from pg_indexes where schemaname in ('public', 'privatno')
union all select 'funkcija ' || p.oid::regprocedure::text || ' ' || md5(p.prosrc) || ' definer=' || p.prosecdef
    || ' vraca=' || pg_get_function_result(p.oid) || ' ' || p.provolatile::text || ' ' || coalesce(array_to_string(p.proconfig, ','), '')
    || ' prava=' || coalesce(array_to_string(p.proacl, ','), '')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'privatno')
union all select 'pravilo ' || schemaname || '.' || tablename || '.' || policyname || ' ' || cmd || ' ' || permissive || ' ' || array_to_string(roles, ',')
    || ' ' || coalesce(qual, '') || ' / ' || coalesce(with_check, '')
  from pg_policies where schemaname in ('public', 'privatno', 'storage')
union all select 'okidac ' || c.relname || '.' || t.tgname || ' ' || pg_get_triggerdef(t.oid)
  from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace where not t.tgisinternal and n.nspname in ('public', 'privatno')
-- pogledi: samo stupci (gore, iz information_schema.columns). Definicija ovisi o redoslijedu stupaca tablice (o.*),
-- koji je u staroj bazi drukčiji jer su stupci dodavani naknadno; pogledi se ionako stvaraju iznova pri svakom pokretanju.
union all select 'pogled ' || schemaname || '.' || viewname from pg_views where schemaname in ('public', 'privatno')
union all select 'tablica ' || n.nspname || '.' || c.relname || ' rls=' || c.relrowsecurity || ' prava=' || coalesce(array_to_string(c.relacl, ','), '')
  from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname in ('public', 'privatno') and c.relkind in ('r', 'v', 'S')
order by 1;
