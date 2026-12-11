// contratar.html, o criar a conta (rxsync-sistema DEC-285, o D1 e o D2 do cadastro progressivo): testa pela tela, com o
// n8n SIMULADO aqui (nada sai para a internet) e só dados inventados (domínio .test, número de exemplo).
//   1. a regra de segurança (CSP) está ligada e bloqueia de verdade, sem nenhum bloqueio; sem plano nem preço na página;
//      "Já tenho conta" leva ao painel;
//   2. vazio: um aviso só ("Faltam 4 coisas"), o que falta em cada campo, e nada vai ao servidor;
//   3. o conta_pedir vai com o nome, o e-mail, o WhatsApp só com dígitos, o aceite único, as versões dos Termos e da
//      Política, a caixa do WhatsApp, a campanha da aba e o endereço sem a query, sem o plano;
//   4. o código: errado mostra o aviso do servidor e marca o campo; o reenvio espera; certo guarda a sessão do painel só
//      na aba e abre o painel;
//   5. o WhatsApp que já fez o teste mostra "Este número já tem uma conta", com "Entrar na conta" e "‹ Usar outro número";
//   6. o link de indicação: o código vai no pedido e a linha dos 15% fica escondida enquanto o programa está desligado;
//   7. em 390, 820 e 1024 px, nada passa da largura.
// Com FOTOS=<pasta>, grava as fotos de cada tela nas três larguras.
// Uso (precisa do Playwright): node scripts/contratar_conta.mjs
import fs from 'node:fs'; import path from 'node:path';
import { abrirNavegador, servirSite } from './central_simulado.mjs';
import { contextoCsp, bloqueios, regraDa, provarBloqueio } from './csp_teste.mjs';
let falhas = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) falhas++; return c; };
const FOTOS = process.env.FOTOS || '';
if (FOTOS) fs.mkdirSync(FOTOS, { recursive: true });
const site = await servirSite(); const browser = await abrirNavegador();
const SESSAO = 'b'.repeat(64);
let modo = 'ok';
const responder = (caminho, b) => {
  if (caminho !== 'cadastro') return { ok: true };
  if (b.acao === 'conta_pedir') return modo === 'repetido' ? { ok: false, campo: 'whatsapp', whatsapp_repetido: true, mensagem: 'Não deu para começar um teste novo com este WhatsApp.' }
    : { ok: true, email: 'a•••@clinica-inventada.test', reenviar_em: 60, vale_min: 15, mensagem: 'Mandamos um código de 6 dígitos.' };
  if (b.acao === 'conta_confirmar') return b.dados.codigo === '123456' ? { ok: true, cliente_id: 'CLI-001', sessao: SESSAO, lembranca: null, mensagem: 'Conta criada.' }
    : { ok: false, campo: 'codigo', mensagem: 'Este código não confere. Use o do último e-mail ou peça outro.' };
  return { ok: false, mensagem: 'Ação inválida.' };
};
const foto = async (p, nome, largura) => { if (FOTOS) await p.screenshot({ path: path.join(FOTOS, `contratar-${nome}-${largura}.png`), fullPage: true }); };
const semRolarDoLado = p => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

