// Painel no primeiro acesso da conta nova (rxsync-sistema DEC-285, o D3 e o D4 do cadastro progressivo): confere pela
// tela, com o n8n SIMULADO aqui (nada sai para a internet; clínica, pessoas e números inventados),
//   1. a conta nova antes do mínimo (primeiro_acesso "clinica") vê só "Sobre a clínica", sem o menu nem a barra; o que
//      falta aparece num aviso só ("Faltam 2 respostas") e em cada campo; o conta_minimo vai ao 29 com o nome, o que
//      atende, o endereço (ou "Atendimento só online") e os horários dos dias marcados;
//   2. logo depois, "Conectar o WhatsApp": no celular, o código de 8 letras e números com "Copiar o código"; de volta do
//      WhatsApp, "Conectando…"; conectado antes do go-live, "A assistente ainda não está no ar" (DEC-315); no ar, "A assistente está no ar" com a data do fim do teste e "Ir para o painel";
//   3. no computador (primeiro_acesso "whatsapp"), o QR, a troca para o código de números, "Preciso de ajuda" e o voltar a
//      "Sobre a clínica", com os dias e os horários já salvos (do servidor ou do que acabou de ser salvo); o padrão de
//      segunda a sexta, das 08:00 às 18:00, só na primeira vez;
//   4. o que não conectou: "Não conectou.", o motivo e "Pedir um código novo", que pede de novo;
//   4b. no Hoje, o "Próximo passo": o primeiro assunto que falta, um por vez (DEC-301);
//   4c. a declaração do responsável técnico marcada pede o nome e o registro; sem ela, nada é pedido (DEC-335);
//   5. o painel de sempre não muda: o passo vazio e a equipe abrem o painel com o menu;
//   6. a entrada só com o código no e-mail (a conta nova não tem senha): "Entrar só com um código no e-mail" chama o
//      entrar_email e depois o entrar_codigo com o desafio; o /painel/#codigo (o e-mail do 21 e as páginas antigas) abre
//      direto nela;
//   1b. "Quem atende" e a "Duração da consulta" no mínimo, salvos pelo "salvar" do 24 (rxsync-sistema DEC-395);
//   2b. antes do número, "As consultas já marcadas" (DEC-395): sem resposta não segue; "a agenda está vazia" segue para o
//      número; "preciso lançar" abre o painel de sempre na Agenda, sem conectar, e o "Conectar o WhatsApp" de Hoje volta
//      à pergunta, que mostra quantas consultas já estão no painel e oferece "Já lancei todas";
//   7. o cadastro antigo (rxsync-sistema DEC-301, o CP-5): "Sobre a clínica" pede o responsável técnico (o nome, o
//      registro e a declaração; em todas as contas) e, sem o número (primeiro_numero), o WhatsApp da clínica; quem mandou
//      o formulário do onboarding (primeiro_voltar falso) vê "Conectar o WhatsApp" sem o "‹ Sobre a clínica".
// Com FOTOS=pasta, grava as fotos em 390, 820 e 1024 px para o PR.
// Roda no Chrome e, com NAVEGADOR=webkit, no motor do Safari. Uso (precisa do Playwright): node scripts/painel_primeiro_acesso.mjs
import fs from 'node:fs'; import path from 'node:path';
import { abrirNavegador, servirSite } from './central_simulado.mjs';
let falhas = 0; const ok = (c, m) => { if (!c) { console.log('✗ ' + m); falhas++; } else console.log('✓ ' + m); return c; };
const N8N = 'https://rxsync-n8nwithpostgres-a30144-187-127-49-110.sslip.io/webhook/';
const FOTOS = process.env.FOTOS || '';
if (FOTOS) fs.mkdirSync(FOTOS, { recursive: true });
const QR = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

