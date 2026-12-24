#!/bin/sh
# Builds the app and runs every test that needs no outside service. Pictures and logs go to test/out.
# Needs Node with Playwright (npm install -g playwright, npx playwright install chromium) and Python 3. JOBS=1 for a slow computer.
cd "$(dirname "$0")/.."
: "${NODE_PATH:=$(npm root -g)}"; export NODE_PATH
O=test/out; mkdir -p $O; rm -f $O/*.log
sh build-pwa.sh || exit 1
one='n=$(echo "$1" | sed "s/[ .]/-/g"); d=${1#* }; [ "$d" = "$1" ] && d=0; if EG_DAY=$d node test/${1%% *}.js test/out > "test/out/$n.log" 2>&1; then echo "pass  $1"; else echo "FAIL  $1"; sed "s/^/      /" "test/out/$n.log" | grep -A4 "FAIL\|rror" | head -40; exit 1; fi'
# The Hungarian walk runs on two days, because some screens depend on the date.
printf '%s\n' "hungarian.smoke" "hungarian.smoke 1" "smoke" "release2.smoke" "evidence.smoke" "look.smoke" "plan.smoke" "sync.smoke" "update.smoke" "pwa.smoke" "sw.smoke" "logic.test" "i18n.test" |
  xargs -P "${JOBS:-3}" -I{} sh -c "$one" _ {}
