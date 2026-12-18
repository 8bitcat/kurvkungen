# Kurvkungens server – kontraktet mellan spelet och servern

Bas: `https://kurvkungen.8bitcat.io` (Cloudflare Worker + Durable Objects, gratisnivån). Allt är JSON, `POST`, CORS `*`
(webbversionen på 8bitcat.github.io använder samma server). Svar `{ ok: true, ... }` eller `{ ok: false, fel: "..." }`
med 4xx.

## Identitet

Spelet skapar själv `hemlig` (32 hex) första gången och sparar den. Den skickas i varje anrop. Servern sparar bara
`sha256(hemlig)`. Servern ger spelaren en **vänkod**: 6 tecken ur `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`.
`namn` = spelarens namn i spelet (högst 14 tecken, servern kortar och tar bort styrtecken).

| Anrop | Kropp | Svar |
|---|---|---|
| `/registrera` | `{hemlig, namn, vervadAv?: kod}` | `{kod}` – skapar eller byter namn. `vervadAv` gäller bara första gången |
| `/token` | `{hemlig, token, lang}` | `{}` – telefonens APNs-token (en spelare kan ha flera telefoner) |
| `/van/lagg-till` | `{hemlig, kod}` | `{van:{kod, namn}}` – vänskap åt båda hållen direkt; push «X lade till dig som vän» |
| `/van/ta-bort` | `{hemlig, kod}` | `{}` |
| `/van/lista` | `{hemlig}` | `{vanner:[{kod, namn, inne, rum, titel, vanstreak}]}` – `inne` = hjärtslag < 2 min, `rum` = rumskoden om vännen har ett öppet rum |
| `/inne` | `{hemlig, rum?, titel?}` | `{}` – hjärtslag var 60:e s när appen är öppen. Första hjärtslaget efter > 30 min tystnad skickar push «X kör Kurvkungen just nu. Hoppa in?» till vänner man kört lopp med, högst en gång per dygn och vänpar |
| `/bjud` | `{hemlig, till:[kod], rum, bana}` | `{skickade}` – push «X bjuder in dig till ett lopp på {bana}. Rum {rum}.», data `{typ:'bjud', rum}` |
| `/lopp` | `{hemlig, med:[kod]}` | `{vanstreak:{kod:dagar}}` – ett onlinelopp mot dessa vänner i dag (svensk tid). Vänstreak = dagar i rad som paret kört minst ett lopp ihop |
| `/present` | `{hemlig, till}` | `{}` – 300 KR, högst en per vänpar och dag; push «X skickade 300 KR. Skicka tillbaka och få 300 själv.» |
| `/brevlada` | `{hemlig}` | `{saker:[{id, typ:'kr'\|'guld', belopp, fran, namn, varfor}]}` – och tömmer lådan |
| `/forsta-gp` | `{hemlig}` | `{}` – spelaren vann sitt första GP. Är spelaren värvad (`vervadAv`) och värvaren har < 10 belönade: 100 guld i båda brevlådorna (`varfor:'vervning'`), en gång |
| `/rekord` | `{hemlig, bana, banaNamn, tid}` | `{slog:[kod]}` – `tid` i ms. Sparar bästa tiden per bana. Slår den en väns bästa: push till vännen «X slog din tid på {banaNamn}: 1:41,8 mot din 1:42,3.», data `{typ:'rekord', bana}` |
| `/topplista` | `{hemlig, bana, vecka}` | `{rader:[{kod, namn, tid, du}]}` – veckans bästa tider på `bana` för spelaren och vännerna, `vecka` = ISO-vecka «2026-W50» |
| `/veckotid` | `{hemlig, bana, vecka, tid}` | `{plats}` – registrerar en tid i veckans GP |
| `/spoke/spara` | `{hemlig, bana, tid, d, bil?}` | `{sparad}` – spöket i tidsjakten: bästa varvet per bana. `tid` i ms, `d` = positionerna «t,x,y,z,a;…» (t i 1/100 s, a i 1/100 rad, högst 60 000 tecken), `bil` = «modell\|färg\|lack». Sparas bara om tiden är bättre |
| `/spoke/van` | `{hemlig, bana}` | `{spoke:{kod, namn, tid, d, bil}\|null}` – den snabbaste vännens spöke på banan |
| `/turnering` | `{hemlig, bana, vecka}` | `{antal, plats, div, tid, gransar:{kung, guld, silver}, topp:[{namn, tid, du}]}` – veckoturneringen: alla spelares tider på veckans bana (från `/veckotid`). `div` = `kung` (topp 2 %, minst 1:an), `guld` (12 %), `silver` (40 %), `brons` eller `null` om spelaren inte kört. `gransar` = sämsta tiden som räcker till divisionen |

