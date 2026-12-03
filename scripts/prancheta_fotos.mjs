// Fotos de uma prancheta (ADR 0004 do saas-standards): cada tela de _pranchetas/<nome>.html (as <section class="tela-p">)
// fotografada sozinha, na largura pedida, em claro (e em escuro com --escuro), com a página inteira à mostra (a barra de
// baixo e o botão fixo ficam no pé da foto, não no meio). É uma ferramenta, não um teste: as fotos vão para a pasta de
// saída, e de lá para o PR do rxsync-sistema que leva o desenho para o Jean aprovar.
// Também confere cada tela na largura da foto: nada passa da largura (rolar para o lado) e nada sai do quadro.
// Uso: node scripts/prancheta_fotos.mjs _pranchetas/reservio.html <pasta de saída> [--largura=390] [--escuro]
import fs from 'node:fs'; import path from 'node:path';
import { abrirNavegador, servirSite } from './central_simulado.mjs';
const [arq, saida] = process.argv.slice(2).filter(a => !a.startsWith('--'));
if (!arq || !saida) { console.log('Uso: node scripts/prancheta_fotos.mjs _pranchetas/<nome>.html <pasta de saída> [--largura=390] [--escuro]'); process.exit(1); }
const largura = Number((process.argv.find(a => a.startsWith('--largura=')) || '--largura=390').split('=')[1]);
const escuro = process.argv.includes('--escuro');
fs.mkdirSync(saida, { recursive: true });
const site = await servirSite(); const browser = await abrirNavegador();
const ctx = await browser.newContext({ viewport: { width: largura, height: 844 }, colorScheme: escuro ? 'dark' : 'light' });
const page = await ctx.newPage();
const url = site.base + '/' + arq.replace(/^\.?\//, '');
await page.goto(url);
const ids = await page.$$eval('.tela-p', ts => ts.map(t => t.id));
let falhas = 0;
for (const id of ids) {
  await page.setViewportSize({ width: largura, height: 844 });
  await page.goto(url + '?tela=' + id);
  // O escuro do Âncora só vale pela escolha da pessoa (data-tema="escuro" no <html>), nunca pelo aparelho.
  if (escuro) { await page.evaluate(() => document.documentElement.setAttribute('data-tema', 'escuro')); await page.waitForTimeout(500); }   // espera as transições de cor
  const alto = await page.evaluate(() => Math.max(844, document.documentElement.scrollHeight));
  await page.setViewportSize({ width: largura, height: alto });
  const larga = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  if (larga) { console.log(`✗ ${id}: passa da largura de ${largura} px`); falhas++; }
  const nome = `${id}-${largura}${escuro ? '-escuro' : ''}.png`;
  await page.screenshot({ path: path.join(saida, nome) });
  console.log(`✓ ${nome}`);
}
await browser.close(); site.fechar();
process.exit(falhas ? 1 : 0);
