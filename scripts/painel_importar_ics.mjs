// Painel: testa pela tela a importação da agenda pelo arquivo .ics (rxsync-sistema DEC-328, no molde da DEC-093), com o
// n8n SIMULADO aqui (nada sai para a internet; qualquer pedido a outro endereço é falha):
//   1. três arquivos .ics inventados, como o Google Agenda, o Outlook e o Calendário do Mac exportam: fuso pelo nome
//      (America/Sao_Paulo), fuso do Windows ("E. South America Standard Time"), hora em UTC (Z), evento de dia inteiro
//      (fica fora), evento repetido (RRULE semanal, com EXDATE e uma ocorrência mudada, RECURRENCE-ID), cancelado, linha
//      dobrada, escapes, telefone no título, na descrição e em nenhum lugar (entra sem telefone);
//   2. o .ics vai direto à prévia (sem escolher colunas) e só as colunas da lista fechada vão ao 24, com o sistema 'ics':
//      a descrição e o local do evento nunca saem do aparelho, e o código longo do Outlook vira um código curto;
//   3. a prévia diz quantas entram sem telefone e que não recebem lembrete; a gravação e a reimportação (o mesmo arquivo
//      de novo: nada duplica, o servidor simulado conta pelo código);
//   4. com a agenda por médico, o .ics pede o médico de todas as consultas antes da prévia;
//   5. o relatório (CSV gerado no aparelho) não leva a descrição;
//   6. o telefone: da descrição e do local, só o celular (o fixo da clínica no local fica fora); o número da sala do Meet
//      (depois do link, "(BR)" e "PIN") fica fora; o mesmo número em eventos com nomes diferentes é descartado, e a
//      prévia diz quantos; até 5 nomes de exemplo na prévia;
//   7. a série anual com data que não existe (30/02) não trava a tela; o .zip do Google pede para abrir e escolher o .ics.
// Fotos: FOTOS=pasta node scripts/painel_importar_ics.mjs grava a prévia a 390, 820 e 1024 px.
// Uso (precisa do Playwright): node scripts/painel_importar_ics.mjs
import fs from 'node:fs'; import path from 'node:path';
import { abrirNavegador, servirSite } from './central_simulado.mjs';
let falhas = 0; const ok = (c, m) => { if (!c) { console.log('✗ ' + m); falhas++; } else console.log('✓ ' + m); return c; };
const N8N = 'https://rxsync-n8nwithpostgres-a30144-187-127-49-110.sslip.io/webhook/';
const SESSAO = 'a'.repeat(64);
// Datas a partir de hoje (o teste não vence): AAAAMMDD de hoje + n dias, em UTC.
const p2 = n => String(n).padStart(2, '0');
const dia = n => { const d = new Date(Date.now() + n * 86400000); return d.getUTCFullYear() + p2(d.getUTCMonth() + 1) + p2(d.getUTCDate()); };
// A série começa numa segunda-feira de 7 a 13 dias atrás.
const SEG = [-7, -8, -9, -10, -11, -12, -13].find(n => new Date(Date.now() + n * 86400000).getUTCDay() === 1);
const crlf = linhas => linhas.join('\r\n') + '\r\n';
const GOOGLE = crlf(['BEGIN:VCALENDAR', 'PRODID:-//Google Inc//Google Calendar 70.9054//EN', 'VERSION:2.0', 'CALSCALE:GREGORIAN', 'X-WR-TIMEZONE:America/Sao_Paulo',
  'BEGIN:VTIMEZONE', 'TZID:America/Sao_Paulo', 'BEGIN:STANDARD', 'TZOFFSETFROM:-0300', 'TZOFFSETTO:-0300', 'TZNAME:-03', 'DTSTART:19700101T000000', 'END:STANDARD', 'END:VTIMEZONE',
  // fuso pelo nome, telefone no título
  'BEGIN:VEVENT', `DTSTART;TZID=America/Sao_Paulo:${dia(3)}T090000`, `DTEND;TZID=America/Sao_Paulo:${dia(3)}T093000`, 'UID:evento-ana@google.com',
  'SUMMARY:Ana Exemplo (11) 90000-0001', 'DESCRIPTION:queixa sigilosa de teste\\, não sai do aparelho', 'LOCATION:Sala 2', 'END:VEVENT',
  // UTC (Z), telefone só na descrição, linha dobrada
  'BEGIN:VEVENT', `DTSTART:${dia(4)}T130000Z`, `DTEND:${dia(4)}T134500Z`, 'UID:evento-bruno@google.com', 'SUMMARY:Bruno Ex', ' emplo',
  'DESCRIPTION:Telefone: +55 21 90000-0002\\nnota clinica de teste', 'END:VEVENT',
  // dia inteiro: fica fora
  'BEGIN:VEVENT', `DTSTART;VALUE=DATE:${dia(5)}`, `DTEND;VALUE=DATE:${dia(6)}`, 'UID:evento-folga@google.com', 'SUMMARY:Folga da equipe', 'END:VEVENT',
  // repetido: toda segunda e quinta, 6 vezes, sem a primeira (EXDATE) e com a terceira mudada de hora (RECURRENCE-ID); sem telefone
  'BEGIN:VEVENT', `DTSTART;TZID=America/Sao_Paulo:${dia(SEG)}T100000`, 'DURATION:PT50M', 'RRULE:FREQ=WEEKLY;BYDAY=MO,TH;COUNT=6',
  `EXDATE;TZID=America/Sao_Paulo:${dia(SEG)}T100000`, 'UID:serie-carla@google.com', 'SUMMARY:Carla Exemplo - terapia', 'END:VEVENT',
  'END:VCALENDAR']);
