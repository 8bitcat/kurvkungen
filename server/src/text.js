// Kurvkungen – notistexterna från servern, per språk (samma 15 som spelet). Saknas ett språk blir det engelska.
// nyhet: true = får skickas som engångsnotis via /test/nyhet.

// 1:41,8 (sv och de flesta europeiska) eller 1:41.8 (en)
const KOMMA = new Set(['sv', 'de', 'fr', 'es', 'it', 'pt', 'nl', 'nb', 'da', 'fi', 'pl', 'tr', 'id', 'cs']);
export function tidText(ms, lang = 'sv') {
  const tiondel = Math.round(ms / 100), m = Math.floor(tiondel / 600), s = Math.floor((tiondel % 600) / 10);
  return `${m}:${String(s).padStart(2, '0')}${KOMMA.has(lang) ? ',' : '.'}${tiondel % 10}`;
}
const T = (lang) => (a) => tidText(a, lang);

export const TEXT = {
  van: { sv: (n) => `${n} lade till dig som vän`, en: (n) => `${n} added you as a friend` },
  inne: { sv: (n) => `${n} kör Kurvkungen just nu. Hoppa in?`, en: (n) => `${n} is playing Kurvkungen right now. Jump in?` },
  bjud: { sv: (n, b, r) => `${n} bjuder in dig till ett lopp på ${b}. Rum ${r}.`, en: (n, b, r) => `${n} invites you to a race on ${b}. Room ${r}.` },
  present: { sv: (n) => `${n} skickade 300 KR. Skicka tillbaka och få 300 själv.`, en: (n) => `${n} sent you 300 KR. Send some back and get 300 yourself.` },
  rekord: {
    sv: (n, b, a, d) => `${n} slog din tid på ${b}: ${T('sv')(a)} mot din ${T('sv')(d)}.`,
    en: (n, b, a, d) => `${n} beat your time on ${b}: ${T('en')(a)} vs your ${T('en')(d)}.`,
  },
  nyvarld: {
    nyhet: true,
    sv: () => 'Ny värld öppen: Mars! Tre nya banor i låg gravitation väntar.',
    en: () => 'New world open: Mars! Three new low-gravity tracks are waiting.',
  },
};
