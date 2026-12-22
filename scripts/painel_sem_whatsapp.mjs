// Painel (painel/, DEC-156): testa pela tela os itens 22 e 24 da rxsync-sistema#225, com o n8n SIMULADO aqui (nada sai
// para a internet):
//   1. a clínica que nunca conectou o WhatsApp vê em Hoje o bloco "Falta conectar o WhatsApp" com "Conectar o WhatsApp"
//      e "Testar a assistente"; testar abre a folha do teste ("Abrir o teste"), sem "Voltar" (DEC-352);
//   1b. o WhatsApp conectado e o go-live parado (rxsync-sistema DEC-315): "A assistente ainda não está no ar" e o que falta;
//   2. o chat do assistente de gestão mostra *x* e **x** como negrito, lista com "• " e nenhum asterisco solto.
// Uso (precisa do Playwright): node scripts/painel_sem_whatsapp.mjs
import { abrirNavegador, servirSite } from './central_simulado.mjs';
let falhas = 0; const ok = (c, m) => { if (!c) { console.log('✗ ' + m); falhas++; } else console.log('✓ ' + m); return c; };
const N8N = 'https://rxsync-n8nwithpostgres-a30144-187-127-49-110.sslip.io/webhook/';
const SESSAO = 'a'.repeat(64);
const chamadas = [];
let VOLTA = '';       // rxsync-sistema DEC-451: o teste que conta da volta da clínica
let PARADO = false;   // rxsync-sistema DEC-315: o WhatsApp conectado e o go-live parado
function responder(url, h, b) {
  const caminho = url.slice(N8N.length);
  chamadas.push({ caminho, acao: b.acao });
  if (caminho === 'autoedicao' && b.acao === 'abrir') return { ok: true, editaveis: { nome_exibicao: 'Clínica Nova', fuso_horario: 'America/Sao_Paulo', assistente_dono_ativa: 'SIM' }, papel: 'dono',
    recursos: { pacientes: true, assistente_dono: true, assistente_painel: true }, conta: { no_ar: false, situacao: 'teste_aguardando', atendendo_teste: false, golive_parado: PARADO, teste_volta: VOLTA } };
  if (caminho === 'conectar' && b.acao === 'testar') return { ok: true, link: 'https://rxsync.com.br/teste.html?token=abc', mensagem: 'Pronto! Também enviamos por e-mail.' };
  if (caminho === 'conectar' && b.acao === 'whatsapp') return { ok: true, sem_whatsapp: true, mensagem: 'Teste encerrado. A assistente começa a atender quando você conectar o WhatsApp.' };
  if (caminho === 'assistente-dono') return { ok: true, resposta: '## Hoje\n**Amanhã:** 3 consultas\n* 9h – Ana\nObservação *solta', confirmar: false, mudou: [], areas: [] };
  if (caminho === 'integracao-agenda') return { ok: true, conectado: false };
  return { ok: true, data: [] };
}
const site = await servirSite(); const browser = await abrirNavegador();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addInitScript(s => { try { sessionStorage.setItem('painel_sessao', s); } catch (e) {} }, SESSAO);
await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => {
  const q = r.request();
  if (!q.url().startsWith(N8N)) return r.abort();
  if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
  let b = {}; try { b = JSON.parse(q.postData() || '{}'); } catch {}
  return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(responder(q.url(), q.headers(), b)) });
});
const erros = [];
const page = await ctx.newPage(); page.setDefaultTimeout(8000); page.on('pageerror', e => erros.push(String(e)));
await page.goto(site.base + '/painel/#hoje'); await page.locator('#hojeCorpo').waitFor();