const OUTLOOK = crlf(['BEGIN:VCALENDAR', 'PRODID:-//Microsoft Corporation//Outlook 16.0 MIMEDIR//EN', 'VERSION:2.0', 'METHOD:PUBLISH',
  'BEGIN:VTIMEZONE', 'TZID:E. South America Standard Time', 'BEGIN:STANDARD', 'DTSTART:16010101T000000', 'TZOFFSETFROM:-0300', 'TZOFFSETTO:-0300', 'END:STANDARD', 'END:VTIMEZONE',
  // fuso do Windows, código longo, cancelado no passado (entra como histórico)
  'BEGIN:VEVENT', 'CLASS:PUBLIC', `DTSTART;TZID="E. South America Standard Time":${dia(-20)}T140000`, `DTEND;TZID="E. South America Standard Time":${dia(-20)}T150000`,
  'UID:040000008200E00074C5B7101A82E00800000000A0B1C2D3E4F5A6B7C8D9E0F1A2B3C4D5100000000000000000100000009F8E7D6C5B4A39281706F5E4D3C2B1A0',
  'SUMMARY;LANGUAGE=pt-BR:Dani Exemplo', 'STATUS:CANCELLED', 'BEGIN:VALARM', 'TRIGGER:-PT15M', 'ACTION:DISPLAY', 'DESCRIPTION:Lembrete', 'END:VALARM', 'END:VEVENT',
  'END:VCALENDAR']);
const APPLE = crlf(['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Apple Inc.//macOS 15.0//EN', 'CALSCALE:GREGORIAN',
  'BEGIN:VEVENT', `DTSTART;TZID=America/Sao_Paulo:${dia(8)}T160000`, `DTEND;TZID=America/Sao_Paulo:${dia(8)}T163000`, 'UID:7A1B2C3D-0000-4000-8000-00000000E1E1',
  'SUMMARY:Eva Exemplo', 'LOCATION:Rua Inventada\\, 0 - tel 31 90000-0005', 'X-APPLE-TRAVEL-ADVISORY-BEHAVIOR:AUTOMATIC', 'END:VEVENT',
  'END:VCALENDAR']);
