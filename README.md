# Kurvkungen

Isometriskt pixelracing med vapen i webbläsaren – inspirerat av *Racing Gears Advance* (GBA, 2004).
Vanilla JS + canvas, inga bibliotek, ingen byggprocess. All grafik är ritad med kod.

## Spela lokalt

```
node tools/serve.mjs        # http://localhost:8803/
```

Tangentbord: pilar/WASD kör, mellanslag skjuter, Z bakvapen, Shift nitro, T tuta, R tillbaka på banan, Esc paus, M musik.
Handkontroll: RT gas, LT broms, X skjut, Y bakvapen, RB/klick i spak nitro. Mobil: liggande, autogas, knappar på skärmen.

Grand Prix (formel 1, inga vapen): mellanslag = DRS i zonerna, B = boxa (bilen kör själv in i depån), 1/2/3 = nästa däck
(mjuka/medium/hårda). Däcken slits och tappar grepp, krockar ger skadad eller avslagen framvinge och punka – stopptiden
i depån byggs av skadorna. Slipstream bakom en annan bil, smutsig luft i kurvorna. Minst två blandningar från 3 varv.
Säsong med sex lopp, förar- och konstruktörsmästerskap. Start direkt: `?gp=kungsringen&laps=8&quali=1&tyre=soft&team=papaya`.

**Spela:** https://8bitcat.github.io/kurvkungen/

Grand Prix online: värden väljer LÄGE = GRAND PRIX i rummet, alla väljer stall och startdäck, datorn fyller ut till 22 bilar.

Online: "Spela online" → skapa rum (värden kör simuleringen, PeerJS) eller gå med med rumskoden. Måste köras från en publicerad adress för att kompisar på andra datorer ska nå spelet.

## Hur det är byggt

- **Terräng** (`js/world-gen.js`, `js/world-paint.js`, `js/world-worker.js`): höjdkarta 1 enhet/cell med sjöar, klippor,
  slänter, broar och skog som trädkronor i höjdkartan. Varje skärmpixel får en iso-stråle genom höjdkartan i en
  webbarbetare som målar rutor om 256×256 i den ordning kameran behöver dem. Regeln *vägen ska alltid synas*
  (ett "tak" som sprids diagonalt framåt) gör att ingenting skymmer vägen.
- **Bilar** (`js/carsprites.js`): små 3D-modeller av lådor och cylindrar som strålföljs till sprites i 64 vinklar,
  med samma ljus som terrängen, bläckkant och sel-out-kontur.
- **Spelet**: `car.js` (arkadfysik), `race.js` (lopp, vapen, krockar), `ai.js` (racinglinje + bromsprofil),
  `render.js`, `hud.js`, `main.js` (skärmar och loop).
- Pixelstilen följer Snabbfilens guide (ett pixelkorn, heltalsskala, ramper med varma högdagrar och blålila skuggor).

## Verktyg

| | |
|---|---|
| `node tools/play.mjs "race=sjoviken&auto=1" 12 3` | provkör med autopilot, skärmdumpar i tools/out |
| `node tools/racestats.mjs sjoviken 3 6` | helt lopp i 6× fart, varvtider och händelser |
| `node tools/ui.mjs` | går igenom menyerna |
| `node tools/mobile.mjs "race=sjoviken"` | mobilvy med pek |
| `tools/terrain.html?t=kanjonen&mode=overview` | hela banan ovanifrån |
| `tools/cars.html` | alla bilar i alla vinklar |
| `node tools/trackcheck.mjs` | banornas längd, kurvradier och avstånd |
| `node tools/mp.mjs 15` | multiplayer med två webbläsare via PeerJS |
| `RELAY=1 node tools/mp.mjs 15` | samma, men gästen går via reläservern |
| `node tools/appui.mjs` (`DPR=3 … 844 390` = telefon) | hela appflödet: dagbonus, stegen, garaget, butiken med låtsasköp, passet, vänner mot servern, ny bil |
| `node tools/slapp.mjs 0.6.1 "…"` | släpp: version, OTA-paket till appen, tagg och push |
| `NODE_OPTIONS="--import ./tools/lm-hook.mjs" node tools/appui.mjs` | kör vilket verktyg som helst på engelska och samla text utan översättning i tools/out/langmiss.txt |
| `node tools/langtest.mjs "TEXT"` | visar den engelska översättningen (ordlistan i js/lang-en.js, motorn i js/lang.js) |
| `node tools/storebilder.mjs` | App Store-skärmbilder på engelska och svenska |
| `server/` | vän- och reläservern (Cloudflare Worker), se server/README.md och server/API.md |
| `app/` | iPhone-appen (Capacitor), byggs i Codemagic med `codemagic.yaml` |
| `node tools/djur.mjs sjoviken 5` | många djur framför bilen, skärmdumpar |
| `tools/djur.html` | alla djur i alla poser |
| `node tools/gprace.mjs kungsringen 8 4 3` | Grand Prix med autopilot: däck, depå, DRS, skador, resultat och kvalkalibrering |
| `node tools/gpui.mjs` | Grand Prix-menyerna, kval, lopp, resultat och säsong |
| `node tools/gpdebug.mjs kungsringen` | varje bils försök att köra in i depån |
| `node tools/gpdamage.mjs` | framvingen lossnar + punka → depåstopp med skadetid |
| `node tools/mpgp.mjs` | Grand Prix online med två webbläsare (rum, stall, start, BOX från gästen, resultat) |
| `node tools/gpbox.mjs` | boxa med tangentbordet och se depåmarkeringen |
| `node tools/gpcheck.mjs` | GP-banornas längd, radier och raksträckor |
| `tools/f1cars.html` | alla stallens bilar |
