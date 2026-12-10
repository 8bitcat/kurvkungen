// Släpp en ny spelversion till webben OCH till iPhone-appen (självuppdatering, inget nytt App Store-bygge):
//   node tools/slapp.mjs 0.6.0 "Vad som är nytt"
// Sätter versionen i js/version.js, bygger spelpaketet app-paket/kurvkungen-<version>.zip (app/paket.mjs), skriver
// version.json (version, rubrik, paketets sökväg och sha256), committar allt, taggar v<version> och pushar.
// GitHub Pages publicerar både spelet och paketet; appen ser version.json vid nästa start, hämtar paketet i
// bakgrunden och byter till det starten därpå (js/appuppdatering.js). Provkör spelet först (tools/play.mjs, ui.mjs).
// Obs: ett nytt App Store-bygge behövs bara när något i app/ (Capacitor, plugins, Info.plist) ändrats.
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process'; import { fileURLToPath } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [V, title = ''] = process.argv.slice(2);
if (!/^\d+\.\d+\.\d+$/.test(V || '')) { console.log('använd: node tools/slapp.mjs 0.6.0 "Vad som är nytt"'); process.exit(1); }
const vfil = path.join(ROOT, 'js', 'version.js');
fs.writeFileSync(vfil, fs.readFileSync(vfil, 'utf8').replace(/VERSION = '[^']+'/, `VERSION = '${V}'`));
const ut = execFileSync(process.execPath, [path.join(ROOT, 'app', 'paket.mjs')], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
process.stdout.write(ut);
const { zip, sha256 } = JSON.parse(ut.trim().split('\n').pop());
fs.writeFileSync(path.join(ROOT, 'version.json'), JSON.stringify({ version: V, title, zip, sha256 }, null, 2) + '\n');
const git = (...a) => execFileSync('git', a, { cwd: ROOT, stdio: 'inherit' });
git('add', '-A');
git('commit', '-q', '-m', `chore(release): ${V}${title ? ' – ' + title : ''}\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`);
git('tag', `v${V}`);
git('push', '-q'); git('push', '-q', 'origin', `v${V}`);
console.log(`✓ ${V} släppt: webben om ~1 min, appen vid nästa start (+ en omstart)`);
