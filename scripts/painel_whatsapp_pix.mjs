// Painel (rxsync-sistema DEC-223): confere pela tela, com o n8n SIMULADO aqui (nada sai para a internet; dados inventados),
//   1. WhatsApp desconectado: com a queda confirmada pela vigia do 23 (conta.whatsapp_desconectado), a faixa "WhatsApp
//      desconectado: a assistente não está respondendo." aparece no alto de todas as telas, e o "Reconectar" leva a
//      Conta › Assinatura e WhatsApp › WhatsApp da clínica; sem a queda, a faixa não aparece; ao reconectar pela tela, ela some;
//   1b. o código que não vem (DEC-243): a página espera, avisa a RXSync e diz à clínica o que fazer;
//   1d. DEC-351: com o teste aberto, a faixa Desconectado aparece e diz para tocar em "Voltar a atender no WhatsApp" depois de
//      reconectar; o "Voltar" com o WhatsApp desconectado liga a faixa e diz o que fazer (o dono reconecta, a equipe pede ao dono);
//   1c. DEC-251: o "Reconectar" da faixa já pede o código (1 toque); no celular da clínica (390 px), o código de números,
//      com "Mostrar o código QR" para trocar; no computador (1280 px), o QR; sem o número no cadastro, o QR e a explicação;
//   2. Pix combinado: em Conta › Assinatura e WhatsApp › Plano e pagamento, a clínica que paga por Pix fora do Asaas vê
//      "Pagamento por Pix combinado com a RXSync", sem "Pagar agora", sem "Pagamento em atraso" e sem cobranças.
// Roda no Chrome e, com NAVEGADOR=webkit, no motor do Safari. Uso (precisa do Playwright): node scripts/painel_whatsapp_pix.mjs
import { abrirNavegador, servirSite } from './central_simulado.mjs';
let falhas = 0; const ok = (c, m) => { if (!c) { console.log('✗ ' + m); falhas++; } else console.log('✓ ' + m); return c; };
const N8N = 'https://rxsync-n8nwithpostgres-a30144-187-127-49-110.sslip.io/webhook/';
const FAIXA = 'Desconectado, a assistente parou. Ela volta a responder sozinha quando o WhatsApp conectar de novo.';

