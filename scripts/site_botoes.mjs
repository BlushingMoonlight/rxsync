// Nenhum botão, aba, etiqueta ou link de rodapé quebra linha nem fica cortado (pedido do Jean, 23/12/2026), a 344 (o menor
// Galaxy dobrável), 384 (Galaxy S26) e 820 px (iPad), nas páginas de venda, num guia e na Política. Na página inicial, também:
//   1. as dobras (<details>) abertas, os dois ciclos dos planos e todas as abas das Dúvidas;
//   2. os botões têm a mesma altura e o mesmo canto, e os empilhados e os pares, a mesma largura;
//   3. o título da abertura tem até 3 linhas no celular, e os das seções, até 2;
//   5. a 320, 344 e 360 px, a página não rola para o lado, e a dobra "Implantação completa" mostra só "R$ 999", com a seta dentro;
//   4. a abertura inteira, com o produto, cabe na primeira tela do celular (384×832), e a página não passa de 11.000 px no
//      celular nem de 8.000 px no computador (1440 px).
// Nada sai para a internet. Uso (precisa do Playwright): node scripts/site_botoes.mjs   (NAVEGADOR=webkit: o motor do Safari)
import { abrirNavegador, servirSite } from './central_simulado.mjs';
let falhas = 0; const ok = (c, m) => { if (!c) falhas++; console.log((c ? '✓ ' : '✗ ') + m); };
const PAGINAS = ['', 'precos/', 'painel-da-clinica/', 'guias/', 'guias/cfm-whatsapp/', 'privacidade.html', 'contratar.html'];
const site = await servirSite(), browser = await abrirNavegador();
const abrir = async (w, h, pg, cookies = 'nao') => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
  if (cookies) await ctx.addInitScript(c => { try { localStorage.setItem('rx_cookies', c); } catch { /* nada */ } }, cookies);
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  const p = await ctx.newPage(); await p.goto(site.base + '/' + pg, { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready);
  return { ctx, p };
};
// As peças que não podem quebrar: o texto numa linha só, dentro da peça, da tela e de quem a corta.
const ruins = p => p.evaluate(() => {
  const PECAS = 'a.btn, button:not([data-faq]), [role="tab"], .btn, .tag, .link, .mt-selo, .dia-ok, .topo-cta, .rodape a, summary, .campo label, thead th';
  const W = document.documentElement.clientWidth, fora = [];
  for (const e of new Set(document.querySelectorAll(PECAS))) {
    if (!e.getClientRects().length || getComputedStyle(e).visibility === 'hidden' || e.closest('[aria-hidden="true"], .sr, .pular') || !e.textContent.trim()) continue;
    if (e.matches('th') && e.closest('.doc')) continue;   // as tabelas dos documentos rolam dentro delas
    if (e.closest('details:not([open])') && !e.matches('summary')) continue;   // dentro de um menu ou dobra fechada: conferido depois de abrir
    if (e.matches('summary') && /\?$/.test(e.textContent.trim())) continue;   // a pergunta inteira pode ocupar duas linhas
    const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), rs = [];
    for (let n; (n = w.nextNode());) if (n.nodeValue.trim() && !n.parentElement.closest('.sr')) { const g = document.createRange(); g.selectNodeContents(n); rs.push(...g.getClientRects()); }
    const r = rs.filter(x => x.width > 1 && x.height > 4); if (!r.length) continue;
    const topo = Math.min(...r.map(x => x.top)), fim = Math.max(...r.map(x => x.bottom)), linha = Math.max(...r.map(x => x.height)), esq = Math.min(...r.map(x => x.left)), dir = Math.max(...r.map(x => x.right)), c = e.getBoundingClientRect();
    const nome = '"' + e.textContent.trim().replace(/\s+/g, ' ').slice(0, 40) + '"';
    if (fim - topo > linha * 1.5) fora.push(nome + ' em mais de uma linha');
    else if (dir > c.right + 1 || esq < c.left - 1) fora.push(nome + ' passa da própria caixa');
    else if (e.matches('summary') && e.scrollWidth > e.clientWidth + 1) fora.push(nome + ' empurra a seta para fora da linha');
    else if (dir > W || esq < 0) fora.push(nome + ' passa da tela');
    else for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) if (getComputedStyle(a).overflowX !== 'visible') { const k = a.getBoundingClientRect(); if (dir > k.right + 1 || esq < k.left - 1) { fora.push(nome + ' cortado na borda'); break; } }
  }
  return [...new Set(fora)];
});
for (const w of [344, 384, 820]) for (const pg of PAGINAS) {
  const { ctx, p } = await abrir(w, w < 700 ? 832 : 1180, pg), L = `/${pg} (${w} px)`;
  let r = await ruins(p);
  await p.evaluate(() => document.querySelectorAll('main details').forEach(d => { d.open = true; }));
  r.push(...await ruins(p));
  if (!pg) {
    await p.locator('button[data-ciclo="anual"]').click(); r.push(...await ruins(p));
    for (const aba of await p.locator('[data-faq-tab]').all()) { await aba.click(); r.push(...await ruins(p)); }
    await p.locator('#mtSug button').first().click(); await p.locator('#mtContato').waitFor(); r.push(...await ruins(p));
    await p.locator('#mtRecusar').click(); r.push(...await ruins(p));
  }
  if (w < 700 && pg !== 'contratar.html') { await p.evaluate(() => scrollTo(0, 0)); await p.locator(pg ? '.menu-m > summary' : '#mobile-menu-btn').click().catch(() => {}); r.push(...await ruins(p)); }
  r = [...new Set(r)];
  ok(!r.length, 'todo botão, aba e etiqueta numa linha, sem corte: ' + L + (r.length ? '\n    ' + r.join('\n    ') : ''));
  await ctx.close();
}
// A dobra "Implantação completa" com o preço na linha, e a página sem rolar para o lado, nos celulares estreitos.
for (const w of [320, 344, 360]) {
  const { ctx, p } = await abrir(w, 780, ''), L = ` (${w} px)`;
  const r = await p.evaluate(() => { const s = [...document.querySelectorAll('.planos-dobras summary')].find(e => /Implantação completa/.test(e.textContent)); return { largo: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth), dentro: s.scrollWidth <= s.clientWidth, texto: s.innerText.replace(/\s+/g, ' ').trim() }; });
  ok(r.largo <= w && r.dentro && r.texto === 'Implantação completa R$ 999', `a página não rola para o lado, e a dobra da implantação mostra o preço com a seta dentro (${r.texto}; ${r.largo} px)` + L);
  await ctx.close();
}
for (const w of [344, 384, 820, 1440]) {
  const { ctx, p } = await abrir(w, { 344: 882, 384: 832, 820: 1180, 1440: 900 }[w], ''), L = ` (${w} px)`;
  const r = await p.evaluate(() => {
    const linhas = e => { const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), t = new Set(); for (let n; (n = w.nextNode());) { const g = document.createRange(); g.selectNodeContents(n); for (const x of g.getClientRects()) if (x.width > 1) t.add(Math.round(x.top / 6)); } return t.size; };
    const vis = [...document.querySelectorAll('main .btn')].filter(e => e.offsetParent), px = e => Math.round(e.getBoundingClientRect().height);
    return { alturas: [...new Set(vis.map(px))], cantos: [...new Set(vis.map(e => getComputedStyle(e).borderRadius))],
      pares: [...document.querySelectorAll('.acoes-par')].every(a => new Set([...a.children].map(b => Math.round(b.getBoundingClientRect().width))).size === 1),
      h1: linhas(document.querySelector('h1')), h2: [...document.querySelectorAll('main h2')].filter(h => linhas(h) > 2).map(h => h.textContent),
      abertura: Math.round(document.querySelector('.hero').getBoundingClientRect().bottom), altura: document.documentElement.scrollHeight };
  });
  ok(r.alturas.length === 1 && r.cantos.length === 1 && r.pares, 'os botões têm uma altura e um canto só, e os pares, a mesma largura' + L + (r.alturas.length > 1 ? ': ' + r.alturas.join(', ') : ''));
  ok(r.h1 <= 3 && !r.h2.length, 'o título da abertura em até 3 linhas, e os das seções em até 2' + L + (r.h2.length ? ': ' + r.h2.join(' | ') : ''));
  if (w !== 820) ok(r.altura <= (w < 700 ? 11000 : 8000), `a página tem ${r.altura} px de altura` + L);
  ok(r.abertura <= (w < 700 ? 832 : w === 820 ? 1180 : 900), `a abertura cabe na primeira tela, com o produto (${r.abertura} px)` + L);
  await ctx.close();
}
await browser.close(); site.fechar();
console.log(falhas ? `${falhas} falha(s).` : 'Tudo certo: nenhum botão, aba ou etiqueta quebra linha.');
process.exit(falhas ? 1 : 0);
