#!/bin/bash
# valves.sh — the heavy-work valves (Talal 5 Dec, 10 Dec and 11 Dec 2026). Run before every build, capture, simulator
# launch or Playwright run, and before each scene of a capture loop. Exit 0 = go; exit 3 = stop heavy work now (the
# reason is printed).
#   swap used > 6.8 GB            → stop
#   CPU_Speed_Limit < 100         → stop (heat)
#   free disk on the Data volume < 20 GB → never stops (Talal 11 Dec 20:39: «ما ابغا هذا المشروع او اي مشروع اشتغل
#     عليه يتوقف او ينبهني بسبب مساحة التخزين»): run ~/Smart-Storage/bin/ssm autoclean (the «يعود وحده» category only),
#     then autoclean --deep if still < 40 GB, and go on. Only if still < 10 GB after cleaning: wait 10 min and re-check in
#     a silent loop, each round logged in ~/Smart-Storage/LOG.md, and one line per episode for the coordinator in
#     relay/w1/DECISIONS-PENDING.md. Nothing is shown or sent to Talal.
# VALVE_ONLY=disk checks the disk alone (for loops that already pause on heat).
# MIN_FREE_GB may raise the cleaning floor, never lower it.
set -u
min=${MIN_FREE_GB:-20}; [ "$min" -lt 20 ] && min=20
SSM="$HOME/Smart-Storage/bin/ssm"
SSM_LOG="$HOME/Smart-Storage/LOG.md"
EPISODE="$HOME/Smart-Storage/logs/valve-low-disk.episode"
PENDING=/Users/talal/i-muslim/relay/w1/DECISIONS-PENDING.md
free_now() { echo $(( $(df -k /System/Volumes/Data | awk 'NR==2{print $4}') / 1024 / 1024 )); }
clean() { [ -x "$SSM" ] && "$SSM" autoclean "$@" --trigger valves.sh --quiet-if-empty >/dev/null 2>&1; return 0; }
free_gb=$(free_now)
if [ "$free_gb" -lt "$min" ]; then
  clean
  free_gb=$(free_now)
  [ "$free_gb" -lt 40 ] && { clean --deep; free_gb=$(free_now); }
  while [ "$free_gb" -lt 10 ]; do
    echo "- $(date '+%Y-%m-%d %H:%M') — valves.sh: free ${free_gb}G after autoclean (< 10G); heavy job waits 10 min and re-checks" >> "$SSM_LOG"
    if [ ! -f "$EPISODE" ]; then
      mkdir -p "$(dirname "$EPISODE")"; date '+%Y-%m-%d %H:%M' > "$EPISODE"
      echo "- **مساحة (valves.sh، $(date '+%Y-%m-%d %H:%M')) — للمنسّق:** الحر ${free_gb} غ بعد \`ssm autoclean --deep\` (أقل من 10 غ). العمل الثقيل ينتظر في حلقة صامتة كل 10 دقائق، وكل جولة في \`~/Smart-Storage/LOG.md\`. يحتاج قرار حذف أو أرشفة خارج «يعود وحده». لا رسالة لطلال." >> "$PENDING"
    fi
    sleep 600
    clean --deep
    free_gb=$(free_now)
  done
fi
[ -f "$EPISODE" ] && [ "$free_gb" -ge 10 ] && { echo "- $(date '+%Y-%m-%d %H:%M') — valves.sh: free ${free_gb}G again; the low-disk episode ended" >> "$SSM_LOG"; rm -f "$EPISODE"; }
swap_mb=$(sysctl -n vm.swapusage | awk '{for(i=1;i<=NF;i++) if($i=="used"){v=$(i+2); gsub("M","",v); print int(v)}}')
speed=$(pmset -g therm | awk '/CPU_Speed_Limit/{print $3}'); speed=${speed:-100}
msg="free=${free_gb}G swap=${swap_mb}M speed=${speed}"
[ "${VALVE_ONLY:-}" = disk ] && { echo "VALVES OK (disk) $msg"; exit 0; }
if [ "${swap_mb:-0}" -gt 6963 ]; then echo "VALVE STOP swap: $msg"; exit 3; fi
if [ "$speed" -lt 100 ]; then echo "VALVE STOP heat: $msg"; exit 3; fi
echo "VALVES OK $msg"
