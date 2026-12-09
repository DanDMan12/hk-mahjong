#!/bin/sh
# usage: dev/shot.sh name "query" [width height]
SP="C:/Users/Danie/AppData/Local/Temp/claude/s/434177468264/scratchpad"; rm -rf "$SP/chrome-prof"
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --disable-gpu --hide-scrollbars --window-size=${3:-600},${4:-844} --force-device-scale-factor=1.5 --virtual-time-budget=5000 --user-data-dir="$SP/chrome-prof" --enable-logging=stderr --v=0 --screenshot="$SP/$1.png" "http://localhost:8080/dev/phone.html?$2" 2>&1 | grep -E "CONSOLE" | grep -viE "manifest|external_registry" | head -5
