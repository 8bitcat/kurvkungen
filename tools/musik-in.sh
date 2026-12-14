#!/usr/bin/env bash
# Lägger in AI-låtarna i spelet: audio/musik/<namn>.mp3 (128 kbit/s, tystnaden i slutet bortklippt, jämn ljudnivå).
# Källorna är Carls val 2026-12-11 (ACE Music Flash/ACE-Step, se tools/aimusik.py och project-minnet), kopierade
# till tools/out/musikval/. Spelet (js/audio.js MUSIK) väljer menylåt och slumpar lopplåt ur listorna.
#   bash tools/musik-in.sh
set -euo pipefail
cd "$(dirname "$0")/.."
SRC=tools/out/musikval; UT=audio/musik
mkdir -p "$UT"
# namn i spelet = källfil
declare -A LAT=(
  [meny]=508-flash-arkadtrance-2   # N8 «wow … riktigt bra»
  [fet]=523-flash-chipdans-2       # N23 «fet!!!!»
  [grym]=505-flash-psytrance-2     # N5 «grym»
  [ager]=901-arkadtrance-01        # T1 «äger»
  [arkad3]=509-flash-arkadtrance-3 # N9 «också bra»
  [euro]=303-euro-eurodance-3      # E3 «ska vi ha med»
  [psy]=324-euro-psy-4             # E24 «ska vi ha med»
  [fm]=407-arkad-fmtrance-1        # A7
  [fmpsy]=424-arkad-e24-om-fm      # A24
)
for namn in "${!LAT[@]}"; do
  in="$SRC/${LAT[$namn]}.mp3"
  # var slutar ljudet? (sista stället över -45 dB)
  slut=$(ffmpeg -hide_banner -nostats -i "$in" -af "areverse,silencedetect=n=-45dB:d=0.3" -f null - 2>&1 \
    | awk '/silence_end/ {print $5; exit}')
  dur=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$in")
  langd=$(awk -v d="$dur" -v s="${slut:-0}" 'BEGIN { if (s > 0 && s < 20) d -= s; printf "%.2f", d }')
  fade=$(awk -v l="$langd" 'BEGIN { printf "%.2f", l - 1.5 }')
  ffmpeg -hide_banner -loglevel error -y -i "$in" -t "$langd" \
    -af "loudnorm=I=-15:TP=-1.5:LRA=11,afade=t=in:d=0.05,afade=t=out:st=$fade:d=1.5" \
    -ar 44100 -ac 2 -b:a 128k "$UT/$namn.mp3"
  printf '%-7s %6ss  %s\n' "$namn" "$langd" "${LAT[$namn]}"
done
du -sh "$UT"
