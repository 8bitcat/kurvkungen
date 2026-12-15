# Kurvkungen: överlämning (2026-12-15)

## Läget nu
- Spelversion **0.9.5** är ute som självuppdatering (OTA) på webben och i appen, tagg `v0.9.5`, commit f719f8a.
  GitHub Pages visar 0.9.5, och paketet `app-paket/kurvkungen-0.9.5.zip` går att hämta (200).
- Appversion **1.1 (bygge 5)** skickades till App Review 13 dec med AFTER_APPROVAL. Den ligger kvar hos Apple och är
  inte tillbakadragen. Carl har TestFlight-bygget installerat.
- Inget arbete pågår. Inget ligger i byggkön och inget körs på grafikkortet.

## Klart i den här sessionen (Kontrolltornet «Dela + Fler spel»)
- **Delningen:** DELA INBJUDAN och DELA LÄNK delar `https://apps.apple.com/app/id6845627013` med vän- eller rumskoden
  i texten. Delningen går via `js/flerspel8.js`, som är kopierad oförändrad från `appar-8bitcat/klient`. Den gamla
  github.io-länken med `?van=` är borttagen.
- **FLER SPEL:** en ny skärm under INSTÄLLNINGAR. Den visar listan från appar.8bitcat.io med Apples ikoner och har en
  reservlista utan nät (`js/flerspel-lista.js`, 31 spel).
- Inget nytt bygge behövdes, eftersom appen redan kan dela med iPhonens delningsruta.

## Väntar
- **Apple:** granskningen av 1.1 (b5). Version 0.9.5 når appen som självuppdatering oavsett utfallet.

## Nästa steg
- När 1.1 är godkänd: kolla att den är READY_FOR_SALE. Annars finns inget kvar i det här uppdraget.
- Kvar sedan tidigare (BESLUT.md): UI-pipen och motorslingorna är fortfarande synt och väntar på att Carl lyssnar.
  N19/N20 väntar på längre versioner.

## Öppna frågor
- Inga för Carl.
- Notera: gh-verktyget stod på kontot carlpalsson. Pushen gjordes med 8bitcat-kontots token per kommando, med
  `git -c credential.helper=… push`.

## Bevis
- Prov: `node tools/delaflerspel.mjs` (servern körs med `node tools/serve.mjs`) gav ALLT OK två gånger.
  Skärmdumparna ligger i `tools/out/fs-*.png`.
- Ändringslogg och beslut: CHANGELOG.md (0.9.5) och BESLUT.md (2026-12-15).
- Översikten: `D:\GamesProjects\appstore-oversikt\TRE-REGLER-LAGE.md`, raden 🏁 Kurvkungen.
