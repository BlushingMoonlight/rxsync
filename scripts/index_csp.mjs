// Página inicial (index.html), com o n8n, o chat e o Google Analytics SIMULADOS aqui (nada sai para a internet; dados
// inventados) e a regra de segurança (CSP) ligada:
//   1. a regra está na página e bloqueia de verdade (um script escrito depois não roda);
//   2. o aviso de cookies: "Aceitar" carrega o Google (simulado); "Preferências de cookies" mostra o aviso de novo;
//   3. os botões: o menu do celular, as abas e as respostas das Dúvidas, mensal e anual, "Falar com a equipe" e
//      "Peça uma demonstração" (levam ao formulário), o "Testar grátis" da calculadora e o "Começar" dos planos (levam
//      à contratação, com o plano e o ciclo);
//   4. o teste ao vivo (começar, mandar uma mensagem, marcar uma consulta só na conversa, sem a agenda de exemplo
//      que saiu em 10/11/2026) e o formulário de demonstração;
//   5. o chat da Maria: abre ao toque (no botão e no "Pergunte no chat") e sozinho com ?suporte=1; o Chatwoot nunca
//      carrega (saiu do site no passo 16, rxsync-sistema DEC-288);
//   em todos, nenhum bloqueio da regra.
// Uso (precisa do Playwright): node scripts/index_csp.mjs
import { abrirNavegador, servirSite } from './central_simulado.mjs';
import { contextoCsp, regraDa, provarBloqueio, conferidor } from './csp_teste.mjs';
const { ok, semBloqueio, falhas } = conferidor();
let mensagens = 0;
const responder = caminho => {
  // O que o workflow 40 devolve desde 10/11/2026: sem a agenda de exemplo (ela fica só no servidor, para a IA).
  if (caminho === 'mini-teste-iniciar') return { ok: true, sessao: 's'.repeat(32), restantes: 5, clinica: 'Clínica Teste', especialidade: 'Pediatria' };
  if (caminho === 'mini-teste-mensagem') return ++mensagens === 1 ? { ok: true, resposta: 'Olá! Posso ajudar a marcar uma consulta.', restantes: 4 }
    : { ok: true, resposta: 'Pronto, Maria! Consulta marcada para terça às 10h.', restantes: 3, agendamento: { dia: 'd1', hora: '10:00', prof: 0, paciente: 'Maria', servico: 'Consulta' }, novo_agendamento: true };
  if (caminho === 'formulario-site') return { ok: true };
  return { ok: false };
};
const site = await servirSite(); const browser = await abrirNavegador();
const INICIO = site.base + '/';

// 1 e 2. A regra e o aviso de cookies
let { ctx, page, erros, chamadas } = await contextoCsp(browser, { responder, viewport: { width: 390, height: 844 } });
await page.goto(INICIO);
await page.locator('.rxc-aviso').waitFor();
const regra = await regraDa(page);
ok(/default-src 'none'/.test(regra) && !/script-src[^;]*unsafe/.test(regra) && await provarBloqueio(page), 'a regra está na página (scripts presos à lista) e bloqueia de verdade');
await semBloqueio(page, 'abrir a página (celular)');
await page.getByRole('button', { name: 'Aceitar' }).click();
await page.waitForFunction(() => window.__gaCarregou === true);
ok(true, '"Aceitar": o Google Analytics (simulado) carrega');
await page.locator('[data-cookies]').click();
await page.locator('.rxc-aviso').waitFor();
ok(true, '"Preferências de cookies" mostra o aviso de novo');
await page.getByRole('button', { name: 'Aceitar' }).click();
await semBloqueio(page, 'o aviso de cookies e o Google');

// 3. O menu do celular
await page.click('#mobile-menu-btn');
ok(await page.locator('#mobile-menu').evaluate(m => m.classList.contains('aberto')), 'o menu do celular abre');
await page.click('#mobile-menu-btn');
await semBloqueio(page, 'o menu do celular');
await ctx.close();