function responder(caminho, b, op) {
  if (caminho === 'painel-entrada') {
    if (b.acao === 'assistente_estado') return { ok: true, ativo: true, status: 'Ativo', pode_pausar: true };
    return { ok: true, pendente: false, versao: '2026-10-v7' };
  }
  // rxsync-sistema DEC-351: o "Voltar a atender no WhatsApp" com o WhatsApp desconectado (o texto vem do 23).
  if (caminho === 'conectar' && b.acao === 'whatsapp') return { ok: false, desconectado: true, mensagem: op.equipe ? 'O WhatsApp da clínica está desconectado, por isso a assistente não voltou a atender nele. Só o dono da conta reconecta: peça a ele para reconectar em Conta › WhatsApp da clínica, no botão “Reconectar ou trocar o número”.' : 'O WhatsApp da clínica está desconectado, por isso a assistente não voltou a atender nele. Reconecte em Conta › WhatsApp da clínica, no botão “Reconectar ou trocar o número”, e depois toque em “Voltar a atender no WhatsApp”.' };
  if (caminho === 'conectar' && op.semCodigo) { (op.chamadas = op.chamadas || []).push(b.acao); return b.acao === 'qr_nao_veio' ? { ok: true, avisado: true } : { ok: true, status: 'gerando' }; }
  if (caminho === 'conectar') {
    (op.pedidos = op.pedidos || []).push({ acao: b.acao, numeros: b.numeros === true });
    if (op.conectado) return { ok: true, status: 'conectado' };
    if (b.numeros && op.soQr) return { ok: true, status: 'pendente', qr: 'data:image/png;base64,iVBORw0KGgo=' };
    if (b.numeros && op.semNumero) return { ok: true, status: 'pendente', qr: 'data:image/png;base64,iVBORw0KGgo=', sem_numero: true };
    if (b.numeros) return { ok: true, status: 'pendente', codigo_numeros: 'ABCD1234', final_numero: '0000' };
    return { ok: true, status: 'aguardando', qr: 'data:image/png;base64,iVBORw0KGgo=' };
  }
  if (caminho === 'autoedicao') {
    if (b.acao === 'abrir') return { ok: true, papel: op.equipe ? 'equipe' : 'dono', editaveis: { nome_exibicao: 'Clínica Sorriso', fuso_horario: 'America/Sao_Paulo' },
      somenteLeitura: { plano: 'Essencial', numero_whatsapp: '5548999990000', razao_social: 'Sorriso Ltda' }, recursos: {}, limite_catalogo: 2000,
      conta: { situacao: 'ativo', no_ar: true, whatsapp_desconectado: !!op.caiu, whatsapp_precisa_ler: !!op.ler, atendendo_teste: !!op.teste } };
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

// 1. WhatsApp desconectado
{
  const { ctx, page, erros } = await abrir({ caiu: true });
  for (const t of ['hoje', 'agenda', 'assistente', 'conta']) {
    await ir(page, t);
    ok(await faixa(page).isVisible() && (await faixa(page).innerText()).includes(FAIXA), `WhatsApp caiu: a faixa "${FAIXA}" aparece em ${t}`);
  }
  await faixa(page).getByRole('button', { name: 'Reconectar' }).click();
  await page.locator('section[data-tela="conta/whatsapp"]').waitFor({ state: 'visible' });
  ok(await page.evaluate(() => location.hash) === '#conta/whatsapp', 'o "Reconectar" da faixa leva a Conta › Assinatura e WhatsApp › WhatsApp da clínica');
  ok(await page.locator('#btnReconectar').isVisible(), 'a tela do WhatsApp da clínica mostra o "Reconectar ou trocar o número"');
  await page.locator('#zapNumeros').filter({ hasText: 'ABCD-1234' }).waitFor();
  ok(true, 'DEC-251: o "Reconectar" da faixa já pede o código (1 toque), sem tocar de novo na tela');
  ok(!erros.length, 'sem erro de JavaScript (WhatsApp caiu)' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}
// 1b. Desconectado pelo próprio WhatsApp (DEC-257): a faixa diz que precisa reconectar
{
  const { ctx, page, erros } = await abrir({ caiu: true, ler: true });
  await ir(page, 'hoje');
  const t = await faixa(page).innerText();
  ok(await faixa(page).isVisible() && t.includes('Desconectado, a assistente parou.') && t.includes('O WhatsApp desfez a conexão: reconecte e ela volta a responder sozinha.'), 'DEC-257: o aparelho desfeito pelo WhatsApp mostra "precisa reconectar" na faixa');
  ok(!erros.length, 'sem erro de JavaScript (desfeito pelo WhatsApp)' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}
{
  const { ctx, page } = await abrir({ caiu: true, conectado: true });
  await ir(page, 'conta/whatsapp');
  await page.locator('#btnReconectar').click();
  await page.locator('#zapQrMsg').filter({ hasText: 'Conectado, a assistente está respondendo' }).waitFor();
  ok(await faixa(page).isHidden(), 'ao reconectar pela tela do WhatsApp da clínica, a faixa some');
  await ctx.close();
}
{
  // DEC-243: o código não vem (a Evolution responde sem ele): a página espera uns 45 segundos, avisa a RXSync e diz o que fazer
  const op = { caiu: true, semCodigo: true, relogio: true };
  const { ctx, page, erros } = await abrir(op);
  await ir(page, 'conta/whatsapp');
  await page.locator('#btnReconectar').click();
  await page.locator('#zapQrMsg').filter({ hasText: 'pode levar até 1 minuto' }).waitFor();
  ok(true, 'sem o código ainda: a página diz que está gerando e continua esperando');
  for (let i = 0; i < 14; i++) { await page.clock.runFor(4000); await page.waitForTimeout(50); }
  await page.locator('#zapQrMsg').filter({ hasText: 'já recebeu um aviso' }).waitFor();
  const txt = await page.locator('#zapQrMsg').innerText();
  ok(txt.includes('A RXSync já recebeu um aviso') && txt.includes('responda por lá') && !/^Tente de novo/.test(txt), 'sem código: a página diz o que fazer (a RXSync avisada, responder pelo WhatsApp da clínica)');
  ok((op.chamadas || []).filter(a => a === 'qr_nao_veio').length === 1, 'sem código: o aviso à RXSync sai uma vez só');
  ok(await page.locator('#btnReconectar').isEnabled(), 'sem código: o "Reconectar ou trocar o número" volta a funcionar');
  ok(!erros.length, 'sem erro de JavaScript (código que não vem)' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}
// 1d. rxsync-sistema DEC-351 (o caso de 11/12/2026): o teste aberto e o WhatsApp caiu
{
  const { ctx, page, erros } = await abrir({ caiu: true, teste: true });
  await ir(page, 'hoje');
  const t = await faixa(page).innerText();
  ok(await faixa(page).isVisible() && t.includes('Desconectado, a assistente parou.') && t.includes('depois de reconectar o WhatsApp da clínica, toque em "Voltar a atender no WhatsApp"'), 'DEC-351: com o teste aberto, a faixa Desconectado aparece (antes da do teste) e diz para tocar em "Voltar a atender no WhatsApp" depois de reconectar');
  ok(await faixa(page).getByRole('button', { name: 'Reconectar' }).isVisible(), 'DEC-351: com o teste aberto, a faixa tem o "Reconectar"');
  ok(!erros.length, 'sem erro de JavaScript (teste aberto e WhatsApp caiu)' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}
for (const equipe of [false, true]) {
  // DEC-351: a vigia ainda não confirmou a queda; o "Voltar" da faixa do teste encontra o WhatsApp desconectado
  const { ctx, page, erros } = await abrir({ caiu: false, teste: true, equipe });
  await ir(page, 'hoje');
  await page.locator('#faixaTeste').getByRole('button', { name: 'Voltar' }).click();
  await page.locator('#toast').filter({ hasText: 'O WhatsApp da clínica está desconectado' }).waitFor();
  const toast = await page.locator('#toast').innerText();
  ok(equipe ? toast.includes('peça a ele') : toast.includes('Reconecte em Conta › WhatsApp da clínica'), `DEC-351: o "Voltar" com o WhatsApp desconectado diz o que fazer (${equipe ? 'a equipe pede ao dono' : 'o dono reconecta'})`);
  await faixa(page).waitFor({ state: 'visible' });
  const tf = await faixa(page).innerText();
  ok(tf.includes('Desconectado, a assistente parou.') && (equipe ? tf.includes('Avise o dono da conta.') && !(await faixa(page).getByRole('button', { name: 'Reconectar' }).count()) : await faixa(page).getByRole('button', { name: 'Reconectar' }).isVisible()), `DEC-351: a faixa Desconectado liga na hora (${equipe ? 'equipe: avise o dono, sem botão' : 'dono: com o Reconectar'})`);
  ok(!erros.length, 'sem erro de JavaScript (Voltar com o WhatsApp desconectado)' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}
{
  const { ctx, page } = await abrir({ caiu: false });
  for (const t of ['hoje', 'conta']) { await ir(page, t); ok(!(await faixa(page).isVisible()), `com o WhatsApp no ar, a faixa não aparece em ${t}`); }
  await ctx.close();
}

{
  // a equipe vê a faixa, mas sem o botão: só o dono reconecta
  const { ctx, page } = await abrir({ caiu: true, equipe: true });
  await ir(page, 'hoje');
  ok(await faixa(page).isVisible() && (await faixa(page).innerText()).includes('Avise o dono da conta.'), 'para a equipe, a faixa pede para avisar o dono');
  ok(!(await faixa(page).getByRole('button', { name: 'Reconectar' }).count()), 'para a equipe, a faixa não tem o botão Reconectar');
  await ctx.close();
}

{
  // DEC-251: no celular da clínica (390 px), o código de números; "Mostrar o código QR" troca para o QR
  const op = { caiu: true };
  const { ctx, page, erros } = await abrir(op);
  await ir(page, 'conta/whatsapp');
  await page.locator('#btnReconectar').click();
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
  await ir(page, 'conta/whatsapp');
  await page.locator('#btnReconectar').click();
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
  await ir(page, 'conta/whatsapp');
  await page.locator('#btnReconectar').click();
  await page.locator('#zapTrocarQr').waitFor({ state: 'visible' });
  ok(await page.locator('#zapQrImg').isHidden() && (await page.locator('#zapQrMsg').innerText()).includes('Gerando o código'), 'no celular: um QR sem o código de números não aparece; a tela continua gerando');
  await ctx.close();
}
{
  // DEC-251: no computador, o QR, sem numeros
  const op = { caiu: true, largura: 1280 };
  const { ctx, page } = await abrir(op);
  await ir(page, 'conta/whatsapp');
  await page.locator('#btnReconectar').click();
  await page.locator('#zapQrImg').waitFor({ state: 'visible' });
  ok(op.pedidos[0].numeros === false && await page.locator('#zapNumeros').isHidden(), 'no computador: o QR, sem o código de números');
  await ctx.close();
}
{
  // DEC-251: sem o número no cadastro, o QR e a explicação
  const op = { caiu: true, semNumero: true };
  const { ctx, page } = await abrir(op);
  await ir(page, 'conta/whatsapp');
  await page.locator('#btnReconectar').click();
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