function responder(caminho, b, op) {
  if (caminho === 'painel-entrada') {
    op.c29.push(b);
    if (b.acao === 'termos_estado') return Object.assign({ ok: true, pendente: false, versao: '2026-12-v18', papel: op.papel || 'dono', primeiro_acesso: op.passo }, op.extra || {});
    if (b.acao === 'conta_minimo') { op.passo = 'whatsapp'; return { ok: true, proximo: 'conectar', faixas: 6 }; }
    if (b.acao === 'entrar_email') return { ok: true, desafio: 'd'.repeat(48), mensagem: 'Se o e-mail for de uma clínica com painel, o código chega em instantes. Ele vale 10 minutos.' };
    if (b.acao === 'entrar_codigo') return { ok: false, mensagem: 'O código não conferiu.' };
    if (b.acao === 'assistente_estado') return { ok: true, ativo: true, status: 'Ativo', pode_pausar: true };
    return { ok: true };
  }
  if (caminho === 'autoedicao') {
    if (b.acao === 'abrir') return { ok: true, papel: op.papel || 'dono', editaveis: { nome_exibicao: 'Clínica Inventada', servicos: '', endereco_atendimento: '', fuso_horario: 'America/Sao_Paulo' },
      somenteLeitura: { plano: '', numero_whatsapp: '41999990101' }, recursos: {}, limite_catalogo: 2000,
      conta: { situacao: 'em_teste', dias_restantes: 7, no_ar: op.conectado === true, trial_fim_br: op.conectado ? 'dom. 13/12' : '' } };
    if (b.acao === 'salvar') { (op.salvar = op.salvar || []).push(b.dados); return { ok: true }; }
    if (b.acao === 'agenda_listar') return { ok: true, data: op.agenda || [] };
    if (b.acao === 'agenda_grade_listar') { op.grades = (op.grades || 0) + 1; return { ok: true, data: op.grade || [] }; }
    return { ok: true, data: [] };
  }
  if (caminho === 'conectar') {
    op.c23.push(b);
    if (op.conectado) return { ok: true, status: 'conectado', no_ar: true };
    if (op.ligando) return { ok: true, status: 'conectado', no_ar: false };   // rxsync-sistema DEC-315: conectado, antes do go-live
    if (op.falha) return { ok: false, mensagem: 'O WhatsApp não respondeu agora.' };
    if (b.numeros) return { ok: true, status: 'pendente', codigo_numeros: 'K7QD2M9X', final_numero: '0101' };
    return { ok: true, status: 'pendente', qr: QR };
  }
  return { ok: true };
}

const site = await servirSite(); const browser = await abrirNavegador();
async function abrir(op) {
  op.c29 = []; op.c23 = [];
  const movel = (op.largura || 390) < 700;
  const ctx = await browser.newContext({ viewport: { width: op.largura || 390, height: 844 }, isMobile: movel, hasTouch: movel });
  if (!op.semSessao) await ctx.addInitScript(() => { try { sessionStorage.setItem('painel_sessao', 'a'.repeat(64)); } catch (e) {} });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => {
    const q = r.request(), url = q.url();
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
    if (!url.startsWith(N8N)) return r.abort();
    let b = {}; try { b = JSON.parse(q.postData() || '{}'); } catch {}
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(responder(url.slice(N8N.length), b, op)) });
  });
  const page = await ctx.newPage(); page.setDefaultTimeout(15000);
  const erros = []; page.on('pageerror', e => erros.push(e.message));
  await page.goto(site.base + (op.url || '/painel/'));
  return { ctx, page, erros };
}
const foto = async (page, nome, largura) => { if (FOTOS) { await page.waitForTimeout(150); await page.screenshot({ path: path.join(FOTOS, `painel-${nome}-${largura}.png`), fullPage: true }); } };
const semRolarDoLado = p => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const h1 = p => p.locator('#primTela h1').textContent();
// rxsync-sistema DEC-395: a pergunta das consultas já marcadas, antes do número.
async function passarAgenda(page, resp = 'vazia') {
  await page.locator('#primAgendaContinuar').waitFor();
  await page.check(`input[name="primAgenda"][value="${resp}"]`); await page.click('#primAgendaContinuar');
}

