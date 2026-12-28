#!/bin/sh
# Builds EnglishGym.exe and EnglishGym-Setup.exe into app/out. Needs Go, ImageMagick and NSIS. Run build-pwa.sh first.
set -e
cd "$(dirname "$0")"; V=$(cat ../VERSION); mkdir -p ../out
rm -rf dist; cp -r ../../pwa/dist dist; rm -f dist/sw.js dist/manifest.json
convert ../../pwa/dist/icon-512.png -define icon:auto-resize=256,64,48,32,16 icon.ico
cat > winres.json <<J
{"RT_GROUP_ICON":{"#1":{"0000":"icon.ico"}},
"RT_MANIFEST":{"#1":{"0409":{"identity":{"name":"EnglishGym","version":"$V.0"},"description":"English Gym","minimum-os":"win10","execution-level":"as invoker","dpi-awareness":"per monitor v2","use-common-controls-v6":true}}},
"RT_VERSION":{"#1":{"0000":{"fixed":{"file_version":"$V.0","product_version":"$V.0"},"info":{"0409":{"FileDescription":"English Gym","ProductName":"English Gym","FileVersion":"$V","ProductVersion":"$V","OriginalFilename":"EnglishGym.exe"}}}}}}
J
go run github.com/tc-hib/go-winres@v0.3.3 make --in winres.json --arch amd64 --out rsrc
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go vet . && GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags "-s -w -H windowsgui -X main.version=$V" -o EnglishGym.exe .
makensis -V2 -DVERSION=$V installer.nsi
mv EnglishGym.exe EnglishGym-Setup.exe ../out/; rm -rf dist winres.json rsrc*.syso icon.ico
