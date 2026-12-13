// Painel: a pausa em palavra, sem botão, em Hoje, em Conta › WhatsApp da clínica, na faixa do alto e em Assistente, e o
// reconectar sem pergunta (rxsync-sistema DEC-317, DEC-331 e DEC-334). Confere pela tela, com o n8n SIMULADO aqui (nada
// sai para a internet; clínica e números inventados), em 390, 820 e 1024 px:
//   1. pausada pela RXSync a pedido da clínica: Hoje diz "A assistente está pausada", quando, e que a volta é com a
//      RXSync; a faixa do alto some em Hoje (um aviso por vez) e continua nas outras telas; Conta › WhatsApp da clínica
//      diz o mesmo; em nenhum lugar há "Pausar a assistente" nem "Retomar a assistente" (DEC-334);
//   2. atendendo: Assistente e o estado do alto sem "Pausar a assistente" (DEC-334);
//   3. parada pela RXSync (suspensão, cobrança, congelamento, cancelamento ou fim do teste) e a clínica "Em teste"
//      pausada pela Central: "A assistente está pausada", nunca "atendendo" (DEC-334);
//   3c. a conta nova "Em teste" sem go-live, com a assistente ainda parada: "Falta conectar o WhatsApp", nunca "A
//      assistente está pausada" (a revisão do rxsync#224; falha com o pausada() do fa30761);
//   4. reconectar (DEC-331): nenhuma pergunta e nenhum toque; parada pela desconexão, Hoje diz "Desconectado, a
//      assistente parou" (com as fotos em 390, 820 e 1024 px) e, conectado, "Conectado, a assistente está respondendo";
//      a pausa da Central continua pausada, sem janela;
//   5. a equipe vê a pausa, sem botão; sem rolagem para o lado nas 3 larguras.
// Com FOTOS=pasta, grava as fotos em 390, 820 e 1024 px para o PR.
// Roda no Chrome e, com NAVEGADOR=webkit, no motor do Safari. Uso (precisa do Playwright): node scripts/painel_pausa_visivel.mjs
import fs from 'node:fs'; import path from 'node:path';
import { abrirNavegador, servirSite } from './central_simulado.mjs';
let falhas = 0; const ok = (c, m) => { if (!c) { console.log('✗ ' + m); falhas++; } else console.log('✓ ' + m); return c; };
const N8N = 'https://rxsync-n8nwithpostgres-a30144-187-127-49-110.sslip.io/webhook/';
const SESSAO = 'a'.repeat(64);
const FOTOS = process.env.FOTOS || '';
if (FOTOS) fs.mkdirSync(FOTOS, { recursive: true });

// op: { papel, motivo: 'painel' (pausa antiga) | 'pedido' | 'rxsync' | 'desconectado' | null (atendendo), status, situacao, chamadas: [] }
// rxsync-sistema DEC-334: o servidor não oferece mais pausar nem retomar ao painel (pode_pausar e pode_retomar sempre false).
function situacao(op) {
  const parada = !!op.motivo, pode = op.motivo === 'painel' || op.motivo === 'pedido';
  return { ok: true, ativo: !parada, pausada_pelo_painel: op.motivo === 'painel', pausada_em: pode ? '2026-12-07 22:06' : null, pausa_motivo: op.motivo || null,
    status: op.status || 'Ativo', pode_pausar: false, pode_retomar: false };
}
function responder(caminho, h, b, op) {
  op.chamadas.push({ caminho, acao: b.acao, sessao: h['x-rxsync-painel'] || '' });
  if (caminho === 'painel-entrada') {
    if (b.acao === 'termos_estado') return { ok: true, pendente: false, papel: op.papel };
    if (b.acao === 'assistente_estado') return situacao(op);
    return { ok: true };
  }
  if (caminho === 'autoedicao') {
    if (b.acao === 'abrir') return { ok: true, papel: op.papel, editaveis: { nome_exibicao: 'Clínica Inventada', fuso_horario: 'America/Sao_Paulo' },
      somenteLeitura: { plano: 'Essencial', numero_whatsapp: '41999990101' }, recursos: {}, limite_catalogo: 500,
      conta: { situacao: op.situacao || 'ativo', dias_restantes: 5, no_ar: op.no_ar !== false, whatsapp_desconectado: !!op.desconectado } };
    if (b.acao === 'indicadores') return { ok: true, data: { atual: { conversas: 10, agendadas_ia: 4, agendadas_manual: 2 }, serie: [] } };
    return { ok: true, data: [] };
  }
  if (caminho === 'conectar') return { ok: true, status: 'conectado' };
  return { ok: true, data: [] };
}