// 1. nunca conectou (rxsync-sistema DEC-352): o bloco "WhatsApp da clínica" de Hoje, "Falta conectar o WhatsApp"
const cartao = page.locator('#hojeZap');
await cartao.getByText('Falta conectar o WhatsApp').waitFor();
ok((await cartao.textContent()).includes('Falta conectar o WhatsApp') && (await page.locator('[data-estado-curto]').first().textContent()) === 'Falta conectar', 'Hoje: o bloco "Falta conectar o WhatsApp" e, no alto, "Falta conectar"');
ok(await cartao.getByRole('button', { name: 'Conectar o WhatsApp' }).count() === 1 && await cartao.getByRole('button', { name: 'Testar a assistente' }).count() === 1, 'Hoje: "Conectar o WhatsApp" (principal) e "Testar a assistente"');
// 1a. o teste combinado para contar da volta (rxsync-sistema DEC-451): diz de que dia os 7 dias contam, sem contagem nem "Pagar"
const estado = async () => { await page.locator('#btnEstadoIa').click(); const t = await page.getByRole('dialog').textContent(); await page.keyboard.press('Escape'); return t; };
ok((await estado()).includes('Os 7 dias de teste só começam a contar quando a assistente entrar no ar.'), 'sem a volta combinada: o texto de sempre');
for (const [v, frase] of [['04/01/2027', 'Os 7 dias de teste contam a partir de 04/01/2027, a volta do atendimento.'], ['sem_data', 'Os 7 dias de teste contam a partir da volta do atendimento.']]) {
  VOLTA = v; await page.reload(); await cartao.getByText('Falta conectar o WhatsApp').waitFor(); const t = await estado();
  ok(t.includes(frase) && !t.includes('entrar no ar') && !t.includes('faltam') && !t.includes('Pagar'), 'com a volta combinada (' + v + '): "' + frase + '"');
}
VOLTA = ''; await page.reload(); await cartao.getByText('Falta conectar o WhatsApp').waitFor();
// Auditoria de 01/11/2026, FD-01 e FD-02: nada empilhado no alto de Hoje. O WhatsApp não se repete nos primeiros passos, o
// instalar é uma linha dos primeiros passos (abre a folha com o passo a passo) e "Agora não" vale 30 dias neste aparelho.
await page.locator('#hojePassos #appInstalar').waitFor();
ok(!(await page.locator('#hojePassos').textContent()).includes('WhatsApp conectado'), 'Hoje: os primeiros passos não repetem "WhatsApp conectado" do bloco do WhatsApp');
ok(await page.evaluate(() => { const c = document.getElementById('hojeCorpo').firstElementChild; return !!c && c.id === 'hojeZap'; }), 'Hoje: o bloco do WhatsApp é o primeiro (nenhum cartão de instalar acima dele)');
await page.locator('#appInstalar').click();
await page.locator('#appFolha', { hasText: 'Adicionar à Tela de Início' }).or(page.locator('#appFolha', { hasText: 'Instalar app' })).first().waitFor();
await page.locator('#appFolha').getByRole('button', { name: 'Agora não' }).click();
await page.waitForTimeout(200);
ok(!(await page.locator('#appInstalar').count()) && await page.evaluate(() => Number(localStorage.getItem('rx_app_depois')) > 0), '"Agora não" tira a linha e guarda a data no aparelho (30 dias)');
await page.reload(); await page.locator('#hojeZap').waitFor(); await page.waitForTimeout(800);
ok(!(await page.locator('#appInstalar').count()), 'depois do "Agora não", ao abrir de novo, a linha de instalar não volta');
await cartao.getByRole('button', { name: 'Testar a assistente' }).click();
const folha = page.getByRole('dialog');
await folha.getByText('Ela começa a responder os pacientes quando o WhatsApp da clínica conectar.').waitFor();
ok(await folha.getByRole('link', { name: 'Abrir o teste' }).count() === 1 && await folha.getByText('Voltar a atender no WhatsApp').count() === 0, 'DEC-352: a folha do teste tem "Abrir o teste" e não fala em "Voltar"');
ok(chamadas.some(c => c.caminho === 'conectar' && c.acao === 'testar'), 'testar foi pedido ao 23');
await folha.getByRole('button', { name: 'Fechar' }).first().click();
await page.waitForTimeout(300);
ok(!(await page.locator('#faixaTeste').count()), 'sem a faixa "Atendendo só no teste"');
ok(!/Atendendo só no teste/.test(await page.locator('[data-estado-curto]').first().textContent()), 'o estado do alto não diz "Atendendo só no teste"');

// 1b. rxsync-sistema DEC-315: o WhatsApp conectado e o go-live parado (o 23 não achou a caixa): o que falta é da RXSync.
PARADO = true;
await page.reload(); await page.locator('#hojeEstado').waitFor();
const tParado = await page.locator('#hojeEstado').textContent();
ok(tParado.includes('A assistente ainda não está no ar') && tParado.includes('falta a RXSync terminar de ligar a assistente') && !tParado.includes('Falta conectar o WhatsApp'),
  'go-live parado: "A assistente ainda não está no ar" e o que falta (a RXSync), sem "Falta conectar o WhatsApp"');
ok(await page.locator('#hojeCorpo').getByRole('button', { name: 'Conectar o WhatsApp' }).count() === 0, 'go-live parado: sem "Conectar o WhatsApp" (o WhatsApp já está conectado)');
ok((await page.locator('[data-estado-curto]').first().textContent()).includes('Ainda não está no ar'), 'go-live parado: o estado do alto diz "Ainda não está no ar"');
ok(!(await page.locator('#hojePassos').count()) || !/WhatsApp conectado\s*A fazer/.test(await page.locator('#hojePassos').textContent()), 'go-live parado: "WhatsApp conectado" não fica "A fazer"');
PARADO = false;
await page.reload(); await cartao.waitFor();

// 2. o chat sem asteriscos
await page.click('#btnBalao'); await page.locator('#painelChat').getByRole('button', { name: 'Pular' }).click(); await page.locator('#chatTexto').waitFor();   // a apresentação da primeira vez (DEC-326): Pular
await page.locator('#chatTexto').fill('Como está amanhã?'); await page.click('#chatEnviar');
const bal = page.locator('#chatMsgs .balao:not(.eu)').last();
await bal.getByText('9h – Ana').waitFor();
const html = { html: await bal.innerHTML(), txt: await bal.textContent() };
ok(/<strong>Amanhã:<\/strong>/.test(html.html) && html.txt.includes('• 9h – Ana') && !html.txt.includes('*') && !html.txt.includes('#'), 'chat: **x** vira negrito, lista com "• ", nenhum asterisco nem # solto');
ok(!erros.length, 'sem erro de script' + (erros.length ? ': ' + erros[0] : ''));
await browser.close(); site.fechar();
console.log(falhas ? `${falhas} falha(s).` : 'Tudo certo: antes de conectar, testar não quebra Hoje; o chat sem asteriscos.');
process.exit(falhas ? 1 : 0);
