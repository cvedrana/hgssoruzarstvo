#!/usr/bin/env bash
# Vraća kopiju baze (supabase/kopija.sh) u NOVI Supabase projekt: sve ili ništa.
#
#   supabase/obnova.sh "postgresql://postgres.<ref>:<lozinka>@<host>:5432/postgres" ~/Downloads/GGGG-MM-DD.sql.gz
#   KOPIJA_KLJUC=~/privatni-kljuc.txt supabase/obnova.sh … ~/Downloads/GGGG-MM-DD.sql.gz.age   (šifrirana kopija)
#
# Prije: novi projekt bez ijednog računa (Authentication, Users je prazan). Kopiju drži IZVAN mape ovog repozitorija:
# repozitorij je javan, a kopija ima osobne podatke. Treba psql 17.6, 16.10 ili 15.14 ili noviji (kopija sadrži
# \restrict) i ovaj repozitorij s cijelom poviješću (git).
# Redom:
#   1. shema one verzije iz koje je kopija (iz povijesti repozitorija), jer novija pravila možda ne primaju stare podatke;
#   2. prazni se ono što je shema upisala (zone, kategorije, postavke, dnevnik…), a kopija se učita u jednoj transakciji,
#      s isključenim okidačima, jer kopija ima i stare statuse;
#   3. sadašnja shema, kao nadogradnja: ispravlja stare podatke i dodaje novo.
# Kad ne uspije 1. ili 2., u bazi nema podataka iz kopije i obnova se može ponoviti u novom projektu.
# Poslije: POSTAVLJANJE.md (tajne, Edge Functions, config.js) i README repozitorija s kopijama.
set -euo pipefail
UPOTREBA="Upotreba: supabase/obnova.sh <adresa nove baze> <kopija.sql.gz>"
KORIJEN="$(cd "$(dirname "$0")/.." && pwd -P)"
BAZA="${1:?$UPOTREBA}"; [ -n "${2:-}" ] || { echo "$UPOTREBA" >&2; exit 1; }
[ -f "$2" ] || { echo "Nema kopije $2." >&2; exit 1; }
KOPIJA="$(cd "$(dirname "$2")" && pwd -P)/$(basename "$2")"
case "$(tr '[:upper:]' '[:lower:]' <<<"$KOPIJA")" in "$(tr '[:upper:]' '[:lower:]' <<<"$KORIJEN")"/*)
  echo "Kopija je u mapi repozitorija ($KOPIJA). Premjesti je izvan nje: repozitorij je javan, a kopija ima osobne podatke." >&2; exit 1;;
esac
cd "$KORIJEN"
PSQL=(psql -X -q -v ON_ERROR_STOP=1 "$BAZA")
RADNA="$(mktemp -d)"; trap 'rm -rf "${RADNA:?}"' EXIT
# testovi rade na običnom PostgreSQL-u, bez pg_net i pg_cron
shema() { if [ "${OBNOVA_BEZ_PROSIRENJA:-}" = 1 ]; then sed -E '/^create extension if not exists (pg_net|pg_cron)/d'; else cat; fi; }
verzija() { grep -o "'verzija_sheme', '[0-9]*'" | grep -o '[0-9][0-9]*' | head -1; }

# šifrirana kopija (korak 44): privatni ključ age iz KOPIJA_KLJUC; dešifrirana kopija je samo u privremenoj mapi
case "$(tr '[:upper:]' '[:lower:]' <<<"$KOPIJA")" in *.age)
  [ -n "${KOPIJA_KLJUC:-}" ] && [ -f "$KOPIJA_KLJUC" ] || { echo "Kopija je šifrirana. Postavi KOPIJA_KLJUC na datoteku s privatnim ključem." >&2; exit 1; }
  command -v age >/dev/null || { echo "Za šifriranu kopiju treba alat age." >&2; exit 1; }
  age -d -i "$KOPIJA_KLJUC" -o "$RADNA/kopija.sql.gz" "$KOPIJA" || { echo "Kopija se ne može dešifrirati tim ključem." >&2; exit 1; }
  KOPIJA="$RADNA/kopija.sql.gz";;
esac
gzip -t "$KOPIJA" || { echo "Kopija $KOPIJA nije ispravna gzip datoteka." >&2; exit 1; }
V=$(gzip -dc "$KOPIJA" | sed -n 2p | grep -o '[0-9][0-9]*' | head -1 || true)
R=$(verzija < supabase/schema.sql)
[ -n "$V" ] || { echo "U drugom retku kopije nema verzije sheme." >&2; exit 1; }
if [ "$V" -gt "$R" ]; then
  echo "Kopija je iz novije verzije baze ($V) od ovog repozitorija ($R). Povuci zadnji main (git pull) i pokreni ponovno." >&2; exit 1
fi
shema < supabase/schema.sql > "$RADNA/sada.sql"
if [ "$V" = "$R" ]; then
  cp "$RADNA/sada.sql" "$RADNA/kopijina.sql"; odakle="ova verzija"
else
  C=""
  for c in $(git log --format=%H -- supabase/schema.sql); do
    if git show "$c:supabase/schema.sql" | grep -q "'verzija_sheme', '$V'"; then C=$c; break; fi
  done
  [ -n "$C" ] || { echo "Verzije sheme $V nema u povijesti repozitorija. Treba cijela povijest: git fetch --unshallow." >&2; exit 1; }
  git show "$C:supabase/schema.sql" | shema > "$RADNA/kopijina.sql"; odakle="iz ${C:0:7}, pa nadogradnja na $R"
fi

racuni=$("${PSQL[@]}" -tAc "select count(*) from auth.users")
oprema=0
if [ "$("${PSQL[@]}" -tAc "select to_regclass('public.oprema') is not null")" = t ]; then oprema=$("${PSQL[@]}" -tAc "select count(*) from public.oprema"); fi
if [ "$racuni" != 0 ] || [ "$oprema" != 0 ]; then
  echo "Baza nije prazna ($racuni računa, $oprema komada opreme). Kopija se vraća samo u novi projekt." >&2; exit 1
fi
echo "Kopija: $(gzip -dc "$KOPIJA" | head -1 | sed 's/^-- //') Shema $V ($odakle)."

"${PSQL[@]}" -f "$RADNA/kopijina.sql" >/dev/null
{ cat <<'SQL'
do $$ declare t text; begin
  select string_agg(format('%I.%I', n.nspname, c.relname), ', ') into t
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where c.relkind in ('r', 'p') and n.nspname in ('public', 'privatno') and (n.nspname, c.relname) <> ('privatno', 'tajne');
  execute 'truncate ' || t || ' restart identity cascade';
end $$;
set session_replication_role = replica;
SQL
  gzip -dc "$KOPIJA"; } | "${PSQL[@]}" --single-transaction -f - >/dev/null
"${PSQL[@]}" -f "$RADNA/sada.sql" >/dev/null
echo "Vraćeno: $("${PSQL[@]}" -tAc "select (select count(*) from auth.users) || ' računa, ' || (select count(*) from public.clanovi) || ' članova, ' || (select count(*) from public.oprema) || ' komada opreme, ' || (select count(*) from public.zaduzenja) || ' zaduženja'")."