// Os telefones que não são do paciente (DEC-328): o fixo da clínica no local, a sala do Meet na descrição, o mesmo
// celular em eventos de nomes diferentes; e a série anual num dia que não existe.
const RUINS = crlf(['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Google Inc//Google Calendar 70.9054//EN',
  'BEGIN:VEVENT', `DTSTART:${dia(9)}T120000Z`, `DTEND:${dia(9)}T123000Z`, 'UID:fabi@exemplo', 'SUMMARY:Fabi Exemplo', 'LOCATION:Clínica Exemplo\, (31) 3333-0000', 'END:VEVENT',
  'BEGIN:VEVENT', `DTSTART:${dia(9)}T130000Z`, `DTEND:${dia(9)}T133000Z`, 'UID:gabi@exemplo', 'SUMMARY:Gabi Exemplo',
  'DESCRIPTION:Participar com o Google Meet: https://meet.google.com/aaa-bbbb-ccc\nParticipar por telefone\n(BR) +55 11 94000-0009 PIN: 123456789#', 'END:VEVENT',
  'BEGIN:VEVENT', `DTSTART:${dia(9)}T140000Z`, `DTEND:${dia(9)}T143000Z`, 'UID:hugo@exemplo', 'SUMMARY:Hugo Exemplo', 'DESCRIPTION:Recepção 31 98000-0007', 'END:VEVENT',
  'BEGIN:VEVENT', `DTSTART:${dia(9)}T150000Z`, `DTEND:${dia(9)}T153000Z`, 'UID:iris@exemplo', 'SUMMARY:Iris Exemplo', 'DESCRIPTION:Recepção 31 98000-0007', 'END:VEVENT',
  'BEGIN:VEVENT', 'DTSTART;TZID=America/Sao_Paulo:20270230T100000', 'RRULE:FREQ=YEARLY', 'UID:joana@exemplo', 'SUMMARY:Joana Exemplo', 'END:VEVENT',
  'BEGIN:VEVENT', 'DTSTART;TZID=America/Sao_Paulo:20260131T100000', 'RRULE:FREQ=YEARLY;UNTIL=20280231T000000Z', 'UID:lia@exemplo', 'SUMMARY:Lia Exemplo', 'END:VEVENT',
  // o telefone do título fica, mesmo repetido em nomes diferentes (a mesma pessoa escrita de outro jeito, a família)
  'BEGIN:VEVENT', `DTSTART:${dia(10)}T120000Z`, `DTEND:${dia(10)}T123000Z`, 'UID:ana1@exemplo', 'SUMMARY:Ana (11) 98765-0001', 'END:VEVENT',
  'BEGIN:VEVENT', `DTSTART:${dia(11)}T120000Z`, `DTEND:${dia(11)}T123000Z`, 'UID:ana2@exemplo', 'SUMMARY:Ana Souza retorno (11) 98765-0001', 'END:VEVENT',
  'BEGIN:VEVENT', `DTSTART:${dia(10)}T130000Z`, `DTEND:${dia(10)}T133000Z`, 'UID:pedrinho@exemplo', 'SUMMARY:Pedrinho 11 98765-0002', 'END:VEVENT',
  'BEGIN:VEVENT', `DTSTART:${dia(10)}T140000Z`, `DTEND:${dia(10)}T143000Z`, 'UID:clara@exemplo', 'SUMMARY:Clara 11 98765-0002', 'END:VEVENT',
  // "PIN" em texto comum não corta o celular que vem depois
  'BEGIN:VEVENT', `DTSTART:${dia(10)}T150000Z`, `DTEND:${dia(10)}T153000Z`, 'UID:otto@exemplo', 'SUMMARY:Otto Exemplo', 'DESCRIPTION:PIN do estacionamento 4455. Cel 11 98888-0003', 'END:VEVENT',
  'END:VCALENDAR']);
// A ocorrência mudada fica no mesmo arquivo do Google (como o Google exporta).
const GOOGLE_MUDADA = GOOGLE.replace('END:VCALENDAR', crlf(['BEGIN:VEVENT', `DTSTART;TZID=America/Sao_Paulo:${dia(0)}T150000`, `DTEND;TZID=America/Sao_Paulo:${dia(0)}T155000`,
  'UID:serie-carla@google.com', 'RECURRENCE-ID;TZID=America/Sao_Paulo:PLACEHOLDER', 'SUMMARY:Carla Exemplo - terapia (remarcada)', 'END:VEVENT', 'END:VCALENDAR']).trimEnd());

// A série: segunda, quinta, segunda, quinta, segunda, quinta (COUNT=6); a primeira sai pelo EXDATE e a terceira (a
// segunda segunda-feira) é a mudada.
const terceira = dia(SEG + 7);
const GOOGLE_FINAL = GOOGLE_MUDADA.replace('PLACEHOLDER', terceira + 'T100000');

