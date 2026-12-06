// Teste do chat da Maria no site (rxsync-sistema DEC-266; o desenho em docs/front/chat-maria.md, lá), com o n8n
// SIMULADO (nada sai para a internet; dados inventados). Confere:
//   1. a janela abre em cada página com o botão do canto (a regra de segurança não bloqueia nada), de 360 a 1024 px, sem
//      rolar para o lado, sem texto cortado nem letra abaixo de 12 px; modal no celular (o resto inerte), não modal do
//      iPad em diante; "Esc" fecha e o foco volta ao botão;
//   2. com a Maria atendendo: o aviso de IA no começo, uma sugestão, a caixa desmarcada (nada sai), o WhatsApp errado,
//      o envio (a caixa, a página sem a query, a campanha, o campo-isca vazio) e o "Enviado" com o final do WhatsApp;
//   3. a reserva (o estado sem resposta em 3 segundos): "Enviar para a equipe", sem o chat da equipe (o Chatwoot saiu
//      do site no passo 16, rxsync-sistema DEC-288): a dúvida vai à equipe pela Central;
//   4. sem internet: "Não consegui enviar" e "Tentar de novo", com a dúvida e o contato guardados na janela;
//   5. o limite (3 por WhatsApp por hora) e o "Quero falar com uma pessoa"; o teto geral (30 por hora, rxsync-sistema
//      DEC-268): "Chegaram muitos pedidos agora", sem pedir para conferir a internet;
//   6. nada fica no navegador (nem a dúvida, nem o nome, nem o WhatsApp).
// Uso (precisa do Playwright): node scripts/chat_maria.mjs   (NAVEGADOR=webkit roda no motor do Safari)
import { abrirNavegador, servirSite } from './central_simulado.mjs';
import { contextoCsp, conferidor } from './csp_teste.mjs';

const { ok, semBloqueio, falhas } = conferidor();
const site = await servirSite(); const browser = await abrirNavegador();
const PAGINAS = ['/', '/contratar.html', '/onboarding.html?t=tok-inventado', '/conectar.html?t=tok-inventado', '/assistente-whatsapp-clinica/', '/painel-da-clinica/', '/precos/'];
const LARGURAS = [360, 390, 820, 1024];
const DUVIDA = 'Funciona com o Reservio que uso hoje na clínica?';

// O n8n simulado: o estado e o envio, com o comportamento escolhido em cada parte do teste.
let modo = { maria: true, envio: 'ok' };
const responder = (caminho, b) => {
  if (caminho !== 'chat-maria') return { ok: true };
  if (b.acao === 'estado') return { maria: modo.maria };
  if (modo.envio === 'limite') return { __status: 429, ok: false, motivo: 'limite' };
  if (modo.envio === 'ocupado') return { __status: 503, ok: false, motivo: 'ocupado' };
  return { ok: true, rota: modo.maria ? 'maria' : 'equipe', final: String(b.telefone || '').replace(/\D/g, '').slice(-4) };
};
async function abrirPagina(caminho, largura, extra = {}) {
  const c = await contextoCsp(browser, { responder, antes: { fn: () => { try { localStorage.setItem('rx_cookies', 'nao'); } catch (e) {} } }, viewport: { width: largura, height: largura < 600 ? 780 : 900 }, ...extra });
  await c.page.goto(site.base + caminho);
  return c;
}
// A janela não pode fazer a página rolar para o lado: a largura com ela aberta não passa da largura antes de abrir (nem da
// tela). A largura da própria página é conferida pelos testes dela (site_celular e os de cada página).
const larguraPagina = page => page.evaluate(() => document.documentElement.scrollWidth);
const largo = (page, antes) => page.evaluate(a => document.documentElement.scrollWidth <= Math.max(a || 0, innerWidth) + 1, antes);
const letrasOk = page => page.evaluate(() => [...document.querySelectorAll('.rxm-janela *')].filter(e => e.childNodes.length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()))
  .every(e => parseFloat(getComputedStyle(e).fontSize) >= 12));
