// Painel (painel/, DEC-156): testa pela tela as perguntas antes de agendar com o Reservio (rxsync-sistema DEC-381), com o
// n8n SIMULADO aqui (nada sai para a internet), em Agenda › Ajustes da agenda › Perguntas antes de agendar e em
// Assistente › O que ela faz:
//   1. sem o Reservio: nenhuma consulta de status ao workflow 12, a chave "Também com o Reservio" escondida, "Vale para"
//      com os tipos de consulta e a pergunta de um serviço com a etiqueta "Só com o Reservio";
//   2. com o Reservio e a chave nova ligada: a chave aparece, "Vale para" com os serviços que a assistente oferece, o
//      rótulo "Serviço do Reservio" uma vez só (também no serviço sem nome), o estado "Ligada" e a linha da chave nova;
//   3. pausado (a chave nova desligada): "Pausada com o Reservio", e ligar a chave manda func_preconsulta_reservio = SIM;
//   4. desligado (a chave "Perguntas antes de agendar" desligada): "Desligada";
//   5. ligado, mas não conectado (a chave do Reservio ligada e o 12 diz conectado: false): a página fica como sem o
//      Reservio (a chave nova escondida, "Vale para" com os tipos) e "O que ela faz" diz "Ligada", sem a linha da chave
//      nova, mesmo com a chave nova desligada (a rsvOn() pede ligado e conectado; rxsync-sistema DEC-384).
// Uso (precisa do Playwright): node scripts/painel_perguntas_reservio.mjs
import { abrirNavegador, servirSite } from './central_simulado.mjs';
let falhas = 0; const ok = (c, m) => { if (!c) { console.log('✗ ' + m); falhas++; } else console.log('✓ ' + m); return c; };
const N8N = 'https://rxsync-n8nwithpostgres-a30144-187-127-49-110.sslip.io/webhook/';
const SESSAO = 'a'.repeat(64);
let chamadas = []; const estado = { pre: 'SIM', reservio: '', preRsv: '', conectado: true };
const RECURSOS = ['documentos', 'fila', 'pesquisa', 'reconhecer', 'tipo_visita', 'empilhamento', 'preconsulta', 'medicos', 'relacionamento', 'assistente_dono', 'pacientes'];
// Dados inventados: uma pergunta geral, uma de um tipo, uma de um serviço oferecido e uma de um serviço sem nome.
const PERGUNTAS = [{ id: 1, texto: 'Tem convênio?', ordem: 0, obrigatoria: false, ativo: true },
  { id: 2, texto: 'Qual o motivo da consulta?', ordem: 1, obrigatoria: true, ativo: true, tipo_consulta_id: 7, tipo_nome: 'Primeira consulta', medico_nome: 'Dra. Ana' },
  { id: 3, texto: 'Prefere vídeo ou telefone?', ordem: 0, obrigatoria: false, ativo: true, reservio_servico_id: 's1' },
  { id: 4, texto: 'Já fez o exame?', ordem: 0, obrigatoria: false, ativo: true, reservio_servico_id: 's9' }];
function responder(url, h, b) {
  const caminho = url.slice(N8N.length);
  chamadas.push({ caminho, acao: b.acao, dados: b.dados || b });
  if (caminho === 'autoedicao' && b.acao === 'abrir') return { ok: true, editaveis: { nome_exibicao: 'Clínica Teste', fuso_horario: 'America/Sao_Paulo', func_preconsulta: estado.pre,
    func_reservio: estado.reservio, func_preconsulta_reservio: estado.preRsv }, somenteLeitura: { plano: 'Gestão' }, recursos: Object.fromEntries(RECURSOS.map(k => [k, true])), limite_catalogo: 500 };
  if (caminho === 'autoedicao' && b.acao === 'salvar') { if ('func_preconsulta_reservio' in (b.dados || {})) estado.preRsv = b.dados.func_preconsulta_reservio; return { ok: true, mensagem: 'Salvo!' }; }
  if (caminho === 'autoedicao' && b.acao === 'agenda_medicos_listar') return { ok: true, data: { modo_medicos: false, reservio_ativo: false, funcoes_padrao: { agendamento: true },
    medicos: [{ id: 1, nome: 'Dra. Ana', ativo: true, funcoes: {}, tipos: [{ id: 7, nome: 'Primeira consulta', ativo: true }], grade: [] }] } };
  if (caminho === 'autoedicao' && b.acao === 'agenda_preconsulta_listar') return { ok: true, data: { ok: true, perguntas: PERGUNTAS, ligado: estado.pre === 'SIM', limite_por_tipo: 10, limite_texto: 300 } };
  if (caminho === 'integracao-agenda') return !estado.conectado ? { ok: true, conectado: false } : { ok: true, conectado: true, servicos: [{ id: 's1', nome: 'Consulta online' }, { id: 's2', nome: 'Retorno' }], servicos_ia: [{ id: 's1', nome: 'Consulta online' }] };
  return { ok: true, data: [] };
}
const site = await servirSite(); const browser = await abrirNavegador();
const ctx = await browser.newContext({ viewport: { width: 1024, height: 900 } });
await ctx.addInitScript(s => { try { sessionStorage.setItem('painel_sessao', s); } catch (e) {} }, SESSAO);
await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => {
  const q = r.request();
  if (!q.url().startsWith(N8N)) return r.abort();
  if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
  let b = {}; try { b = JSON.parse(q.postData() || '{}'); } catch {}
  return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(responder(q.url(), q.headers(), b)) });
});
const erros = [];
// resp12: a resposta do status do 12 (a tela é redesenhada com ela); null quando a página não pede.
const abrir = async rota => { chamadas = []; const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => erros.push(String(e)));
  p.resp12 = p.waitForResponse(r => r.url().startsWith(N8N + 'integracao-agenda'), { timeout: 8000 }).catch(() => null);
  await p.goto(site.base + '/painel/#' + rota); await p.waitForFunction(() => !document.getElementById('app').hidden); return p; };
