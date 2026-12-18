# Kurvkungen / Pixel Kart: överlämning (2026-12-18, alla 45 rapportförslag byggda – väntar på Apple)

## Läget nu
- **Rapporten är klar: 45/45 förslag byggda** (`framsteg.mjs --rapport kurvkungen` = 45/45).
  - Rapporten: https://kingensdator.taildec823.ts.net/rapport/kurvkungen/
  - En rad per förslag i BESLUT.md.
- **1.3 bygge 8 ligger hos App Review** (WAITING_FOR_REVIEW, AFTER_APPROVAL).
  - Med i 1.3: namnbytet till «Pixel Kart: Retro Racing Game» (NAMNVAL), nya skärmbilder och What's New.
  - Inbyggd spelversion: 0.10.4.
- **Självuppdateringen som är ute: 0.10.3** (version.json på Pages, för 1.2-spelarna).
- **Släppt till spelarna i dag:**
  - Servern är driftsatt med spöket (/spoke/*) och turneringen (/turnering). `server/test.mjs`: 74 ok, 0 fel.
  - Spelet på webben (Pages från main).
- **Klart i main och pushat, men inte släppt i appen.** Allt detta går ut med OTA **0.10.5** när 1.3 är godkänd:
  - p6, s7 (segerbilden via GameCenter.delaBild, som kräver bygge 1.4 för att dela i appen)
  - s1 stjärnor per bana
  - s4 rivalen i varje GP
  - s3 arenan (LÄGE i Snabbt lopp)
  - s2 spöket i tidsjakten
  - s5 veckoturneringen med divisioner
  - s6 vintervärlden: Snöbyn, Isjön och Norrskensleden, VINTERNS GP (öppnas efter GP 6) och NORRSKENETS GP, bilarna
    Isbjörnen och Norrskenet, snöfall, halare väg och Vinterveckan 1–14 feb.
  - Namnet «Pixel Kart» i spelet utanför svenskan.
- **Ligger hos Apple och väntar på oss:**
  - Game Center-topplistan `kurvkungen.veckansgp` (15 språk) står som PREPARE_FOR_SUBMISSION. Den ska in med 1.4.
  - App Store-händelsen **Winter Week 2027** (6848967014) står som DRAFT, med 15 språk och 30 bilder ur vinterbanorna.
    - Publiceras 18 jan och pågår 1–14 feb.
    - Skickas in först när vintern finns i den släppta appen, annars hittar granskaren inte innehållet.
  - Mars Week 2026 är APPROVED och syns från 19 dec.
- **Inget pågår:** ingen loop, ingen vakt, inget jobb i byggkön eller på grafikkortet. Arbetsträdet är rent och
  main = origin/main.

## När tornet väcker mig (1.3 godkänd / READY_FOR_SALE)
1. **Släpp självuppdateringen 0.10.5:** `node tools/slapp.mjs 0.10.5 "Stjärnor, rivaler, arenan, spöket, veckoturneringen och vintervärlden"`.
   Kolla sedan Pages version.json och paketets sha256.
2. **Bygg 1.4 hemma** (för GameCenter.delaBild, som delar segerbilden i appen):
   1. Lägg bygget i byggkön (jobb.mjs) och starta en vakt som kollar var 5:e minut.
   2. `wsl.exe -d Ubuntu -- bash /mnt/d/GamesProjects/kurvkungen/ios-linux/bygg.sh kurvkungen 1.4`
   3. `node app/tools/asc-app.mjs nyversion --version 1.4`, sedan What's New (vintern med mera).
   4. `node app/tools/asc-gamecenter.mjs version --version 1.4` och `inskick --version 1.4`, så att veckansgp kommer med.
   5. `node app/tools/asc-app.mjs skicka --version 1.4` (AFTER_APPROVAL, fråga inte).
   6. `node D:/GamesProjects/mobilfabriken/app/tools/asc-testflight.mjs --bundle io.eightbitcat.kurvkungen`:
      bygget ska vara IN_BETA_TESTING och Carl ACCEPTED eller INSTALLED.
3. **Vinterveckan:** `node app/tools/asc-event.mjs skicka vinterveckan`, när 0.10.5 är ute eller i samma inskick som
   1.4 (`--submission <id>`). Gör det senast runt 10 jan, så att den hinner publiceras 18 jan.
4. **PPO** (test av produktsidan) på den första skärmbilden.
5. Nyhetsnotis «Ny värld: Vintern» när 0.10.5 är ute (valfritt):
   - Torrkör först med `/test/nyhet` {torr:true}.
   - Nyckeln ligger i `C:\Users\palss\.secrets\kurvkungen-test.txt` och skrivs aldrig ut.

**Om Apple avslår 1.3:** läs avslaget, rätta, bygg hemma (bygge 9) och skicka in igen utan att fråga.

## Kända risker
- **Flerspel med äldre version:** lobbyn skickar banans namn. En spelare utan 0.10.5 känner inte igen Snöbyn, Isjön
  och Norrskensleden, om värden väljer en vinterbana. Marsbanorna hade samma risk vid 1.2. Försvinner när alla har
  självuppdaterat (det sker vid start).
- **Inte provat på en riktig iPhone:** snöfallet, arenans storm och spöket. Allt är provat i webbläsaren i
  iPhone-mått (Playwright med grafikkortet).
- **Vintervärlden** består av spegelvända Höstgården, Sjöviken och Månbasen med vintertema, ritade i spelets egen
  stil. Ingen grafik har gjorts om.

## Bevis
- BESLUT.md: en rad per förslag med datum, prov och siffror.
- Prov som ska ge ALLT OK: `node tools/guide.mjs`, `node tools/spaktest.mjs` och `node tools/langkoll.mjs`.
  Alla tre gav ALLT OK 18 dec efter s6.
- Servern: `cd server && node test.mjs` gav 74 ok.
- Bilder till händelsen: `app/store/event/vinterveckan/` (görs med `node tools/eventbilder.mjs vinterveckan`).
- Commits från 18 dec: 0819f73 (s1), 5b3f765 (s4), 505d07c (s3), 7fece3e (s2), c249821 (s5), 8f17a02 och 140960e (s6).
