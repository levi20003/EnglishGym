# Testing the apps
`sh build-pwa.sh`, then `NODE_PATH=$(npm root -g) node test/account.smoke.js`. It needs Postgres (54329), Supabase Auth (9999), PostgREST (3999) and Mailpit (1025/8025) running locally with `app/supabase-setup.sql` applied. `sh test/account-services.sh` starts them with Docker.