const consultas12 = () => chamadas.filter(c => c.caminho === 'integracao-agenda').length;
const lista = p => p.locator('#preLista');
// O valor de uma linha de "Ligadas em outras páginas" (ou null, se a linha não aparece).
const valorFuncao = async (p, titulo) => { const l = p.locator('#funcOutras .linha').filter({ has: p.locator('.t1', { hasText: new RegExp('^' + titulo + '$') }) });
  return await l.count() ? l.locator('.valor').innerText() : null; };
// Com o Reservio, espera a lista redesenhada com o status do 12 (a linha da chave nova); sem ele, não há o que esperar.
const funcoes = async () => { const p = await abrir('assistente/funcoes'); await p.locator('#funcOutras .linha').first().waitFor();
  if (estado.reservio === 'SIM' && estado.conectado) await p.locator('#funcOutras .t1', { hasText: 'também com o Reservio' }).waitFor(); else await redesenhada(p); return p; };
// Sem a linha nova para esperar: a resposta do 12 (se a página pediu) e a volta seguinte do navegador, que redesenha.
const redesenhada = async p => { if (estado.reservio === 'SIM') ok(await p.resp12, 'a página pediu o status ao workflow 12'); else await p.waitForTimeout(400);
  await p.evaluate(() => new Promise(r => setTimeout(() => requestAnimationFrame(() => r()), 50))); };
const opcoes = async p => { await p.locator('#preNovoBtn').click(); const s = p.locator('#preVale'); await s.waitFor(); const o = await s.locator('option').allInnerTexts(); await p.keyboard.press('Escape'); return o; };

// 1. Sem o Reservio.
let page = await abrir('agenda/horarios/perguntas');
await lista(page).getByText('Prefere vídeo ou telefone?').waitFor(); await page.waitForTimeout(400);
ok(consultas12() === 0, 'sem o Reservio: nenhuma consulta de status ao workflow 12');
ok(await page.locator('#fld_func_preconsulta_reservio').isHidden(), 'sem o Reservio: a chave "Também com o Reservio" fica escondida');
ok(await lista(page).locator('.linha', { hasText: 'Prefere vídeo ou telefone?' }).getByText('Só com o Reservio').count() === 1, 'sem o Reservio: a pergunta de um serviço tem a etiqueta "Só com o Reservio"');
let op = await opcoes(page);
ok(op.includes('Dra. Ana · Primeira consulta') && !op.some(t => /Reservio/.test(t)), 'sem o Reservio: "Vale para" com os tipos de consulta, sem serviço do Reservio');
await page.close();
page = await funcoes();
ok(await valorFuncao(page, 'Perguntas antes de agendar') === 'Ligada' && await valorFuncao(page, 'Perguntas antes de agendar também com o Reservio') === null && consultas12() === 0,
  'sem o Reservio: "O que ela faz" diz Ligada, sem a linha da chave nova e sem consultar o 12');
await page.close();

