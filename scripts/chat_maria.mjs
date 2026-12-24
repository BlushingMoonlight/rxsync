// Teste do chat do site (rxsync-sistema DEC-266 e DEC-291; o desenho em docs/front/chat-maria.md, lá), com o n8n
// SIMULADO (nada sai para a internet; dados inventados). Confere:
//   1. a janela abre em cada página com o botão do canto (a regra de segurança não bloqueia nada), de 360 a 1024 px, sem
//      rolar para o lado, sem texto cortado nem letra abaixo de 12 px; modal no celular (o resto inerte), não modal do
//      iPad em diante; "Esc" fecha e o foco volta ao botão; o título "RXSync" e "Atendimento automatizado", sem o nome
//      "Maria" nem "assistente virtual" em nada que a pessoa vê ou ouve (DEC-291);
//   2. com o atendimento no ar: uma sugestão, a frase "Vamos continuar pelo WhatsApp." no lugar da caixa, o WhatsApp
//      errado, o envio (sem a caixa, a página sem a query, a campanha, o campo-isca vazio) e o "Enviado";
//   3. fora do ar (o estado sem resposta em 5 segundos, ou "não"): o formulário de contato, sem campo de dúvida e sem o chat
//      da equipe; na página inicial rola até o #contato com o foco no nome; nas outras (com data-chat-fora), abre /#contato
//      numa aba nova, sem perder o que foi preenchido; o estado perguntado de novo a cada abertura até o "sim"; nada para
//      escrever enquanto o estado não chega; e o pedido que o servidor manda à equipe no meio do caminho mostra que a
//      equipe responde;
//   4. sem internet: "Não consegui enviar" e "Tentar de novo", com a dúvida e o contato guardados na janela;
//   5. o limite (3 por WhatsApp por hora) e o "Quero falar com uma pessoa"; o teto geral (30 por hora, rxsync-sistema
//      DEC-268): "Chegaram muitos pedidos agora", sem pedir para conferir a internet;
//   6. nada fica no navegador (nem a dúvida, nem o nome, nem o WhatsApp).
// Uso (precisa do Playwright): node scripts/chat_maria.mjs   (NAVEGADOR=webkit roda no motor do Safari)
import { abrirNavegador, servirSite } from './central_simulado.mjs';
import { contextoCsp, conferidor } from './csp_comum.mjs';

const { ok, semBloqueio, falhas } = conferidor();
const site = await servirSite(); const browser = await abrirNavegador();
// O onboarding.html e o conectar.html saíram da lista com o CP-5 (rxsync-sistema DEC-301): só levam ao painel, sem script e sem chat.
const PAGINAS = ['/', '/contratar.html', '/painel-da-clinica/', '/precos/'];
const LARGURAS = [360, 390, 820, 1024];
const DUVIDA = 'Funciona com o Reservio que uso hoje na clínica?';