for (const largura of [390, 820, 1024]) {
  const L = ` (${largura} px)`;
  // 1. Sobre a clínica
  const op = { passo: 'clinica', largura };
  const { ctx, page, erros } = await abrir(op);
  await page.locator('#primTela h1').waitFor();
  ok(await h1(page) === 'Sobre a clínica' && await page.locator('#app').isHidden() && await page.locator('#primeiro').isVisible(), 'a conta nova vê só "Sobre a clínica", sem o menu nem a barra' + L);
  ok(await page.locator('#primPassos li.agora').textContent() === 'Clínica' && await page.locator('#primPassos li.feito').textContent() === 'Conta', 'os passos: Conta feito, Clínica agora' + L);
  ok(await page.inputValue('#primNome') === 'Clínica Inventada' && (await page.locator('#primTela .legenda').textContent()).includes('a assistente não dá orientação de saúde, indica o atendimento de emergência em urgência e diz que é uma assistente virtual quando perguntam'),
    'o nome vem do cadastro e a frase dos padrões seguros fica embaixo do botão' + L);
  ok(await page.locator('#primTela .btn.pri').count() === 1, 'uma ação principal: "Continuar"' + L);
  ok(await page.locator('#primDias button[aria-pressed="true"]').count() === 5, 'de segunda a sexta já vêm marcados' + L);
  await foto(page, 'd3', largura);
  await page.click('#primContinuar');
  // rxsync-sistema DEC-335: o responsável técnico e a aprovação são opcionais; não entram no que falta.
  ok((await page.locator('#primMsg').textContent()).includes('Faltam 3 respostas: o que a clínica atende, quem atende e o endereço.')
    && await page.locator('#primQuem[aria-invalid="true"]').count() === 1 && await page.inputValue('#primDur') === '30'
    && await page.locator('#primOque[aria-invalid="true"]').count() === 1 && await page.locator('#primEnd[aria-invalid="true"]').count() === 1
    && await page.locator('#primRt[aria-invalid="true"]').count() === 0 && await page.locator('#primRtc[aria-invalid="true"]').count() === 0 && await page.locator('#primDeclErro').isHidden()
    && (await page.locator('label[for="primRt"]').textContent()).includes('(opcional)'),
    'o que falta: um aviso só e cada campo marcado; o responsável técnico e a aprovação são opcionais (DEC-335)' + L);
  ok(await page.locator('#primZap').count() === 0, 'a conta nova não pede o WhatsApp de novo' + L);
  ok(!op.c29.some(x => x.acao === 'conta_minimo'), 'com o que falta, nada vai ao servidor' + L);
  await foto(page, 'd3-erro', largura);
  await page.fill('#primOque', 'Clínica geral e pediatria');
  await page.fill('#primQuem', 'Dra. Inventada, pediatra'); await page.selectOption('#primDur', '45');
  await page.check('#primOnline');
  await page.click('#primDias button[data-dia="sab"]');
  await page.selectOption('#primDas', '09:00'); await page.selectOption('#primAte', '17:00');
  await page.fill('#primRt', 'Dra. Inventada da Silva'); await page.fill('#primRtc', 'CRM/PR 00000'); await page.check('#primDecl');
  ok(await semRolarDoLado(page), '"Sobre a clínica": nada passa da largura' + L);
  await page.click('#primContinuar');
  await page.locator('#primTela h1', { hasText: 'As consultas já marcadas' }).waitFor();
  ok(op.salvar && op.salvar.some(d => d.profissionais === 'Dra. Inventada, pediatra' && d.duracao_padrao_min === '45'), 'quem atende e a duração vão ao "salvar" do 24 (DEC-395)' + L);
  ok(await page.locator('#primPassos li.agora').textContent() === 'Agenda' && await page.locator('#primTela .btn.pri').count() === 1
    && await page.locator('input[name="primAgenda"][value="lancadas"]').count() === 0, '"As consultas já marcadas": no passo Agenda, uma ação principal, sem "Já lancei" quando o painel não tem consulta' + L);
  ok(await semRolarDoLado(page), '"As consultas já marcadas": nada passa da largura' + L);
  await foto(page, 'd35-agenda', largura);
  await page.click('#primAgendaContinuar');
  ok((await page.locator('#primAgendaMsg').textContent()).includes('Escolha uma das respostas.') && await page.locator('#primPedir').count() === 0, 'sem resposta, não segue para o número' + L);
  await passarAgenda(page);
  await page.locator('#primTela h1', { hasText: 'Conectar o WhatsApp' }).waitFor();
  const min = op.c29.find(x => x.acao === 'conta_minimo');
  const h = min && min.dados.horarios || {};
  ok(min && min.dados.nome === 'Clínica Inventada' && min.dados.o_que_atende === 'Clínica geral e pediatria' && min.dados.endereco === 'Atendimento só online'
    && ['seg', 'ter', 'qua', 'qui', 'sex', 'sab'].every(k => h[k] && h[k][0].abre === '09:00' && h[k][0].fecha === '17:00') && !h.dom
    && min.dados.resp_tecnico_nome === 'Dra. Inventada da Silva' && min.dados.resp_tecnico_conselho === 'CRM/PR 00000' && min.dados.declaracao_rt === true && !('whatsapp' in min.dados),
    'o conta_minimo vai com o nome, o que atende, "Atendimento só online", os horários dos dias marcados e o responsável técnico' + L);
  // 2. Conectar o WhatsApp
  // Antes do código, a pergunta do número (rxsync-sistema DEC-310): aqui, a sugestão; o resto no painel_whatsapp_numero.mjs.
  await page.click('#primPedir');
  await page.locator('#primPedir').waitFor({ state: 'detached' });
  ok(await page.locator('#primPassos li.agora').textContent() === 'WhatsApp' && (await page.locator('#primTela .subtitulo').textContent()).includes('(41) 99999-0101'),
    'Conectar o WhatsApp: no passo WhatsApp, com o número da clínica' + L);
  if (largura === 390) {
    await page.locator('#primCodigo').waitFor();
    ok(await page.locator('#primCodigo').textContent() === 'K7QD-2M9X' && op.c23[0].acao === 'qr' && op.c23[0].numeros === true, 'no celular: o código de 8 letras e números' + L);
    ok(await page.locator('#primCopiar').textContent() === 'Copiar o código' && await page.locator('#primTela .btn.pri').count() === 1, 'uma ação principal: "Copiar o código"' + L);
    ok(await page.locator('#primModo').textContent() === 'Mostrar o código QR' && await page.locator('#primAjuda').textContent() === 'Preciso de ajuda', 'embaixo: "Mostrar o código QR" e "Preciso de ajuda"' + L);
    ok(await semRolarDoLado(page), '"Conectar o WhatsApp": nada passa da largura' + L);
    await foto(page, 'd4-celular', largura);
    await page.click('#primCopiar');
    await page.locator('.rapida').waitFor();   // copiado ou não (o navegador do teste pode recusar a área de transferência), a página espera a volta
    await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.locator('#primTela strong', { hasText: 'Conectando…' }).waitFor();
    ok(await page.locator('#primEstado').textContent() === 'Conectando', 'de volta do WhatsApp: "Conectando…", com o estado no alto' + L);
    await foto(page, 'd4-conectando', largura);
  } else {
    await page.locator('#primQr').waitFor();
    ok(await page.locator('#primQr').getAttribute('src') === QR && !op.c23[0].numeros, 'no computador e no iPad: o código QR' + L);
    ok(await page.locator('#primModo').textContent() === 'Conectar com o código de números', 'a troca para o código de números' + L);
    ok(await semRolarDoLado(page), '"Conectar o WhatsApp": nada passa da largura' + L);
    await foto(page, 'd4-qr', largura);
  }
  // rxsync-sistema DEC-315: conectado ainda não é no ar; a tela espera o go-live do 23 sem dizer "no ar" antes da hora.
  op.ligando = true;
  await page.locator('#primTela h1', { hasText: 'A assistente ainda não está no ar' }).waitFor({ timeout: 12000 });
  ok((await page.locator('#primLigando').textContent()).includes('Pondo a assistente no ar') && await page.locator('#primEstado').textContent() === 'Ainda não está no ar'
    && !(await page.locator('#primNoAr').count()), 'conectado antes do go-live: "A assistente ainda não está no ar", "Pondo a assistente no ar…"' + L);
  ok(await semRolarDoLado(page), '"Pondo a assistente no ar": nada passa da largura' + L);
  await foto(page, 'd4-ligando', largura);
  op.conectado = true;
  await page.locator('#primTela h1', { hasText: 'A assistente está no ar' }).waitFor({ timeout: 25000 });
  op.ligando = false;
  ok((await page.locator('#primNoAr').textContent()).includes('Os 7 dias grátis começam hoje e vão até dom. 13/12.') && await page.locator('#primEstado').textContent() === 'Conectado'
    && await page.locator('#primPainel').textContent() === 'Ir para o painel', 'conectado: "A assistente está no ar", o fim do teste e "Ir para o painel"' + L);
  ok(await page.locator('#primPassos li.feito').count() === 4, 'os 4 passos feitos' + L);
  // rxsync-sistema DEC-443: antes de testar, de onde mandar o "oi" e o que cala a assistente.
  ok((await page.locator('#primTela').textContent()).includes('Para testar, use outro celular, que não seja o que recebe os avisos, e mande "oi" para o WhatsApp da clínica. Se alguém responder por lá, a assistente fica 12 horas quieta naquela conversa.')
    && await semRolarDoLado(page), 'no ar: testar de outro celular e as 12 horas, sem passar da largura' + L);
  await foto(page, 'd4-ok', largura);
  op.passo = '';
  await page.click('#primPainel');
  await page.locator('#app').waitFor({ state: 'visible' });
  ok(await page.locator('#primeiro').isHidden() && /#hoje$/.test(page.url()), '"Ir para o painel" abre o painel de sempre, em Hoje' + L);
  // O resto em contexto (DEC-301): nos "Primeiros passos", o próximo assunto que falta, um por vez, e um toque leva até ele.
  await page.locator('#hojeProximo').waitFor();
  ok(await page.locator('#hojeProximo .t1').textContent() === 'Atendimentos e valores' && (await page.locator('#hojeProximo .t2').textContent()).startsWith('Próximo passo: ')
    && await page.locator('#hojeProximo').count() === 1, 'Hoje: um "Próximo passo" só, o primeiro assunto que falta (Atendimentos e valores)' + L);
  await foto(page, 'd5', largura);
  await page.click('#hojeProximo');
  await page.waitForFunction(() => /#assistente\/valores$/.test(location.hash));
  ok(true, 'o "Próximo passo" leva a Assistente, onde o assunto já mora' + L);
  ok(!erros.length, 'sem erro de script' + L + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}

// 3 e 4. No computador, direto no conectar: a troca de código, a ajuda, o voltar e o que não conectou.
{
  const op = { passo: 'whatsapp', largura: 1024 };
  const { ctx, page, erros } = await abrir(op);
  await passarAgenda(page);
  await page.click('#primPedir');
  await page.locator('#primQr').waitFor();
  ok(await page.locator('#primAjuda').getAttribute('href') === 'mailto:contato@rxsync.com.br?subject=Ajuda%20para%20conectar%20o%20WhatsApp', '"Preciso de ajuda" abre um e-mail para a RXSync');
  await page.click('#primModo');
  await page.locator('#primCodigo').waitFor();
  ok(op.c23.pop().numeros === true && await page.locator('#primModo').textContent() === 'Mostrar o código QR', '"Conectar com o código de números" pede o código de números');
  op.falha = true;
  await page.click('#primModo');
  await page.locator('#primErro').waitFor();
  ok((await page.locator('#primErro').textContent()).includes('Não conectou. O WhatsApp não respondeu agora.') && await page.locator('#primDeNovo').textContent() === 'Pedir um código novo',
    'o que não conectou: "Não conectou.", o motivo e "Pedir um código novo"');
  for (const l of [1024, 820, 390]) { await page.setViewportSize({ width: l, height: 844 }); await foto(page, 'd4-erro', l); }
  await page.setViewportSize({ width: 1024, height: 844 });
  op.falha = false;
  // A grade que já está salva no servidor (terça em duas faixas e sábado de manhã) vem para "Sobre a clínica" ao voltar.
  op.grade = [{ dia: 2, inicio: '07:30:00', fim: '12:00:00' }, { dia: 2, inicio: '13:00:00', fim: '19:00:00' }, { dia: 6, inicio: '08:00:00', fim: '12:00:00' }];
  const antes = op.c23.length;
  await page.click('#primDeNovo');
  await page.locator('#primQr').waitFor();
  ok(op.c23.length > antes && op.c23[antes].acao === 'qr', '"Pedir um código novo" pede o código de novo');
  await page.locator('#primTela .voltar').click();
  ok(await h1(page) === 'As consultas já marcadas', '"‹ As consultas já marcadas" volta à pergunta da agenda');
  await page.locator('#primTela .voltar').click();
  ok(await h1(page) === 'Sobre a clínica', '"‹ Sobre a clínica" volta ao mínimo');
  await page.locator('#primDas').waitFor();
  ok(await page.locator('#primDias button[aria-pressed="true"]').count() === 2 && await page.locator('#primDias button[data-dia="ter"]').getAttribute('aria-pressed') === 'true'
    && await page.locator('#primDias button[data-dia="sab"]').getAttribute('aria-pressed') === 'true' && await page.inputValue('#primDas') === '07:30' && await page.inputValue('#primAte') === '19:00',
    'ao voltar, os dias e os horários vêm da grade salva no servidor, não do padrão de segunda a sexta');
  ok(!erros.length, 'sem erro de script' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}

// 4b. Depois de salvar o mínimo, voltar a "Sobre a clínica" mostra o que acabou de ser salvo.
{
  const op = { passo: 'clinica', largura: 390 };
  const { ctx, page, erros } = await abrir(op);
  await page.locator('#primDas').waitFor();
  ok(op.grades === 1 && await page.locator('#primDias button[aria-pressed="true"]').count() === 5 && await page.inputValue('#primDas') === '08:00' && await page.inputValue('#primAte') === '18:00',
    'a primeira vez, sem grade salva: segunda a sexta, das 08:00 às 18:00');
  await page.fill('#primOque', 'Psicologia'); await page.fill('#primEnd', 'Rua Inventada, 100'); await page.fill('#primQuem', 'Dr. Inventado');
  // rxsync-sistema DEC-335: sem o responsável técnico e sem a aprovação, segue para "Conectar o WhatsApp".
  await page.click('#primDias button[data-dia="seg"]'); await page.click('#primDias button[data-dia="dom"]');
  await page.selectOption('#primDas', '10:00'); await page.selectOption('#primAte', '20:00');
  await page.click('#primContinuar');
  await passarAgenda(page);
  await page.locator('#primTela h1', { hasText: 'Conectar o WhatsApp' }).waitFor();
  const semRt = op.c29.find(x => x.acao === 'conta_minimo');
  ok(semRt && semRt.dados.declaracao_rt === false && semRt.dados.resp_tecnico_nome === '', 'sem marcar a aprovação nem dar o responsável técnico, o conta_minimo vai e a tela segue (DEC-335)');
  await page.locator('#primTela .voltar').click();
  await page.locator('#primTela .voltar').click();
  await page.locator('#primDas').waitFor();
  ok(await page.locator('#primDias button[aria-pressed="true"]').count() === 5 && await page.locator('#primDias button[data-dia="seg"]').getAttribute('aria-pressed') === 'false'
    && await page.locator('#primDias button[data-dia="dom"]').getAttribute('aria-pressed') === 'true' && await page.inputValue('#primDas') === '10:00' && await page.inputValue('#primAte') === '20:00',
    'depois de salvar, "‹ Sobre a clínica" mostra os dias e os horários salvos');
  ok(!erros.length, 'sem erro de script' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}

// 4c. A declaração marcada pede o nome e o registro (sem eles, a aprovação não seria registrada, cláusula 9.2; DEC-335).
for (const largura of [390, 1024]) {
  const op = { passo: 'clinica', largura };
  const { ctx, page, erros } = await abrir(op);
  const L = ' (' + largura + ')';
  await page.locator('#primDas').waitFor();
  await page.fill('#primOque', 'Psicologia'); await page.fill('#primEnd', 'Rua Inventada, 100'); await page.fill('#primQuem', 'Dr. Inventado');
  await page.check('#primDecl');
  await page.click('#primContinuar');
  await page.waitForTimeout(200);
  ok(!op.c29.some(x => x.acao === 'conta_minimo') && await page.locator('#primRt[aria-invalid="true"]').count() === 1 && await page.locator('#primRtc[aria-invalid="true"]').count() === 1
    && (await page.locator('#primMsg').textContent()).includes('o nome do responsável técnico') && await page.locator('#primTela h1', { hasText: 'Conectar o WhatsApp' }).count() === 0,
    'declaração marcada, sem o nome nem o registro: não continua, nada vai ao servidor e os dois campos ficam marcados' + L);
  await page.fill('#primRt', 'Dra. Inventada da Silva');
  await page.click('#primContinuar');
  await page.waitForTimeout(200);
  ok(!op.c29.some(x => x.acao === 'conta_minimo') && await page.locator('#primRt[aria-invalid="true"]').count() === 0 && await page.locator('#primRtc[aria-invalid="true"]').count() === 1
    && (await page.locator('#primMsg').textContent()).includes('Falta 1 resposta: o registro no conselho.'),
    'declaração marcada, com o nome e sem o registro: não continua e marca só o registro' + L);
  await page.fill('#primRtc', 'CRP/PR 00000');
  await page.click('#primContinuar');
  await passarAgenda(page);
  await page.locator('#primTela h1', { hasText: 'Conectar o WhatsApp' }).waitFor();
  const min = op.c29.find(x => x.acao === 'conta_minimo');
  ok(min && min.dados.declaracao_rt === true && min.dados.resp_tecnico_nome === 'Dra. Inventada da Silva' && min.dados.resp_tecnico_conselho === 'CRP/PR 00000',
    'com o nome e o registro, continua e o conta_minimo leva a declaração' + L);
  ok(!erros.length, 'sem erro de script' + (erros.length ? ': ' + erros.join(' | ') : '') + L);
  await ctx.close();
}

// 2b. A agenda de papel (DEC-395): "preciso lançar" abre o painel na Agenda, sem conectar; o "Conectar o WhatsApp" de
// Hoje volta à pergunta, agora com as consultas lançadas e o "Já lancei todas".
for (const largura of [390, 1024]) {
  const L = ` (${largura} px)`;
  const op = { passo: 'whatsapp', largura };
  const { ctx, page, erros } = await abrir(op);
  await page.locator('#primAgendaContinuar').waitFor();
  await page.check('input[name="primAgenda"][value="lancar"]'); await page.click('#primAgendaContinuar');
  await page.locator('#primTela h1', { hasText: 'Lance as consultas já marcadas' }).waitFor();
  ok((await page.locator('#primTela .subtitulo').textContent()).includes('Agenda › Nova consulta') && await page.locator('#primTela .btn.pri').count() === 1
    && (await page.locator('#primFotos').getAttribute('href')).startsWith('mailto:contato@rxsync.com.br?subject=') && op.c23.length === 0,
    '"Lance as consultas já marcadas": o caminho, "Lançar as consultas", as fotos por e-mail e nada pedido ao 23' + L);
  await foto(page, 'd35-lancar', largura);
  await page.click('#primLancar');
  await page.locator('#app').waitFor({ state: 'visible' });
  ok(await page.locator('#primeiro').isHidden() && /#agenda$/.test(page.url()) && op.c23.length === 0, 'o painel de sempre abre na Agenda, sem conectar' + L);
  await page.evaluate(() => { location.hash = '#hoje'; });
  await page.locator('#btnZapConectar').waitFor();
  ok((await page.locator('#hojeZap').textContent()).includes('Lance antes as consultas já marcadas, em Agenda › Nova consulta'), 'Hoje: o bloco do WhatsApp diz para lançar antes de conectar' + L);
  await foto(page, 'd35-hoje', largura);
  op.agenda = [{ id: 1, inicio: new Date(Date.now() + 86400000).toISOString(), fim: new Date(Date.now() + 86400000 + 1800000).toISOString(), status: 'confirmado', servico: 'Consulta', nome_paciente: 'Paciente Inventado' },
    { id: 2, inicio: new Date(Date.now() + 2 * 86400000).toISOString(), fim: new Date(Date.now() + 2 * 86400000 + 1800000).toISOString(), status: 'cancelado', servico: 'Consulta', nome_paciente: 'Outro Inventado' }];
  await page.click('#btnZapConectar');
  await page.locator('#primAgendaContinuar').waitFor();
  ok(op.c23.length === 0 && !/lancar/.test(page.url()) && (await page.locator('#primTela').textContent()).includes('Já há 1 consulta marcada no painel.')
    && await page.locator('input[name="primAgenda"][value="lancadas"]').count() === 1, '"Conectar o WhatsApp" volta à pergunta, com a consulta lançada (a cancelada não conta) e o "Já lancei todas"' + L);
  await foto(page, 'd35-lancadas', largura);
  await passarAgenda(page, 'lancadas');
  await page.locator('#primPedir').waitFor();
  ok(true, '"Já lancei todas" segue para o número' + L);
  ok(!erros.length, 'sem erro de script' + L + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}

// 5. O painel de sempre: o passo vazio e a equipe.
for (const [op, nome] of [[{ passo: '' }, 'o passo vazio'], [{ passo: 'clinica', papel: 'equipe' }, 'a equipe']]) {
  const { ctx, page } = await abrir(op);
  await page.locator('#app').waitFor({ state: 'visible' });
  ok(await page.locator('#primeiro').isHidden() && await page.locator('#navBarra').isVisible(), nome + ': o painel de sempre, com o menu');
  await ctx.close();
}

// 6. A entrada só com o código no e-mail.
{
  const op = { semSessao: true };
  const { ctx, page } = await abrir(op);
  await page.locator('#entrada').waitFor({ state: 'visible' });
  await page.click('[data-ent="email"]');
  ok(await page.locator('#entTitulo').textContent() === 'Entrar com um código', '"Entrar só com um código no e-mail" pede o e-mail');
  await page.fill('#entEmailPedir', 'ana@clinica-inventada.test'); await page.click('#entPedir button[type=submit]');
  await page.locator('#entCodigo').waitFor({ state: 'visible' });
  ok(op.c29.some(x => x.acao === 'entrar_email' && x.dados.email === 'ana@clinica-inventada.test'), 'o entrar_email vai com o e-mail');
  await page.fill('#entCod', '123456'); await page.click('#entCodigo button[type=submit]');
  await page.waitForTimeout(300);
  ok(op.c29.some(x => x.acao === 'entrar_codigo' && x.dados.desafio === 'd'.repeat(48) && x.dados.codigo === '123456'), 'e o código vai ao entrar_codigo com o desafio');
  await ctx.close();
}
// 6b. O link /painel/#codigo (o e-mail do 21 e as páginas antigas) abre direto a entrada só com o código.
{
  const op = { semSessao: true, url: '/painel/#codigo' };
  const { ctx, page } = await abrir(op);
  await page.locator('#entEmailPedir').waitFor({ state: 'visible' });
  ok(await page.locator('#entTitulo').textContent() === 'Entrar com um código', '/painel/#codigo abre "Entrar só com um código no e-mail"');
  await ctx.close();
}

// 7. O cadastro antigo (DEC-301): sem o número, "Sobre a clínica" pede o WhatsApp da clínica; quem mandou o onboarding
// vê "Conectar o WhatsApp" sem voltar.
{
  const op = { passo: 'clinica', largura: 390, extra: { primeiro_voltar: true, primeiro_numero: true } };
  const { ctx, page, erros } = await abrir(op);
  await page.locator('#primZap').waitFor();
  await page.fill('#primOque', 'Odontologia'); await page.fill('#primEnd', 'Rua Inventada, 200'); await page.fill('#primQuem', 'Dra. Inventada');
  await page.fill('#primRt', 'Dra. Inventada'); await page.fill('#primRtc', 'CRO/PR 00000'); await page.check('#primDecl');
  await page.fill('#primZap', '41 9999');
  await page.click('#primContinuar');
  ok((await page.locator('#primMsg').textContent()).includes('Falta 1 resposta: o WhatsApp da clínica.') && await page.locator('#primZap[aria-invalid="true"]').count() === 1,
    'o cadastro antigo sem o número: o WhatsApp da clínica é pedido e conferido');
  await foto(page, 'd3-antigo', 390);
  await page.fill('#primZap', '(41) 99999-0202');
  await page.click('#primContinuar');
  await passarAgenda(page);
  await page.locator('#primTela h1', { hasText: 'Conectar o WhatsApp' }).waitFor();
  const min = op.c29.find(x => x.acao === 'conta_minimo');
  ok(min && min.dados.whatsapp === '(41) 99999-0202', 'o conta_minimo leva o WhatsApp da clínica');
  ok(!erros.length, 'sem erro de script' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}
for (const largura of [390, 1024]) {
  const op = { passo: 'whatsapp', largura, extra: { primeiro_voltar: false, primeiro_numero: false } };
  const { ctx, page } = await abrir(op);
  await page.locator('#primAgendaContinuar').waitFor();
  ok(await page.locator('#primTela .voltar').count() === 0, `quem mandou o formulário do onboarding: a pergunta da agenda sem "‹ Sobre a clínica" (${largura} px)`);
  await passarAgenda(page);
  await page.locator('#primTela h1', { hasText: 'Conectar o WhatsApp' }).waitFor();
  // a pergunta do número (rxsync-sistema DEC-310) vem antes do código; o voltar leva só à pergunta da agenda (DEC-395)
  await page.locator('#primPedir').waitFor();
  ok(await page.locator('#primTela .voltar').textContent() === 'As consultas já marcadas', `quem mandou o formulário do onboarding: a pergunta do número volta só à agenda (${largura} px)`);
  await page.click('#primPedir');
  await page.locator(largura < 700 ? '#primCodigo' : '#primQr').waitFor();
  ok(await page.locator('#primTela .voltar').textContent() === 'As consultas já marcadas', `quem mandou o formulário do onboarding: "Conectar o WhatsApp" sem "‹ Sobre a clínica" (${largura} px)`);
  await ctx.close();
}
await browser.close(); site.fechar();
console.log(falhas ? `${falhas} falha(s).` : 'Tudo certo: o primeiro acesso da conta nova ("Sobre a clínica" e "Conectar o WhatsApp") e a entrada só com o código.');
process.exit(falhas ? 1 : 0);
