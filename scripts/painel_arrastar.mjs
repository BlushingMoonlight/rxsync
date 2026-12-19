// Painel (painel/, DEC-156): testa pela tela o arrastar para remarcar na Agenda (rxsync-sistema DEC-363 e DEC-366), com
// o n8n SIMULADO aqui (nada sai para a internet):
//   1. computador (1024 px), visão Dia: arrastar a consulta 1 h 30 para baixo abre a janela com o "de", o "para" e o
//      texto do aviso (agenda_aviso_previa), sem gravar nada; "Voltar ao horário antigo" não grava; "Remarcar" manda o
//      agenda_editar com o horário novo e avisar_paciente; a mensagem rápida traz "Desfazer", que manda o agenda_editar de
//      volta com o número do aviso (desfazer_aviso);
//   2. soltar num horário ocupado: "Esse horário já tem consulta", com "Permitir encaixe"; fora dos livres e sem conflito,
//      o servidor diz feriado: a janela mostra "É feriado (nome)"; o bloqueio não arrasta;
//   3. com o Reservio conectado: os livres vêm do 12 (horarios), a janela avisa e a mensagem rápida vem sem "Desfazer";
//   4. celular (390 px): a consulta › "Remarcar" abre a folha com os horários livres (agenda_livres); um toque no horário
//      abre a mesma janela; sem rolar para o lado a 390 e 820 px.
// O teste espera a tela, nunca um tempo fixo: cada conferência espera até 8 s pelo que deve aparecer (ate), e o arrastar
// espera o n8n simulado responder tudo o que a página pediu e a agenda ser desenhada de novo (quieta). Antes, ele lia a
// janela antes de a prévia do aviso chegar, arrastava a consulta de uma agenda que ia ser redesenhada e soltava antes de o
// status do Reservio chegar; numa máquina lenta, falhava às vezes (rxsync#275). ATRASO=ms atrasa cada resposta do n8n
// simulado até esse tanto, ao acaso, para provar que o teste não depende da velocidade (node scripts/painel_arrastar.mjs
// com ATRASO=800 passa).
// Uso (precisa do Playwright): node scripts/painel_arrastar.mjs
import { abrirNavegador, servirSite } from './central_simulado.mjs';
let falhas = 0; const ok = (c, m) => { if (!c) { console.log('✗ ' + m); falhas++; } else console.log('✓ ' + m); return c; };
// Espera até fn() dar verdadeiro (no máximo ms); devolve se deu.
const ate = async (fn, ms = 8000) => { const fim = Date.now() + ms; for (;;) { try { if (await fn()) return true; } catch {} if (Date.now() > fim) return false; await new Promise(r => setTimeout(r, 50)); } };
const ATRASO = +(process.env.ATRASO || 0); let pendentes = 0;
const N8N = 'https://rxsync-n8nwithpostgres-a30144-187-127-49-110.sslip.io/webhook/';
const SESSAO = 'a'.repeat(64);
const chamadas = []; const estado = { rsv: false };
// Datas no fuso da clínica (Brasília, -03:00): amanhã às h:m.
const AMANHA = new Date(Date.now() - 3 * 3600000 + 86400000).toISOString().slice(0, 10);
const em = (h, m = 0) => AMANHA + 'T' + String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':00-03:00';
const CONSULTAS = () => [
  { id: 31, nome_paciente: 'Ana Souza', telefone_paciente: '41999991111', servico: 'Consulta', inicio: em(9), fim: em(10), status: 'confirmado', criado_por: 'manual', visto: true, externo_servico_id: estado.rsv ? 's1' : null },
  { id: 32, nome_paciente: 'Bruno Lima', telefone_paciente: '41988882222', servico: 'Consulta', inicio: em(14), fim: em(15), status: 'confirmado', criado_por: 'ia', visto: true },
  { id: 33, nome_paciente: 'Almoço', telefone_paciente: '', servico: 'BLOQUEIO', inicio: em(12), fim: em(13), status: 'confirmado', criado_por: 'manual', visto: true }
];
const livres = () => { const l = []; for (let m = 8 * 60; m <= 16 * 60; m += 15) if (m !== 9 * 60 && (m < 13 * 60 + 15 || m >= 15 * 60) && m < 16 * 60) l.push({ inicio: em(Math.floor(m / 60), m % 60), fim: em(Math.floor(m / 60) + 1, m % 60) }); return l; };
function responder(url, h, b) {
  const caminho = url.slice(N8N.length), d = b.dados || {};
  chamadas.push({ caminho, acao: b.acao, dados: d });
  if (caminho === 'autoedicao' && b.acao === 'abrir') return { ok: true, editaveis: { nome_exibicao: 'Clínica Arrastar', fuso_horario: 'America/Sao_Paulo', func_reservio: estado.rsv ? 'SIM' : '' }, papel: 'equipe',
    recursos: Object.fromEntries(['documentos', 'fila', 'pesquisa', 'medicos', 'pacientes'].map(k => [k, k !== 'medicos'])) };
  if (caminho === 'autoedicao' && b.acao === 'agenda_listar') return { ok: true, data: CONSULTAS() };
  if (caminho === 'autoedicao' && b.acao === 'agenda_livres') return { ok: true, data: estado.rsv ? { ok: true, reservio: true, livres: [] } : { ok: true, reservio: false, duracao_min: 60, livres: livres() } };
  if (caminho === 'autoedicao' && b.acao === 'agenda_aviso_previa') return { ok: true, data: { pode_avisar: true, texto: 'Sua consulta mudou para ' + d.inicio.slice(11, 16) + '. Se não puder, é só responder aqui.', desfazer: !estado.rsv } };
  if (caminho === 'autoedicao' && b.acao === 'agenda_editar') {
    if (d.desfazer_aviso && estado.antigoOcupado && !d.forcar) return { ok: true, data: { ok: false, erro: 'conflito' } };
    if (d.desfazer_aviso) return { ok: true, data: { ok: true, aviso_paciente: { desfeito: true } } };
    if (!d.forcar && d.inicio.slice(11, 16) === '14:00') return { ok: true, data: { ok: false, erro: 'conflito' } };
    if (!d.forcar && d.inicio.slice(11, 16) === '16:00') return { ok: true, data: { ok: false, erro: 'fora_da_grade', feriado: 'Dia de Teste' } };
    return { ok: true, data: { ok: true, aviso_paciente: d.avisar_paciente ? { agendado: true, id: 77, texto: 'x', desfazer: !estado.rsv } : { agendado: false, motivo: 'não pediu' } } };
  }
  if (caminho === 'autoedicao' && b.acao === 'agenda_medicos_listar') return { ok: true, data: { medicos: [] } };
  if (caminho === 'integracao-agenda' && b.acao === 'horarios') return { ok: true, conectado: true, horarios_livres: [{ inicio: AMANHA + 'T10:30:00-03:00', fim: AMANHA + 'T11:30:00-03:00', recurso_id: 'r1', profissional: 'Dra. Ana' }] };
  if (caminho === 'integracao-agenda') return estado.rsv ? { ok: true, conectado: true, plataforma: 'reservio', status: 'ok', servicos: [{ id: 's1', nome: 'Consulta', duracao_min: 60 }], pendencias: [] } : { ok: true, conectado: false };
  return { ok: true, data: [] };
}
const site = await servirSite(); const browser = await abrirNavegador();
const erros = [];
async function abrir(largura) {
  const ctx = await browser.newContext({ viewport: { width: largura, height: 900 } });
  await ctx.addInitScript(s => { try { sessionStorage.setItem('painel_sessao', s); } catch (e) {} }, SESSAO);
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, async r => {
    const q = r.request();
    if (!q.url().startsWith(N8N)) return r.abort();
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
    let b = {}; try { b = JSON.parse(q.postData() || '{}'); } catch {}
    pendentes++;
    if (ATRASO) await new Promise(z => setTimeout(z, ATRASO * Math.random()));
    try { await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(responder(q.url(), q.headers(), b)) }); } finally { pendentes--; }
  });
  const page = await ctx.newPage(); page.setDefaultTimeout(8000); page.on('pageerror', e => erros.push(String(e)));
  await page.goto(site.base + '/painel/#agenda'); await page.waitForFunction(() => !document.getElementById('app').hidden);
  return page;
}
// Quieta: nenhum pedido ao n8n simulado sem resposta por 150 ms seguidos e dois quadros desenhados depois.
async function quieta(page) {
  let desde = 0;
  await ate(async () => { if (pendentes) { desde = 0; return false; } if (!desde) desde = Date.now(); return Date.now() - desde >= 150; }, 15000);
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
}
const semRolarLado = p => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const editar = () => chamadas.filter(c => c.acao === 'agenda_editar');
// Abre a visão Dia de amanhã e arrasta a consulta (pelo nome) dh horas para baixo, com o mouse.
async function diaDeAmanha(page) {
  await page.locator('#calViews').getByRole('button', { name: 'Dia' }).click();
  await page.click('#calProx');
  await page.locator('.cal-ev', { hasText: 'Ana Souza' }).waitFor();
  await quieta(page);
}
async function arrastar(page, nome, dh) {
  // Espera a agenda quieta: depois do "Desfazer", ela é desenhada de novo, e a medida no meio disso pega a consulta velha.
  await quieta(page);
  const ev = page.locator('.cal-ev', { hasText: nome });
  await ev.waitFor();
  const b = await ev.boundingBox();
  const x = b.x + b.width / 2, y = b.y + 10;
  await page.mouse.move(x, y); await page.mouse.down();
  // O primeiro passo começa o arrastar, que pede os horários livres; soltar antes deles não confere o horário.
  for (let i = 1; i <= 8; i++) { await page.mouse.move(x, y + dh * 52 * i / 8); if (i === 1) await quieta(page); }
  await page.mouse.up();
  // A janela pede a prévia do aviso (e, com o Reservio, os livres de lá): "Remarcar" antes dela sai sem o aviso.
  await quieta(page);
}