// O n8n simulado: o estado e o envio, com o comportamento escolhido em cada parte do teste.
let modo = { maria: true, envio: 'ok' };
const responder = (caminho, b) => {
  if (caminho !== 'chat-maria') return { ok: true };
  if (b.acao === 'estado') return { maria: modo.maria };
  if (modo.envio === 'limite') return { __status: 429, ok: false, motivo: 'limite' };
  if (modo.envio === 'ocupado') return { __status: 503, ok: false, motivo: 'ocupado' };
  return { ok: true, rota: modo.maria && modo.envio !== 'equipe' ? 'maria' : 'equipe', final: String(b.telefone || '').replace(/\D/g, '').slice(-4) };
};
async function abrirPagina(caminho, largura, { referer, ...extra } = {}) {
  const c = await contextoCsp(browser, { responder, antes: { fn: () => { try { localStorage.setItem('rx_cookies', 'nao'); } catch (e) {} } }, viewport: { width: largura, height: largura < 600 ? 780 : 900 }, ...extra });
  await c.page.goto(site.base + caminho, referer ? { referer } : undefined);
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

// Na página inicial e na do painel, o botão do chat fica escondido com a abertura ([data-abertura]) na tela (DEC-497) e com o
// teste ao vivo na tela: desce até o fim da página e toca.
const tocarChat = async page => {
  if (page.viewportSize().width < 1024) {   // no celular e no iPad em pé: "Falar no chat", no menu do topo ou no fim do contratar
    const menu = page.locator('#mobile-menu-btn, .menu-m > summary');
    if (await menu.count()) await menu.click();
    await page.locator('[data-chat-menu]').click();
    return;
  }
  if (await page.locator('[data-abertura]').count()) await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
  await page.locator('.rxc-chat').click();
};
// 1. Cada página, cada largura: abrir, olhar, fechar.
for (const caminho of PAGINAS) for (const w of LARGURAS) {
  const { ctx, page } = await abrirPagina(caminho, w);
  const nome = `${caminho.split('?')[0]} em ${w} px`;
  const larguraAntes = await larguraPagina(page);
  await tocarChat(page);
  await page.getByText('Escreva sua dúvida aqui. A resposta chega no seu WhatsApp, em poucos minutos.').waitFor();
  if (w === 390) {
    const visto = await page.evaluate(() => { const j = document.querySelector('.rxm-janela');
      return j.innerText + ' ' + [...j.querySelectorAll('[aria-label]'), j].map(e => e.getAttribute('aria-label') || '').join(' ') + ' ' + (document.querySelector('.rxc-chat').getAttribute('aria-label') || ''); });
    ok(await page.locator('#rxm-titulo').innerText() === 'RXSync' && await page.locator('.rxm-papel').innerText() === 'Atendimento automatizado'
      && !/Maria|assistente virtual/i.test(visto) && await page.locator('.rxm-avatar, .rxm-selo').count() === 0,
      `${nome}: o título "RXSync" e "Atendimento automatizado", sem o nome nem "assistente virtual" (DEC-291)`);
  }
  ok(await page.evaluate(() => document.activeElement && document.activeElement.id === 'rxm-duvida'), `${nome}: a janela abre com o foco no campo da dúvida`);
  const modal = await page.evaluate(() => document.querySelector('.rxm-janela').getAttribute('aria-modal'));
  const inerte = await page.evaluate(() => [...document.body.children].filter(c => !c.classList.contains('rxm-janela') && c.tagName !== 'SCRIPT').every(c => c.hasAttribute('inert')));
  ok(w < 600 ? modal === 'true' && inerte : modal === 'false' && !inerte, `${nome}: ${w < 600 ? 'modal, o resto da página inerte' : 'não modal, a página usável atrás'}`);
  const prob = [!(await largo(page, larguraAntes)) && 'a janela faz rolar para o lado', !(await letrasOk(page)) && 'letra abaixo de 12 px', (await cortado(page)) && 'cortado: ' + await qualCortado(page)].filter(Boolean).join('; ');
  ok(!prob, `${nome}: sem rolar para o lado, sem texto cortado, nada abaixo de 12 px${prob ? ' (' + prob + ')' : ''}`);
  await page.keyboard.press('Escape');
  ok(await page.locator('.rxm-janela').isHidden() && await page.evaluate(() => document.activeElement && document.activeElement.matches('.rxc-chat, [data-chat-menu], #mobile-menu-btn, .menu-m > summary')), `${nome}: "Esc" fecha e o foco volta ao botão`);
  ok(await page.evaluate(() => !document.querySelector('[inert]')), `${nome}: ao fechar, nada fica inerte`);
  await semBloqueio(page, nome);
  await ctx.close();
}

// 2. Com a Maria: a sugestão, a caixa, o WhatsApp e o envio (no contratar, com a campanha na aba e a query na página).
{
  modo = { maria: true, envio: 'ok' };
  const { ctx, page, chamadas } = await abrirPagina('/contratar.html?utm_source=google&utm_campaign=verao&gclid=XYZ', 390, { referer: 'https://www.Google.com/search?q=clinica-inventada' });
  await tocarChat(page);
  await page.getByRole('button', { name: 'Quanto custa?' }).click();
  await page.getByText('Recebi. Para onde eu mando a resposta?').waitFor();
  ok(await page.evaluate(() => document.activeElement && document.activeElement.id === 'rxm-nome'), 'a sugestão leva ao contato, com o foco no nome');
  ok(await page.locator('.rxm-janela').getByText('Vamos continuar pelo WhatsApp.', { exact: true }).count() === 1
    && await page.locator('.rxm-janela input[type="checkbox"]').count() === 0, 'no lugar da caixa, a frase "Vamos continuar pelo WhatsApp.", sem nada para marcar (DEC-291)');
  await page.fill('#rxm-nome', 'Pessoa Inventada'); await page.fill('#rxm-zap', '90000-07');
  await page.getByRole('button', { name: 'Receber a resposta no WhatsApp' }).click();
  await page.getByText('Confira o WhatsApp: o DDD e o número, só com números.').waitFor();
  ok(!chamadas.some(c => c.corpo.acao === 'enviar'), 'o WhatsApp sem DDD: nada sai');
  await page.fill('#rxm-zap', '(48) 90000-0701');
  await page.getByRole('button', { name: 'Receber a resposta no WhatsApp' }).click();
  await page.getByText('Vou responder no seu WhatsApp terminado em 0701, em poucos minutos.').waitFor();
  const env = chamadas.find(c => c.corpo.acao === 'enviar') || { corpo: {} };
  ok(env.origem === 'rxsync-site-2026' && !('aceite_whatsapp' in env.corpo) && env.corpo.duvida === 'Quanto custa?' && env.corpo.nome === 'Pessoa Inventada'
    && env.corpo.pagina === '/contratar.html' && env.corpo.utm_source === 'google' && env.corpo.utm_campaign === 'verao' && env.corpo.website === ''
    && !JSON.stringify(env.corpo).includes('XYZ'), 'o envio: sem a caixa, a dúvida, o nome, a página sem a query, a campanha, o campo-isca vazio e nunca o código do clique');
  ok(env.corpo.referencia === 'google.com' && !JSON.stringify(env.corpo).includes('clinica-inventada'), 'de onde a pessoa veio: só o domínio, sem o www. nem a busca (DEC-325)');
  ok(/[?&]ref=google\.com$/.test(await page.evaluate(() => window.rxPagina())), 'a página do teste e do pedido de demonstração leva o mesmo domínio (rxPagina, DEC-325)');
  for (const [ref, nome] of [[site.base + '/precos/', 'o próprio site'], ['android-app://com.google.android.gm/', 'um app'], ['http://192.168.0.1/', 'um IP']]) {
    const o = await abrirPagina('/contratar.html', 390, { referer: ref });
    ok(await o.page.evaluate(() => window.rxReferencia() === '' && !/[?&]ref=/.test(window.rxPagina())), `vindo de ${nome}, nenhum domínio é guardado`);
    await o.ctx.close();
  }
  const guardado = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + document.cookie);
  ok(!/Pessoa Inventada|0701|Quanto custa/.test(guardado), 'nada da conversa fica no navegador');
  await page.getByRole('button', { name: 'Enviar outra dúvida' }).click();
  ok(await page.evaluate(() => document.activeElement && document.activeElement.id === 'rxm-duvida' && !document.activeElement.value), '"Enviar outra dúvida" volta ao começo');
  await semBloqueio(page, 'o envio com a Maria');
  await ctx.close();
}