({ ctx, page, erros, chamadas } = await contextoCsp(browser, { responder, antes: { fn: () => { try { localStorage.setItem('rx_cookies', 'nao'); } catch (e) {} } } }));
await page.goto(INICIO);
// As Dúvidas: as abas e as respostas
await page.locator('#faq-tab-4').click();
ok(await page.locator('#faq-tab-4').getAttribute('aria-selected') === 'true' && await page.locator('#faq-panel-4').isVisible(), 'Dúvidas: a aba "Preço e contrato" abre');
const resposta = page.locator('#faq-panel-4 [data-faq]').first();
await resposta.click();
ok(await resposta.getAttribute('aria-expanded') === 'true', 'Dúvidas: a resposta abre ao toque');
await resposta.click();
ok(await resposta.getAttribute('aria-expanded') === 'false', 'Dúvidas: e fecha no segundo toque');
// Mensal e anual
await page.locator('button[data-ciclo="anual"]').click();
ok(await page.locator('button[data-ciclo="anual"]').getAttribute('aria-pressed') === 'true' && await page.locator('a[href^="/contratar.html"]').first().getAttribute('href') === '/contratar.html', 'Planos: "Anual" troca os preços; os links do contratar vão sem o plano (rxsync-sistema DEC-285)');
// Os botões do formulário
await page.locator('[data-form-plano="Enterprise"]').click();
await page.waitForFunction(() => document.getElementById('plano').value === 'Enterprise');
ok(true, '"Falar com a equipe" leva ao formulário com o plano Enterprise');
const antesUrl = page.url();
await page.locator('a[data-form-plano][data-parar]').click();
ok(page.url() === antesUrl, '"Peça uma demonstração" leva ao formulário sem mudar o endereço');
await semBloqueio(page, 'Dúvidas, planos e os botões do formulário');

// 4. O teste ao vivo
await page.selectOption('#mt_especialidade', { index: 1 });
await page.fill('#mt_clinica', 'Clínica Teste'); await page.fill('#mt_profissionais', 'Dra. Teste'); await page.fill('#mt_telefone', '41999990000');
ok(!(await page.isChecked('#mt_aceite_whatsapp')), 'teste ao vivo: a caixa do WhatsApp vem desmarcada (DEC-259)');
await page.check('#mt_aceite_whatsapp');
await page.locator('#mtForm button[type="submit"], #mtBtn').first().click();
// No Safari do Playwright, às vezes o toque não chega ao formulário (o botão nem passa a "Preparando…"): toca de novo, uma vez.
if (!await page.locator('#mtTeste').isVisible() && !await page.locator('#mtBtn').isDisabled()) {
  await page.locator('#mtTeste').waitFor({ state: 'visible', timeout: 4000 }).catch(() => page.locator('#mtBtn').click());
}
await page.locator('#mtTeste').waitFor({ state: 'visible' });
await page.fill('#mtTexto', 'Quero marcar uma consulta'); await page.click('#mtEnv');
await page.getByText('Olá! Posso ajudar a marcar uma consulta.').waitFor();
ok(chamadas.some(c => c.caminho === 'mini-teste-mensagem'), 'o teste ao vivo começa e responde (n8n simulado)');
await page.fill('#mtTexto', 'Pode ser terça às 10h, meu nome é Maria'); await page.click('#mtEnv');
await page.getByText('Pronto, Maria! Consulta marcada para terça às 10h.').waitFor();
ok(await page.locator('.mt-agenda, #mtGrade, #mtToast').count() === 0 && await page.locator('.mt-msgs .b-sis').filter({ hasText: 'agenda' }).count() === 0,
  'o teste ao vivo marca a consulta só na conversa: sem a agenda de exemplo nem o aviso "na agenda"');
const conversa = await page.evaluate(() => { const c = document.querySelector('.mt-card').getBoundingClientRect(), m = document.getElementById('mtMsgs').getBoundingClientRect();
  return { cartao: c.width, conversa: m.width, alto: m.height, tela: innerWidth }; });
ok(conversa.conversa >= conversa.cartao - 2 && conversa.cartao <= 762 && conversa.alto >= 320 && conversa.cartao <= conversa.tela,
  `a conversa ocupa o cartão (${Math.round(conversa.conversa)} de ${Math.round(conversa.cartao)} px, ${Math.round(conversa.alto)} px de altura)`);
await semBloqueio(page, 'o teste ao vivo');
// O formulário de demonstração
await page.fill('#nome', 'Maria Teste'); await page.fill('#clinica', 'Clínica Teste'); await page.fill('#email', 'maria@exemplo.test'); await page.fill('#telefone', '41999990000');
await page.locator('#btnFormDemo').click();
await page.getByText('Pedido recebido!').waitFor();
ok(chamadas.some(c => c.caminho === 'formulario-site' && c.corpo.email === 'maria@exemplo.test'), 'o formulário de demonstração envia (n8n simulado)');
ok(chamadas.some(c => c.caminho === 'mini-teste-iniciar' && c.corpo.aceite_whatsapp === true), 'o teste ao vivo manda a caixa do WhatsApp marcada (DEC-259)');
ok(chamadas.some(c => c.caminho === 'formulario-site' && c.corpo.aceite_whatsapp === false && typeof c.corpo.origem === 'string' && c.corpo.origem.startsWith('http') && !c.corpo.origem.includes('#')), 'o pedido de demonstração manda a caixa (desmarcada) e a página de origem (DEC-259)');
await semBloqueio(page, 'o formulário de demonstração');