Gränser: högst 100 vänner, högst 20 inbjudningar per timme, push aldrig 21–08 svensk tid utom `bjud` och
vänförfrågan. Token som Apple svarar 410/`BadDeviceToken`/`Unregistered` på tas bort.

Förtydliganden (servern 2026-12-10):
- Felkoder: 400 trasig kropp/ogiltigt värde, 403 okänd `hemlig` (registrera först) eller inte vänner, 404 okänd vänkod
  eller adress, 429 en gräns är nådd (vänner, inbjudningar, present i dag, full brevlåda).
- `/present`: en per avsändare, mottagare och dag – A→B och B→A räknas var för sig, så att man kan «skicka tillbaka».
- `/van/lista`: `rum` och `titel` är det vännen skickade i sitt senaste `/inne`; `rum` är `null` när vännen inte är inne.
  `vanstreak` är 0 om paret inte kört i dag eller i går.
- `/bjud`: `skickade` = antal vänner i `till` som fick inbjudan (koder som inte är vänner hoppas över).
- `/rekord`: `slog` gäller bara när tiden är ett nytt personbästa och vännens tid inte redan var slagen.
- `/veckotid`: sparar bästa tiden i veckan; `plats` = platsen i samma lista som `/topplista` (spelaren + vännerna).
- Alla anrop tar också `vanta: true` (bara för test): svaret får `push:[{till, typ, status, reason}]` med Apples svar.

## Relä för rummen (när PeerJS inte kommer fram)

`wss://kurvkungen.8bitcat.io/rum/<KOD>?roll=vard` eller `?roll=gast`. En Durable Object per rumskod.
- **Värden** öppnar först. Finns redan en värd: stängs med kod 4009.
- Servern → värden: `{t:'join', id}`, `{t:'leave', id}`, `{t:'m', id, d}` (meddelande från gäst `id`).
- Värden → servern: `{to: id | '*', d}`.
- **Gäst** utan värd: stängs med 4004. Gäst → servern: valfri JSON `d` (vidarebefordras som `{t:'m', id, d}`).
  Servern → gästen: `d` rakt av; när värden går: stängs med 4001.
- Högst 8 gäster (gäst nummer 9 stängs med 4008), högst 64 kB per meddelande (större ignoreras), rummet försvinner
  när värden stänger. Gästernas `id` är heltal från 1, räknat per värd.

## Push (APNs)

Topic `io.eightbitcat.kurvkungen`, produktion (`api.push.apple.com`). Varje push har `aps.alert {title:'Kurvkungen', body}`,
`sound: 'default'`, `apns-collapse-id` per typ+avsändare och egna fält `typ` och `rum`/`bana`.

Texterna finns i `src/text.js` på spelets 15 språk (telefonen skickar sitt språk med `/token`; saknas språket blir det engelska).

## Nyhetsnotis (engångs, bara med testnyckeln)

`POST /test/nyhet {nyckel, typ, dagar = 7, torr = true, koder?}`. Skickar `typ` (en text i `text.js` med `nyhet: true`, i dag
`nyvarld` = «Ny värld öppen: Mars!») till alla telefoner vars spelare inte varit inne på `dagar` dagar, eller bara till `koder`.
`torr: true` (standard) räknar bara: `{ok, torr, antal, sprak: {lang: n}}`. `torr: false` skickar i omgångar om 50 och svarar
`{ok, antal, sprak, ok200, fel: [...]}`. Pushen har `typ` och `open: 'gp'` (spelet öppnar GP-stegen). Fel nyckel → 403,
okänd nyhet → 400.
