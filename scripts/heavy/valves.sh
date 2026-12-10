#!/bin/bash
# valves.sh — the heavy-work valves (Talal 5 Dec and 10 Dec 2026). Run before every build, capture, simulator launch or
# Playwright run, and before each scene of a capture loop. Exit 0 = go; exit 3 = stop heavy work now (the reason is printed).
#   swap used > 6.8 GB            → stop
#   CPU_Speed_Limit < 100         → stop (heat)
#   free disk on the Data volume < 20 GB → stop (Talal 10 Dec 2026, after the disk filled)
# VALVE_ONLY=disk checks the disk alone (for loops that already pause on heat).
# MIN_FREE_GB may raise the disk floor, never lower it.
set -u
min=${MIN_FREE_GB:-20}; [ "$min" -lt 20 ] && min=20
free_kb=$(df -k /System/Volumes/Data | awk 'NR==2{print $4}')
free_gb=$(( free_kb / 1024 / 1024 ))
swap_mb=$(sysctl -n vm.swapusage | awk '{for(i=1;i<=NF;i++) if($i=="used"){v=$(i+2); gsub("M","",v); print int(v)}}')
speed=$(pmset -g therm | awk '/CPU_Speed_Limit/{print $3}'); speed=${speed:-100}
msg="free=${free_gb}G swap=${swap_mb}M speed=${speed}"
if [ "$free_gb" -lt "$min" ]; then echo "VALVE STOP disk: $msg (floor ${min}G)"; exit 3; fi
[ "${VALVE_ONLY:-}" = disk ] && { echo "VALVES OK (disk) $msg"; exit 0; }
if [ "${swap_mb:-0}" -gt 6963 ]; then echo "VALVE STOP swap: $msg"; exit 3; fi
if [ "$speed" -lt 100 ]; then echo "VALVE STOP heat: $msg"; exit 3; fi
echo "VALVES OK $msg"
