# Appvärdena för bygget i WSL (kopierat från mobilfabriken/ios-linux 2026-12-13). Kurvkungen har bara en variant.
#   . ios-linux/variant.sh [kurvkungen]     sätter VARIANT APPNAMN BUNDLE APPID NAMN SCHEMA
# APPNAMN = SwiftPM-produkten (körbara filen, modulen, ~/xt/<APPNAMN>, ~/xt/ut-<APPNAMN>/<APPNAMN>.ipa).
# APPID = appens Apple ID i App Store Connect. NAMN = namnet under ikonen (CFBundleDisplayName).
VARIANT=${1:-kurvkungen}
case "$VARIANT" in
  kurvkungen) APPNAMN=Kurvkungen; BUNDLE=io.eightbitcat.kurvkungen; APPID=6845627013; NAMN="Kurvkungen"; SCHEMA=kurvkungen ;;
  *) echo "okänd variant «$VARIANT» (bara kurvkungen)" >&2; return 1 2>/dev/null || exit 1 ;;
esac
export VARIANT APPNAMN BUNDLE APPID NAMN SCHEMA