// 1. computador: arrastar, a janela, "Voltar", "Remarcar" e "Desfazer".
let page = await abrir(1024);
await diaDeAmanha(page);
ok(await page.locator('#arrDica').isVisible(), 'a dica "Arraste a consulta para outro horário." aparece na grade');
await arrastar(page, 'Ana Souza', 1.5);
let jan = page.locator('#remJanela'); await jan.waitFor();
ok(await ate(async () => /Remarcar a consulta de Ana Souza\?/.test(await jan.innerText()) && /10:30/.test(await jan.locator('dd').nth(1).innerText())), 'soltar abre "Remarcar a consulta de Ana Souza?" com o horário novo (10:30)');
await jan.getByText('Avisar o paciente no WhatsApp').waitFor();
ok(await ate(async () => await page.locator('#remAvisar').isChecked() && /Sai em 1 minuto: “Sua consulta mudou para 10:30/.test(await jan.innerText())), 'a caixa "Avisar o paciente no WhatsApp" vem marcada, com o texto da prévia');
ok(!editar().length, 'soltar não grava nada');
await jan.getByRole('button', { name: 'Voltar ao horário antigo' }).click();
await jan.waitFor({ state: 'detached' });
ok(!editar().length, '"Voltar ao horário antigo" fecha sem gravar');
await arrastar(page, 'Ana Souza', 1.5);
await page.locator('#remOk').click();
await page.locator('#toast', { hasText: 'O paciente recebe o aviso em 1 minuto' }).waitFor();
let e = editar().pop();
ok(e && e.dados.id === 31 && e.dados.inicio.slice(11, 16) === '10:30' && e.dados.avisar_paciente === true && e.dados.forcar === false, '"Remarcar" manda o agenda_editar com 10:30 e avisar_paciente');
await page.locator('#toast').getByRole('button', { name: 'Desfazer' }).click();
await page.locator('#toast', { hasText: 'Nenhuma mensagem sai' }).waitFor();
e = editar().pop();
ok(e && e.dados.desfazer_aviso === 77 && e.dados.inicio === em(9) && e.dados.forcar === false, '"Desfazer" volta ao horário antigo com o número do aviso, sem forçar');
estado.antigoOcupado = true;
await arrastar(page, 'Ana Souza', 1.5);
await page.locator('#remOk').click();
await page.locator('#toast', { hasText: 'O paciente recebe o aviso em 1 minuto' }).waitFor();
await page.locator('#toast').getByRole('button', { name: 'Desfazer' }).click();
await page.locator('#toast', { hasText: 'não está mais livre' }).waitFor();
ok(/A consulta fica no horário novo/.test(await page.locator('#toast').innerText()), '"Desfazer" com o horário antigo ocupado: diz que não está mais livre e não vira encaixe');
estado.antigoOcupado = false;

