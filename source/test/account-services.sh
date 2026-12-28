#!/bin/sh
# Starts a throwaway local copy of the account service for test/account.smoke.js. Needs Docker and psql.
set -e
cd "$(dirname "$0")/.."; J=test-secret-that-is-at-least-32-characters-long; export PGPASSWORD=pw
docker rm -f egdb egauth egrest egmail >/dev/null 2>&1 || true
docker run -d --name egdb --network host -e POSTGRES_PASSWORD=pw postgres:17-alpine -c port=54329 >/dev/null
docker run -d --name egmail --network host axllent/mailpit >/dev/null
sleep 5
Q="psql -q -h 127.0.0.1 -p 54329 -U postgres"
$Q <<S
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create role authenticator login password 'pw' noinherit; grant anon,authenticated,service_role to authenticator;
create role supabase_auth_admin login password 'pw' createrole superuser; create schema auth authorization supabase_auth_admin; alter role supabase_auth_admin set search_path=auth;
grant usage on schema public to anon,authenticated;
S
docker run -d --name egauth --network host -e "GOTRUE_DB_DRIVER=postgres" -e "GOTRUE_JWT_AUD=authenticated" -e "GOTRUE_SMTP_MAX_FREQUENCY=1s" -e "GOTRUE_EXTERNAL_GOOGLE_REDIRECT_URI=http://127.0.0.1:54321/auth/v1/callback" -e "GOTRUE_SMTP_HOST=127.0.0.1" -e "GOTRUE_RATE_LIMIT_EMAIL_SENT=1000" -e "GOTRUE_MAILER_URLPATHS_CONFIRMATION=/verify" -e "GOTRUE_API_HOST=127.0.0.1" -e "GOTRUE_SITE_URL=http://127.0.0.1:47831/" -e "GOTRUE_EXTERNAL_KEYCLOAK_CLIENT_ID=k" -e "GOTRUE_API_PORT=9999" -e "GOTRUE_URI_ALLOW_LIST=http://127.0.0.1:47831/auth/callback,englishgym://auth/callback,http://127.0.0.1:8799/**" -e "GOTRUE_EXTERNAL_GOOGLE_ENABLED=true" -e "GOTRUE_EXTERNAL_KEYCLOAK_REDIRECT_URI=http://127.0.0.1:54321/auth/v1/callback" -e "GOTRUE_EXTERNAL_KEYCLOAK_URL=http://127.0.0.1:8798" -e "GOTRUE_EXTERNAL_EMAIL_ENABLED=true" -e "GOTRUE_EXTERNAL_GOOGLE_CLIENT_ID=test-client" -e "DATABASE_URL=postgres://supabase_auth_admin:pw@127.0.0.1:54329/postgres" -e "GOTRUE_JWT_EXP=3600" -e "GOTRUE_SMTP_PORT=1025" -e "GOTRUE_SMTP_ADMIN_EMAIL=a@example.com" -e "GOTRUE_EXTERNAL_KEYCLOAK_ENABLED=true" -e "GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated" -e "GOTRUE_MAILER_AUTOCONFIRM=false" -e "GOTRUE_PASSWORD_MIN_LENGTH=8" -e "API_EXTERNAL_URL=http://127.0.0.1:54321/auth/v1" -e "GOTRUE_MAILER_URLPATHS_RECOVERY=/verify" -e "GOTRUE_EXTERNAL_GOOGLE_SECRET=x" -e "GOTRUE_EXTERNAL_KEYCLOAK_SECRET=x" -e "GOTRUE_DB_MIGRATIONS_PATH=/usr/local/etc/auth/migrations" -e GOTRUE_JWT_SECRET=$J supabase/gotrue:v2.180.0 >/dev/null
sleep 8
$Q <<'S'
create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claims',true)::json->>'sub','')::uuid $$;
grant usage on schema auth to authenticated,anon;
S
$Q -f app/supabase-setup.sql
docker run -d --name egrest --network host -e PGRST_DB_URI="postgres://authenticator:pw@127.0.0.1:54329/postgres" -e PGRST_DB_SCHEMAS=public -e PGRST_DB_ANON_ROLE=anon -e PGRST_JWT_SECRET=$J -e PGRST_SERVER_PORT=3999 postgrest/postgrest:v13.0.7 >/dev/null
sleep 3; echo ready
