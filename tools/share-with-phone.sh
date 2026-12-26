#!/usr/bin/env bash
# Lets a phone on the same Wi-Fi download the app. Press Ctrl+C to stop.
# Only the "share" folder can be seen, and it holds only the app file.
cd "$(dirname "$0")/../share" || { echo "The app file is not built yet."; exit 1; }
port=8083
ip=$(ip -4 route get 192.0.2.1 2>/dev/null | sed -n 's/.* src \([0-9.]*\).*/\1/p')
echo "On your phone, open Chrome and go to:"
echo "  http://${ip:-YOUR-COMPUTER-IP}:$port/30-days.apk"
exec python3 -m http.server "$port" --bind 0.0.0.0