const cortado = page => page.evaluate(() => { const j = document.querySelector('.rxm-janela').getBoundingClientRect();
  return [...document.querySelectorAll('.rxm-janela button, .rxm-janela input:not(#rxm-website), .rxm-janela textarea, .rxm-janela p')].filter(e => e.offsetParent)
    .some(e => { const r = e.getBoundingClientRect(); return r.right > j.right + 1 || r.left < j.left - 1 || e.scrollWidth > e.clientWidth + 1; }); });

const qualCortado = page => page.evaluate(() => { const j = document.querySelector('.rxm-janela').getBoundingClientRect();
  return [...document.querySelectorAll('.rxm-janela button, .rxm-janela input:not(#rxm-website), .rxm-janela textarea, .rxm-janela p')].filter(e => e.offsetParent)
    .filter(e => { const r = e.getBoundingClientRect(); return r.right > j.right + 1 || r.left < j.left - 1 || e.scrollWidth > e.clientWidth + 1; })
    .map(e => `${e.tagName.toLowerCase()}.${e.className} "${(e.textContent || e.placeholder || '').trim().slice(0, 40)}" ${Math.round(e.scrollWidth)}>${e.clientWidth}`).join(' | '); });

// 1. Cada página, cada largura: abrir, olhar, fechar.
for (const caminho of PAGINAS) for (const w of LARGURAS) {
  const { ctx, page } = await abrirPagina(caminho, w);
  const nome = `${caminho.split('?')[0]} em ${w} px`;
  const larguraAntes = await larguraPagina(page);
  await page.click('.rxc-chat');
  await page.getByText('Oi, eu sou a Maria, a assistente virtual da RXSync.').waitFor();
  ok(await page.evaluate(() => document.activeElement && document.activeElement.id === 'rxm-duvida'), `${nome}: a janela abre com o foco no campo da dúvida`);
  const modal = await page.evaluate(() => document.querySelector('.rxm-janela').getAttribute('aria-modal'));
  const inerte = await page.evaluate(() => [...document.body.children].filter(c => !c.classList.contains('rxm-janela') && c.tagName !== 'SCRIPT').every(c => c.hasAttribute('inert')));
  ok(w < 600 ? modal === 'true' && inerte : modal === 'false' && !inerte, `${nome}: ${w < 600 ? 'modal, o resto da página inerte' : 'não modal, a página usável atrás'}`);
  const prob = [!(await largo(page, larguraAntes)) && 'a janela faz rolar para o lado', !(await letrasOk(page)) && 'letra abaixo de 12 px', (await cortado(page)) && 'cortado: ' + await qualCortado(page)].filter(Boolean).join('; ');
  ok(!prob, `${nome}: sem rolar para o lado, sem texto cortado, nada abaixo de 12 px${prob ? ' (' + prob + ')' : ''}`);
  await page.keyboard.press('Escape');
  ok(await page.locator('.rxm-janela').isHidden() && await page.evaluate(() => document.activeElement && document.activeElement.classList.contains('rxc-chat')), `${nome}: "Esc" fecha e o foco volta ao botão`);
  ok(await page.evaluate(() => !document.querySelector('[inert]')), `${nome}: ao fechar, nada fica inerte`);
  await semBloqueio(page, nome);
  await ctx.close();
}

