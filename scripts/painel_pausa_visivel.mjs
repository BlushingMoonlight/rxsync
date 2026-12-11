// Painel: a pausa em palavra e o "Retomar a assistente" em Hoje e em Conta › WhatsApp da clínica, e a pergunta ao
// reconectar o WhatsApp com a assistente pausada (rxsync-sistema DEC-317). Confere pela tela, com o n8n SIMULADO aqui
// (nada sai para a internet; clínica e números inventados), em 390, 820 e 1024 px:
//   1. pausada pelo painel: Hoje diz "A assistente está pausada", quando e por quem, com "Retomar a assistente" ao lado;
//      a faixa do alto some em Hoje (um aviso por vez) e continua nas outras telas (Agenda); Conta › WhatsApp da clínica
//      diz o mesmo, com o mesmo botão; tocar em "Retomar a assistente" vai ao 29 com a sessão, e o cartão some;
//   2. pausada pela RXSync a pedido da clínica: o texto diz "a pedido da clínica" e que a volta é com a RXSync, sem
//      "Retomar a assistente" (rxsync-sistema DEC-331: o painel só retoma a pausa que ele mesmo fez);
//   3. parada pela RXSync (suspensão, cobrança, congelamento, cancelamento ou fim do teste): o texto diz que só a RXSync
//      desfaz, sem "Retomar a assistente";
//   4. reconectar (rxsync-sistema DEC-331): nenhuma pergunta e nenhum toque; parada pela desconexão, Hoje diz
//      "Desconectado, a assistente parou", sem "Retomar a assistente", e, conectado, "Conectado, a assistente está
//      respondendo"; a pausa do painel continua pausada (o texto diz o botão), sem janela;
//   5. a equipe também vê e retoma (Hoje); sem rolagem para o lado nas 3 larguras.
// Com FOTOS=pasta, grava as fotos em 390, 820 e 1024 px para o PR.
// Roda no Chrome e, com NAVEGADOR=webkit, no motor do Safari. Uso (precisa do Playwright): node scripts/painel_pausa_visivel.mjs
import fs from 'node:fs'; import path from 'node:path';
import { abrirNavegador, servirSite } from './central_simulado.mjs';
let falhas = 0; const ok = (c, m) => { if (!c) { console.log('✗ ' + m); falhas++; } else console.log('✓ ' + m); return c; };
const N8N = 'https://rxsync-n8nwithpostgres-a30144-187-127-49-110.sslip.io/webhook/';
const SESSAO = 'a'.repeat(64);
const FOTOS = process.env.FOTOS || '';
if (FOTOS) fs.mkdirSync(FOTOS, { recursive: true });

