#!/bin/sh
SP="C:/Users/Danie/AppData/Local/Temp/claude/s/434177468264/scratchpad"; rm -rf "$SP/chrome-prof"
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --disable-gpu --window-size=820,860 --virtual-time-budget=300000 --user-data-dir="$SP/chrome-prof" --dump-dom http://localhost:8080/dev/selftest.html 2>/dev/null | grep -oE "(PASS|FAIL|ERROR)[^<]*|DONE" | sort | uniq -c
