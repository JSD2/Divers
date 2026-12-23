// Régénère ../assets.js. Usage : dossier contenant les paquets npm décompressés
//   t160/ (three@0.160.0) et dgreenheckez-tree/ (@dgreenheck/ez-tree@1.1.0, licence MIT)
// node bake.js <dossier>
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const root = path.resolve(process.argv[2]), T = { js: 'text/javascript', html: 'text/html', wasm: 'application/wasm' };
const s = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = u === '/bake.html' ? path.join(__dirname, 'bake.html') : path.join(root, path.normalize(u)); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': T[f.split('.').pop()] || 'application/octet-stream' }); r.end(e ? '' : d); }); }).listen(0, '127.0.0.1', async () => {
  const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', e => console.log(e.message)); await p.goto(`http://127.0.0.1:${s.address().port}/bake.html`); await p.waitForFunction(() => window.done, null, { timeout: 50000 });
  console.log(await p.evaluate(() => window.err || window.stat)); const r = await p.evaluate(() => window.res); if (r) { fs.writeFileSync(path.join(__dirname, '../assets.js'), '// Généré par outils/bake.js\nconst ASSETS = ' + r + ';\n'); console.log((r.length / 1e6).toFixed(2), 'Mo'); } await b.close(); s.close();
});
