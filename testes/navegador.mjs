// Abre a página no Chromium, percorre as telas e usa os controles principais.
// Opções: --fotos grava as imagens do README; --local=DIR lê o three.js de DIR em vez do CDN.
import { chromium } from 'playwright';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FOTOS = process.argv.includes('--fotos');
const LOCAL = process.argv.find((a) => a.startsWith('--local='))?.slice(8);
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };

const servidor = http
  .createServer((req, res) => {
    const alvo = path.join(RAIZ, new URL(req.url, 'http://x').pathname.replace(/\/$/, '/index.html'));
    if (!alvo.startsWith(RAIZ) || !fs.existsSync(alvo)) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': TIPOS[path.extname(alvo)] || 'application/octet-stream' });
    fs.createReadStream(alvo).pipe(res);
  })
  .listen(0);
const url = `http://localhost:${servidor.address().port}/`;

const navegador = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const erros = [];
const conferir = (ok, texto) => {
  console.log(ok ? 'ok   ' : 'FALHA', texto);
  if (!ok) erros.push(texto);
};

async function abrir(largura, altura, escala = 1) {
  const pg = await navegador.newPage({
    viewport: { width: largura, height: altura },
    deviceScaleFactor: escala,
    colorScheme: 'light',
  });
  pg.on('pageerror', (e) => erros.push(e.message));
  if (LOCAL) {
    await pg.route(/fonts\.g/, (r) => r.abort());
    await pg.route(/cdn\.jsdelivr\.net/, (r) =>
      r.fulfill({
        contentType: 'text/javascript',
        body: fs.readFileSync(path.join(LOCAL, r.request().url().split(/three@[\d.]+\//)[1])),
      }),
    );
  }
  await pg.goto(url);
  await pg.waitForFunction(() => window.__app, null, { timeout: 60000 });
  return pg;
}

const pg = await abrir(1280, 800);
const telas = await pg.locator('#nav button').count();
conferir(telas === 10, `${telas} telas`);
for (let i = 0; i < telas; i++) {
  await pg.evaluate((n) => __app.go(n, true), i);
  await pg.waitForTimeout(150);
  conferir((await pg.textContent('#body h2')).length > 10, `tela ${i + 1}: ${await pg.textContent('#body h2')}`);
}
await pg.evaluate(() => __app.go(0, true));
await pg.waitForTimeout(400);
await pg.mouse.click(395, 560);
conferir((await pg.textContent('#iN')).length > 3, `clique identifica: ${await pg.textContent('#iN')}`);
await pg.click('#iX');
await pg.fill('#q', 'nervo mediano');
await pg.dispatchEvent('#q', 'change');
conferir(/nervo mediano/i.test(await pg.textContent('#iN')), 'busca por nome');
await pg.evaluate(() => __app.go(ETAPAS.findIndex((e) => e.id === 'resp'), true));
const semApoio = parseInt(await pg.textContent('#oT'));
await pg.fill('#apoio', '90');
const comApoio = parseInt(await pg.textContent('#oT'));
conferir(semApoio > 60 && comApoio < 20, `apoio nos pés alivia os punhos: ${semApoio} para ${comApoio} kgf`);
await pg.close();

const cel = await abrir(390, 844);
conferir(await cel.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sem rolagem lateral no celular');
await cel.close();

if (FOTOS) {
  const f = await abrir(1280, 800, 2);
  for (const id of ['geral', 'punho', 'resp', 'lanca', 'flag']) {
    await f.evaluate((x) => __app.go(ETAPAS.findIndex((e) => e.id === x), true), id);
    await f.waitForTimeout(900);
    await f.screenshot({ path: path.join(RAIZ, 'docs', `${id}.jpg`), type: 'jpeg', quality: 86 });
  }
}

await navegador.close();
servidor.close();
if (erros.length) {
  console.error('\nErros:', erros);
  process.exit(1);
}