// 2. Com o Reservio e a chave nova ligada.
Object.assign(estado, { reservio: 'SIM', preRsv: 'SIM' });
page = await abrir('agenda/horarios/perguntas');
await lista(page).getByRole('heading', { name: /Consulta online/ }).waitFor();
ok(consultas12() >= 1, 'com o Reservio: consulta o status ao workflow 12');
ok(await page.locator('#fld_func_preconsulta_reservio').isVisible(), 'com o Reservio: a chave "Também com o Reservio" aparece');
const titulos = await lista(page).locator('h2').allInnerTexts();
ok(titulos.some(t => t.startsWith('Serviço do Reservio: Consulta online')), 'o grupo "Serviço do Reservio: Consulta online"');
ok(titulos.some(t => t.startsWith('Serviço do Reservio (não oferecido)')) && !titulos.some(t => /Serviço do Reservio.*Serviço do Reservio/.test(t)), 'o serviço sem nome: "Serviço do Reservio" uma vez só');
ok(await lista(page).locator('.linha', { hasText: 'Qual o motivo da consulta?' }).getByText('Não é feita com o Reservio').count() === 1, 'com o Reservio: a pergunta de um tipo tem "Não é feita com o Reservio"');
op = await opcoes(page);
ok(op.includes('Serviço do Reservio: Consulta online') && !op.some(t => /Retorno|Primeira consulta|Serviço do Reservio.*Serviço do Reservio/.test(t)), 'com o Reservio: "Vale para" com o serviço que a assistente oferece, o rótulo uma vez só');
await page.close();
page = await funcoes();
ok(consultas12() >= 1 && await valorFuncao(page, 'Perguntas antes de agendar') === 'Ligada' && await valorFuncao(page, 'Perguntas antes de agendar também com o Reservio') === 'Ligada',
  'com o Reservio: "O que ela faz" diz Ligada nas duas linhas');
await page.close();

// 3. Pausado: com o Reservio e a chave nova desligada.
estado.preRsv = '';
page = await funcoes();
ok(await valorFuncao(page, 'Perguntas antes de agendar') === 'Pausada com o Reservio' && await valorFuncao(page, 'Perguntas antes de agendar também com o Reservio') === 'Desligada',
  'pausado: "O que ela faz" diz "Pausada com o Reservio"');
await page.close();
page = await abrir('agenda/horarios/perguntas');
const chave = page.locator('#fld_func_preconsulta_reservio');
await page.waitForFunction(() => !document.getElementById('fld_func_preconsulta_reservio').hidden);
ok(/Desligada: com o Reservio conectado/.test(await chave.locator('.dica').innerText()), 'pausado: a chave diz que a assistente não faz as perguntas com o Reservio');
await chave.getByRole('switch').click();
await page.waitForTimeout(500);
const salvo = chamadas.filter(c => c.acao === 'salvar').pop();
ok(salvo && salvo.dados.func_preconsulta_reservio === 'SIM', 'ligar a chave nova manda func_preconsulta_reservio = SIM ao 24');
await page.close();

// 4. Desligado.
Object.assign(estado, { pre: '', preRsv: 'SIM' });
page = await funcoes();
ok(await valorFuncao(page, 'Perguntas antes de agendar') === 'Desligada', 'desligado: "O que ela faz" diz Desligada');
await page.close();

// 5. Ligado, mas não conectado: com a chave nova desligada (conectado, seria "Pausada com o Reservio").
Object.assign(estado, { pre: 'SIM', reservio: 'SIM', preRsv: '', conectado: false });
page = await abrir('agenda/horarios/perguntas');
await lista(page).getByText('Prefere vídeo ou telefone?').waitFor(); await redesenhada(page);
ok(await page.locator('#fld_func_preconsulta_reservio').isHidden(), 'ligado, não conectado: a chave "Também com o Reservio" fica escondida');
ok(await lista(page).locator('.linha', { hasText: 'Prefere vídeo ou telefone?' }).getByText('Só com o Reservio').count() === 1
  && !(await lista(page).getByText('Não é feita com o Reservio').count()), 'ligado, não conectado: as etiquetas como sem o Reservio');
op = await opcoes(page);
ok(op.includes('Dra. Ana · Primeira consulta') && !op.some(t => /Reservio/.test(t)), 'ligado, não conectado: "Vale para" com os tipos de consulta, sem serviço do Reservio');
await page.close();
page = await funcoes();
ok(await valorFuncao(page, 'Perguntas antes de agendar') === 'Ligada' && await valorFuncao(page, 'Perguntas antes de agendar também com o Reservio') === null,
  'ligado, não conectado: "O que ela faz" diz Ligada, sem a linha da chave nova');
await page.close();

ok(!erros.length, 'sem erro de JavaScript na página' + (erros.length ? ': ' + erros.join(' | ') : ''));
await browser.close(); site.fechar();
console.log(falhas ? `${falhas} falha(s).` : 'Tudo certo.');
process.exit(falhas ? 1 : 0);