for (const largura of [390, 820, 1024]) {
  modo = 'ok';
  const { ctx, page, erros, chamadas } = await contextoCsp(browser, { responder, viewport: { width: largura, height: 844 },
    antes: { fn: () => { try { localStorage.setItem('rx_cookies', 'nao'); } catch (e) {} } } });
  const L = ` (${largura} px)`;
  await page.goto(site.base + '/contratar.html?utm_source=google&utm_campaign=verao&gclid=XYZ');
  if (largura === 390) {
    ok(/default-src 'none'/.test(await regraDa(page)) && !/frame-src/.test(await regraDa(page)) && !/brasilapi/.test(await regraDa(page)) && await provarBloqueio(page),
      'a regra de segurança está na página (sem a BrasilAPI e sem moldura) e bloqueia de verdade');
    const corpo = await page.locator('body').textContent();
    ok(!/R\$|Essencial|Gestão|plano escolhido/i.test(corpo.replace('Sem cartão e sem plano para escolher agora.', '')), 'sem plano nem preço na página');
    ok(await page.locator('#jaTenho').getAttribute('href') === '/painel/', '"Já tenho conta" leva ao painel');
    ok(await page.locator('[data-cookies]').count() === 1, 'o "Preferências de cookies" fica no rodapé');
  }
  ok(await page.locator('h1:visible').textContent() === 'Comece os 7 dias grátis' && await page.locator('.passos-f li.agora').textContent() === 'Conta', 'D1: "Comece os 7 dias grátis", no passo Conta' + L);
  await foto(page, 'd1', largura);
  // 2. vazio
  await page.click('#btnCriar');
  ok((await page.locator('#msgConta').textContent()).includes('Faltam 4 coisas: o seu nome, o e-mail, o WhatsApp e o aceite dos Termos.'), 'vazio: um aviso só, com as 4 coisas que faltam' + L);
  ok(await page.locator('.erro-txt:visible').count() === 4 && await page.locator('#nome[aria-invalid="true"]').count() === 1, 'cada campo diz o que falta' + L);
  ok(!chamadas.length, 'vazio: nada vai ao servidor' + L);
  await foto(page, 'd1-erro', largura);
  // 3. o pedido do código
  await page.fill('#nome', 'Ana Inventada'); await page.fill('#email', 'ana@clinica-inventada.test'); await page.fill('#whatsapp', '41999990101');
  ok(await page.inputValue('#whatsapp') === '(41) 99999-0101', 'o WhatsApp aparece como a pessoa escreve' + L);
  await page.check('#aceite'); await page.check('#aceiteWhatsapp');
  await page.click('#btnCriar');
  await page.locator('#d2:visible').waitFor();
  const pedido = chamadas.find(c => c.corpo.acao === 'conta_pedir');
  const d = pedido && pedido.corpo.dados || {};
  ok(pedido && pedido.caminho === 'cadastro' && pedido.origem === 'rxsync-site-2026' && pedido.corpo._armadilha === '', 'o conta_pedir vai ao cadastro com a origem do site e a armadilha vazia' + L);
  ok(d.nome === 'Ana Inventada' && d.email === 'ana@clinica-inventada.test' && d.whatsapp === '41999990101' && d.aceite === true && d.aceite_whatsapp === true
    && d.versao_termos === '2026-12-v16' && d.versao_politica === '2026-12-v38', 'com o nome, o e-mail, o WhatsApp só com dígitos, o aceite único, as versões e a caixa do WhatsApp' + L);
  ok(d.utm_source === 'google' && d.utm_campaign === 'verao' && /\/contratar\.html$/.test(d.origem) && !JSON.stringify(pedido.corpo).includes('XYZ') && !('plano' in d) && !('ciclo' in d),
    'com a campanha da aba e o endereço sem a query, sem o código do clique e sem o plano' + L);
  ok((await page.locator('#emailMostrado').textContent()) === 'a•••@clinica-inventada.test' && /Reenviar em \d:\d\d/.test(await page.locator('#reenviarEspera').textContent())
    && await page.locator('#btnReenviar').isHidden(), 'D2: o e-mail do servidor e o reenviar com espera' + L);
  await foto(page, 'd2', largura);
  // 4. o código
  await page.fill('#codigo', '654 321'); await page.click('#btnConfirmar');
  await page.locator('#msgCodigo .aviso-erro').waitFor();
  ok((await page.locator('#msgCodigo').textContent()).includes('Este código não confere') && await page.locator('#codigo.com-erro').count() === 1, 'código errado: o aviso do servidor e o campo marcado' + L);
  const conf = chamadas.filter(c => c.corpo.acao === 'conta_confirmar').pop();
  ok(conf && conf.corpo.dados.email === 'ana@clinica-inventada.test' && conf.corpo.dados.codigo === '654321', 'o conta_confirmar vai com o e-mail e o código só com dígitos' + L);
  await foto(page, 'd2-erro', largura);
  ok(await semRolarDoLado(page), 'nada passa da largura' + L);
  if (largura === 390) {
    await page.click('#btnCorrigir');
    ok(await page.locator('#d1').isVisible() && await page.inputValue('#email') === 'ana@clinica-inventada.test', '"Corrigir o e-mail" volta ao D1 com o que foi digitado');
    await page.click('#btnCriar'); await page.locator('#d2:visible').waitFor();
    await page.fill('#codigo', '123456'); await page.click('#btnConfirmar');
    await page.waitForURL(u => u.pathname === '/painel/');
    ok(await page.evaluate(() => sessionStorage.getItem('painel_sessao')) === 'b'.repeat(64) && !(await page.evaluate(() => localStorage.getItem('painel_lembranca'))),
      'código certo: a sessão do painel fica só na aba e o painel abre');
    // 5. o WhatsApp que já fez o teste
    modo = 'repetido';
    await page.goto(site.base + '/contratar.html');
    await page.fill('#nome', 'Bia Inventada'); await page.fill('#email', 'bia@clinica-inventada.test'); await page.fill('#whatsapp', '41999990202'); await page.check('#aceite');
    await page.click('#btnCriar'); await page.locator('#dJa:visible').waitFor();
    ok(await page.locator('#dJa h1').textContent() === 'Este número já tem uma conta' && await page.locator('#btnEntrarConta').getAttribute('href') === '/painel/', 'o WhatsApp que já fez o teste: "Entrar na conta" leva ao painel');
    await foto(page, 'd1-ja', largura);
    await page.click('#btnOutroNumero');
    ok(await page.locator('#d1').isVisible(), '"‹ Usar outro número" volta ao D1');
    // 6. o link de indicação (rxsync-sistema DEC-299 e DEC-342): o código vai no pedido e a linha dos 15% aparece
    modo = 'ok';
    await page.goto(site.base + '/contratar.html?indicacao=abc234');
    ok(await page.locator('#indicacaoLinha').isVisible(), 'o link de indicação: a linha dos 15% aparece com o programa ligado (rxsync-sistema DEC-342)');
    await page.fill('#nome', 'Caio Inventado'); await page.fill('#email', 'caio@clinica-inventada.test'); await page.fill('#whatsapp', '41999990303'); await page.check('#aceite');
    await page.click('#btnCriar'); await page.locator('#d2:visible').waitFor();
    const pInd = chamadas.filter(c => c.corpo.acao === 'conta_pedir').pop();
    ok(pInd && pInd.corpo.dados.indicacao === 'ABC234' && pInd.corpo.dados.email === 'caio@clinica-inventada.test', 'o código da indicação vai no pedido, em maiúsculas');
  }
  ok(!(await bloqueios(page)).length && !erros.filter(e => !/painel/.test(e)).length, 'nenhum bloqueio nem erro de script' + L + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}
await browser.close(); site.fechar();
console.log(falhas ? `${falhas} falha(s).` : 'Tudo certo: o criar a conta, o código no e-mail e o número que já fez o teste.');
process.exit(falhas ? 1 : 0);
