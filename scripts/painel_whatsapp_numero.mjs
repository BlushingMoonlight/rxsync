// Painel no primeiro acesso: a pergunta do número antes do código, no "Conectar o WhatsApp" (rxsync-sistema DEC-310).
// Confere pela tela, com o n8n SIMULADO aqui (nada sai para a internet; clínica, pessoas e números inventados), em 390,
// 820 e 1024 px:
//   1. antes do código, "Qual número vai atender os pacientes?", com o WhatsApp do cadastro como sugestão (já marcada),
//      "Outro número" e uma ação principal só, "Pedir o código"; nada vai ao servidor antes do toque;
//   2. "Outro número" sem número: o erro no campo, e nada vai ao servidor;
//   3. com outro número, o pedido do código (qr) vai ao 23 com o número escolhido; no celular, o código de números
//      "vale para o número terminado em" o final dele, e o alto da tela mostra o número escolhido; no computador, o QR;
//   4. "Trocar o número" volta à pergunta com o número escolhido no campo; o número que já fez um teste grátis volta à
//      pergunta com a recusa do servidor no campo;
//   5. sem número no cadastro, só o campo, sem a sugestão;
//   6. o celular sem o 9 da frente: o erro no campo, e nada vai ao servidor; passado o limite de pedidos (5 por hora e 10
//      por dia), a recusa curta do servidor no campo.
// Com FOTOS=pasta, grava as fotos em 390, 820 e 1024 px para o PR.
// Roda no Chrome e, com NAVEGADOR=webkit, no motor do Safari. Uso (precisa do Playwright): node scripts/painel_whatsapp_numero.mjs
import fs from 'node:fs'; import path from 'node:path';
import { abrirNavegador, servirSite } from './central_simulado.mjs';
let falhas = 0; const ok = (c, m) => { if (!c) { console.log('✗ ' + m); falhas++; } else console.log('✓ ' + m); return c; };
const N8N = 'https://rxsync-n8nwithpostgres-a30144-187-127-49-110.sslip.io/webhook/';
const FOTOS = process.env.FOTOS || '';
if (FOTOS) fs.mkdirSync(FOTOS, { recursive: true });
const QR = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
const REPETIDO = '41977770303';
const LIMITE = '41966660606';   // o servidor recusa pelo limite de pedidos (sql/157)

function responder(caminho, b, op) {
  if (caminho === 'painel-entrada') {
    if (b.acao === 'termos_estado') return { ok: true, pendente: false, versao: '2026-12-v12', papel: 'dono', primeiro_acesso: 'whatsapp' };
    return { ok: true };
  }
  if (caminho === 'autoedicao') {
    if (b.acao === 'abrir') return { ok: true, papel: 'dono', editaveis: { nome_exibicao: 'Clínica Inventada', telefone: op.semNumero ? '' : '41999990101', fuso_horario: 'America/Sao_Paulo' },
      somenteLeitura: { plano: '', numero_whatsapp: op.semNumero ? '' : '41999990101' }, recursos: {}, limite_catalogo: 2000,
      conta: { situacao: 'teste_aguardando', no_ar: false } };
    return { ok: true, data: [] };
  }
  if (caminho === 'conectar') {
    op.c23.push(b);
    if (b.acao === 'qr' && b.numero === LIMITE) return { ok: false, campo: 'numero', limite: true, mensagem: 'Muitas tentativas. Tente de novo daqui a uma hora.' };
    if (b.acao === 'qr' && b.numero === REPETIDO) return { ok: false, campo: 'numero', mensagem: 'Não deu para começar um teste novo com este WhatsApp. Escolha outro número ou toque em Preciso de ajuda.' };
    const num = (b.acao === 'qr' && b.numero) || op.ultimo || '41999990101';
    if (b.acao === 'qr') op.ultimo = num;
    if (b.numeros) return { ok: true, status: 'pendente', codigo_numeros: 'K7QD2M9X', final_numero: num.slice(-4) };
    return { ok: true, status: 'pendente', qr: QR };
  }
  return { ok: true };
}

