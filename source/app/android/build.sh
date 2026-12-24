#!/bin/sh
# Builds app/out/EnglishGym.apk with Ubuntu's Android tools (aapt, dalvik-exchange, zipalign, apksigner, libandroid-23-java). Run build-pwa.sh first.
# The signing key must stay the same for every version: Android refuses an update signed with another key. EG_KEYSTORE points to it, EG_KEYPASS is its password.
set -e
cd "$(dirname "$0")"; V=$(cat ../VERSION); : "${EG_KEYSTORE:?}" "${EG_KEYPASS:?}"
CODE=$(echo "$V" | awk -F. '{print $1*10000+$2*100+$3}'); JAR=/usr/lib/android-sdk/platforms/android-23/android.jar
T=$(mktemp -d); mkdir -p ../out "$T/res/mipmap-xxxhdpi" "$T/assets/app" "$T/cls"
cp -r res/. "$T/res/"; cp -r ../../pwa/dist/. "$T/assets/app/"; rm -f "$T/assets/app/sw.js" "$T/assets/app/manifest.json"
convert ../../pwa/dist/icon-maskable-512.png -resize 432x432 "$T/res/mipmap-xxxhdpi/ic_fg.png"
sed "s/android:versionCode=\"[0-9]*\"/android:versionCode=\"$CODE\"/;s/android:versionName=\"[^\"]*\"/android:versionName=\"$V\"/" AndroidManifest.xml > "$T/AndroidManifest.xml"
rmdir "$T"/res/* 2>/dev/null || true
mkdir -p "$T/gen"; aapt package -f -m -J "$T/gen" -M "$T/AndroidManifest.xml" -S "$T/res" -I $JAR
javac -nowarn -source 8 -target 8 -bootclasspath $JAR -encoding UTF-8 -d "$T/cls" $(find src "$T/gen" -name '*.java') 2>&1 | grep -v "warning\|JAVA_TOOL\|^Picked" || true
test -f "$T/cls/com/levi20003/englishgym/MainActivity.class"; test -f "$T/cls/com/levi20003/englishgym/Reminder.class"; test -f "$T/cls/com/levi20003/englishgym/Updater.class"
dalvik-exchange --dex --min-sdk-version=26 --output="$T/classes.dex" "$T/cls"
aapt package -f -M "$T/AndroidManifest.xml" -S "$T/res" -A "$T/assets" -I $JAR -0 woff2 -F "$T/a.apk"
(cd "$T" && aapt add a.apk classes.dex >/dev/null)
zipalign -f -p 4 "$T/a.apk" "$T/b.apk"
apksigner sign --ks "$EG_KEYSTORE" --ks-pass env:EG_KEYPASS --min-sdk-version 26 --out ../out/EnglishGym.apk "$T/b.apk"
rm -rf "$T" ../out/*.idsig; apksigner verify --verbose --min-sdk-version 26 ../out/EnglishGym.apk 2>&1 | head -8
