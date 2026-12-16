# Kurvkungen: överlämning (2026-12-16 01:40, 1.2 INSKICKAD)

## Läget nu
- **1.2 bygge 7 är inskickad till App Review med AFTER_APPROVAL.**
  - Inskick `d2992fed-5d3f-48f1-87ae-f5096abb1e5b`, WAITING_FOR_REVIEW sedan 01:38 (2026-12-16).
  - I samma inskick: Game Center (10 prestationer med bild på 15 språk och 3 topplistor), köpet Marspaketet
    (6847692809, $2.99) och In-App Event Marsveckan (6847902750).
  - TestFlight b7: IN_BETA_TESTING ✓, Carl INSTALLED ✓.
- **Ljudfixen (LJUDFIX-16-DEC, superprio):** Kurvkungen VAR drabbad. js/audio.js kastade AI-effektljuden på iPhone,
  eftersom fetch ger status 0 från Capacitor. Musiken fungerade hela tiden.
  - Rättat i main (791790f), och därmed i bygge 7.
  - OTA **0.9.6** (= v0.9.5 + rättningen, grenen `ljud-0.9.6`, tag v0.9.6) är ute för 1.1-spelarna. Pages version.json
    säger 0.9.6, och sha256 stämmer.
  - Provet `tools/ljudprov.mjs <port>` efterliknar status 0: före 0/31 avkodade, efter 31/31.
  - **Inte gjort: lyssnat på en riktig iPhone.** Carl behöver lyssna på effektljuden (krock, nitro, mynt) i TestFlight
    bygge 7.
- Worktree `C:\GamesProjects\kurvkungen-096` (grenen ljud-0.9.6) kan tas bort med `git worktree remove ../kurvkungen-096`.
- Push: gh står på carlpalsson. Pusha med 8bitcat-token per kommando
  (`git -c credential.helper= -c http.https://github.com/.extraheader="AUTHORIZATION: basic <b64 x-access-token:$(gh auth token -u 8bitcat)>" push`).
  Byt aldrig konto globalt, för QISY-sessionerna behöver carlpalsson.

## Efter godkännandet
- OTA 0.10.0 för webben och appen med `node tools/slapp.mjs 0.10.1 "…"`. Ta ett nytt nummer, inte 0.10.0, eftersom
  bygge 7 har inbyggd 0.10.0. version.json står nu på 0.9.6 och ska lyftas först när 1.2 är ute, eftersom 1.1
  saknar GC-pluginen.
- Rätta «ACCELERATION», som är oöversatt på tyska i garaget, i den OTA:n.
- Nyhetsnotisen «Ny värld öppen!»: först en torrkörning med `/test/nyhet` {nyckel:'nyvarld', torr:true}. Nyckeln
  finns i `C:\Users\palss\.secrets\kurvkungen-test.txt` och skrivs aldrig ut.
- PPO (test av produktsidan), och eventuellt en egen Marslåt (lokal AI) som självuppdatering.

## Bevis
- Commits: 791790f (ljudet + 0.9.6), 3027526 (ljud-0.9.6), 69b9fc7 (BESLUT), plus commitsen för 1.2 i förra HANDOVER
  (16d865c … 9e13d0b).
- Loggar:
  - `tools/out/bygge7.log`: VALID, job-000173.
  - `tools/out/tf-12c.log`: TestFlight.
  - `tools/out/gc-allt3.log` och `gc-koll.log`: 0 UTAN BILD.
  - `tools/out/gc-inskick.log`, `event-skapa.log`, `event-bilder.log`, `skicka-12.log`.