const site = await servirSite(); const browser = await abrirNavegador();
async function abrir(op) {
  op.c23 = [];
  const movel = (op.largura || 390) < 700;
  const ctx = await browser.newContext({ viewport: { width: op.largura || 390, height: 844 }, isMobile: movel, hasTouch: movel });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('painel_sessao', 'a'.repeat(64)); } catch (e) {} });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => {
    const q = r.request(), url = q.url();
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
    if (!url.startsWith(N8N)) return r.abort();
    let b = {}; try { b = JSON.parse(q.postData() || '{}'); } catch {}
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(responder(url.slice(N8N.length), b, op)) });
  });
  const page = await ctx.newPage(); page.setDefaultTimeout(15000);
  const erros = []; page.on('pageerror', e => erros.push(e.message));
  await page.goto(site.base + '/painel/');
  // rxsync-sistema DEC-395: antes do número, a pergunta das consultas já marcadas (o resto no painel_primeiro_acesso.mjs).
  await page.locator('#primAgendaContinuar').waitFor();
  await page.check('input[name="primAgenda"][value="vazia"]'); await page.click('#primAgendaContinuar');
  return { ctx, page, erros };
}
const foto = async (page, nome, largura) => { if (FOTOS) { await page.waitForTimeout(150); await page.screenshot({ path: path.join(FOTOS, `painel-${nome}-${largura}.png`), fullPage: true }); } };
const semRolarDoLado = p => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

