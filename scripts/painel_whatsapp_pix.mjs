// Painel (rxsync-sistema DEC-223): confere pela tela, com o n8n SIMULADO aqui (nada sai para a internet; dados inventados),
//   1. WhatsApp desconectado (DEC-352): o bloco "WhatsApp da clínica" em Hoje e, nas outras telas, a faixa com "Reconectar"
//      desconectado: a assistente não está respondendo." aparece no alto de todas as telas, e o "Reconectar" leva a
//      Conta › Assinatura e WhatsApp › WhatsApp da clínica; sem a queda, a faixa não aparece; ao reconectar pela tela, ela some;
//   1b. o código que não vem (DEC-243): a página espera, avisa a RXSync e diz à clínica o que fazer;
//   1d. DEC-352: a equipe com outro número: o painel sai de "Reconectando" e diz o que houve;
//   1c. DEC-251: o "Reconectar" da faixa já pede o código (1 toque); no celular da clínica (390 px), o código de números,
//      com "Mostrar o código QR" para trocar; no computador (1280 px), o QR; sem o número no cadastro, o QR e a explicação;
//   2. Pix combinado: em Conta › Assinatura e WhatsApp › Plano e pagamento, a clínica que paga por Pix fora do Asaas vê
//      "Pagamento por Pix combinado com a RXSync", sem "Pagar agora", sem "Pagamento em atraso" e sem cobranças.
// Roda no Chrome e, com NAVEGADOR=webkit, no motor do Safari. Uso (precisa do Playwright): node scripts/painel_whatsapp_pix.mjs
import { abrirNavegador, servirSite } from './central_simulado.mjs';
let falhas = 0; const ok = (c, m) => { if (!c) { console.log('✗ ' + m); falhas++; } else console.log('✓ ' + m); return c; };
const N8N = 'https://rxsync-n8nwithpostgres-a30144-187-127-49-110.sslip.io/webhook/';
const FAIXA = 'WhatsApp desconectado: a assistente parou.';

function responder(caminho, b, op) {
  if (caminho === 'painel-entrada') {
    // DEC-352: op.parado = a vigia ainda não religou (parada só pela desconexão): o painel fica em "Voltando"
    if (b.acao === 'assistente_estado') return op.parado ? { ok: true, ativo: false, status: 'Ativo', pausa_motivo: 'desconectado' } : { ok: true, ativo: true, status: 'Ativo', pode_pausar: true };
    return { ok: true, pendente: false, versao: '2026-10-v7' };
  }
  if (caminho === 'conectar' && op.semCodigo) { (op.chamadas = op.chamadas || []).push(b.acao); return b.acao === 'qr_nao_veio' ? { ok: true, avisado: true } : { ok: true, status: 'gerando' }; }
  if (caminho === 'conectar') {
    (op.pedidos = op.pedidos || []).push({ acao: b.acao, numeros: b.numeros === true });
    if (op.trocado && b.acao === 'status') return { ok: false, numero_trocado: true, mensagem: 'O código foi lido por outro número. A equipe reconecta só o WhatsApp da clínica, o do número terminado em 0000. Trocar o número é só com o dono da conta. O outro número foi desconectado e o dono foi avisado.' };
    if (op.conectado) return { ok: true, status: 'conectado' };
    if (b.numeros && op.soQr) return { ok: true, status: 'pendente', qr: 'data:image/png;base64,iVBORw0KGgo=' };
    if (b.numeros && op.semNumero) return { ok: true, status: 'pendente', qr: 'data:image/png;base64,iVBORw0KGgo=', sem_numero: true };
    if (b.numeros) return { ok: true, status: 'pendente', codigo_numeros: 'ABCD1234', final_numero: '0000' };
    return { ok: true, status: 'aguardando', qr: 'data:image/png;base64,iVBORw0KGgo=' };
  }
  if (caminho === 'autoedicao') {
    if (b.acao === 'abrir') return { ok: true, papel: op.equipe ? 'equipe' : 'dono', editaveis: { nome_exibicao: 'Clínica Sorriso', fuso_horario: 'America/Sao_Paulo' },
      somenteLeitura: { plano: 'Essencial', numero_whatsapp: '5548999990000', razao_social: 'Sorriso Ltda' }, recursos: {}, limite_catalogo: 2000,
      conta: { situacao: 'ativo', no_ar: true, whatsapp_desconectado: !!op.caiu, whatsapp_precisa_ler: !!op.ler } };
    if (b.acao === 'assinatura_ver') return { ok: true, assinatura: op.pix
      ? { situacao: 'pix_combinado', pix_combinado: true, plano_chave: 'essencial', plano: 'Essencial', forma: 'mensal', valor: '299', abertas: [], proxima: null, historico: [], proximo_vencimento: '' }
      : { situacao: 'atrasada', plano_chave: 'essencial', plano: 'Essencial', forma: 'mensal', valor: '299',
          abertas: [{ id: 'pay_1', vencimento: '18/11/2026', valor: '299,00', vencida: true, aberta: true, link: 'https://sandbox.asaas.com/i/pay_1' }], historico: [] } };
    return { ok: true, data: [] };
  }
  return { ok: true };
}

