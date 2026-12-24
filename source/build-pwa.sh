#!/bin/sh
# Builds the standalone app into pwa/dist from the same source as the Claude version. Both installable apps (app/windows, app/android) and the web app use it.
set -e
cd "$(dirname "$0")"
sh build.sh
D=pwa/dist; mkdir -p $D
VER=$(date +%Y%m%d%H%M)
{
  echo '<!doctype html><html lang="hu"><head><meta charset="utf-8">'
  echo '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
  echo '<meta name="theme-color" content="#f9f1e8"><link rel="manifest" href="manifest.json">'
  echo '<link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-192.png">'
  echo '<script>'; cat app/head.js; echo '</script>'
  echo '<style>*,*::before,*::after{box-sizing:border-box}html,body{margin:0}body{background:var(--bg,#f9f1e8)}'
  for f in "bricolage-grotesque:Bricolage Grotesque:200 800" "inter:Inter:100 900" "jetbrains-mono:JetBrains Mono:100 800"; do
    n=${f%%:*}; r=${f#*:}; fam=${r%%:*}; w=${r#*:}
    echo "@font-face{font-family:\"$fam\";font-weight:$w;font-display:swap;src:url(fonts/$n-latin-ext-wght-normal.woff2) format('woff2');unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+1E00-1E9F,U+20A0-20AB,U+2C60-2C7F}"
    echo "@font-face{font-family:\"$fam\";font-weight:$w;font-display:swap;src:url(fonts/$n-latin-wght-normal.woff2) format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212}"
  done
  echo '</style>'
  sed -n '1,/^<script>$/p' english-gym.html | sed '$d' | grep -v 'fonts.googleapis.com' | sed "s#<title>.*</title>#<title>English Gym</title>#"
  echo '<style>'; cat app/app.css; echo '</style>'
  echo '<script>'; cat pwa/platform.js; echo '</script>'
  sed -n '/^<script>$/,$p' english-gym.html
  echo '<script src="account-lib.js"></script>'
  echo "<script>window.EG_CONFIG=$(cat app/config.json);</script>"
  echo '<script>'; cat app/account.js; echo '</script>'
  echo "<script>window.EG_VERSION=\"$(cat app/VERSION)\";</script>"
  echo '<script>'; cat app/update.js; echo '</script>'
  echo '</body></html>'
} > $D/index.html
mkdir -p $D/fonts; cp app/fonts/*.woff2 $D/fonts/
# the sign-in library is only shipped once an account service is configured
if grep -q '"supabaseUrl":"https\?://' app/config.json; then cp app/supabase.min.js $D/account-lib.js; else echo '/* no account service configured */' > $D/account-lib.js; fi
FONTS=$(cd $D && ls fonts/*.woff2 | sed 's/.*/"&"/' | paste -sd,)
sed "s/__VERSION__/$VER/;s#__FONTS__#$FONTS#" pwa/sw.js > $D/sw.js
cp pwa/manifest.json app/update-source.json pwa/icons/*.png $D/