const site = await servirSite(); const browser = await abrirNavegador();
const erros = [];
async function abrir(rota, op, largura = 390) {
  op.chamadas = [];
  const movel = largura < 700;
  const ctx = await browser.newContext({ viewport: { width: largura, height: 844 }, isMobile: movel, hasTouch: movel });
  await ctx.addInitScript(s => { try { sessionStorage.setItem('painel_sessao', s); } catch (e) {} }, SESSAO);
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => {
    const q = r.request(), url = q.url();
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
    if (!url.startsWith(N8N)) return r.abort();
    let b = {}; try { b = JSON.parse(q.postData() || '{}'); } catch {}
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(responder(url.slice(N8N.length), q.headers(), b, op)) });
  });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => erros.push(String(e)));
  const dialogos = []; p.on('dialog', d => { dialogos.push(d.message()); d.dismiss(); });
  await p.goto(site.base + '/painel/#' + rota); await p.locator('#app').waitFor({ state: 'visible' });
  return { ctx, p, dialogos };
}
const semRolagem = p => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
// DEC-334: nenhum botão de pausar nem de retomar, em lugar nenhum da tela.
const semBotao = async p => (await p.locator('button', { hasText: /Pausar a assistente|Retomar a assistente/ }).count()) === 0
  && (await p.locator('#hojeRetomar, #zapRetomar, #btnFaixaRetomar, #btnPausa').count()) === 0;
const foto = async (p, nome) => { if (FOTOS) await p.screenshot({ path: path.join(FOTOS, nome + '.png'), fullPage: false }); };

for (const largura of [390, 820, 1024]) {
  const L = ' (' + largura + ' px)';
  // 1. pausada pela RXSync a pedido da clínica: Hoje
  let op = { papel: 'dono', motivo: 'pedido' };
  let { ctx, p, dialogos } = await abrir('hoje', op, largura);
  await p.locator('#hojePausa').waitFor();
  const tHoje = await p.locator('#hojePausa').textContent();
  ok(/A assistente está pausada/.test(tHoje) && /Pausada pela RXSync a pedido da clínica em 07\/12 às 22:06/.test(tHoje) && /fale com a RXSync/.test(tHoje), 'Hoje: "A assistente está pausada", a pedido da clínica, quando, e a volta com a RXSync' + L);
  ok(await semBotao(p), 'Hoje: sem "Pausar a assistente" nem "Retomar a assistente"' + L);
  ok(await p.locator('#faixaPausa').isHidden(), 'Hoje: sem a faixa da pausa no alto (um aviso por vez)' + L);
  ok(await semRolagem(p), 'Hoje: sem rolagem para o lado' + L);
  await foto(p, 'pausa-hoje-' + largura);
  await p.goto(site.base + '/painel/#agenda');
  await p.locator('#faixaPausa').waitFor();
  ok(/fale com a RXSync/.test(await p.locator('#faixaPausa').textContent()) && await semBotao(p), 'Agenda: a faixa da pausa continua, sem botão' + L);
  // Conta › WhatsApp da clínica
  await p.goto(site.base + '/painel/#conta/whatsapp');
  await p.locator('#zapPausa').waitFor();
  const tZap = await p.locator('#zapPausa').textContent();
  ok(/A assistente está pausada/.test(tZap) && await semBotao(p), 'Conta › WhatsApp da clínica: a pausa em palavra, sem botão' + L);
  ok(await p.locator('#faixaPausa').isHidden(), 'Conta › WhatsApp da clínica: sem a faixa repetida' + L);
  ok(await semRolagem(p), 'Conta › WhatsApp da clínica: sem rolagem para o lado' + L);
  await foto(p, 'pausa-whatsapp-' + largura);
  ok(!dialogos.length, 'nenhum confirm() do navegador' + L);
  await ctx.close();
  // 2. atendendo: Assistente e o estado do alto sem "Pausar a assistente"
  op = { papel: 'dono', motivo: null };
  ({ ctx, p } = await abrir('assistente', op, largura));
  await p.locator('#pausaTxt').waitFor();
  await p.waitForFunction(() => document.getElementById('pausaTxt').textContent !== 'Carregando…');
  ok(await semBotao(p) && !/Pausar|retomar/i.test(await p.locator('#cardPausa').textContent()), 'atendendo: Assistente sem "Pausar a assistente" nem texto de pausar' + L);
  await p.click('#btnEstadoIa');
  await p.getByText('Testar a assistente').first().waitFor();
  ok(await semBotao(p), 'atendendo: o estado do alto só com "Testar a assistente", sem "Pausar a assistente"' + L);
  await ctx.close();
}

