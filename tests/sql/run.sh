#!/usr/bin/env bash
# Runs the Supabase migrations + seed + security checks on a throwaway local PostgreSQL 16.
# Not Supabase: the auth schema is stubbed (tests/sql/supabase-stub.sql). Usage: npm run test:sql
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PGBIN="${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
if [ -z "$PGBIN" ] || [ ! -x "$PGBIN/initdb" ]; then echo "PostgreSQL not found; skipping SQL checks"; exit 0; fi
WORK="$(mktemp -d)"
RUNAS=()
if [ "$(id -u)" = "0" ]; then chown postgres "$WORK"; RUNAS=(runuser -u postgres --); fi
cleanup() { "${RUNAS[@]}" "$PGBIN/pg_ctl" -D "$WORK/data" stop -m immediate >/dev/null 2>&1 || true; rm -rf "$WORK"; }
trap cleanup EXIT
"${RUNAS[@]}" "$PGBIN/initdb" -D "$WORK/data" -A trust -U postgres >/dev/null
"${RUNAS[@]}" "$PGBIN/pg_ctl" -D "$WORK/data" -o "-k $WORK -p 54329 -c listen_addresses=''" -l "$WORK/log" start -w >/dev/null
PSQL=("${RUNAS[@]}" "$PGBIN/psql" -h "$WORK" -p 54329 -U postgres -v ON_ERROR_STOP=1 -q -At)
"${PSQL[@]}" -d postgres -c 'create database unify_test' >/dev/null
cat "$ROOT/tests/sql/supabase-stub.sql" "$ROOT"/supabase/migrations/*.sql "$ROOT/supabase/seed.sql" > "$WORK/all.sql"
cp "$ROOT/tests/sql/rls-and-rpc-checks.sql" "$WORK/checks.sql"
chmod a+r "$WORK"/*.sql
"${PSQL[@]}" -d unify_test -f "$WORK/all.sql"
"${PSQL[@]}" -d unify_test -f "$WORK/checks.sql" 2>&1 | sed -e "s/^psql:[^ ]* NOTICE:  /  /" -e "/^$/d" -e "/^\"/d"
