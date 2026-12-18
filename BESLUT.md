# Beslut (Kurvkungen)

- 2026-12-14 · Musiken: Carls nio valda AI-låtar från 12-11 lagts in (audio/musik, 128 kbit/s, 12 MB). Rekommenderat val: menylåt = N8 «wow … riktigt bra» (508), lopp = N23, N5, T1, N9, E3, A7 slumpade, natt = E24, A24, N5, T1. N19/N20 (episk) väntar på längre versioner. Släpps som OTA 0.9.3, ingen ny App Store-version.
- 2026-12-14 · Ljudeffekter: 31 AI-ljud (Stable Audio, 3 varianter var) valda utan avlyssning efter spektrogram och mått (tools/sfx_valj.py, val i audio/sfx/val.json). UI-pipen (count, go, light, lap, final, menu, ok, back, deny) och motorslingorna är kvar som synt: pipen passar chiptune-stilen och motorernas tonhöjd styrs av spelet – de väntar på att Carl lyssnar. Släpps som OTA 0.9.4.
- 2026-12-14 · Kurvkungen 1.1 (bygge 5, hembyggt i WSL) skickad till App Review 12-13 med AFTER_APPROVAL. TestFlight: IN_BETA_TESTING, Carl INSTALLED.
- 2026-12-15 (Kontrolltornet «Dela + Fler spel»): Kurvkungen hade ingen Fler spel-ruta men är ett spel (grundregel 9), så rutan lades till under INSTÄLLNINGAR (SPELMENYER.md: «nås från start eller inställningar»). Delningen går via flerspel8.dela (kopierad oförändrad); inget @capacitor/share-plugin behövs eftersom navigator.share redan fungerar i appen, så det blev en självuppdatering (0.9.5) i stället för ett nytt bygge. Inbjudningslänken till webbspelet (?van=) togs bort; kompisen skriver in koden under LÄGG TILL VÄN.
- 2026-12-15 (Kontrolltornet «Bygg om och skicka in», 1.2): rekommenderade val utan att fråga Carl.
  - Expansionen: världen Mars (3 banor, GP 13–14, 2 vinstbilar), 4 Marslacker med samlingsbonus 300 guld, Dammstormen 750 guld,
    nytt köp Marspaketet $2.99 = samma nivå som Startpaketet (befintliga köp oförändrade).
  - Händelsen Marsveckan 22 dec–5 jan (svensk tid), In-App Event «Mars Week 2026» (MAJOR_UPDATE, länken kurvkungen://mars), 15 språk, ej Kina.
  - Mars-banorna kommer med i dagens utmaning från 22 dec och i veckans GP från 2026-W53, så att alla tävlar på samma banor.
  - Guiden (regel 1c) visas bara för nya spelare (save.coach = 0); befintliga spelare kan öppna den under INSTÄLLNINGAR.
  - Översättningen gjordes av sju agenter (två språk var) och kollades med tools/langkoll.mjs. Valutan heter CR eller KR beroende på språk.
  - Servernotisen «Ny värld öppen» skickas med /test/nyhet (torrkörning som standard) till spelare som inte varit inne på 7 dagar, efter att 1.2 är ute.
  - PPO (test av produktsidan) skjuts till efter godkännandet: den kräver att 1.2 är ute.

- 2026-12-16 (LJUDFIX, superprio): Kurvkungen stod som «inte drabbad» i LJUDFIX-16-DEC.md men var det. js/audio.js
  kastade AI-effektljuden på iPhone (Capacitor svarar med status 0), så syntpipet spelades i stället. Musiken går via
  <audio> och fungerade hela tiden. Rättat (`r.ok || r.status === 0`), och tools/ljudprov.mjs efterliknar status 0
  (före 0/31 avkodade, efter 31/31).
  - 1.1-spelarna får rättningen direkt via OTA 0.9.6: v0.9.5 + rättningen, grenen ljud-0.9.6, tag v0.9.6, 791790f.
    Det är inte 0.10.0, eftersom 1.1 saknar GC-pluginen.
  - 1.2 skickas in med bygge 7 (med rättningen) i stället för bygge 6.
  - Lyssnat på iPhone: väntar på Carl i TestFlight (bygge 7).
- 2026-12-17 (Kontrolltornet: «Gör om styrningen den är för svår. Och man måste kunna backa.. för man fastnar vid sidan för lätt»):
  - Ny pekstyrning **SPAK** är standard: dra dit bilen ska köra på skärmen, bilen svänger själv dit. Den gamla DRA styrde
    relativt bilen, vilket blir spegelvänt när bilen kör nedåt på den fasta iso-kameran.
  - Dra bakåt = bilen bromsar, backar och vänder fronten mot spaken (trepunktsvändning, ~1,8 s för en U-sväng).
  - Fast mot räcke/klippa med gasen nere i 0,6 s: bilen backar loss själv i 0,9 s (SPAK och DRA). DRA har fått knappen BACKA.
  - Spelaren sätts tillbaka på banan efter 6 s utan framsteg även på vägen (förut aldrig, bara utanför banan).
  - Den som själv valt DRA/KNAPPAR/AUTOGAS behåller sitt val. Prov: `node tools/spaktest.mjs` (5/5 sv + en).
  - Släpps med OTA 0.10.1 när 1.2 är godkänd (version.json ligger kvar på 0.9.6 tills dess, 1.1 saknar GC-pluginen).
- 2026-12-17 (Kontrolltornet «Rapport»): apprapporten ligger i tornet (https://kingensdator.taildec823.ts.net/rapport/kurvkungen/), fem flikar och 45 förslag, utan kodändringar.
  - Störst: F1-loppet fryser 47 % av bildrutorna i 40 s efter BOX (drawPitGuide: tidsparametern t skuggar t(), sedan 0.7.0, alltså också i 1.1). Loppets HUD och pausknappen (33 pt) ligger utanför den säkra zonen, under Dynamic Island och i de rundade hörnen. 16 s väntan efter mål (32 s i F1). Ingen DU-markering, och vapnen förklaras aldrig.
  - Försäljning: 2 nedladdningar sedan 11 dec, 2,6 % öppnar App Store-sidan, 0 av 8 nya tillbaka dag 1, ingen lopp1_klar. Namnbytet «Pixel Kart: Retro Racing Game» (NAMNVAL.md) görs i nästa version.
  - Skripten: kontrolltorn/app/rapporter/_verktyg/kurvkungen/ux.mjs och film.mjs (pausad klocka, d3d11).
- 2026-12-17 (Carls val i rapporten, «genomför allt»): alla 45 förslag byggs i rapportens ordning.
  - m19/a9 + u1 ute som OTA 0.9.7 till 1.1 (grenen ljud-0.9.6, tagg v0.9.7, version.json i main → 0.9.7, sha d0e4d44a…). Depån: 0 fel och 0 frysta bilder (förut 47 %). HUD och pekknappar ritas innanför SAFE. Pausknappen är 44 pt.
  - Pausknappens text är PAUSA (verb) i stället för PAUS, eftersom engelskans «PAUS» redan är «PAUSED» (rubriken). Nu blir det PAUSE på knappen.
  - u2 i main (till 0.10.1): MENY-knapp 44 pt, BUTIK-märket ERBJUDANDE (Marsveckan utan Marspaketet, senare Startpaketet p3, ett märke per dag tills butiken öppnats), «NY VÄRLD: MARS · GP 13–14» på GP-kortet tills GP 13/14 körts. Mars finns inte i 1.1, så u2 går inte med i 0.9.7.
  - tools/nyord.mjs lägger in nya texter i alla 15 språk. Kör langkoll efteråt.
- 2026-12-17: 1.2 (bygge 7) är READY_FOR_SALE, och köpen (Marspaketet med flera) är APPROVED. **OTA 0.10.1 är ute** (tagg v0.10.1, sha 6da404c9…, Pages kollad).
  - Med i 0.10.1: SPAK-styrningen, depåhacket, HUD i säkra zonen och u2–u7 (MENY, ERBJUDANDE, Mars på GP-kortet, resultatknappar, erbjudanden först i butiken, 44 pt-rader i två spalter, garagets pengar och pausmenyn med PEKSTYRNING). ACCELERATION är också översatt (BESCHLEUNIGUNG m.fl.).
  - 1.1 får också 0.10.1: gamecenter.js ger null utan pluginen, och då syns Game Center bara inte.
  - KÖR IGEN visas bara utanför GP, dagens utmaning, online och F1. GARAGET visas inte när en GP är slut, så att slutställningen och vinstbilen syns först.
- 2026-12-17: **OTA 0.10.2 är ute** (sha 4e4a6bc7…, Pages kollad). Med i den: p1, p3, p4 och p5.
  - p1 mätning: händelserna lopp_start[:f1|:online], lopp_avbrutet:<forsta|lopp|f1>, butik_oppnad:<hub|guld|garage|streak|erbjudande>, erbjudande_visat:<köp> och kop:<produkt>.
  - p3 Startpaketet: visas en gång efter ett lopp från tredje speltillfället (start eller återkomst efter 30 min). Det gäller i 72 timmar med märket BARA FÖR NYA SPELARE och försvinner sedan ur butiken. Priset är oförändrat, så nedräkningen gäller på riktigt och inget pris ändras.
  - p4 påminnelser: en egen ruta på resultatets FORTSÄTT efter första loppet i mål, i alla lägen (första loppet är en GP). INTE NU frågar en gång till efter första vinsten. Nyhetsnotisen «Ny värld» hade 0 mottagare, eftersom ingen telefon har registrerat push.
  - p5 Dubbla pengar: raden «MED DUBBLA PENGAR: +X KR TILL» och knappen ×2 PENGAR, bara där köp finns och inte redan köpt.
  - Rapportens u2–u7 gick med i 0.10.1.
- 2026-12-17 OTA 0.10.3 (tagg v0.10.3, sha af47975e…): «Lättare första GP, ett vapen i taget och tydligare lopp».
  - Carl: «för svårt att svänga … kan vi vända på första banan». Mätt: alla tre banorna i GP 1 startade framlänges med bilen på väg nedåt mot kameran (100 % av första sjättedelen av varvet), där vänster/höger känns spegelvänt. Baklänges: 0 %. GP 1 kör nu Sjöviken, Höstgården och Palmön baklänges, framlänges-varianterna flyttade till GP 2 (Höstgården, Sjöviken) och GP 3 (Palmön). Snabbloppet startar baklänges. Varje bana/riktning finns kvar en gång. Över ett helt varv går ~40 % mot kameran oavsett riktning.
  - Spelmoment och animationer: m4–m6/m12/m13/m17, a1–a5 (från förra commiten) och m1 titelraden syns alltid, m2 dagens bonus efter första loppet, m7 lopp 1–3 lär ut SKJUT/NITRO/bakvapnet (knappen heter som vapnet: MINOR, OLJA …), m8 en rad första gången per paket, m9 «UTSLAGEN AV X!» + reparationstipset, skadestapeln blinkar rött, m10 pil mot VÄGEN, m16/a6 spikmattans punka gnistrar och lagas av reparation, a7 resultatet räknar upp och egna raden glider in, a8 notiser längst ner på startskärmen, m18 F1-tabellen fem förare (tryck = alla).
- 2026-12-17 1.3 (bygge 8, VALID, Carl INSTALLED i TestFlight, 0.10.4 inbyggd) – p2 namnbytet enligt NAMNVAL.md: «Pixel Kart: Retro Racing Game» / «Combat car race & Grand Prix» på 14 språk (undertiteln översatt per språk, ≤ 30 tecken). Rekommenderat val: svenska behåller «Kurvkungen» / «Pixelracing med vapen», eftersom namnet är svenskt och fungerar i Sverige. I spelet heter titeln PIXEL KART utanför svenskan, och titeln som vinns i Kungens GP heter KURVORNAS KUNG där. Hemskärmsnamnet under ikonen är kvar som «Kurvkungen» (CFBundleDisplayName, inte lokaliserad). Ny första skärmbild med nitro och en träff, knapparna NITRO/MINOR. PPO-testet av första bilden görs när 1.3 är ute.
- 2026-12-17 p6 Kungapasset säsong 2: säsongerna (28 dagar från 14 dec) och Glidaren fanns redan, och säsong 2 börjar 11 jan av sig själv till samma pris. Tillagt: sista veckan visar passet «NÄSTA SÄSONG 11 JAN: GLIDAREN», och startskärmen säger en gång «KUNGAPASSET SÄSONG 2: GLIDAREN». Släpps med OTA 0.10.5 när 1.3 är godkänd.
- 2026-12-17 1.3 bygge 8 inskickad till App Review (WAITING_FOR_REVIEW, AFTER_APPROVAL). När den är godkänd: OTA 0.10.5 (p6 + s7 + det som kommit efter bygget) och PPO-test av första skärmbilden.
- 2026-12-17 s7 Dela segern: efter en vinst knappen DELA SEGERN på resultatet. Målgångsbilden (0,6 s efter målet, med bana, tid och «SLÅ MIG!», ×4 i pixlar) delas som bild från 1.4 via GameCenter.delaBild i appens egen plugin (UIActivityViewController). Till dess delas texten «Jag vann i Pixel Kart! Slå mig – min kod: X» + App Store-länken, så kompisen lägger till koden och möter tiden i Veckans GP. @capacitor/filesystem valdes bort (externt beroende i Linux-bygget). Går ut med OTA 0.10.5.
- 2026-12-18: s1 Tre stjärnor per bana byggd (vinn/uppdrag/bästa varv under banlängd/255; 2 guld per ny stjärna; lackerna Pilar/Guldstänk/Kungaguld vid 9/24/45). Följer med OTA 0.10.5 efter att 1.3 godkänts.
- 2026-12-18: s4 Rivalen i varje GP byggd (14 namngivna rivaler, hån vid start och efter lopp, 10 guld per slagen rival första gången, lacken Racerrand vid första). Målkortet för stjärnorna räknar nu på loppets klocka. Följer med OTA 0.10.5.
- 2026-12-18: s3 Arenan byggd som LÄGE i Snabbt lopp (inte en ny bricka på startskärmen, för att inte bygga om rutnätet): 3 liv, vraket ligger kvar, storm efter 60/90 s. Hel match provkörd: 2 min 15 s, slut av sig själv. Följer med OTA 0.10.5.
- 2026-12-18: s2 Spöket i tidsjakten byggt (eget bästa varv lokalt, vännens från servern i Veckans GP). Servern driftsatt med /spoke/spara och /spoke/van; server/test.mjs 72 ok. Klienten följer med OTA 0.10.5.
- 2026-12-18: s5 Veckoturneringen byggd (divisioner över alla spelare via /turnering; belöning 5/10/20/40 guld för förra veckans division). Game Center-topplistan kurvkungen.veckansgp skapad i ASC med 15 språk, PREPARE_FOR_SUBMISSION. Ska in med 1.4: node app/tools/asc-gamecenter.mjs inskick --version 1.4 före asc-app.mjs skicka. Klienten följer med OTA 0.10.5.
- 2026-12-18: s6 Vintervärlden byggd i spelets egen stil (spegelvända Höstgården, Sjöviken och Månbasen med snömark, granar, isar, snöfall och vägfäste 0.86): Snöbyn, Isjön, Norrskensleden, VINTERNS GP (öppnas efter GP 6, Isbjörnen) och NORRSKENETS GP (Norrskenet). Händelser är nu en lista: Vinterveckan 1–14 feb tar över efter Marsveckan. App Store-händelsen Winter Week 2027 (6848967014) skapad med 15 språk och bilder, DRAFT: skickas in när vintern ligger i den släppta appen (node app/tools/asc-event.mjs skicka vinterveckan). Följer med OTA 0.10.5.
