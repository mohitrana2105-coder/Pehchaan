#!/bin/sh
# Run before every push: gives the app a new version so open apps refresh themselves.
V=$(date -u +%Y.%m.%d-%H%M)
sed -i "s/const APP_VERSION='[^']*'/const APP_VERSION='$V'/" index.html
printf '{"v":"%s"}\n' "$V" > version.json
echo "Version $V"
sed -i "s|<script src=\"pt.js?v=[^\"]*\"|<script src=\"pt.js?v=$V\"|" index.html