const chamadas = [], fora = [], gravados = new Set();
let modoMedicos = false;
function responder(url, h, b) {
  const caminho = url.slice(N8N.length);
  chamadas.push({ caminho, acao: b.acao, sessao: h['x-rxsync-painel'] || '', dados: b.dados || {} });
  if (caminho === 'autoedicao' && b.acao === 'abrir') return { ok: true, editaveis: { nome_exibicao: 'Clínica Painel A', fuso_horario: 'America/Sao_Paulo' }, somenteLeitura: { plano: 'Gestão Inteligente' },
    recursos: Object.fromEntries(['documentos', 'fila', 'pesquisa', 'reconhecer', 'tipo_visita', 'empilhamento', 'preconsulta', 'medicos', 'relacionamento', 'assistente_dono', 'pacientes'].map(k => [k, k === 'medicos' && modoMedicos])), limite_catalogo: 500 };
  if (caminho === 'autoedicao' && b.acao === 'agenda_medicos_listar') return { ok: true, data: { modo_medicos: modoMedicos, reservio_ativo: false, funcoes_padrao: { agendamento: true, paga_consultorio: false },
    medicos: [{ id: 5, nome: 'Dra. Exemplo', ativo: true, funcoes: {}, tipos: [{ id: 9, nome: 'Retorno', duracao_min: 30, ativo: true }], grade: [] }] } };
  if (caminho === 'autoedicao' && b.acao === 'agenda_importar') {
    // O servidor simulado: "já existe" pelo código (como o rx_agenda_importar, sql/174); cancelada futura fica fora.
    const ls = b.dados.linhas || []; let novas = 0, exi = 0, sem = 0; const erros = [];
    for (const l of ls) {
      if (l.cancelada && l.inicio > new Date().toISOString().slice(0, 16).replace('T', ' ')) { erros.push({ linha: l.linha, motivo: 'cancelada futura (fica fora)' }); continue; }
      if (gravados.has(l.codigo)) { exi++; continue; }
      novas++; if (!l.telefone) sem++;
      if (b.dados.gravar) gravados.add(l.codigo);
    }
    return { ok: true, data: { ok: true, novas, existentes: exi, repetidas: 0, conflitos: 0, erros: erros.length, canceladas: ls.filter(l => l.cancelada).length, futuras: novas, sem_telefone: sem,
      pacientes_lembrete: ls.filter(l => l.telefone).length, lista_erros: erros, lembretes_clinica: true, importacao_id: b.dados.gravar ? 8 : null } };
  }
  if (caminho === 'autoedicao' && b.acao === 'agenda_importacoes') return { ok: true, data: [{ id: 8, criado_em: new Date().toISOString(), sistema: 'ics', novas: 9, existentes: 0, repetidas: 0, conflitos: 0, erros: 0, canceladas: 1, sem_telefone: 6, lembretes: false, pode_desfazer: true, desfeita_em: null }] };
  if (caminho === 'integracao-agenda') return { ok: true, conectado: false };
  return { ok: true, data: [] };
}

const site = await servirSite(); const browser = await abrirNavegador();
async function abrir(largura) {
  const ctx = await browser.newContext({ viewport: { width: largura, height: 900 }, deviceScaleFactor: 1, acceptDownloads: true });
  await ctx.addInitScript(s => { try { sessionStorage.setItem('painel_sessao', s); } catch (e) {} }, SESSAO);
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => {
    const q = r.request();
    if (!q.url().startsWith(N8N)) { fora.push(q.url()); return r.abort(); }
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
    let b = {}; try { b = JSON.parse(q.postData() || '{}'); } catch {}
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(responder(q.url(), q.headers(), b)) });
  });
  const page = await ctx.newPage(); page.setDefaultTimeout(8000);
  const erros = []; page.on('pageerror', e => erros.push(String(e)));
  await page.goto(site.base + '/painel/#agenda/horarios/integracao/importar');
  await page.locator('#aiTela input[type=file]').waitFor({ state: 'attached' });
  return { ctx, page, erros };
}
const mandar = (page, nome, texto) => page.setInputFiles('#aiTela input[type=file]', { name: nome, mimeType: 'text/calendar', buffer: Buffer.from(texto, 'utf8') });
const importacoes = () => chamadas.filter(c => c.acao === 'agenda_importar');