// op: { papel, motivo: 'painel' | 'pedido' | 'rxsync' | null (atendendo), chamadas: [] }
function situacao(op) {
  const parada = !!op.motivo, pode = op.motivo === 'painel' || op.motivo === 'pedido';
  return { ok: true, ativo: !parada, pausada_pelo_painel: op.motivo === 'painel', pausada_em: pode ? '2026-12-07 22:06' : null, pausa_motivo: op.motivo || null,
    status: 'Ativo', pode_pausar: !parada, pode_retomar: pode };
}
function responder(caminho, h, b, op) {
  op.chamadas.push({ caminho, acao: b.acao, sessao: h['x-rxsync-painel'] || '' });
  if (caminho === 'painel-entrada') {
    if (b.acao === 'termos_estado') return { ok: true, pendente: false, papel: op.papel };
    if (b.acao === 'assistente_estado') return situacao(op);
    if (b.acao === 'assistente_retomar') { op.motivo = null; return { ...situacao(op), mensagem: 'A assistente voltou a atender.' }; }
    return { ok: true };
  }
  if (caminho === 'autoedicao') {
    if (b.acao === 'abrir') return { ok: true, papel: op.papel, editaveis: { nome_exibicao: 'Clínica Inventada', fuso_horario: 'America/Sao_Paulo' },
      somenteLeitura: { plano: 'Essencial', numero_whatsapp: '41999990101' }, recursos: {}, limite_catalogo: 500,
      conta: { situacao: 'ativo', no_ar: true, whatsapp_desconectado: !!op.desconectado } };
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
const foto = async (p, nome) => { if (FOTOS) await p.screenshot({ path: path.join(FOTOS, nome + '.png'), fullPage: false }); };

for (const largura of [390, 820, 1024]) {
  const L = ' (' + largura + ' px)';
  // 1. pausada pelo painel: Hoje
  let op = { papel: 'dono', motivo: 'painel' };
  let { ctx, p, dialogos } = await abrir('hoje', op, largura);
  await p.locator('#hojePausa').waitFor();
  const tHoje = await p.locator('#hojePausa').textContent();
  ok(/A assistente está pausada/.test(tHoje) && /Pausada pelo painel em 07\/12 às 22:06/.test(tHoje), 'Hoje: "A assistente está pausada", com quando e por quem' + L);
  ok(/reconectar o WhatsApp não religa/.test(tHoje), 'Hoje: diz que reconectar não religa' + L);
  ok(await p.locator('#hojeRetomar').isVisible() && (await p.locator('#hojeRetomar').textContent()).trim() === 'Retomar a assistente', 'Hoje: "Retomar a assistente" ao lado' + L);
  ok(await p.locator('#faixaPausa').isHidden(), 'Hoje: sem a faixa da pausa no alto (um aviso por vez)' + L);
  ok(await semRolagem(p), 'Hoje: sem rolagem para o lado' + L);
  await foto(p, 'pausa-hoje-' + largura);
  await p.goto(site.base + '/painel/#agenda');
  await p.locator('#faixaPausa').waitFor();
  ok(await p.locator('#btnFaixaRetomar').isVisible(), 'Agenda: a faixa da pausa continua, com "Retomar a assistente"' + L);
  // Conta › WhatsApp da clínica
  await p.goto(site.base + '/painel/#conta/whatsapp');
  await p.locator('#zapPausa').waitFor();
  const tZap = await p.locator('#zapPausa').textContent();
  ok(/A assistente está pausada/.test(tZap) && await p.locator('#zapRetomar').isVisible(), 'Conta › WhatsApp da clínica: a pausa em palavra e "Retomar a assistente"' + L);
  ok(await p.locator('#faixaPausa').isHidden(), 'Conta › WhatsApp da clínica: sem a faixa repetida' + L);
  ok(await semRolagem(p), 'Conta › WhatsApp da clínica: sem rolagem para o lado' + L);
  await foto(p, 'pausa-whatsapp-' + largura);
  await p.click('#zapRetomar');
  await p.locator('#zapPausa').waitFor({ state: 'hidden' });
  ok(op.chamadas.some(c => c.acao === 'assistente_retomar' && c.caminho === 'painel-entrada' && c.sessao === SESSAO), 'Retomar pela tela do WhatsApp: vai ao 29 com a sessão e o cartão some' + L);
  ok(!dialogos.length, 'nenhum confirm() do navegador' + L);
  await ctx.close();
}

// 2. pausa a pedido da clínica
let op = { papel: 'dono', motivo: 'pedido' };
let { ctx, p, dialogos } = await abrir('hoje', op, 820);
await p.locator('#hojePausa').waitFor();
const tPed = await p.locator('#hojePausa').textContent();
ok(/Pausada pela RXSync a pedido da clínica em 07\/12 às 22:06/.test(tPed) && /fale com a RXSync/.test(tPed), 'pausa a pedido: diz que foi a pedido da clínica, quando, e que a volta é com a RXSync');
ok(await p.locator('#hojeRetomar').count() === 0, 'pausa a pedido: sem "Retomar a assistente" (DEC-331)');
await ctx.close();

// 3. parada pela RXSync: sem Retomar
op = { papel: 'dono', motivo: 'rxsync' };
({ ctx, p } = await abrir('hoje', op, 390));
await p.locator('#hojePausa').waitFor();
const tRx = await p.locator('#hojePausa').textContent();
ok(/Pausada pela RXSync\./.test(tRx) && /fale com a RXSync/.test(tRx) && await p.locator('#hojeRetomar').count() === 0, 'parada pela RXSync: o texto diz que só a RXSync desfaz, sem "Retomar a assistente"');
await p.goto(site.base + '/painel/#conta/whatsapp');
await p.locator('#zapPausa').waitFor();
ok(await p.locator('#zapRetomar').count() === 0, 'parada pela RXSync: Conta › WhatsApp da clínica sem "Retomar a assistente"');
await ctx.close();

// 4. reconectar (DEC-331): sem pergunta; a parada pela desconexão volta sozinha
op = { papel: 'dono', motivo: 'desconectado', desconectado: true };
({ ctx, p, dialogos } = await abrir('hoje', op, 820));
await p.locator('#hojeEstado').waitFor();
const tDes = await p.locator('#hojeEstado').textContent();
ok(/Desconectado, a assistente parou/.test(tDes) && /volta a responder sozinha/.test(tDes) && await p.locator('#hojeRetomar').count() === 0, 'desconectado: Hoje diz "Desconectado, a assistente parou", sem "Retomar a assistente"');
await foto(p, 'desconectado-820');
await ctx.close();
for (const larg of [390, 820, 1024]) {
  op = { papel: 'dono', motivo: 'desconectado', desconectado: true };
  ({ ctx, p, dialogos } = await abrir('conta/whatsapp', op, larg));
  await p.locator('#btnReconectar').waitFor();
  op.motivo = null;   // a vigia religou
  await p.click('#btnReconectar');
  await p.locator('#zapQrMsg').getByText('Conectado, a assistente está respondendo.').waitFor();
  await p.waitForTimeout(300);
  ok(await p.locator('#confJanela').count() === 0 && !op.chamadas.some(c => c.acao === 'assistente_retomar') && !dialogos.length, 'reconectar: "Conectado, a assistente está respondendo.", sem janela nem retomar (' + larg + ')');
  await foto(p, 'conectado-' + larg);
  await ctx.close();
}
op = { papel: 'dono', motivo: 'painel', desconectado: true };
({ ctx, p, dialogos } = await abrir('conta/whatsapp', op, 1024));
await p.locator('#btnReconectar').waitFor();
await p.click('#btnReconectar');
await p.locator('#zapQrMsg').getByText('Pausada pelo painel').waitFor();
await p.waitForTimeout(300);
ok(await p.locator('#confJanela').count() === 0 && !op.chamadas.some(c => c.acao === 'assistente_retomar') && !/continua pausada/.test(await p.locator('#zapQrMsg').textContent()), 'reconectar com a pausa do painel: sem janela, sem "continua pausada"');
await ctx.close();
// atendendo: reconectar não pergunta nada
op = { papel: 'dono', motivo: null, desconectado: true };
({ ctx, p } = await abrir('conta/whatsapp', op, 1024));
await p.click('#btnReconectar');
await p.locator('#zapQrMsg').getByText('Conectado, a assistente está respondendo.').waitFor();
ok(await p.locator('#confJanela').count() === 0 && await p.locator('#zapPausa').isHidden(), 'atendendo: reconectar não pergunta e não mostra a pausa');
await ctx.close();
// parada pela RXSync (de saída, ou só na releitura do estado ao conectar): sem a janela e sem citar o botão
for (const [inicio, antesDoToque] of [['rxsync', 'rxsync'], ['painel', 'rxsync']]) {
  op = { papel: 'dono', motivo: inicio, desconectado: true };
  ({ ctx, p, dialogos } = await abrir('conta/whatsapp', op, 1024));
  await p.locator('#btnReconectar').waitFor();
  op.motivo = antesDoToque;
  await p.click('#btnReconectar');
  await p.locator('#zapQrMsg').getByText('Pausada pela RXSync').waitFor();
  await p.waitForTimeout(300);
  const tMsg = await p.locator('#zapQrMsg').textContent();
  const L = inicio === antesDoToque ? '' : ' (a parada mudou depois de abrir a tela)';
  ok(/fale com a RXSync/.test(tMsg) && !/Retomar a assistente/.test(tMsg), 'reconectar parada pela RXSync: diz que a volta é com a RXSync, sem prometer o botão' + L);
  ok(await p.locator('#confJanela').count() === 0 && await p.locator('#zapRetomar').count() === 0, 'reconectar parada pela RXSync: sem a janela e sem "Retomar a assistente"' + L);
  ok(!op.chamadas.some(c => c.acao === 'assistente_retomar') && !dialogos.length, 'reconectar parada pela RXSync: nada vai ao retomar, nenhum confirm()' + L);
  await ctx.close();
}

// 5. a equipe vê e retoma
op = { papel: 'equipe', motivo: 'painel' };
({ ctx, p } = await abrir('hoje', op, 390));
await p.locator('#hojeRetomar').waitFor();
await p.click('#hojeRetomar');
await p.locator('#hojePausa').waitFor({ state: 'detached' });
ok(op.chamadas.some(c => c.acao === 'assistente_retomar' && c.sessao === SESSAO), 'equipe: retoma em Hoje');
await ctx.close();

ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
await browser.close(); site.fechar();
console.log(falhas ? falhas + ' falha(s).' : 'Tudo certo.');
process.exit(falhas ? 1 : 0);