// 2. Com a Maria: a sugestão, a caixa, o WhatsApp e o envio (no contratar, com a campanha na aba e a query na página).
{
  modo = { maria: true, envio: 'ok' };
  const { ctx, page, chamadas } = await abrirPagina('/contratar.html?utm_source=google&utm_campaign=verao&gclid=XYZ', 390);
  await page.click('.rxc-chat');
  await page.getByRole('button', { name: 'Quanto custa?' }).click();
  await page.getByText('Boa pergunta. Para onde eu mando a resposta?').waitFor();
  ok(await page.evaluate(() => document.activeElement && document.activeElement.id === 'rxm-nome'), 'a sugestão leva ao contato, com o foco no nome');
  ok(await page.locator('.rxm-janela').getByText('Aceito que a RXSync fale comigo pelo WhatsApp, inclusive pela assistente virtual dela.').count() === 1, 'a caixa com o texto da DEC-259, palavra por palavra');
  await page.fill('#rxm-nome', 'Pessoa Inventada'); await page.fill('#rxm-zap', '(48) 90000-0701');
  await page.getByRole('button', { name: 'Receber a resposta no WhatsApp' }).click();
  await page.getByText('A resposta só chega pelo WhatsApp. Marque a caixa para receber').waitFor();
  ok(!chamadas.some(c => c.corpo.acao === 'enviar'), 'a caixa desmarcada: nada sai do navegador');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.id === 'rxm-caixa'), 'a caixa desmarcada: o foco vai à caixa');
  await page.fill('#rxm-zap', '90000-07');
  await page.check('#rxm-caixa');
  await page.getByRole('button', { name: 'Receber a resposta no WhatsApp' }).click();
  await page.getByText('Confira o WhatsApp: o DDD e o número, só com números.').waitFor();
  ok(!chamadas.some(c => c.corpo.acao === 'enviar'), 'o WhatsApp sem DDD: nada sai');
  await page.fill('#rxm-zap', '(48) 90000-0701');
  await page.getByRole('button', { name: 'Receber a resposta no WhatsApp' }).click();
  await page.getByText('Vou responder no seu WhatsApp terminado em 0701, em poucos minutos.').waitFor();
  const env = chamadas.find(c => c.corpo.acao === 'enviar') || { corpo: {} };
  ok(env.origem === 'rxsync-site-2026' && env.corpo.aceite_whatsapp === true && env.corpo.duvida === 'Quanto custa?' && env.corpo.nome === 'Pessoa Inventada'
    && env.corpo.pagina === '/contratar.html' && env.corpo.utm_source === 'google' && env.corpo.utm_campaign === 'verao' && env.corpo.website === ''
    && !JSON.stringify(env.corpo).includes('XYZ'), 'o envio: a caixa, a dúvida, o nome, a página sem a query, a campanha, o campo-isca vazio e nunca o código do clique');
  const guardado = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + document.cookie);
  ok(!/Pessoa Inventada|0701|Quanto custa/.test(guardado), 'nada da conversa fica no navegador');
  await page.getByRole('button', { name: 'Enviar outra dúvida' }).click();
  ok(await page.evaluate(() => document.activeElement && document.activeElement.id === 'rxm-duvida' && !document.activeElement.value), '"Enviar outra dúvida" volta ao começo');
  await semBloqueio(page, 'o envio com a Maria');
  await ctx.close();
}

// 3. A reserva: o estado sem resposta em 3 segundos.
{
  modo = { maria: true, envio: 'ok' };
  const { ctx, page, chamadas } = await abrirPagina('/', 1024);
  // A rota da página vence a do contexto: o estado nunca responde; o envio segue para o n8n simulado.
  await page.route('**/webhook/chat-maria', r => {
    let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch {}
    if (r.request().method() === 'POST' && b.acao === 'estado') return; // fica sem resposta
    return r.fallback();
  });
  modo.maria = false;
  const t0 = Date.now();
  await page.click('.rxc-chat');
  await page.getByText('A Maria não está respondendo agora.').waitFor({ timeout: 6000 });
  ok(Date.now() - t0 < 5000, 'sem resposta do estado em 3 segundos, a janela abre na reserva');
  await page.fill('#rxm-duvida', DUVIDA); await page.getByRole('button', { name: 'Continuar' }).click();
  ok(await page.getByText('Boa pergunta.').count() === 0, 'na reserva, a Maria não fala');
  await page.fill('#rxm-nome', 'Pessoa Inventada'); await page.fill('#rxm-zap', '48900000702'); await page.check('#rxm-caixa');
  ok(await page.getByRole('button', { name: 'Prefere agora? Abrir o chat da equipe' }).count() === 0, 'na reserva, sem o chat da equipe (DEC-288)');
  await page.getByRole('button', { name: 'Enviar para a equipe' }).click();
  await page.getByText('Uma pessoa da RXSync responde no seu WhatsApp terminado em 0702, em horário comercial.').waitFor();
  ok(true, 'na reserva, "Enviar para a equipe" e o "Enviado" da equipe');
  await ctx.close();
}