// 1) o arquivo do Google: direto à prévia, só a lista fechada, sem a descrição
{
  const { ctx, page, erros } = await abrir(1024);
  ok(/\.ics/.test(await page.locator('#aiTela input[type=file]').getAttribute('accept')), 'a escolha do arquivo aceita .ics');
  await mandar(page, 'agenda-google.ics', GOOGLE_FINAL);
  await page.getByRole('button', { name: /^Importar \d+ consultas?$/ }).waitFor();
  ok(!(await page.locator('#aiCol_data').count()), 'o .ics vai direto à prévia, sem escolher colunas');
  const previa = importacoes()[0], ls = previa ? previa.dados.linhas : [];
  ok(previa && previa.dados.gravar === false && previa.dados.sistema === 'ics' && previa.sessao === SESSAO, 'prévia com o sistema "ics" e a sessão');
  ok(ls.length && ls.every(l => Object.keys(l).sort().join() === 'cancelada,codigo,duracao_min,fim,inicio,linha,medico_id,nome,paga,servico,telefone,tipo_id'), 'só as colunas da lista fechada vão ao servidor');
  const tudo = JSON.stringify(previa ? previa.dados : {});
  ok(!/sigilosa|nota clinica|Sala 2/.test(tudo), 'a descrição e o local do evento nunca saem do aparelho');
  const ana = ls.find(l => l.nome === 'Ana Exemplo'), bruno = ls.find(l => l.nome === 'Bruno Exemplo');
  const fmt = (n, h) => dia(n).replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3') + ' ' + h;
  ok(ana && ana.telefone === '11900000001' && ana.inicio === fmt(3, '09:00') && ana.fim === fmt(3, '09:30') && ana.codigo === 'evento-ana@google.com', 'fuso pelo nome: 09:00 a 09:30; o telefone sai do título, e o título vira o nome sem ele');
  ok(bruno && bruno.telefone === '21900000002' && bruno.inicio === fmt(4, '10:00') && bruno.fim === fmt(4, '10:45'), 'hora em UTC vira a hora da clínica (13:00Z = 10:00); telefone achado na descrição; linha dobrada junta');
  ok(!ls.some(l => /Folga/.test(l.nome)), 'o evento de dia inteiro fica fora');
  const carla = ls.filter(l => /^Carla Exemplo/.test(l.nome));
  const esperadas = 5;
  ok(carla.length === esperadas && carla.every(l => l.telefone === '' && l.codigo.startsWith('serie-carla@google.com|')) && new Set(carla.map(l => l.codigo)).size === carla.length,
    `a série repetida vira ${esperadas} consultas sem telefone, cada uma com o seu código` + ` (${carla.length})`);
  const mudada = carla.find(l => /remarcada/.test(l.nome));
  ok(mudada && mudada.inicio === fmt(0, '15:00') && !carla.some(l => l.inicio === terceira.replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3') + ' 10:00'), 'a ocorrência mudada (RECURRENCE-ID) entra no lugar da original');
  const texto = await page.locator('#aiTela').textContent();
  ok(/sem telefone/.test(texto) && /não recebem lembrete/.test(texto), 'a prévia diz quantas entram sem telefone e que não recebem lembrete');
  // o relatório (CSV no aparelho) leva o motivo do dia inteiro e não leva a descrição
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Baixar o relatório/ }).click()]);
  const csv = fs.readFileSync(await dl.path(), 'utf8');
  ok(/dia inteiro/.test(csv) && /Folga da equipe/.test(csv) && !/sigilosa|nota clinica/.test(csv), 'o relatório traz o evento de dia inteiro com o motivo, sem a descrição');
  if (process.env.FOTOS) { fs.mkdirSync(process.env.FOTOS, { recursive: true }); }
  // gravar
  const n = await page.getByRole('button', { name: /^Importar \d+ consultas?$/ }).textContent();
  await page.getByRole('button', { name: /^Importar \d+ consultas?$/ }).click();
  await page.click('#confOk');
  await page.getByText(/consultas? importadas?/).waitFor();
  ok(/sem telefone: complete na Agenda, no filtro "Sem telefone"/.test(await page.locator('#aiTela').textContent()), 'o fim diz quantas entraram sem telefone e onde completar');
  ok(importacoes().some(c => c.dados.gravar === true && c.dados.sistema === 'ics'), 'gravação com o sistema "ics" (' + n.trim() + ')');
  // reimportar o mesmo arquivo: nada duplica
  await page.getByRole('button', { name: 'Importar outro arquivo' }).click();
  await page.locator('#aiTela input[type=file]').waitFor({ state: 'attached' });
  await mandar(page, 'agenda-google.ics', GOOGLE_FINAL);
  await page.getByRole('button', { name: /^Importar 0 consultas$/ }).waitFor();
  ok(true, 'o mesmo arquivo de novo: 0 consultas novas (todas já existiam, pelo código)');
  await page.evaluate(() => { location.hash = 'agenda/horarios/integracao/importacoes'; });
  await page.locator('#aiLista').getByText(/Arquivo \.ics/).waitFor();
  ok(/6 sem telefone/.test(await page.locator('#aiLista').textContent()), 'a lista das importações mostra o .ics e quantas entraram sem telefone');
  ok(!erros.length, 'sem erro de script na página' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}

