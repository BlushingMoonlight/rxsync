// A página de preços (/precos/, decisão do Jean de 05/12/2026), com tudo o que é de fora bloqueado (nada sai para a internet):
//   1. em 390, 820 e 1024 px: nada rola para o lado (a tabela de comparar rola dentro dela); os três planos um embaixo do
//      outro até 820 px e lado a lado em 1024; a regra de segurança não bloqueia nada e não há erro de script;
//   2. os preços na tela são os do scripts/precos_oficiais.json (o mensal, o anual em 12x e o à vista de cada plano e a
//      Implantação completa);
//   3. uma chamada só: os botões da página levam todos ao contratar ("Começar 7 dias grátis"), sem a origem no endereço;
//   4. as perguntas de preço abrem com um toque (sem script, <details>);
//   5. o menu do celular e o rodapé têm "Preços" e "Planos e preços" para /precos/, e o rodapé da página inicial também.
// Uso (precisa do Playwright): node scripts/precos_pagina.mjs [pasta para as fotos de 390, 820 e 1024 px]
import fs from 'node:fs'; import path from 'node:path';
import { abrirNavegador, servirSite } from './central_simulado.mjs';
let falhas = 0; const ok = (c, m) => { if (!c) { console.log('✗ ' + m); falhas++; } else console.log('✓ ' + m); return c; };
const P = JSON.parse(fs.readFileSync('scripts/precos_oficiais.json', 'utf8'));
const FOTOS = process.argv[2] && process.argv[2] !== '-' ? path.resolve(process.argv[2]) : null;
if (FOTOS) fs.mkdirSync(FOTOS, { recursive: true });
const site = await servirSite(); const browser = await abrirNavegador();
async function abrir(w, rota = '/precos/') {
  const ctx = await browser.newContext({ viewport: { width: w, height: w < 500 ? 844 : 1000 }, reducedMotion: 'reduce', isMobile: w < 500, hasTouch: w < 1024 });
  await ctx.addInitScript(() => { try { localStorage.setItem('rx_cookies', 'nao'); } catch (e) { /* nada */ } window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI)); });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  const p = await ctx.newPage(); p.setDefaultTimeout(10000);
  const erros = []; p.on('pageerror', e => erros.push(String(e)));
  await p.goto(site.base + rota, { waitUntil: 'load' });
  return { ctx, p, erros };
}
for (const w of [390, 820, 1024]) {
  const { ctx, p, erros } = await abrir(w);
  const larg = await p.evaluate(() => document.documentElement.scrollWidth);
  ok(larg <= w, `${w} px: nada rola para o lado (${larg} px)`);
  const tops = await p.evaluate(() => [...document.querySelectorAll('.planos > .plano')].map(e => Math.round(e.getBoundingClientRect().top)));
  ok(tops.length === 3 && (w >= 1024 ? new Set(tops).size === 1 : tops[0] < tops[1] && tops[1] < tops[2]), `${w} px: os três planos ${w >= 1024 ? 'lado a lado' : 'um embaixo do outro'}`);
  ok(!(await p.evaluate(() => window.__csp)).length, `${w} px: a regra de segurança não bloqueia nada`);
  ok(!erros.length, `${w} px: sem erro de script` + (erros.length ? ': ' + erros.join(' | ') : ''));
  if (FOTOS) await p.screenshot({ path: path.join(FOTOS, `precos-${w}.png`), fullPage: true });
  await ctx.close();
}
{
  const { ctx, p } = await abrir(390);
  const precos = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-preco]')].map(e => [e.dataset.preco, e.textContent])));
  for (const k of ['essencial', 'gestao']) for (const c of ['mensal', 'parcelado', 'avista'])
    ok(precos[`${k}.${c}`] === String(P[k][c]).replace(/,00$/, ''), `o preço ${k}.${c} na tela é o oficial (${precos[`${k}.${c}`]})`);
  ok(precos.implantacao === P.implantacao, `a Implantação completa na tela é a oficial (${precos.implantacao})`);
  ok((await p.title()).includes(`R$ ${P.essencial.mensal}/mês`), 'a <title> diz o preço de entrada oficial');
  const botoes = await p.evaluate(() => [...document.querySelectorAll('a[data-origem]')].map(a => [a.dataset.origem, a.getAttribute('href'), a.textContent.trim()]));
  ok(botoes.length === 3 && botoes.every(([, h]) => h === '/contratar.html?plano=gestao&ciclo=mensal') && botoes.map(b => b[0]).join() === 'precos_pagina_menu,precos_pagina_topo,precos_pagina_final',
    'uma chamada só: os botões levam ao contratar sem a origem no endereço (precos_pagina_menu, precos_pagina_topo e precos_pagina_final)');
  ok(botoes.filter(b => b[0] !== 'precos_pagina_menu').every(b => b[2] === 'Começar 7 dias grátis'), 'a chamada é "Começar 7 dias grátis"');
  const perguntas = p.locator('details.pergunta');
  ok(await perguntas.count() >= 3, `as perguntas de preço (${await perguntas.count()})`);
  await perguntas.first().locator('summary').click();
  ok(await perguntas.first().locator('p').isVisible(), 'a primeira pergunta abre com um toque');
  await p.locator('details.menu-m > summary').click();
  ok(await p.locator('.menu-m-lista a[href="/precos/"]').isVisible(), 'o menu do celular tem "Preços" para /precos/');
  ok(await p.locator('footer.rodape a[href="/precos/"]').count() === 1, 'o rodapé tem "Planos e preços" para /precos/');
  await p.goto(site.base + '/', { waitUntil: 'load' });
  ok(await p.locator('footer a[href="/precos/"]').count() === 1, 'a página inicial tem o link no rodapé');
  ok(await p.locator('#planos').count() === 1, 'a seção de planos da página inicial continua');
  await ctx.close();
}
await browser.close(); site.fechar();
console.log(falhas ? `${falhas} falha(s).` : 'Página de preços: tudo certo.');
process.exit(falhas ? 1 : 0);
