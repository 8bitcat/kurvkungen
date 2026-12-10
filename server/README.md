# Kurvkungens server

`https://kurvkungen.8bitcat.io` – en Cloudflare Worker med SQLite-Durable Objects (gratisnivån). Den sköter vänner,
hjärtslag («inne»), inbjudningar, vänstreak, presenter och brevlåda, värvning, rekord, veckans GP-topplista,
push-notiser (APNs) och ett WebSocket-relä för rummen när PeerJS inte kommer fram.

**Kontraktet mot spelet står i [API.md](API.md).** Ändra inte namn eller fält utan att ändra spelet samtidigt.

Mönstret (nycklar, deploy, push) är det gemensamma för 8bitcat: `D:\GamesProjects\SERVER-OCH-NOTISER.md`.

## Filer

| Fil | Vad |
|---|---|
| `src/index.js` | Workern, Durable Objecten `Hub` och `Rum`, APNs |
| `wrangler.toml` | namn, domän, variabler (TEAM_ID, TOPIC, APNS_KEY_ID) och Durable Objects |
| `test.mjs` | testet mot den driftsatta servern (Node 22, inget ramverk) |
| `../tools/server-deploy.sh` | driftsättningen |

## Driftsätta

Kör i **Git Bash** från repots rot:

```bash
bash tools/server-deploy.sh            # ny kod
bash tools/server-deploy.sh --secrets  # första gången (eller om nycklarna ska bytas)
```

Skriptet läser Cloudflare-token ur `C:\Users\palss\.secrets\cloudflare-workers.txt`, hämtar konto-id med
`wrangler whoami`, kör `wrangler deploy` (Workern + domänen kurvkungen.8bitcat.io med certifikat) och svarar med
`curl https://kurvkungen.8bitcat.io/` → `{"ok":true,"tjanst":"Kurvkungen"}`. Med `--secrets` sätts också:

- `APNS_KEY` – Apples teamnyckel `AuthKey_LSUKCX663J.p8` (samma som Pixelcity och Earn Your Time).
- `TEST_NYCKEL` – skapas en gång i `C:\Users\palss\.secrets\kurvkungen-test.txt` och låter testet städa bort sina
  testspelare via `POST /test/stada`.

Nycklarna läses bara av skripten och skrivs aldrig ut. Inget behöver klickas i Cloudflare.

En ny Durable Object-klass kräver en ny `[[migrations]]`-tagg (`v2` …) i `wrangler.toml`.

## Testa

```bash
cd server
node test.mjs                        # mot https://kurvkungen.8bitcat.io
node test.mjs http://127.0.0.1:8798  # mot `npm run dev` (lokalt; utan TEST_NYCKEL blir testspelarna kvar lokalt)
```

Testet registrerar tre spelare «test-…», går igenom varje anrop i API.md (vänner, inne/rum, bjud, lopp → vänstreak,
present → brevlåda, första GP med värvning, rekord → slog, veckotid + topplista, ta bort vän) och reläet (värd + två
gäster, join/leave, meddelanden åt båda håll, 4004 utan värd, 4009 för en andra värd, 4001 när värden går). Sist tas
testspelarna bort med `/test/stada`. Push-tokens är påhittade, så Apple svarar `400 BadDeviceToken` – det visar att
JWT:n och nyckeln fungerar (en trasig nyckel ger 403). Testet skickar `vanta: true` för att se Apples svar.
Mellan 21 och 08 svensk tid skickas inga push för inne, present och rekord (nattspärren) – testet räknar med det.

## Lagring

**Hub** – en enda SQLite-Durable Object (`idFromName('hub')`) med allt som sparas:

| Tabell | Innehåll |
|---|---|
| `spelare` | vänkod, `sha256(hemlig)`, namn (högst 14 tecken), `vervad_av`, antal belönade värvningar, första GP klart, senaste hjärtslag + rum + titel |
| `tokens` | APNs-token → vänkod och språk (högst 5 telefoner per spelare; Apple-avvisade tas bort) |
| `vanner` | vänskap, en rad åt varje håll |
| `par` | per vänpar: senaste dagen med lopp ihop (svensk tid) och vänstreaken |
| `sparr` | dagens present per avsändare→mottagare och senaste «kör just nu»-pushen per vänpar |
| `brevlada` | presenter (300 KR) och värvningsguld (100) som väntar; töms när spelet hämtar |
| `rekord` | bästa tid per spelare och bana |
| `veckotid` | bästa tid per ISO-vecka, bana och spelare |
| `bjudlogg` | inbjudningar senaste timmen (gränsen 20) |

Servern sparar aldrig själva `hemlig`, bara dess SHA-256. Push skickas av Workern efter svaret (`ctx.waitUntil`).

**Rum** – en Durable Object per rumskod (`idFromName(KOD)`), med WebSocket-hibernation: ett tyst rum kostar inget.
Bara en räknare för gästernas id sparas, och den raderas när värden går.

Allt ryms på gratisnivån (100 000 anrop/dag). KV används inte – dess skrivkvot är för liten.