// 2) Outlook e Mac: fuso do Windows, código longo, cancelado, telefone no local
{
  const { ctx, page, erros } = await abrir(820);
  const antes = importacoes().length;
  await mandar(page, 'calendario-outlook.ics', OUTLOOK);
  await page.getByRole('button', { name: /^Importar \d+ consultas?$/ }).waitFor();
  const l = (importacoes()[antes] || { dados: { linhas: [] } }).dados.linhas[0] || {};
  ok(l.nome === 'Dani Exemplo' && l.cancelada === true && l.inicio.endsWith('14:00') && l.fim.endsWith('15:00') && l.codigo.length <= 80 && /^ics-[0-9a-f]{32}$/.test(l.codigo),
    'Outlook: fuso do Windows lido; cancelado; o código longo vira um curto (até 80)');
  await page.getByRole('button', { name: 'Escolher outro arquivo' }).click();
  await page.locator('#aiTela input[type=file]').waitFor({ state: 'attached' });
  const antes2 = importacoes().length;
  await mandar(page, 'Casa.ics', APPLE);
  await page.getByRole('button', { name: /^Importar \d+ consultas?$/ }).waitFor();
  const e = (importacoes()[antes2] || { dados: { linhas: [] } }).dados.linhas[0] || {};
  ok(e.nome === 'Eva Exemplo' && e.telefone === '31900000005' && e.inicio.endsWith('16:00') && !JSON.stringify(importacoes()[antes2].dados).includes('Rua Inventada'), 'Mac: o celular achado no local, e o local não sai do aparelho');
  ok(!erros.length, 'sem erro de script (Outlook e Mac)' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}

// 2b) os telefones que não são do paciente, a data que não existe e o .zip do Google
{
  const { ctx, page, erros } = await abrir(820);
  const antes = importacoes().length, t0 = Date.now();
  await mandar(page, 'agenda-ruins.ics', RUINS);
  await page.getByRole('button', { name: /^Importar \d+ consultas?$/ }).waitFor();
  ok(Date.now() - t0 < 6000, 'a série anual em 30/02 e o UNTIL em 31/02 não travam a tela (' + (Date.now() - t0) + ' ms)');
  const ls = (importacoes()[antes] || { dados: { linhas: [] } }).dados.linhas, por = n => ls.find(l => l.nome === n) || {};
  ok(por('Fabi Exemplo').telefone === '', 'o fixo da clínica no local não vira o telefone do paciente');
  ok(por('Gabi Exemplo').telefone === '', 'o número da sala do Meet na descrição (depois do link, "(BR)" e "PIN") fica fora');
  ok(por('Hugo Exemplo').telefone === '' && por('Iris Exemplo').telefone === '', 'o mesmo celular só na descrição, em eventos com nomes diferentes, é descartado');
  ok(por('Ana').telefone === '11987650001' && por('Ana Souza retorno').telefone === '11987650001', 'o telefone do título fica, mesmo em nomes diferentes ("Ana" e "Ana Souza retorno")');
  ok(por('Pedrinho').telefone === '11987650002' && por('Clara').telefone === '11987650002', 'a família no mesmo celular, no título: cada um fica com o telefone');
  ok(por('Otto Exemplo').telefone === '11988880003', '"PIN do estacionamento" é texto comum: o celular depois dele entra');
  ok(!ls.some(l => /Joana|Lia/.test(l.nome)), 'as séries com data que não existe ficam fora');
  const texto = await page.locator('#aiTela').textContent();
  ok(/1 telefone descartado/.test(texto), 'a prévia diz quantos telefones foram descartados');
  ok(/Exemplos de nomes que vão entrar: Fabi Exemplo; Gabi Exemplo; Hugo Exemplo; Iris Exemplo; Ana\. /.test(texto), 'a prévia lista até 5 nomes de exemplo');
  ok(!/ponha o telefone na consulta depois/.test(texto) && /ponha o telefone no título do evento antes de exportar/.test(texto), 'a prévia pede o telefone no título do evento, antes de exportar');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Baixar o relatório/ }).click()]);
  const csv = fs.readFileSync(await dl.path(), 'utf8');
  ok(/Joana Exemplo/.test(csv) && /Lia Exemplo/.test(csv), 'as séries com data que não existe vão ao relatório com o motivo');
  await page.getByRole('button', { name: 'Escolher outro arquivo' }).click();
  await page.locator('#aiTela input[type=file]').waitFor({ state: 'attached' });
  const zip = Buffer.concat([Buffer.from([0x50, 0x4B, 0x03, 0x04]), Buffer.alloc(26), Buffer.from('exemplo@group.calendar.google.com.ics'), Buffer.alloc(40)]);
  await page.setInputFiles('#aiTela input[type=file]', { name: 'agenda.zip', mimeType: 'application/zip', buffer: zip });
  await page.getByText(/Abra o \.zip/).waitFor();
  ok(!/Excel ou do Numbers/.test(await page.locator('#aiTela').textContent()), 'o .zip do Google pede para abrir e escolher o .ics (não fala em Excel)');
  ok(!erros.length, 'sem erro de script (telefones, datas e .zip)' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}

