#!/bin/bash
# usage: measure.sh <label> <seconds>
ADB="$LOCALAPPDATA/Android/Sdk/platform-tools/adb.exe"; PKG=com.nozvi.mirror
OUT="C:/Users/kn260/AppData/Local/Temp/claude/s/298354871348/scratchpad/perf"; mkdir -p "$OUT"
"$ADB" shell dumpsys gfxinfo $PKG reset >/dev/null
sleep "$2"
{
echo "== $1 ($2 s) =="
"$ADB" shell dumpsys gfxinfo $PKG | grep -E 'Total frames|Janky frames|percentile|Number (Missed|Slow|Frame deadline)|GPU [0-9]+th'
"$ADB" shell dumpsys meminfo $PKG | grep -E 'TOTAL PSS|Graphics:|GL mtrack|EGL mtrack|Native Heap:' | head -6
"$ADB" shell dumpsys battery | grep -E 'temperature'
"$ADB" shell cat /sys/class/thermal/thermal_zone0/temp 2>/dev/null | sed 's/^/cpu_zone0 /'
"$ADB" shell top -b -n 1 -o %CPU,RES,ARGS | grep -iE 'nozvi|sandboxed|webview' | head -4
} | tee "$OUT/$1.txt"