// 2. ocupado, feriado e bloqueio.
await arrastar(page, 'Ana Souza', 5);
await jan.waitFor();
ok(/Esse horário já tem consulta/.test(await jan.innerText()) && /já tem Bruno Lima/.test(await jan.innerText()) && await page.locator('#remEncaixe').isVisible(), 'no ocupado: "Esse horário já tem consulta", com "Permitir encaixe"');
await jan.getByRole('button', { name: 'Deixar como estava' }).click(); await jan.waitFor({ state: 'detached' });
await arrastar(page, 'Ana Souza', 7);
await jan.waitFor();
ok(/Esse horário não está livre/.test(await jan.innerText()), 'fora dos livres e sem conflito: "Esse horário não está livre"');
await page.locator('#remOk').click();
await jan.getByText('É feriado (Dia de Teste). Para remarcar').waitFor();
ok(!/Fora dos horários de atendimento/.test(await jan.innerText()), 'no feriado, o nome dele no lugar de "Fora dos horários de atendimento"');
await jan.getByRole('button', { name: 'Deixar como estava' }).click(); await jan.waitFor({ state: 'detached' });
const antes = editar().length;
await arrastar(page, 'Bloqueado', 2);
ok(!(await page.locator('#remJanela').count()) && editar().length === antes, 'o bloqueio não arrasta');
await page.keyboard.press('Escape');
await page.context().close();