// 3. Fora do ar: o estado sem resposta em 5 segundos (na página inicial) leva ao formulário de contato.
{
  modo = { maria: true, envio: 'ok' };
  const { ctx, page, chamadas } = await abrirPagina('/', 1024);
  // A rota da página vence a do contexto: o estado nunca responde.
  await page.route('**/webhook/chat-maria', r => {
    let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch {}
    if (r.request().method() === 'POST' && b.acao === 'estado') return; // fica sem resposta
    return r.fallback();
  });
  const t0 = Date.now();
  await tocarChat(page);
  await page.getByText('Para falar com a RXSync agora,').waitFor({ timeout: 9000 });
  const passou = Date.now() - t0;
  ok(passou >= 4500 && passou < 7500, `sem resposta do estado, a janela espera 5 segundos e mostra o formulário de contato (${passou} ms)`);
  ok(await page.locator('#rxm-duvida').count() === 0 && await page.getByText('Abrir o chat da equipe', { exact: false }).count() === 0
    && await page.getByText('Enviar para a equipe').count() === 0, 'fora do ar: sem campo de dúvida, sem o chat da equipe e sem "Enviar para a equipe"');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.textContent === 'Abrir o formulário de contato'), 'fora do ar: o foco no botão principal');
  // o texto do botão principal na cor do texto do botão, nunca a do texto da página (o verde com letra escura, antes da DEC-291)
  const corBotao = await page.evaluate(() => { const b = document.querySelector('.rxm-ir-form'); const v = getComputedStyle(b).getPropertyValue('--botao-texto').trim(); const t = document.createElement('span'); t.style.color = v; document.body.appendChild(t); const esperada = getComputedStyle(t).color; t.remove(); return [getComputedStyle(b).color, esperada]; });
  ok(corBotao[0] === corBotao[1], `o botão principal com o texto na cor dos botões (${corBotao[0]})`);
  await page.getByRole('button', { name: 'Abrir o formulário de contato' }).click();
  await page.waitForFunction(() => document.activeElement && document.activeElement.id === 'nome');
  // A rolagem é suave (sem "Reduzir movimento"): espera ela terminar com o formulário à vista.
  const aVista = await page.waitForFunction(() => { const r = document.getElementById('formDemo').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }, null, { timeout: 4000 }).then(() => true, () => false);
  ok(await page.locator('.rxm-janela').isHidden() && aVista
    && new URL(page.url()).hash === '#contato', 'na página inicial: a janela fecha, a página rola até o formulário e o foco vai ao nome');
  ok(!chamadas.some(c => c.corpo.acao === 'enviar'), 'fora do ar: nada é enviado pelo chat');
  await semBloqueio(page, 'o chat fora do ar na página inicial');
  await ctx.close();
}
// 3b. Fora do ar dito pelo servidor ({maria: false}), nas páginas com data-chat-fora (todas menos a inicial): o botão
// abre /#contato numa aba nova, sem a página de trás (noopener), e a pessoa não perde o que preencheu (DEC-291, DEC-152).
for (const pg of ['/precos/', '/contratar.html']) {
  modo = { maria: false, envio: 'ok' };
  const { ctx, page } = await abrirPagina(pg, 390);
  if (pg === '/contratar.html') await page.fill('#nome', 'Pessoa Inventada');
  await tocarChat(page);
  const [aba] = await Promise.all([ctx.waitForEvent('page'), page.getByRole('button', { name: 'Abrir o formulário de contato' }).click()]);
  await aba.waitForURL(u => u.pathname === '/' && u.hash === '#contato').catch(() => {});
  const u = new URL(aba.url());
  const semOpener = await aba.evaluate(() => window.opener === null).catch(() => false);
  const ficou = new URL(page.url()).pathname === new URL(pg, 'http://x').pathname;
  const guardou = pg !== '/contratar.html' || await page.locator('#nome').inputValue() === 'Pessoa Inventada';
  ok(u.pathname === '/' && u.hash === '#contato' && semOpener && ficou && guardou && await page.locator('.rxm-janela').isHidden(),
    `${pg}: "Abrir o formulário de contato" abre /#contato numa aba nova (noopener); a página fica, com o que foi preenchido`);
  await ctx.close();
}
// 3d. O estado perguntado de novo a cada abertura até o "sim" (DEC-291), e nada para escrever enquanto ele não chega.
{
  modo = { maria: true, envio: 'ok' };
  const { ctx, page } = await abrirPagina('/', 390);
  let estados = 0, resposta = false;
  await page.route('**/webhook/chat-maria', async r => {
    let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch {}
    if (r.request().method() !== 'POST' || b.acao !== 'estado') return r.fallback();
    estados++; const m = resposta;
    await new Promise(ok => setTimeout(ok, 800));
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ maria: m }) }).catch(() => {});
  });
  await tocarChat(page);
  await page.getByText('Abrindo o chat…').waitFor();
  ok(await page.locator('#rxm-duvida').count() === 0 && await page.locator('.rxm-chip').count() === 0, 'enquanto o estado não chega: só "Abrindo o chat…", sem campo para escrever');
  await page.getByText('Para falar com a RXSync agora,').waitFor();
  await page.keyboard.press('Escape');
  resposta = true;
  await tocarChat(page);
  await page.locator('#rxm-duvida').waitFor();
  ok(estados === 2 && await page.evaluate(() => document.activeElement && document.activeElement.id === 'rxm-duvida'),
    `com "não", a próxima abertura pergunta de novo e, com "sim", abre com o foco na dúvida (${estados} perguntas)`);
  await page.keyboard.press('Escape');
  await tocarChat(page);
  await page.locator('#rxm-duvida').waitFor();
  ok(estados === 2, 'depois do "sim", abrir de novo não pergunta mais');
  await ctx.close();
}
// 3c. No ar ao abrir, mas o servidor manda o pedido à equipe no meio do caminho: gravado, e a equipe responde.
{
  modo = { maria: true, envio: 'equipe' };
  const { ctx, page } = await abrirPagina('/', 390);
  await tocarChat(page);
  await page.fill('#rxm-duvida', DUVIDA); await page.keyboard.press('Enter');
  await page.fill('#rxm-nome', 'Pessoa Inventada'); await page.fill('#rxm-zap', '48900000702');
  await page.getByRole('button', { name: 'Receber a resposta no WhatsApp' }).click();
  await page.getByText('Uma pessoa da RXSync responde no seu WhatsApp terminado em 0702, em horário comercial.').waitFor();
  ok(true, 'a rota equipe no meio do caminho: "Enviado" e a equipe responde no WhatsApp');
  await ctx.close();
}

