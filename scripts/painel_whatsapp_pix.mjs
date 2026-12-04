// Painel (rxsync-sistema DEC-223): confere pela tela, com o n8n SIMULADO aqui (nada sai para a internet; dados inventados),
//   1. WhatsApp desconectado: com a queda confirmada pela vigia do 23 (conta.whatsapp_desconectado), a faixa "WhatsApp
//      desconectado: a assistente não está respondendo." aparece no alto de todas as telas, e o "Reconectar" leva a
//      Conta › Assinatura e WhatsApp › WhatsApp da clínica; sem a queda, a faixa não aparece; ao reconectar pela tela, ela some;
//   1b. o código que não vem (DEC-243): a página espera, avisa a RXSync e diz à clínica o que fazer;
//   2. Pix combinado: em Conta › Assinatura e WhatsApp › Plano e pagamento, a clínica que paga por Pix fora do Asaas vê
//      "Pagamento por Pix combinado com a RXSync", sem "Pagar agora", sem "Pagamento em atraso" e sem cobranças.
// Roda no Chrome e, com NAVEGADOR=webkit, no motor do Safari. Uso (precisa do Playwright): node scripts/painel_whatsapp_pix.mjs
import { abrirNavegador, servirSite } from './central_simulado.mjs';
let falhas = 0; const ok = (c, m) => { if (!c) { console.log('✗ ' + m); falhas++; } else console.log('✓ ' + m); return c; };
const N8N = 'https://rxsync-n8nwithpostgres-a30144-187-127-49-110.sslip.io/webhook/';
const FAIXA = 'WhatsApp desconectado: a assistente não está respondendo.';

function responder(caminho, b, op) {
  if (caminho === 'painel-entrada') {
    if (b.acao === 'assistente_estado') return { ok: true, ativo: true, status: 'Ativo', pode_pausar: true };
    return { ok: true, pendente: false, versao: '2026-10-v7' };
  }
  if (caminho === 'conectar' && op.semCodigo) { (op.chamadas = op.chamadas || []).push(b.acao); return b.acao === 'qr_nao_veio' ? { ok: true, avisado: true } : { ok: true, status: 'gerando' }; }
  if (caminho === 'conectar') return op.conectado ? { ok: true, status: 'conectado' } : { ok: true, status: 'aguardando', qr: 'data:image/png;base64,iVBORw0KGgo=' };
  if (caminho === 'autoedicao') {
    if (b.acao === 'abrir') return { ok: true, papel: op.equipe ? 'equipe' : 'dono', editaveis: { nome_exibicao: 'Clínica Sorriso', fuso_horario: 'America/Sao_Paulo' },
      somenteLeitura: { plano: 'Essencial', numero_whatsapp: '5548999990000', razao_social: 'Sorriso Ltda' }, recursos: {}, limite_catalogo: 2000,
      conta: { situacao: 'ativo', no_ar: true, whatsapp_desconectado: !!op.caiu } };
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
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('painel_sessao', 'a'.repeat(64)); } catch (e) {} });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => {
    const q = r.request();
    if (!q.url().startsWith(N8N)) return r.abort();
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
    let b = {}; try { b = JSON.parse(q.postData() || '{}'); } catch {}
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
  ok(!erros.length, 'sem erro de JavaScript (WhatsApp caiu)' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}
{
  const { ctx, page } = await abrir({ caiu: true, conectado: true });
  await ir(page, 'conta/whatsapp');
  await page.locator('#btnReconectar').click();
  await page.locator('#zapQrMsg').filter({ hasText: 'WhatsApp conectado' }).waitFor();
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