// 3. Reservio: os livres de lá e sem "Desfazer".
estado.rsv = true;
page = await abrir(1024); jan = page.locator('#remJanela');
await diaDeAmanha(page);
await arrastar(page, 'Ana Souza', 1.5);
await jan.waitFor();
ok(/Livre no Reservio/.test(await jan.innerText()), 'com o Reservio: a janela diz "Livre no Reservio" e que não há "Desfazer"');
await page.locator('#remOk').click();
await page.locator('#toast', { hasText: 'Remarcada para' }).waitFor();
e = editar().pop();
ok(e && e.dados.reservio_servico_id === 's1' && e.dados.reservio_recurso_id === 'r1', 'com o Reservio, o agenda_editar leva o serviço e o profissional de lá');
ok(!(await page.locator('#toast').getByRole('button', { name: 'Desfazer' }).count()), 'com o Reservio, a mensagem rápida vem sem "Desfazer"');
ok(chamadas.some(c => c.caminho === 'integracao-agenda' && c.acao === 'horarios'), 'com o Reservio, os livres vêm do 12 (horarios)');
await page.context().close();
estado.rsv = false;

// 4. celular: a folha "Remarcar" com os horários livres.
page = await abrir(390); jan = page.locator('#remJanela');
await page.locator('#calVisao').selectOption('dia');
await page.locator('#calProx').click();
await page.locator('#agLista').getByText('Ana Souza').first().click();
await page.locator('#consultaFolha').getByRole('button', { name: 'Remarcar' }).click();
const folha = page.locator('#remFolha'); await folha.waitFor();
await folha.locator('.filtros button').nth(1).click();
await folha.getByRole('button', { name: '10:30' }).waitFor();
ok(await semRolarLado(page), 'celular (390 px): a folha "Remarcar" sem rolar para o lado');
const alvos = await folha.locator('button').evaluateAll(bs => bs.filter(b => b.offsetParent).every(b => b.getBoundingClientRect().height >= 44));
ok(alvos, 'celular: os botões da folha têm pelo menos 44 px');
ok(await folha.getByRole('button', { name: 'Outro dia ou hora à mão' }).isVisible(), 'a folha tem "Outro dia ou hora à mão"');
await folha.getByRole('button', { name: '10:30' }).click();
await jan.waitFor(); await quieta(page);
ok(await jan.getByRole('button', { name: 'Escolher outro horário' }).isVisible(), 'o toque no horário abre a janela, com "Escolher outro horário"');
await page.locator('#remOk').click();
await page.locator('#toast', { hasText: 'Remarcada para' }).waitFor();
e = editar().pop();
ok(e && e.dados.inicio.slice(11, 16) === '10:30' && await folha.count() === 0, 'celular: "Remarcar" grava e fecha a folha');
await page.context().close();
page = await abrir(820);
await page.locator('#calViews').getByRole('button', { name: 'Semana' }).click();
await page.locator('.cal-ev').first().waitFor().catch(() => {});
ok(await semRolarLado(page), 'iPad (820 px): a Agenda na semana sem rolar para o lado');
await page.context().close();
ok(!erros.length, 'sem erro de JavaScript na página' + (erros.length ? ': ' + erros.join(' | ') : ''));
await browser.close(); site.fechar();
console.log(falhas ? `${falhas} falha(s).` : 'Tudo certo.');
process.exit(falhas ? 1 : 0);