// 4. Sem internet: não enviou; "Tentar de novo" com tudo guardado.
{
  modo = { maria: true, envio: 'ok' };
  const { ctx, page } = await abrirPagina('/painel-da-clinica/', 390);
  await tocarChat(page);
  await page.fill('#rxm-duvida', DUVIDA); await page.keyboard.press('Enter');
  await page.fill('#rxm-nome', 'Pessoa Inventada'); await page.fill('#rxm-zap', '48900000703')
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
  const { ctx, page } = await abrirPagina('/precos/', 820);
  await tocarChat(page);
  await page.getByRole('button', { name: 'Quero falar com uma pessoa' }).click();
  await page.getByText('Eu combino com você pelo WhatsApp um horário para conversar com o Jean, da RXSync.').waitFor();
  ok(await page.getByRole('button', { name: 'Pedir o contato no WhatsApp' }).count() === 1 && await page.getByText('Abrir o chat da equipe', { exact: false }).count() === 0,
    '"Quero falar com uma pessoa": "Pedir o contato no WhatsApp", sem o atalho para o chat da equipe (DEC-291)');
  await page.fill('#rxm-nome', 'Pessoa Inventada'); await page.fill('#rxm-zap', '48900000704')
  await page.getByRole('button', { name: 'Pedir o contato no WhatsApp' }).click();
  await page.getByText('Recebemos várias mensagens deste WhatsApp agora há pouco.').waitFor();
  ok(true, 'o limite: "Recebemos várias mensagens deste WhatsApp agora há pouco."');
  await ctx.close();
}

// 5b. O teto geral do chat: o site recebeu muitos pedidos nesta hora; a pessoa espera e tenta de novo.
{
  modo = { maria: true, envio: 'ocupado' };
  const { ctx, page } = await abrirPagina('/', 390);
  await tocarChat(page);
  await page.fill('#rxm-duvida', DUVIDA); await page.keyboard.press('Enter');
  await page.fill('#rxm-nome', 'Pessoa Inventada'); await page.fill('#rxm-zap', '48900000705')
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
console.log(falhas() ? `${falhas()} falha(s).` : 'Tudo certo: o chat do site abre em cada página e cada largura, e os estados respondem como no desenho.');
process.exit(falhas() ? 1 : 0);
