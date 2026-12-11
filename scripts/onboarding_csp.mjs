// Os endereços antigos do formulário da implantação (onboarding.html) e da conexão do WhatsApp (conectar.html): saíram
// no CP-5 do cadastro progressivo (rxsync-sistema DEC-301) e viraram páginas que só levam ao painel, porque os e-mails
// antigos ainda têm os links. Com a regra de segurança (CSP) ligada, em 390 px e no computador, com e sem o ?t= antigo:
//   1. a regra está na página, sem script nenhum, e bloqueia de verdade (um script escrito depois não roda);
//   2. a página abre sem bloqueio, sem rolar para o lado, e nada vai para a internet (nem ao n8n);
//   3. "Entrar no painel" leva a /painel/#codigo, que abre direto a tela "Entrar com um código" (o campo do e-mail).
// Uso (precisa do Playwright): node scripts/onboarding_csp.mjs
import { abrirNavegador, servirSite } from './central_simulado.mjs';
import { contextoCsp, regraDa, provarBloqueio, conferidor } from './csp_teste.mjs';
const { ok, semBloqueio, falhas } = conferidor();
const TOKEN = 'cd'.repeat(32);
const site = await servirSite(); const browser = await abrirNavegador();
for (const pagina of ['onboarding.html', 'conectar.html']) for (const largura of [390, 1280]) {
  const chamadas = [];
  const { ctx, page, erros } = await contextoCsp(browser, { responder: (caminho, b) => { chamadas.push(caminho); return { ok: false }; }, viewport: { width: largura, height: 844 } });
  const nome = `${pagina} (${largura} px)`;
  await page.goto(`${site.base}/${pagina}?t=${TOKEN}`, { waitUntil: 'load' });
  ok(await page.locator('script').count() === 0, `${nome}: nenhum script na página`);
  const regra = await regraDa(page);
  ok(/default-src 'none'/.test(regra) && /script-src 'none'/.test(regra) && /connect-src 'none'/.test(regra) && await provarBloqueio(page), `${nome}: a regra está na página, sem script, e bloqueia de verdade`);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${nome}: sem rolar para o lado`);
  await semBloqueio(page, nome);
  const link = page.getByRole('link', { name: 'Entrar no painel' });
  ok(await link.getAttribute('href') === '/painel/#codigo', `${nome}: "Entrar no painel" leva ao painel, na entrada por código`);
  if (largura === 390) {
    await Promise.all([page.waitForURL(u => u.pathname === '/painel/'), link.click()]);
    // O #codigo abre direto a tela "Entrar com um código" (o botão "Entrar só com um código no e-mail" da entrada fica
    // escondido): confere o título e o campo do e-mail visível.
    await page.locator('#entTitulo').filter({ hasText: 'Entrar com um código' }).waitFor({ timeout: 8000 }).catch(() => {});
    ok(await page.locator('#entTitulo').innerText() === 'Entrar com um código' && await page.locator('#entEmailPedir').isVisible(), `${nome}: o painel abre na entrada por código`);
  }
  ok(!chamadas.length, `${nome}: nada vai ao n8n`);
  ok(!erros.length, `${nome}: sem erro de script` + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}
await browser.close(); site.fechar();
console.log(falhas() ? `${falhas()} falha(s).` : 'Tudo certo: os endereços antigos do onboarding e do conectar levam ao painel, sem script.');
process.exit(falhas() ? 1 : 0);