// 3) com a agenda por médico: o .ics pede o médico de todas as consultas antes da prévia
{
  modoMedicos = true;
  const { ctx, page, erros } = await abrir(1024);
  await page.waitForTimeout(300);
  await page.evaluate(() => { location.hash = 'agenda/horarios/medicos'; });
  await page.waitForTimeout(300);
  await page.evaluate(() => { location.hash = 'agenda/horarios/integracao/importar'; });
  await page.locator('#aiTela input[type=file]').waitFor({ state: 'attached' });
  const antes = importacoes().length;
  await mandar(page, 'Casa.ics', APPLE);
  await page.locator('#aiIcsMed').waitFor();
  await page.selectOption('#aiIcsMed', '5'); await page.selectOption('#aiIcsTipo', '9');
  await page.getByRole('button', { name: 'Ver a prévia' }).click();
  await page.getByRole('button', { name: /^Importar \d+ consultas?$/ }).waitFor();
  const l = (importacoes()[antes] || { dados: { linhas: [] } }).dados.linhas[0] || {};
  ok(l.medico_id === '5' && l.tipo_id === '9', 'agenda por médico: o médico e o tipo escolhidos valem para todas as consultas do arquivo');
  ok(!erros.length, 'sem erro de script (agenda por médico)' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close(); modoMedicos = false;
}

// 4) fotos da prévia com o .ics (390, 820 e 1024 px)
if (process.env.FOTOS) {
  gravados.clear();
  for (const w of [390, 820, 1024]) {
    const { ctx, page } = await abrir(w);
    await mandar(page, 'agenda-google.ics', GOOGLE_FINAL);
    await page.getByRole('button', { name: /^Importar \d+ consultas?$/ }).waitFor();
    await page.screenshot({ path: path.join(process.env.FOTOS, `importar-ics-previa-${w}.png`), fullPage: true });
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${w} px: sem rolar para o lado`);
    await ctx.close();
  }
}

ok(!fora.length, 'nenhum pedido a outro endereço (Google, Microsoft, Apple ou qualquer outro)' + (fora.length ? ': ' + fora.join(', ') : ''));
await browser.close(); site.fechar();
console.log(falhas ? `${falhas} falha(s).` : 'Tudo certo: o .ics lido no aparelho, só a lista fechada ao servidor, sem telefone sem lembrete, sem duplicar.');
process.exit(falhas ? 1 : 0);