// 3. parada pela RXSync: sem botão
let op = { papel: 'dono', motivo: 'rxsync' };
let { ctx, p, dialogos } = await abrir('hoje', op, 390);
await p.locator('#hojePausa').waitFor();
const tRx = await p.locator('#hojePausa').textContent();
ok(/Pausada pela RXSync\./.test(tRx) && /fale com a RXSync/.test(tRx) && await semBotao(p), 'parada pela RXSync: o texto diz que só a RXSync desfaz, sem botão');
await p.goto(site.base + '/painel/#conta/whatsapp');
await p.locator('#zapPausa').waitFor();
ok(await semBotao(p), 'parada pela RXSync: Conta › WhatsApp da clínica sem botão');
await ctx.close();
// 3b. a clínica "Em teste" pausada pela Central: nunca "atendendo" (DEC-334)
op = { papel: 'dono', motivo: 'pedido', status: 'Em teste', situacao: 'em_teste' };
({ ctx, p } = await abrir('hoje', op, 820));
await p.locator('#hojePausa').waitFor();
ok(/A assistente está pausada/.test(await p.locator('#hojePausa').textContent()) && !/está atendendo/.test(await p.locator('main, #app').first().textContent()) && (await p.locator('[data-estado-curto]').first().textContent()) === 'Assistente pausada',
  '"Em teste" pausada pela Central: "A assistente está pausada" no Hoje e no alto, nunca "atendendo"');
await ctx.close();
// 3c. a conta nova "Em teste" sem go-live (a assistente ainda parada, motivo "rxsync" no servidor): mostra o que falta,
// nunca "A assistente está pausada" (a revisão do rxsync#224)
for (const conta of [{ situacao: 'teste_aguardando', no_ar: false }]) {
  op = { papel: 'dono', motivo: 'rxsync', status: 'Em teste', ...conta };
  ({ ctx, p } = await abrir('hoje', op, 390));
  await p.locator('[data-estado-curto]').first().waitFor({ state: 'attached' });
  await p.waitForTimeout(300);
  const curto = (await p.locator('[data-estado-curto]').first().textContent()).trim();
  const tudo = await p.locator('body').innerText();   // só o que aparece
  ok(curto === 'Falta conectar' && /Falta conectar o WhatsApp/.test(tudo) && !/A assistente está pausada/.test(tudo) && !/Assistente pausada/.test(tudo),
    'conta nova "Em teste" sem go-live (' + conta.situacao + '): "Falta conectar" (DEC-352), nunca "A assistente está pausada" (veio: ' + curto + ')');
  await ctx.close();
}

