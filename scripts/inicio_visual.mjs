// O visual da página inicial (rxsync-sistema DEC-497), a 1440, 1280, 1024, 820 e 390 px, com tudo o que é de fora bloqueado (nada
// sai para a internet):
//   1. na primeira tela, nem o botão do chat nem o balão "Dúvidas? Fale com a gente" aparecem (nem depois dos 12 segundos
//      do balão): eles cobriam o celular da abertura; passando a abertura, o botão aparece e abre a janela;
//   2. o aviso de cookies é uma faixa embaixo, com os dois botões iguais ("Aceitar" e "Só os necessários");
//   3. o destaque da abertura fica em cima da consulta de Juliana M. na foto (o lugar que o scripts/site_prints.mjs mediu);
//   4. todas as fotos carregam ao rolar, nada rola para o lado e nenhuma letra tem menos de 12 px;
//   5. o teclado: "Pular para o conteúdo" é o primeiro, as abas do painel andam pelas setas, a pergunta abre com Enter, e o
//      foco aparece (o contorno), também nas áreas escuras;
//   6. o leitor de tela: um h1 só, toda foto com texto alternativo ou escondida, e as partes da página com nome.
// Uso (precisa do Playwright): node scripts/inicio_visual.mjs   (NAVEGADOR=webkit roda no motor do Safari)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { abrirNavegador, servirSite } from './central_simulado.mjs';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { destaque } = JSON.parse(fs.readFileSync(path.join(RAIZ, 'assets/painel-da-clinica/site-prints.json'), 'utf8'));
let falhas = 0; const ok = (c, m) => { if (!c) falhas++; console.log((c ? '✓ ' : '✗ ') + m); };
const site = await servirSite(), browser = await abrirNavegador();
async function abrir(w, h, { cookies = 'nao', relogio = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
  if (cookies) await ctx.addInitScript(c => { try { localStorage.setItem('rx_cookies', c); } catch { /* nada */ } }, cookies);
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  const p = await ctx.newPage(); p.setDefaultTimeout(10000); const erros = []; p.on('pageerror', e => erros.push(String(e)));
  if (relogio) await p.clock.install();
  await p.goto(site.base + '/', { waitUntil: 'load' });
  return { ctx, p, erros };
}
const escondido = p => p.evaluate(() => [...document.querySelectorAll('.rxc-chat, .rxc-dica')].every(e => getComputedStyle(e).visibility === 'hidden'));
for (const [w, h] of [[1440, 900], [1280, 800], [1024, 768], [820, 1180], [390, 844]]) {
  const L = ` (${w} px)`;
  // 1
  {
    const { ctx, p } = await abrir(w, h, { relogio: true });
    await p.locator('.rxc-chat').waitFor({ state: 'attached' });
    ok(await escondido(p), 'na primeira tela, o botão do chat não aparece' + L);
    await p.clock.runFor(14000);
    ok(await p.locator('.rxc-dica').count() === 0 && await escondido(p), 'depois de 14 segundos na primeira tela, nem o botão nem o balão' + L);
    await p.evaluate(() => document.getElementById('duvidas').scrollIntoView({ behavior: 'instant' }));
    await p.waitForFunction(() => getComputedStyle(document.querySelector('.rxc-chat')).visibility === 'visible');
    await p.clock.runFor(4000);
    ok(await p.locator('.rxc-dica').isVisible(), 'passada a abertura, o botão e o balão aparecem' + L);
    await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await p.waitForFunction(() => document.documentElement.classList.contains('abertura-avista'));
    ok(await escondido(p), 'de volta ao começo, somem de novo' + L);
    await ctx.close();
  }
  // 2
  {
    const { ctx, p } = await abrir(w, h, { cookies: null });
    await p.locator('.rxc-aviso').waitFor(); await p.waitForFunction(() => getComputedStyle(document.querySelector('.rxc-aviso')).position === 'fixed');
    const r = await p.evaluate(() => { const a = document.querySelector('.rxc-aviso').getBoundingClientRect(), e = s => { const c = getComputedStyle(document.querySelector(s)); return [c.backgroundColor, c.color, c.borderColor, c.fontWeight, c.fontSize, c.minHeight].join(); };
      return { largura: Math.round(a.width), altura: a.height, base: Math.round(innerHeight - a.bottom), iguais: e('.rxc-sim') === e('.rxc-nao'), cta: document.querySelector('.hero-ctas .btn').getBoundingClientRect().bottom <= a.top }; });
    ok(r.largura === w && r.base === 0 && r.altura <= (w < 700 ? 140 : 72), `o aviso de cookies é uma faixa embaixo (${Math.round(r.altura)} px de altura)` + L);
    ok(r.iguais, '"Aceitar" e "Só os necessários" são iguais' + L); ok(r.cta, 'o aviso não cobre o botão principal' + L);
    await ctx.close();
  }
  // 3 e 4
  const { ctx, p, erros } = await abrir(w, h);
  if (w >= 700) {
    const med = destaque[w < 1024 ? 'hero820' : 'hero'];
    const d = await p.evaluate(() => { const t = document.querySelector('.palco .janela img').getBoundingClientRect(), a = document.querySelector('.alvo').getBoundingClientRect(); return { x: (a.x - t.x) / t.width * 100, y: (a.y - t.y) / t.height * 100, largura: a.width / t.width * 100, altura: a.height / t.height * 100 }; });
    ok(Object.keys(med).every(k => Math.abs(med[k] - d[k]) < 0.4), 'o destaque fica em cima da consulta de Juliana' + L + (Object.keys(med).every(k => Math.abs(med[k] - d[k]) < 0.4) ? '' : ' ' + JSON.stringify({ med, d })));
  }
  const H = await p.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y < H; y += h * 0.7) { await p.evaluate(v => scrollTo({ top: v, behavior: 'instant' }), y); await p.waitForTimeout(90); }
  // a foto que só carrega ao chegar: vai até ela e espera (numa máquina cheia, a rolagem passa antes de ela chegar)
  for (const foto of await p.locator('img').all()) if (await foto.isVisible()) { await foto.scrollIntoViewIfNeeded(); await p.waitForFunction(i => i.complete && i.naturalWidth > 0, await foto.elementHandle(), { timeout: 8000 }).catch(() => {}); }
  const r = await p.evaluate(() => ({
    rola: document.documentElement.scrollWidth > innerWidth,
    quebradas: [...document.images].filter(i => i.offsetParent && !(i.complete && i.naturalWidth)).map(i => i.getAttribute('src')),
    miuda: [...document.querySelectorAll('body *')].filter(e => e.getClientRects().length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12).length,
    h1: document.querySelectorAll('h1').length, semAlt: [...document.images].filter(i => !i.hasAttribute('alt')).length,
    semNome: [...document.querySelectorAll('button, a[href], input:not([type=hidden]), select')].filter(e => e.offsetParent && !e.closest('[aria-hidden="true"]') && !(e.textContent.trim() || e.getAttribute('aria-label') || (e.labels && e.labels.length))).length
  }));
  ok(!r.rola, 'nada rola para o lado' + L); ok(!r.quebradas.length, 'todas as fotos carregam' + L + (r.quebradas.length ? ': ' + r.quebradas.join(', ') : '')); ok(!r.miuda, 'nenhuma letra com menos de 12 px' + L);
  ok(r.h1 === 1 && !r.semAlt && !r.semNome, 'um h1, toda foto com texto alternativo e todo botão, link e campo com nome' + L + (r.semNome ? ` (${r.semNome} sem nome)` : ''));
  // 5 (no Safari, o Tab só passa pelos links com um ajuste do aparelho: o foco vai direto ao elemento)
  if (w === 1440 || w === 390) {
    if (process.env.NAVEGADOR !== 'webkit') {
      await p.goto(site.base + '/'); await p.keyboard.press('Tab');
      ok(await p.evaluate(() => document.activeElement.classList.contains('pular') && document.activeElement.getBoundingClientRect().left >= 0), 'o primeiro Tab mostra "Pular para o conteúdo"' + L);
    }
    await p.locator('#aba-hoje').focus(); await p.keyboard.press('ArrowRight');
    ok(await p.evaluate(() => document.activeElement.id === 'aba-agenda' && !document.getElementById('tela-agenda').hidden && document.getElementById('tela-hoje').hidden), 'as abas do painel andam pela seta' + L);
    const perg = p.locator('.faq-panel:not(.hidden) [data-faq]').first(); await perg.focus(); await p.keyboard.press('Enter');
    ok(await perg.getAttribute('aria-expanded') === 'true', 'a pergunta abre com Enter' + L);
    const contorno = await p.evaluate(() => ['.rodape a', '#seguranca a', '.hero-ctas .btn'].map(s => { const e = document.querySelector(s); e.focus({ focusVisible: true }); const c = getComputedStyle(e); return c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) >= 2; }));
    ok(contorno.every(Boolean), 'o foco aparece no rodapé, na Segurança e na abertura' + L);
  }
  ok(!erros.length, 'sem erro de script' + L + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}
await browser.close(); site.fechar();
console.log(falhas ? `${falhas} falha(s).` : 'Tudo certo: o visual da página inicial.');
process.exit(falhas ? 1 : 0);