// 4. Sem internet: não enviou; "Tentar de novo" com tudo guardado.
{
  modo = { maria: true, envio: 'ok' };
  const { ctx, page } = await abrirPagina('/painel-da-clinica/', 390);
  await page.click('.rxc-chat');
  await page.fill('#rxm-duvida', DUVIDA); await page.keyboard.press('Enter');
  await page.fill('#rxm-nome', 'Pessoa Inventada'); await page.fill('#rxm-zap', '48900000703'); await page.check('#rxm-caixa');
  // Sem internet: o envio cai (a rota da página vence a do contexto).
  const cair = r => r.abort('internetdisconnected');
  await page.route('**/webhook/chat-maria', cair);
  await page.getByRole('button', { name: 'Receber a resposta no WhatsApp' }).click();
  await page.getByText('Não consegui enviar.').waitFor({ timeout: 15000 });
  ok(await page.locator('.rxm-janela').getByText(DUVIDA).count() === 1, 'sem internet: "Não consegui enviar", com a dúvida na janela');
  await page.unroute('**/webhook/chat-maria', cair);
  await page.getByRole('button', { name: 'Tentar de novo' }).click();
  await page.getByText('terminado em 0703').first().waitFor();
  ok(true, '"Tentar de novo" envia com o nome e o WhatsApp guardados na janela');
  await ctx.close();
}

// 5. O limite e o pedido de uma pessoa.
{
  modo = { maria: true, envio: 'limite' };
  const { ctx, page } = await abrirPagina('/assistente-whatsapp-clinica/', 820);
  await page.click('.rxc-chat');
  await page.getByRole('button', { name: 'Quero falar com uma pessoa' }).click();
  await page.getByText('Claro. Eu combino com você pelo WhatsApp um horário para conversar com o Jean, da RXSync.').waitFor();
  ok(await page.getByRole('button', { name: 'Pedir o contato no WhatsApp' }).count() === 1 && await page.getByRole('button', { name: 'Prefere agora? Abrir o chat da equipe' }).count() === 0,
    '"Quero falar com uma pessoa": "Pedir o contato no WhatsApp", sem o chat da equipe (DEC-288)');
  await page.fill('#rxm-nome', 'Pessoa Inventada'); await page.fill('#rxm-zap', '48900000704'); await page.check('#rxm-caixa');
  await page.getByRole('button', { name: 'Pedir o contato no WhatsApp' }).click();
  await page.getByText('Recebemos várias dúvidas deste WhatsApp agora há pouco.').waitFor();
  ok(true, 'o limite: "Recebemos várias dúvidas deste WhatsApp agora há pouco."');
  await ctx.close();
}

// 5b. O teto geral do chat: o site recebeu muitos pedidos nesta hora; a pessoa espera e tenta de novo.
{
  modo = { maria: true, envio: 'ocupado' };
  const { ctx, page } = await abrirPagina('/', 390);
  await page.click('.rxc-chat');
  await page.fill('#rxm-duvida', DUVIDA); await page.keyboard.press('Enter');
  await page.fill('#rxm-nome', 'Pessoa Inventada'); await page.fill('#rxm-zap', '48900000705'); await page.check('#rxm-caixa');
  await page.getByRole('button', { name: 'Receber a resposta no WhatsApp' }).click();
  await page.getByText('Chegaram muitos pedidos agora.', { exact: false }).waitFor();
  ok(await page.getByText('Confira a internet', { exact: false }).count() === 0 && await page.getByRole('button', { name: 'Tentar de novo' }).count() === 1,
    'o teto geral: "Chegaram muitos pedidos agora", com "Tentar de novo" e sem pedir para conferir a internet');
  modo = { maria: true, envio: 'ok' };
  await page.getByRole('button', { name: 'Tentar de novo' }).click();
  await page.getByText('terminado em 0705').first().waitFor();
  ok(true, 'o teto geral: "Tentar de novo" envia quando o site volta a receber');
  await ctx.close();
}

await browser.close(); site.fechar();
console.log(falhas() ? `${falhas()} falha(s).` : 'Tudo certo: o chat da Maria abre em cada página e cada largura, e os estados respondem como no desenho.');
process.exit(falhas() ? 1 : 0);