// 4. reconectar (DEC-331): sem pergunta; a parada pela desconexão volta sozinha
for (const larg of [390, 820, 1024]) {
  op = { papel: 'dono', motivo: 'desconectado', desconectado: true };
  ({ ctx, p, dialogos } = await abrir('hoje', op, larg));
  await p.locator('#hojeZap').getByText('Desconectado, a assistente parou').waitFor();   // DEC-352: o bloco do WhatsApp em Hoje
  const tDes = await p.locator('#hojeZap').textContent();
  ok(/Desconectado, a assistente parou/.test(tDes) && /volta a responder sozinha/.test(tDes) && await semBotao(p) && await semRolagem(p), 'desconectado: Hoje diz "Desconectado, a assistente parou", sem botão de pausar ou retomar (' + larg + ')');
  await foto(p, 'desconectado-' + larg);
  await ctx.close();
}
for (const larg of [390, 820, 1024]) {
  op = { papel: 'dono', motivo: 'desconectado', desconectado: true };
  ({ ctx, p, dialogos } = await abrir('hoje', op, larg));
  await p.locator('#btnZapReconectar').waitFor();
  op.motivo = null;   // a vigia religou
  await p.click('#btnZapReconectar');
  await p.locator('#hojeZap').getByText('Conectado, a assistente está respondendo').waitFor();
  await p.waitForTimeout(300);
  ok(await p.locator('#confJanela').count() === 0 && !op.chamadas.some(c => c.acao === 'assistente_retomar') && !dialogos.length, 'reconectar: "Conectado, a assistente está respondendo", sem janela nem retomar (' + larg + ')');
  await foto(p, 'conectado-' + larg);
  await ctx.close();
}
// atendendo: reconectar não pergunta nada
op = { papel: 'dono', motivo: null, desconectado: true };
({ ctx, p } = await abrir('hoje', op, 1024));
await p.click('#btnZapReconectar');
await p.locator('#hojeZap').getByText('Conectado, a assistente está respondendo').waitFor();
ok(await p.locator('#confJanela').count() === 0 && !(await p.locator('#hojePausa').count()), 'atendendo: reconectar não pergunta e não mostra a pausa');
await ctx.close();
// parada pela RXSync (de saída, ou só na releitura do estado ao conectar): sem a janela e sem citar o botão
for (const [inicio, antesDoToque] of [['rxsync', 'rxsync'], ['painel', 'rxsync']]) {
  op = { papel: 'dono', motivo: inicio, desconectado: true };
  ({ ctx, p, dialogos } = await abrir('hoje', op, 1024));
  await p.locator('#btnZapReconectar').waitFor();
  op.motivo = antesDoToque;
  await p.click('#btnZapReconectar');
  await p.locator('#toast').getByText('Pausada pela RXSync').waitFor();   // DEC-352: conectou com a pausa de propósito, nunca "volta sozinha"
  await p.waitForTimeout(300);
  const tMsg = await p.locator('#toast').textContent();
  const L = inicio === antesDoToque ? '' : ' (a parada mudou depois de abrir a tela)';
  ok(/fale com a RXSync/.test(tMsg) && !/Retomar a assistente/.test(tMsg), 'reconectar parada pela RXSync: diz que a volta é com a RXSync, sem prometer o botão' + L);
  ok(await p.locator('#confJanela').count() === 0 && await p.locator('#zapRetomar').count() === 0, 'reconectar parada pela RXSync: sem a janela e sem "Retomar a assistente"' + L);
  ok(!op.chamadas.some(c => c.acao === 'assistente_retomar') && !dialogos.length, 'reconectar parada pela RXSync: nada vai ao retomar, nenhum confirm()' + L);
  await ctx.close();
}

// 5. a equipe vê a pausa, sem botão
op = { papel: 'equipe', motivo: 'pedido' };
({ ctx, p } = await abrir('hoje', op, 390));
await p.locator('#hojePausa').waitFor();
ok(await semBotao(p) && !op.chamadas.some(c => /assistente_(pausar|retomar)/.test(c.acao || '')), 'equipe: vê a pausa em Hoje, sem botão e sem chamada de pausar ou retomar');
await ctx.close();

ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
await browser.close(); site.fechar();
console.log(falhas ? falhas + ' falha(s).' : 'Tudo certo.');
process.exit(falhas ? 1 : 0);
