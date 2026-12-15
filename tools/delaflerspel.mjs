// Provar delningen (App Store-länken) och «Fler spel från 8bitcat», med och utan nät: node tools/delaflerspel.mjs [bredd] [höjd]
// Skärmdumpar i tools/out/fs-*.png. Avslutar med ALLT OK eller en lista med fel (exit 1).
import { createRequire } from 'module';
const require = createRequire('D:/Qisy/QISYFrontend/QISYFrontend-1/package.json');
const { chromium } = require('playwright');
const [,, w = '844', h = '390'] = process.argv;
const PORT = process.env.PORT || '8803';
const APPLANK = 'https://apps.apple.com/app/id6845627013';
const fel = [], ok = (v, msg) => { console.log((v ? '✓ ' : '✗ ') + msg); if (!v) fel.push(msg); };
const browser = await chromium.launch();

async function oppna(ctxOpt, { natt = true, share = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2, ...ctxOpt });
  if (!natt) await ctx.route(/appar\.8bitcat\.io|mzstatic\.com/, (r) => r.abort());
  await ctx.addInitScript((share) => {
    window.__delat = null; window.__oppnad = null;
    if (share) navigator.share = async (d) => { window.__delat = d; };
    else { try { delete Navigator.prototype.share; } catch { /* ok */ } navigator.share = undefined; }
    window.open = (u) => { window.__oppnad = u; return null; };
  }, share);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(`http://localhost:${PORT}/index.html`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForFunction(() => window.KK && window.KK.G.state === 'title', null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  return { ctx, page, errors };
}

// 1. delning med delningsrutan: vänkoden i texten, App Store-länken som url
{
  const { ctx, page, errors } = await oppna({});
  await page.waitForFunction(() => window.KK.V.kod, null, { timeout: 15000 }).catch(() => {});
  await page.evaluate(() => window.KK.openFriends());
  await page.waitForTimeout(400);
  // DELA INBJUDAN är rad 2 i KOMPISAR
  await page.evaluate(() => { const m = window.KK.G.menu; m.sel = m.items.findIndex((i) => i.label === 'DELA INBJUDAN'); });
  await page.keyboard.press('Enter'); await page.waitForTimeout(500);
  const d = await page.evaluate(() => ({ d: window.__delat, kod: window.KK.V.kod }));
  console.log('  delat:', JSON.stringify(d.d));
  ok(d.d && d.d.url === APPLANK, `delningen ger ${APPLANK}`);
  ok(d.d && !/8bitcat\.(io|github)/.test(JSON.stringify(d.d)), 'ingen 8bitcat.io/github.io i det delade');
  ok(!d.kod || (d.d && d.d.text.includes(d.kod)), `vänkoden står i texten (${d.kod || 'ingen kod – servern svarade inte'})`);
  await page.screenshot({ path: 'tools/out/fs-1-kompisar.png' });

  // 2. Fler spel med nät: listan från appar.8bitcat.io, utan Kurvkungen, med Apples ikoner
  await page.evaluate(() => { window.KK.G.menu = window.KK.settingsMenu(); window.KK.G.state = 'sub'; });
  await page.waitForTimeout(300);
  await page.evaluate(() => { const m = window.KK.G.menu; m.sel = m.items.findIndex((i) => i.label === 'FLER SPEL'); });
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.KK.FS.appar, null, { timeout: 15000 });
  await page.waitForTimeout(2500);
  const lista = await page.evaluate(() => ({ st: window.KK.G.state, appar: window.KK.FS.appar.map((a) => ({ b: a.bundle, n: a.namn, ikon: !!a.ikon, url: a.url })), rader: window.KK.G.menu.items.length, laddade: [...window.KK.FS.ikoner.values()].filter((e) => e.img).length }));
  ok(lista.st === 'flerspel', 'Fler spel öppnas från inställningarna');
  ok(lista.appar.length > 13, `${lista.appar.length} spel i listan (från appar.8bitcat.io)`);
  ok(!lista.appar.some((a) => a.b === 'io.eightbitcat.kurvkungen'), 'Kurvkungen finns inte i sin egen lista');
  ok(lista.appar.every((a) => /^https:\/\/apps\.apple\.com\//.test(a.url)), 'alla länkar går till apps.apple.com');
  ok(lista.laddade > 0, `${lista.laddade} av Apples ikoner laddade`);
  await page.screenshot({ path: 'tools/out/fs-2-flerspel.png' });
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.waitForTimeout(300);
  await page.screenshot({ path: 'tools/out/fs-3-flerspel-val.png' });
  await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  const oppnad = await page.evaluate(() => window.__oppnad);
  ok(/^https:\/\/apps\.apple\.com\//.test(oppnad || ''), `ett tryck öppnar App Store (${oppnad})`);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  ok(await page.evaluate(() => window.KK.G.state === 'sub' && window.KK.G.menu.title === 'INSTÄLLNINGAR'), 'tillbaka till inställningarna');
  // engelska
  await page.evaluate(() => { const m = window.KK.G.menu; m.sel = m.items.findIndex((i) => i.label === 'SPRÅK'); });
  await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  await page.evaluate(() => window.KK.openFlerspel(() => window.KK.backToMain()));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'tools/out/fs-4-flerspel-en.png' });
  ok(errors.length === 0, 'inga JS-fel' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();
}

// 3. utan nät och utan delningsruta: reservlistan, och länken kopieras
{
  const { ctx, page, errors } = await oppna({ permissions: ['clipboard-read', 'clipboard-write'] }, { natt: false, share: false });
  await page.evaluate(() => window.KK.openFlerspel(() => window.KK.backToMain()));
  await page.waitForFunction(() => window.KK.FS.appar, null, { timeout: 15000 });
  await page.waitForTimeout(800);
  const n = await page.evaluate(() => window.KK.FS.appar.length);
  ok(n >= 13, `utan nät: reservlistan med ${n} spel`);
  await page.screenshot({ path: 'tools/out/fs-5-flerspel-offline.png' });
  await page.evaluate(() => window.KK.shareInvite());
  await page.waitForTimeout(500);
  const klipp = await page.evaluate(() => navigator.clipboard.readText().catch((e) => 'FEL ' + e.message));
  console.log('  kopierat:', klipp);
  ok(klipp.includes(APPLANK) && !/8bitcat\.(io|github)/.test(klipp), 'utan delningsruta kopieras App Store-länken');
  ok(errors.length === 0, 'inga JS-fel offline' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();
}
await browser.close();
console.log(fel.length ? `\n${fel.length} FEL` : '\nALLT OK');
process.exit(fel.length ? 1 : 0);