for (const largura of [390, 820, 1024]) {
  const L = ` (${largura} px)`;
  const op = { largura };
  const { ctx, page, erros } = await abrir(op);
  // 1. A pergunta, antes do código.
  await page.locator('#primPedir').waitFor();
  ok(await page.locator('#primTela h1').textContent() === 'Conectar o WhatsApp' && await page.locator('#primNumRot').textContent() === 'Qual número vai atender os pacientes?',
    'antes do código, a pergunta "Qual número vai atender os pacientes?"' + L);
  ok(await page.locator('#primNumSug').isChecked() && (await page.locator('label:has(#primNumSug)').textContent()).includes('(41) 99999-0101')
    && (await page.locator('label:has(#primNumSug)').textContent()).includes('O WhatsApp do cadastro'), 'o WhatsApp do cadastro vem como sugestão, já marcado' + L);
  ok(await page.locator('#primNumOutro').count() === 1 && await page.locator('#primNumero').isHidden(), '"Outro número", com o campo escondido até ser escolhido' + L);
  ok(await page.locator('#primTela .btn.pri').count() === 1 && await page.locator('#primPedir').textContent() === 'Pedir o código', 'uma ação principal: "Pedir o código"' + L);
  ok(op.c23.length === 0, 'nada vai ao servidor antes do toque' + L);
  ok(await semRolarDoLado(page), 'a pergunta: nada passa da largura' + L);
  await foto(page, 'd4-numero', largura);
  // 2. "Outro número" sem número.
  await page.check('#primNumOutro');
  ok(await page.locator('#primNumero').isVisible(), '"Outro número" mostra o campo' + L);
  await page.click('#primPedir');
  ok((await page.locator('#primNumeroErro').textContent()).includes('Escreva o WhatsApp da clínica com o DDD') && await page.locator('#primNumero[aria-invalid="true"]').count() === 1
    && op.c23.length === 0, 'sem o número: o erro no campo, e nada vai ao servidor' + L);
  await foto(page, 'd4-numero-erro', largura);
  // 3. Outro número: o código sai para ele.
  await page.fill('#primNumero', '(41) 98888-0202');
  await page.click('#primPedir');
  if (largura === 390) {
    await page.locator('#primCodigo').waitFor();
    ok(op.c23[0].acao === 'qr' && op.c23[0].numero === '41988880202' && op.c23[0].numeros === true, 'no celular: o código de números é pedido para o número escolhido' + L);
    ok((await page.locator('#primTela .dica[role="status"]').textContent()).includes('Vale para o número terminado em 0202.'), 'o código vale para o número terminado em 0202' + L);
  } else {
    await page.locator('#primQr').waitFor();
    ok(op.c23[0].acao === 'qr' && op.c23[0].numero === '41988880202' && !op.c23[0].numeros, 'no computador e no iPad: o QR, com o número escolhido no pedido' + L);
  }
  ok((await page.locator('#primTela .subtitulo').textContent()).includes('(41) 98888-0202'), 'o alto da tela mostra o número escolhido' + L);
  ok(await page.locator('#primTrocarNum').textContent() === 'Trocar o número', 'embaixo, "Trocar o número"' + L);
  ok(await semRolarDoLado(page), 'o código: nada passa da largura' + L);
  await foto(page, 'd4-numero-codigo', largura);
  // 4. "Trocar o número" e o número que já fez um teste.
  await page.click('#primTrocarNum');
  await page.locator('#primPedir').waitFor();
  ok(await page.locator('#primNumOutro').isChecked() && await page.inputValue('#primNumero') === '(41) 98888-0202', '"Trocar o número" volta à pergunta, com o número escolhido no campo' + L);
  await page.fill('#primNumero', '(41) 97777-0303');
  const antes = op.c23.length;
  await page.click('#primPedir');
  await page.locator('#primNumeroErro:not([hidden])').waitFor();
  ok(op.c23[antes].numero === REPETIDO && (await page.locator('#primNumeroErro').textContent()).includes('Não deu para começar um teste novo com este WhatsApp.')
    && await page.locator('#primPedir').count() === 1, 'o número que já fez um teste: de volta à pergunta, com a recusa no campo' + L);
  await foto(page, 'd4-numero-repetido', largura);
  ok(!erros.length, 'sem erro de script' + L + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}

// 5. Sem número no cadastro: só o campo.
{
  const op = { largura: 390, semNumero: true };
  const { ctx, page, erros } = await abrir(op);
  await page.locator('#primPedir').waitFor();
  ok(await page.locator('#primNumSug').count() === 0 && await page.locator('#primNumero').isVisible(), 'sem número no cadastro: só o campo, sem a sugestão');
  await page.fill('#primNumero', '41 98888-0404');
  await page.click('#primPedir');
  await page.locator('#primCodigo').waitFor();
  ok(op.c23[0].numero === '41988880404', 'e o código é pedido para o número digitado');
  ok(!erros.length, 'sem erro de script' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}
// 6. O celular sem o 9 e o limite de pedidos.
{
  const op = { largura: 390 };
  const { ctx, page, erros } = await abrir(op);
  await page.locator('#primPedir').waitFor();
  await page.click('#primNumOutro');
  await page.fill('#primNumero', '(41) 88888-0202');
  await page.click('#primPedir');
  ok((await page.locator('#primNumeroErro').textContent()).includes('Escreva o WhatsApp da clínica com o DDD') && op.c23.length === 0,
    'o celular de 11 dígitos sem o 9 da frente: o erro no campo, e nada vai ao servidor');
  await page.fill('#primNumero', '(41) 96666-0606');
  await page.click('#primPedir');
  await page.locator('#primNumeroErro:not([hidden])').waitFor();
  await page.waitForFunction(() => (document.querySelector('#primNumeroErro') || {}).textContent === 'Muitas tentativas. Tente de novo daqui a uma hora.');
  ok(op.c23.length === 1 && op.c23[0].numero === LIMITE && await page.locator('#primPedir').count() === 1 && await page.inputValue('#primNumero') === '(41) 96666-0606',
    'passado o limite: de volta à pergunta, com a recusa curta no campo e o número digitado');
  await foto(page, 'd4-numero-limite', 390);
  ok(!erros.length, 'sem erro de script' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}
await browser.close(); site.fechar();
console.log(falhas ? `${falhas} falha(s).` : 'Tudo certo: a pergunta do número antes do código, no "Conectar o WhatsApp".');
process.exit(falhas ? 1 : 0);
