# Kurvkungen: överlämning (2026-12-17, väntar på Apple – fönstret stängt av tornet)

## Läget nu
- **1.2 bygge 7 ligger hos App Review** (AFTER_APPROVAL).
  - Inskick `d2992fed-5d3f-48f1-87ae-f5096abb1e5b`, WAITING_FOR_REVIEW sedan 2026-12-16 01:38.
  - Med i inskicket: Game Center (10 prestationer på 15 språk, 3 topplistor), köpet Marspaketet (6847692809, $2.99)
    och In-App Event Marsveckan (6847902750, 22 dec–5 jan).
  - TestFlight b7: IN_BETA_TESTING ✓, Carl INSTALLED ✓.
- **Ljudfixen** (effektljud på iPhone, status 0 från Capacitor) finns i main (791790f), i bygge 7 och i OTA **0.9.6**
  för 1.1-spelarna (ute, version.json = 0.9.6, sha256 stämmer).
  - Inte gjort: lyssnat på riktig iPhone. Carl behöver lyssna på krock, nitro och mynt i TestFlight bygge 7.
- **Ny pekstyrning SPAK** (Carl 17 dec: «styrningen är för svår … man måste kunna backa»), klar i main (ac5614d),
  pushad, **inte släppt**.
  - SPAK är standard: dra dit bilen ska köra. Dra bakåt = backa/vända. Fast mot räcke i 0,6 s = backar loss själv.
    DRA har fått knappen BACKA. Tillbakasättning efter 6 s utan framsteg även på vägen.
  - Prov: `node tools/spaktest.mjs` (5/5 sv + en). Detaljer i BESLUT.md 2026-12-17.
- Inget pågår: ingen loop, ingen vakt, inget jobb i byggkön eller på grafikkortet. Arbetsträdet är rent och main = origin/main.

## När tornet väcker mig (1.2 godkänd / READY_FOR_SALE)
1. Kolla att 1.2 är READY_FOR_SALE och att Game Center, Marspaketet och Marsveckan är godkända.
2. Rätta «ACCELERATION», som är oöversatt på tyska i garaget.
3. Släpp OTA **0.10.1** med `node tools/slapp.mjs 0.10.1 "…"` (SPAK-styrningen + tyska rättningen + allt i 1.2).
   Ta inte 0.10.0, eftersom bygge 7 har den inbyggd. version.json lyfts först nu, för 1.1 saknar GC-pluginen.
4. Nyhetsnotisen «Ny värld öppen!»: torrkörning först med `/test/nyhet` {nyckel:'nyvarld', torr:true}. Nyckeln ligger i
   `C:\Users\palss\.secrets\kurvkungen-test.txt` och skrivs aldrig ut.
5. PPO (test av produktsidan), och eventuellt en egen Marslåt (lokal AI) som självuppdatering.
6. Städa: `git worktree remove ../kurvkungen-096` (grenen ljud-0.9.6, tag v0.9.6 finns kvar).

**Om Apple avslår:** läs avslaget, rätta, bygg hemma (WSL/xtool, bygge 8) och skicka in igen utan att fråga.

## Öppna frågor
- Carl har inte lyssnat på effektljuden på iPhone (bygge 7).
- Carl har inte provkört SPAK-styrningen på telefonen. Den går att prova i webbspelet lokalt eller i OTA 0.10.1.

## Praktiskt
- Push: gh står på carlpalsson. Pusha med 8bitcat-token per kommando
  (`git -c credential.helper= -c http.https://github.com/.extraheader="AUTHORIZATION: basic <b64 x-access-token:$(gh auth token -u 8bitcat)>" push`).
  Byt aldrig konto globalt, för QISY-sessionerna behöver carlpalsson.

## Bevis
- Commits: ac5614d (SPAK), 791790f (ljudet + 0.9.6), 3027526 (ljud-0.9.6), 69b9fc7 (BESLUT), 6f14af5 (förra HANDOVER).
- Loggar i `tools/out/`: `bygge7.log` (VALID, job-000173), `tf-12c.log` (TestFlight), `gc-allt3.log` och `gc-koll.log`
  (0 UTAN BILD), `gc-inskick.log`, `event-skapa.log`, `event-bilder.log`, `skicka-12.log`.