const site = await servirSite(); const browser = await abrirNavegador();
async function abrir(op) {
  const ctx = await browser.newContext({ viewport: { width: op.largura || 390, height: 844 } });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('painel_sessao', 'a'.repeat(64)); } catch (e) {} });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, async r => {
    const q = r.request();
    if (!q.url().startsWith(N8N)) return r.abort();
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
    let b = {}; try { b = JSON.parse(q.postData() || '{}'); } catch {}
    if (op.atrasoQr && b.acao === 'qr') await new Promise(f => setTimeout(f, op.atrasoQr));
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(responder(q.url().slice(N8N.length), b, op)) });
  });
  const page = await ctx.newPage(); page.setDefaultTimeout(15000);
  const erros = []; page.on('pageerror', e => erros.push(e.message));
  if (op.relogio) await page.clock.install();
  await page.goto(site.base + '/painel/#hoje'); await page.locator('#app').waitFor({ state: 'visible' });
  return { ctx, page, erros };
}
const ir = async (page, t) => { await page.evaluate(x => { location.hash = x; }, t); await page.locator(`section[data-tela="${t}"]`).waitFor({ state: 'visible' }); await page.waitForTimeout(200); };
const faixa = page => page.locator('#faixaWhatsapp');

// 1. WhatsApp desconectado (rxsync-sistema DEC-352): em Hoje, o bloco "WhatsApp da clínica" é o aviso (sem a faixa); nas
//    outras telas, a faixa com "Reconectar", que leva ao bloco de Hoje já pedindo o código (1 toque)
{
  const { ctx, page, erros } = await abrir({ caiu: true });
  await ir(page, 'hoje');
  const bloco = await page.locator('#hojeZap').innerText();
  ok(bloco.includes('Desconectado, a assistente parou') && bloco.includes('ficam sem resposta') && await page.locator('#btnZapReconectar').isVisible(), 'WhatsApp caiu: em Hoje, o bloco "WhatsApp da clínica" com "Reconectar"');
  ok(await faixa(page).isHidden(), 'WhatsApp caiu: em Hoje não há faixa (o bloco já é o aviso)');
  for (const t of ['agenda', 'assistente', 'conta']) {
    await ir(page, t);
    ok(await faixa(page).isVisible() && (await faixa(page).innerText()).includes(FAIXA), `WhatsApp caiu: a faixa "${FAIXA}" aparece em ${t}`);
  }
  await faixa(page).getByRole('button', { name: 'Reconectar' }).click();
  await page.locator('section[data-tela="hoje"]').waitFor({ state: 'visible' });
  ok(await page.evaluate(() => location.hash) === '#hoje', 'o "Reconectar" da faixa leva a Hoje');
  await page.locator('#zapNumeros').filter({ hasText: 'ABCD-1234' }).waitFor();
  ok((await page.locator('#hojeZap').innerText()).includes('Reconectando') && (await page.locator('[data-estado-curto]').first().innerText()) === 'Reconectando', 'DEC-251 e DEC-352: o "Reconectar" da faixa já pede o código no bloco de Hoje (1 toque), e o alto diz "Reconectando"');
  ok(!erros.length, 'sem erro de JavaScript (WhatsApp caiu)' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}
// 1b. Desconectado pelo próprio WhatsApp (DEC-257): o bloco diz que o WhatsApp desfez a conexão
{
  const { ctx, page, erros } = await abrir({ caiu: true, ler: true });
  await ir(page, 'hoje');
  ok((await page.locator('#hojeZap').innerText()).includes('O WhatsApp desfez a conexão.'), 'DEC-257: o aparelho desfeito pelo WhatsApp aparece no bloco de Hoje');
  ok(!erros.length, 'sem erro de JavaScript (desfeito pelo WhatsApp)' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}
{
  const { ctx, page } = await abrir({ caiu: true, conectado: true, parado: true });
  await ir(page, 'hoje');
  await page.locator('#btnZapReconectar').click();
  await page.locator('#hojeZap').filter({ hasText: 'volta a responder sozinha em até 5 minutos' }).waitFor();
  ok(await faixa(page).isHidden() && (await page.locator('[data-estado-curto]').first().innerText()) === 'Voltando', 'conectou: o bloco diz que ela volta sozinha, o alto diz "Voltando" e nada de botão de voltar');
  await ir(page, 'agenda');
  ok(await faixa(page).isHidden(), 'conectou: a faixa não aparece nas outras telas');
  await ctx.close();
}
{
  // DEC-243: o código não vem (a Evolution responde sem ele): a página espera uns 45 segundos, avisa a RXSync e diz o que fazer
  const op = { caiu: true, semCodigo: true, relogio: true };
  const { ctx, page, erros } = await abrir(op);
  await ir(page, 'hoje');
  await page.locator('#btnZapReconectar').click();
  await page.locator('#zapQrMsg').filter({ hasText: 'pode levar até 1 minuto' }).waitFor();
  ok(true, 'sem o código ainda: a página diz que está gerando e continua esperando');
  for (let i = 0; i < 14; i++) { await page.clock.runFor(4000); await page.waitForTimeout(50); }
  await page.locator('#zapQrMsg').filter({ hasText: 'já recebeu um aviso' }).waitFor();
  const txt = await page.locator('#zapQrMsg').innerText();
  ok(txt.includes('A RXSync já recebeu um aviso') && txt.includes('responda por lá') && !/^Tente de novo/.test(txt), 'sem código: a página diz o que fazer (a RXSync avisada, responder pelo WhatsApp da clínica)');
  ok((op.chamadas || []).filter(a => a === 'qr_nao_veio').length === 1, 'sem código: o aviso à RXSync sai uma vez só');
  ok(await page.locator('#btnZapReconectar').isEnabled() && (await page.locator('[data-estado-curto]').first().innerText()) === 'Desconectado', 'sem código: sai de "Reconectando" e o "Reconectar" volta a funcionar');
  ok(!erros.length, 'sem erro de JavaScript (código que não vem)' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}
{
  // DEC-352: a equipe leu o código com outro número: o servidor desconecta e responde numero_trocado; o painel sai de
  // "Reconectando", mostra o que houve no bloco e volta ao "Reconectar"
  const { ctx, page, erros } = await abrir({ caiu: true, equipe: true, trocado: true });
  await ir(page, 'hoje');
  await page.locator('#btnZapReconectar').click();
  await page.locator('#hojeZap').getByText('Trocar o número é só com o dono da conta').waitFor({ timeout: 20000 });
  ok(await page.locator('#btnZapReconectar').isVisible() && (await page.locator('[data-estado-curto]').first().innerText()) === 'Desconectado' && !(await page.locator('#zapQrImg').count()),
    'número trocado: sai de "Reconectando", diz o que houve no bloco e mostra o "Reconectar" de novo');
  ok(!erros.length, 'sem erro de JavaScript (número trocado)' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}
{
  const { ctx, page } = await abrir({ caiu: false });
  for (const t of ['hoje', 'conta']) { await ir(page, t); ok(!(await faixa(page).isVisible()), `com o WhatsApp no ar, a faixa não aparece em ${t}`); }
  await ir(page, 'hoje');
  const linha = await page.locator('#hojeZap').innerText();
  ok(linha.includes('Conectado, a assistente está respondendo') && linha.includes('•') && !(await page.locator('#hojeZap .btn.pri').count()), 'conectado: o bloco é uma linha, com o número mascarado e sem ação principal');
  await ctx.close();
}
{
  // DEC-352, resposta 1: a equipe também reconecta o mesmo número; trocar o número é só do dono
  const { ctx, page } = await abrir({ caiu: true, equipe: true });
  await ir(page, 'hoje');
  const bloco = await page.locator('#hojeZap').innerText();
  ok(await page.locator('#btnZapReconectar').isVisible() && bloco.includes('Trocar o número é com o dono da conta.') && bloco.includes('•'), 'equipe: o bloco tem "Reconectar", o número mascarado e "Trocar o número é com o dono da conta."');
  await ir(page, 'agenda');
  ok(await faixa(page).getByRole('button', { name: 'Reconectar' }).isVisible(), 'equipe: a faixa tem o "Reconectar"');
  await ctx.close();
}

{
  // DEC-251: no celular da clínica (390 px), o código de números; "Mostrar o código QR" troca para o QR
  const op = { caiu: true };
  const { ctx, page, erros } = await abrir(op);
  await ir(page, 'hoje');
  await page.locator('#btnZapReconectar').click();
  await page.locator('#zapNumeros').filter({ hasText: 'ABCD-1234' }).waitFor();
  const msg = await page.locator('#zapQrMsg').innerText();
  ok(msg.includes('Conectar com número de telefone') && msg.includes('terminado em 0000'), 'no celular: o código de números com o passo a passo e o final do número');
  ok(await page.locator('#zapQrImg').isHidden(), 'no celular: o QR não aparece junto do código de números');
  ok((op.pedidos || [])[0]?.acao === 'qr' && op.pedidos[0].numeros === true, 'no celular: o pedido do código vai com numeros');
  await page.getByRole('button', { name: 'Mostrar o código QR' }).click();
  await page.locator('#zapQrImg').waitFor({ state: 'visible' });
  ok(await page.locator('#zapNumeros').isHidden(), '"Mostrar o código QR" troca o código de números pelo QR');
  ok(op.pedidos.at(-1).acao === 'qr' && op.pedidos.at(-1).numeros === false, '"Mostrar o código QR" pede o código de novo, sem numeros');
  ok(!erros.length, 'sem erro de JavaScript (código de números)' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}
{
  // DEC-251: o "Reconectar" da faixa tocado com o primeiro pedido do código ainda no ar não pede outro (o 23 desfaria a sessão de novo)
  const op = { caiu: true, atrasoQr: 3000 };
  const { ctx, page, erros } = await abrir(op);
  await ir(page, 'hoje');
  await page.locator('#btnZapReconectar').click();
  await ir(page, 'agenda');
  await faixa(page).getByRole('button', { name: 'Reconectar' }).click();
  await page.locator('#zapNumeros').filter({ hasText: 'ABCD-1234' }).waitFor();
  await page.waitForTimeout(500);
  ok(op.pedidos.filter(x => x.acao === 'qr').length === 1, 'a faixa tocada durante o pedido do código não pede outro');
  ok(!(op.pedidos || []).some(x => x.acao === 'qr_nao_veio'), 'a faixa tocada durante o pedido do código não manda "o código não veio"');
  ok(!erros.length, 'sem erro de JavaScript (dois Reconectar)' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}
{
  // DEC-251: no celular, um QR sem o código de números continua em "Gerando o código…", com o "Mostrar o código QR"
  const op = { caiu: true, soQr: true };
  const { ctx, page } = await abrir(op);
  await ir(page, 'hoje');
  await page.locator('#btnZapReconectar').click();
  await page.locator('#zapTrocarQr').waitFor({ state: 'visible' });
  ok(await page.locator('#zapQrImg').isHidden() && (await page.locator('#zapQrMsg').innerText()).includes('Gerando o código'), 'no celular: um QR sem o código de números não aparece; a tela continua gerando');
  await ctx.close();
}
{
  // DEC-251: no computador, o QR, sem numeros
  const op = { caiu: true, largura: 1280 };
  const { ctx, page } = await abrir(op);
  await ir(page, 'hoje');
  await page.locator('#btnZapReconectar').click();
  await page.locator('#zapQrImg').waitFor({ state: 'visible' });
  ok(op.pedidos[0].numeros === false && await page.locator('#zapNumeros').isHidden(), 'no computador: o QR, sem o código de números');
  await ctx.close();
}
{
  // DEC-251: sem o número no cadastro, o QR e a explicação
  const op = { caiu: true, semNumero: true };
  const { ctx, page } = await abrir(op);
  await ir(page, 'hoje');
  await page.locator('#btnZapReconectar').click();
  await page.locator('#zapQrImg').waitFor({ state: 'visible' });
  ok((await page.locator('#zapQrMsg').innerText()).includes('não está no cadastro'), 'sem o número no cadastro: o QR e a explicação');
  await ctx.close();
}

// 2. Pix combinado
{
  const { ctx, page, erros } = await abrir({ pix: true });
  await ir(page, 'conta/assinatura');
  const box = page.locator('#assinConteudo');
  await box.getByText('Pagamento por Pix combinado com a RXSync').first().waitFor();
  const txt = await box.innerText();
  ok(txt.includes('Pagamento por Pix combinado com a RXSync'), 'Pix combinado: Plano e pagamento mostra "Pagamento por Pix combinado com a RXSync"');
  ok(!txt.includes('Pagar agora') && !(await box.getByRole('link', { name: 'Pagar agora' }).count()), 'Pix combinado: sem "Pagar agora"');
  ok(!txt.includes('Pagamento em atraso') && !txt.includes('Cobrança vencida'), 'Pix combinado: sem "Pagamento em atraso" nem cobrança vencida');
  ok(!txt.includes('Histórico de cobranças'), 'Pix combinado: sem as cobranças do Asaas');
  ok(!erros.length, 'sem erro de JavaScript (Pix combinado)' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}
{
  const { ctx, page } = await abrir({ pix: false });
  await ir(page, 'conta/assinatura');
  const box = page.locator('#assinConteudo');
  await box.getByText('Pagamento em atraso').first().waitFor();
  ok(await box.getByRole('link', { name: 'Pagar agora' }).count() === 1, 'quem paga pelo Asaas continua vendo "Pagamento em atraso" e "Pagar agora"');
  await ctx.close();
}

await browser.close(); site.fechar();
console.log(falhas ? `${falhas} falha(s).` : 'Tudo certo.');
process.exit(falhas ? 1 : 0);
