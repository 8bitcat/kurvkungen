// Köpen i App Store (StoreKit 2 via @capgo/native-purchases, samma plugin som Jupiter Incident).
// Produkterna skapas i App Store Connect med app/tools (USD, USA som basland). Allt köpt sparas i profilen;
// engångsköpen och passet går att återställa («ÅTERSTÄLL KÖP»). Guldpåsarna är förbrukningsköp och
// bokförs per transaktions-id så att samma köp aldrig ger guld två gånger.
// Webben har inga köp: där står «FINNS I APPEN». ?testkop=1 låtsas köpa (för testerna).
import { save, persist } from './save.js?v=7';
import { grantProduct, seasonIndex, P } from './prog.js?v=7';

const PFX = 'io.eightbitcat.kurvkungen.';
export const PRODUCTS = {
  start: { name: 'STARTPAKETET', desc: 'KOMETEN DIREKT, 5 000 KR, 150 GULD OCH LACKEN FLAMMOR', usd: '$2.99', once: true },
  dubbla: { name: 'DUBBLA PENGAR', desc: 'ALLA KRONOR FRÅN LOPP × 2, FÖR ALLTID', usd: '$4.99', once: true },
  allabilar: { name: 'HELA GARAGET', desc: 'ALLA 11 VINSTBILAR DIREKT (KRONAN INGÅR INTE)', usd: '$9.99', once: true },
  pass: { name: 'KUNGAPASSET', desc: '30 NIVÅER, SÄSONGENS BIL OCH 500 GULD', usd: '$3.99', pass: true },
  // 1.2: utbyggnaden Mars (E4) – samma pris som STARTPAKETET
  marspaket: { name: 'MARSPAKETET', desc: 'STJÄRNBUSSEN, ALLA FYRA MARSLACKER PÅ ALLA BILAR OCH 200 GULD', usd: '$2.99', once: true },
  guld120: { name: 'GULDPÅSE', desc: '120 GULD', usd: '$0.99', guld: 120 },
  guld650: { name: 'GULDKISTA', desc: '650 GULD – MEST KÖPT', usd: '$4.99', guld: 650 },
  guld1400: { name: 'GULDVALV', desc: '1 400 GULD', usd: '$9.99', guld: 1400 },
  guld3000: { name: 'KUNGENS SKATTKAMMARE', desc: '3 000 GULD', usd: '$19.99', guld: 3000 },
};
const consumable = (k) => !!PRODUCTS[k].guld;
const TEST = new URLSearchParams(location.search).has('testkop');
const plugg = () => { try { return window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins?.NativePurchases || null : null; } catch { return null; } };
export const canBuy = () => !!plugg() || TEST;
const prices = {};
// statistik (stats8.js): ett genomfört köp – inte återställda köp och inte ?testkop
// p1: kop:<produkt> visar vilket köp det var (kop räknas som förut)
const kopt = (k) => { try { window.stats8?.h('kop'); if (k) window.stats8?.h('kop:' + k); } catch { /* ok */ } };
export const priceText = (k) => prices[k] || PRODUCTS[k].usd;

function txSet() { P(); save.kopTx = save.kopTx || []; return save.kopTx; }
// en transaktion från Apple → ge innehållet (en gång)
function book(tx) {
  const id = String(tx?.productIdentifier || '');
  if (!id.startsWith(PFX)) return null;
  const k = id.slice(PFX.length);
  if (!PRODUCTS[k] || tx.revocationDate) return null;
  const tid = String(tx.transactionId || tx.id || '');
  const seen = txSet();
  if (tid && seen.includes(tid)) return null;
  if (PRODUCTS[k].pass) {
    const t = Date.parse(tx.purchaseDate || '') || Date.now();
    if (seasonIndex(t) !== seasonIndex()) return null;   // ett pass från en gammal säsong
  }
  const ok = grantProduct(k);
  if (tid) { seen.push(tid); if (seen.length > 400) seen.splice(0, seen.length - 400); }
  persist();
  return ok ? k : null;
}

// → 'ok' | 'avbrutet' | 'vantar' | 'fel' | 'webb' | 'har'
export async function buy(k) {
  const p = PRODUCTS[k];
  if (!p) return 'fel';
  if (p.once && save.kop?.[k]) return 'har';
  if (p.pass && save.pass?.agd && save.pass.sasong === seasonIndex()) return 'har';
  if (TEST && !plugg()) { grantProduct(k); persist(); return 'ok'; }
  const NP = plugg();
  if (!NP) return 'webb';
  try {
    const tx = await NP.purchaseProduct({ productIdentifier: PFX + k, productType: 'inapp', quantity: 1, isConsumable: consumable(k) });
    if (book(tx) || (!tx?.transactionId && grantProduct(k))) { persist(); kopt(k); return 'ok'; }
    return 'ok';
  } catch (e) {
    const m = String(e?.message || e || '');
    return /pending|deferred/i.test(m) ? 'vantar' : /cancel/i.test(m) ? 'avbrutet' : 'fel';
  }
}
// → antal saker som kom tillbaka, eller 'webb' / 'fel'
export async function restore(quiet = false) {
  const NP = plugg();
  if (!NP) return TEST ? 0 : 'webb';
  try {
    if (!quiet) await NP.restorePurchases();
    const r = await NP.getPurchases({ productType: 'inapp', onlyCurrentEntitlements: true });
    let n = 0;
    for (const tx of r?.purchases || []) if (!consumable(String(tx.productIdentifier || '').slice(PFX.length)) && book(tx)) n++;
    return n;
  } catch { return 'fel'; }
}
// vid start: priserna i rätt valuta, lyssna på köp som blir klara senare (t.ex. föräldern godkänner)
export function startShop(onBought) {
  const NP = plugg();
  if (!NP) return;
  try { NP.addListener?.('transactionUpdated', (tx) => { const k = book(tx); if (k) { kopt(k); onBought?.(k); } }); } catch { /* ok */ }
  NP.getProducts({ productIdentifiers: Object.keys(PRODUCTS).map((k) => PFX + k), productType: 'inapp' })
    .then((r) => { for (const pr of r?.products || []) { const k = String(pr.identifier || pr.productIdentifier || '').slice(PFX.length); if (PRODUCTS[k] && pr.priceString) prices[k] = pr.priceString; } })
    .catch(() => {});
  setTimeout(() => { restore(true).then((n) => { if (n > 0) onBought?.(null); }).catch(() => {}); }, 3000);
}