// 5. O chat: "Pergunte no chat" abre a janela (rxsync-sistema DEC-266). O n8n simulado não diz que o atendimento está no
//    ar: a janela mostra o formulário de contato e leva a ele (DEC-291). O chat da equipe (Chatwoot) saiu do site
//    (DEC-288): nem atalho, nem window.rxChat.equipe().
await page.locator('[data-abre-chat]').click();
await page.locator('.rxm-janela').waitFor();
await page.getByText('Para falar com a RXSync agora,').waitFor();
ok(chamadas.some(c => c.caminho === 'chat-maria' && c.corpo.acao === 'estado' && c.origem === 'rxsync-site-2026'), '"Pergunte no chat": a janela abre e pergunta o estado ao n8n (simulado)');
ok(await page.locator('script[src*="rxsync-chatwoot-7680ea-187-127-49-110.sslip.io"]').count() === 0, 'o Chatwoot não carrega com a janela do chat');
await page.getByRole('button', { name: 'Abrir o formulário de contato' }).click();
// O formulário de demonstração já foi enviado acima (só a confirmação no lugar): o foco vai ao próprio formulário.
await page.waitForFunction(() => document.activeElement && document.activeElement.id === 'formDemo');
ok(await page.locator('.rxm-janela').isHidden() && new URL(page.url()).hash === '#contato', '"Abrir o formulário de contato": a janela fecha e leva ao formulário de contato');
ok(await page.evaluate(() => typeof window.rxChat.equipe === 'undefined' && !window.chatwootSDK && !window.$chatwoot), 'o chat da equipe saiu (DEC-288): sem window.rxChat.equipe() e sem o Chatwoot');
await semBloqueio(page, 'o chat do site (a janela da Maria)');

// 3 (fim). Os botões que levam à contratação
await page.locator('[data-contratar="gestao"]').click();
await page.waitForURL(u => u.pathname === '/contratar.html');
ok(!new URL(page.url()).search, '"Começar" do Gestão leva ao criar a conta, sem o plano no endereço (o plano é escolhido no painel, DEC-285)');
await page.goto(INICIO);
await page.locator('[data-teste="essencial"][data-origem="calculadora"]').click();
await page.waitForURL(u => u.pathname === '/contratar.html');
ok(!new URL(page.url()).search, '"Testar grátis" da calculadora leva ao criar a conta, sem o plano no endereço');
// rxsync-sistema DEC-259: a campanha da chegada fica na aba, limpa (só letras, números e . _ - +), e passa à contratação.
await page.goto(INICIO + '?utm_source=google&utm_medium=cpc&utm_campaign=maria%3Cx%3E');
ok(await page.evaluate(() => window.rxOrigem().utm_campaign === 'mariax' && window.rxOrigem().utm_source === 'google'), 'a campanha da chegada fica na aba, limpa (DEC-259)');
await page.goto(INICIO + '?gclid=TESTE123&gbraid=G1&utm_source=google&utm_campaign=c1');
ok(await page.evaluate(() => { const p = window.rxPagina(); return !/TESTE123|gclid|gbraid/.test(p) && /utm_source=google/.test(p) && /utm_campaign=c1/.test(p); }), 'a página que vai aos formulários leva só a campanha, nunca o código do clique do Google (DEC-259)');
await page.goto(INICIO);
await semBloqueio(page, 'os botões que levam à contratação');
await ctx.close();

// 5 (fim). A janela da Maria abre sozinha com ?suporte=1 (o link de suporte da teste.html), sem o Chatwoot
({ ctx, page, erros: erros } = await contextoCsp(browser, { responder }));
await page.goto(INICIO + '?suporte=1');
await page.locator('.rxm-janela').waitFor();
ok(await page.locator('script[src*="rxsync-chatwoot-7680ea-187-127-49-110.sslip.io"]').count() === 0, '?suporte=1: a janela do chat abre sozinha, sem o Chatwoot');
await semBloqueio(page, '?suporte=1');
ok(!erros.length, 'sem erro de script nem aviso da regra no console' + (erros.length ? ': ' + erros.join(' | ') : ''));
await browser.close(); site.fechar();
console.log(falhas() ? `${falhas()} falha(s).` : 'Tudo certo: a regra de segurança da página inicial está ligada e nada do que a página usa é bloqueado.');
process.exit(falhas() ? 1 : 0);
