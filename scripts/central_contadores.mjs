// Central RXSync: os números nos botões (AF-24 do ajuste fino, rxsync-sistema DEC-275). Os avisos não lidos aparecem no
// botão Avisos (menu, trilho do iPad em pé e barra do celular), e o "Mais" do celular e do trilho soma o número das seções
// que ficam nele (a Saúde do sistema). Só o contador do Hoje é vermelho; os outros ficam em cinza (um aviso por vez,
// rxsync-sistema DEC-367, etapa 4 do refino visual). Com o servidor SIMULADO (scripts/central_simulado.mjs: nada sai para a internet).
// Uso (precisa do Playwright): node scripts/central_contadores.mjs
import { abrirNavegador, servirSite, entrar, CHAVES_LIGADAS } from './central_simulado.mjs';
let falhas = 0; const ok = (c, m) => { if (!c) { console.log('✗ ' + m); falhas++; } else console.log('✓ ' + m); return c; };
const site = await servirSite(); const browser = await abrirNavegador();
const numero = async (page, sel, rotulo) => {
  const b = page.locator(sel, { hasText: rotulo }).first();
  const t = await b.locator('.contador').allTextContents();
  return t.length ? Number(t[0]) : 0;
};
for (const [largura, barra] of [[390, '#barra button'], [820, '#trilho button'], [1280, '#lateral .item-nav']]) {
  const ctx = await browser.newContext({ viewport: { width: largura, height: 900 } });
  const page = await ctx.newPage(); page.setDefaultTimeout(15000);
  const erros = []; page.on('pageerror', e => erros.push(String(e)));
  await entrar(page, site.base, CHAVES_LIGADAS(), [], {});
  await page.waitForFunction(() => document.querySelector('.contador'));
  ok(await numero(page, barra, 'Avisos') === 4, `${largura} px: o botão Avisos mostra os 4 avisos não lidos`);
  if (largura < 1024) ok(await numero(page, barra, 'Mais') > 0, `${largura} px: o "Mais" mostra o número das seções que ficam nele`);
  const vermelhos = await page.locator(barra).evaluateAll(bs => bs.filter(b => b.querySelector('.contador') && getComputedStyle(b.querySelector('.contador')).backgroundColor === 'rgb(180, 35, 24)').map(b => b.textContent.replace(/\d+/g, '').trim()));
  ok(vermelhos.length === 1 && vermelhos[0] === 'Hoje', `${largura} px: só o contador do Hoje é vermelho (achei: ${vermelhos.join(', ') || 'nenhum'})`);
  ok(!erros.length, `${largura} px: sem erro de script` + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}
await browser.close(); site.fechar();
console.log(falhas ? `${falhas} falha(s).` : 'Tudo certo: os números nos botões.');
process.exit(falhas ? 1 : 0);
