# Kurvkungen: överlämning (2026-12-15 22:30, PAUSAD för flytten till C:)

Uppdraget: «Bygg om och skicka in» version 1.2 (start-1797341927320.txt). Carls ja gäller för inskicket:
AFTER_APPROVAL, köpen i samma inskick, rekommenderade val utan att fråga. Rapportera till tornet («App Store-läget»)
med KLAR + inskicks-id när det är inskickat.

## Läget nu
- **1.2 (bygge 6) är VALID och ligger i TestFlight:** IN_BETA_TESTING ✓, Carl INSTALLED ✓.
- **Inskickskoll:** 0 fel. iPad-varningen är löst, för 1.2 har iPad 13"-bilder (APP_IPAD_PRO_3GEN_129=6, en-US och sv).
  APPLE-FEL.md är avbockad:
  - Kina är av.
  - GC har en bild per språk.
  - Inget framhävt köp.
  - Inga konsolmärken.
  - de/fi har provats på mini-skärm utan att något klipps.
- **Version 1.2 i ASC:**
  - PREPARE_FOR_SUBMISSION med AFTER_APPROVAL.
  - Bygge 6 är kopplat.
  - Texterna finns på 15 språk.
  - Åldersgränsen är 12+ och granskningskontakten är ifylld.
- **Köpet marspaket** (6847692809): READY_TO_SUBMIT, $2.99, 174 länder utan Kina, granskningsbilden klar.
- **Game Center (`asc-gamecenter.mjs allt`) stoppades 22:28 på tornets order.** Det går att köra om, och klara delar
  hoppas över.
  - Klart: GC på App ID:t och 3 topplistor.
  - Klart: 8 av 10 prestationer med bild på 15 språk (forsta_vinst, gp_vunnen, f1_vinst, lopp100, streak7, garaget,
    kungens_gp, mars_gp).
  - roda_planeten var halvvägs: den är skapad, men bara en del språk har text.
  - marssamling är inte påbörjad.
- **Marsveckan (In-App Event):** inte skapad än i ASC. Bilderna ligger i `app/store/event/marsveckan/`.
- Inget körs: kedjan och vakten är stoppade. Inget står i byggkön och inget körs på grafikkortet.

## Nästa steg (i den här ordningen, kolla `D:\GamesProjects\_lock\asc-paus.json` först, 1 anrop var 3:e s)
1. `node app/tools/asc-gamecenter.mjs allt` gör klart roda_planeten och marssamling, med bild per språk.
2. `node app/tools/asc-gamecenter.mjs koll`: ingen rad «UTAN BILD» får finnas.
3. `node app/tools/asc-gamecenter.mjs version --version 1.2`
4. `node app/tools/asc-gamecenter.mjs inskick --version 1.2` lägger version + GC i ett inskicksutkast. Notera
   utkastets id (`Inskicket <id> … är INTE skickat`).
5. `node app/tools/asc-event.mjs skapa marsveckan`, sedan `bilder marsveckan` och `lage`.
6. `node app/tools/asc-event.mjs skicka <event-id> --submission <utkastets id>`
7. `node app/tools/asc-app.mjs skicka` lägger till marspaket och skickar med AFTER_APPROVAL.
   Kolla först att inget inskick redan är WAITING_FOR_REVIEW.
8. KLAR till tornet med version 1.2, bygge 6 och inskicks-id. Uppdatera sedan raden 🏁 Kurvkungen i
   `appstore-oversikt/TRE-REGLER-LAGE.md` och kör `klart.mjs --typ slappt`.
- Skriv loggarna till `tools/out/*.log` och kör med `run_in_background`. Datorn är hårt lastad, så `| tail` döljer
  framstegen.

## Efter godkännandet
- Nyhetsnotisen «Ny värld öppen!»: först torrkörning med `/test/nyhet` {nyckel:'nyvarld', torr:true}. Nyckeln
  finns i `C:\Users\palss\.secrets\kurvkungen-test.txt` och skrivs aldrig ut.
- OTA 0.10.0 för webben och appen (`tools/slapp.mjs`). version.json står kvar på 0.9.5 med flit, eftersom 1.1 saknar
  GC-pluginen.
- Rättas i nästa OTA: «ACCELERATION» är oöversatt på tyska i garaget.
- PPO (produktsidetest) och eventuellt en egen Marslåt (lokal AI) som självuppdatering.

## Rekommenderade val som gjorts (utan att fråga)
- Marspaketet kostar $2.99, enligt spelets butik.
- Marsveckan publiceras 2026-12-19 och pågår 2026-12-22 – 2027-01-05.
- Guiden visas bara för nya spelare.
- PPO väntar till efter godkännandet.

## Bevis
- Commits för 1.2: 16d865c, 3fcd49c, 406efdc, fc0e7cc, f701f8b, ae32e79, 7d3c20e, 9e13d0b.
- Loggar:
  - `tools/out/tf-12b.log` (TestFlight)
  - `tools/out/tf-12.log` (koll)
  - `tools/out/gc-allt.log` (GC fram till stoppet)
- Prov: tools/guide.mjs och tools/marstest.mjs ALLT OK, langkoll 13/13, servertestet 66 ok.
- CHANGELOG.md (1.2) och BESLUT.md (1.2).
