// Painel: testa pela tela a consulta sem telefone (rxsync-sistema DEC-329), com o n8n SIMULADO aqui (nada sai para a
// internet; qualquer pedido a outro endereço é falha). Nomes inventados, sem telefone de ninguém.
//   1. a planilha CSV aceita a linha sem telefone (a coluna do telefone deixa de ser obrigatória): a linha vai ao 24 com
//      o telefone vazio, o telefone sem DDD continua fora, e a prévia diz quantas entram sem telefone, que não recebem
//      lembrete e onde completar (o filtro "Sem telefone" da Agenda);
//   2. a planilha sem a coluna do telefone também vai à prévia;
//   3. Hoje, em "Precisa de você", mostra quantas consultas futuras estão sem telefone; tocar abre a Agenda no filtro
//      "Sem telefone", com a dica de como completar; a consulta com telefone que o servidor mandasse não entra na conta;
//   4. sem nenhuma consulta sem telefone, nem a linha em Hoje nem o filtro aparecem;
//   5. no limite da lista (2.000), Hoje mostra "2.000 ou mais".
// Fotos: FOTOS=pasta node scripts/painel_sem_telefone.mjs grava o aviso de Hoje, o filtro e a prévia a 390, 820 e 1024 px.
// Uso (precisa do Playwright): node scripts/painel_sem_telefone.mjs
import fs from 'node:fs'; import path from 'node:path';
import { abrirNavegador, servirSite } from './central_simulado.mjs';
let falhas = 0; const ok = (c, m) => { if (!c) { console.log('✗ ' + m); falhas++; } else console.log('✓ ' + m); return c; };
const N8N = 'https://rxsync-n8nwithpostgres-a30144-187-127-49-110.sslip.io/webhook/';
const SESSAO = 'a'.repeat(64);
const p2 = n => String(n).padStart(2, '0');
const dia = n => { const d = new Date(Date.now() + n * 86400000); return p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear(); };
const iso = (n, h) => { const d = new Date(Date.now() + n * 86400000); d.setHours(h, 0, 0, 0); return d.toISOString(); };
const CSV = `Data;Hora;Paciente;Telefone;Serviço\n${dia(5)};09:00;Ana Exemplo;;Consulta\n${dia(5)};10:00;Bruno Exemplo;1234;Consulta\n${dia(6)};11:00;Carla Exemplo;;Retorno\n`;
const CSV_SEM_COLUNA = `Data;Hora;Paciente\n${dia(5)};09:00;Dani Exemplo\n${dia(6)};10:00;Eva Exemplo\n`;
const consulta = (id, nome, tel, n, h) => ({ id, nome_paciente: nome, telefone_paciente: tel, servico: 'Consulta', inicio: iso(n, h), fim: iso(n, h + 1), status: 'confirmado', visto: true,
  criado_por: 'manual', lembrete_desligado: true, externo_plataforma: null, no_externo: false });
let SEM_TEL = [];
const chamadas = [], fora = [];
function responder(url, h, b) {
  const caminho = url.slice(N8N.length);
  chamadas.push({ caminho, acao: b.acao, dados: b.dados || {} });
  if (caminho === 'autoedicao' && b.acao === 'abrir') return { ok: true, editaveis: { nome_exibicao: 'Clínica Painel A', fuso_horario: 'America/Sao_Paulo' }, somenteLeitura: { plano: 'Essencial' },
    recursos: Object.fromEntries(['documentos', 'fila', 'pesquisa', 'reconhecer', 'tipo_visita', 'empilhamento', 'preconsulta', 'medicos', 'relacionamento', 'assistente_dono', 'pacientes'].map(k => [k, false])), limite_catalogo: 500 };
  if (caminho === 'autoedicao' && b.acao === 'agenda_listar') return { ok: true, data: b.dados && b.dados.sem_telefone ? SEM_TEL : [consulta(9601, 'Gil Exemplo', '11900000999', 2, 9)] };
  if (caminho === 'autoedicao' && b.acao === 'agenda_importar') {
    const ls = b.dados.linhas || [], sem = ls.filter(l => !l.telefone).length;
    return { ok: true, data: { ok: true, novas: ls.length, existentes: 0, repetidas: 0, conflitos: 0, erros: 0, canceladas: 0, futuras: ls.length, sem_telefone: sem,
      pacientes_lembrete: ls.length - sem, lista_erros: [], lembretes_clinica: true, importacao_id: b.dados.gravar ? 9 : null } };
  }
  if (caminho === 'integracao-agenda') return { ok: true, conectado: false };
  return { ok: true, data: [] };
}
const site = await servirSite(); const browser = await abrirNavegador();
async function abrir(largura, hash) {
  const ctx = await browser.newContext({ viewport: { width: largura, height: 900 }, deviceScaleFactor: 1 });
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
  await page.goto(site.base + '/painel/' + hash);
  return { ctx, page, erros };
}
const foto = async (page, nome) => { if (!process.env.FOTOS) return; fs.mkdirSync(process.env.FOTOS, { recursive: true }); await page.screenshot({ path: path.join(process.env.FOTOS, nome), fullPage: true }); };
const importacoes = () => chamadas.filter(c => c.acao === 'agenda_importar');

// 1) a planilha com a linha sem telefone
for (const w of [1024, 820, 390]) {
  const { ctx, page, erros } = await abrir(w, '#agenda/horarios/integracao/importar');
  await page.locator('#aiTela input[type=file]').waitFor({ state: 'attached' });
  const antes = importacoes().length;
  await page.setInputFiles('#aiTela input[type=file]', { name: 'agenda.csv', mimeType: 'text/csv', buffer: Buffer.from(CSV, 'utf8') });
  await page.getByRole('button', { name: 'Ver a prévia' }).waitFor();
  if (w === 1024) ok(/^Telefone$/.test((await page.locator('label[for=aiCol_telefone]').textContent()).trim().replace(/\s*Escolha.*|\s*Não usar.*/s, '')), 'a coluna do telefone deixa de ser obrigatória (sem o *)');
  await page.getByRole('button', { name: 'Ver a prévia' }).click();
  await page.getByRole('button', { name: /^Importar \d+ consultas?$/ }).waitFor();
  const ls = (importacoes()[antes] || { dados: { linhas: [] } }).dados.linhas;
  if (w === 1024) {
    ok(ls.length === 2 && ls.every(l => l.telefone === '') && ls.map(l => l.nome).join() === 'Ana Exemplo,Carla Exemplo', 'as linhas sem telefone vão ao 24 com o telefone vazio; a de telefone sem DDD fica fora');
    const tx = await page.locator('#aiTela').textContent();
    ok(/sem telefone\s*2/.test(tx), 'a prévia mostra quantas entram sem telefone');
    ok(/2 consultas entram sem telefone: não recebem lembrete até alguém pôr o telefone/.test(tx) && /no filtro "Sem telefone"/.test(tx) && /na planilha antes de importar/.test(tx), 'a prévia diz que não recebem lembrete e onde completar');
    ok(/telefone sem DDD/.test(tx) || /com erro\s*1/.test(tx), 'o telefone sem DDD continua com erro');
  }
  await foto(page, `previa-planilha-${w}.png`);
  if (w === 390) ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '390 px: a prévia sem rolar para o lado');
  ok(!erros.length, `${w} px: sem erro de script (planilha)` + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}

// 2) a planilha sem a coluna do telefone
{
  const { ctx, page, erros } = await abrir(820, '#agenda/horarios/integracao/importar');
  await page.locator('#aiTela input[type=file]').waitFor({ state: 'attached' });
  const antes = importacoes().length;
  await page.setInputFiles('#aiTela input[type=file]', { name: 'agenda.csv', mimeType: 'text/csv', buffer: Buffer.from(CSV_SEM_COLUNA, 'utf8') });
  await page.getByRole('button', { name: 'Ver a prévia' }).click();
  await page.getByRole('button', { name: /^Importar \d+ consultas?$/ }).waitFor();
  const ls = (importacoes()[antes] || { dados: { linhas: [] } }).dados.linhas;
  ok(ls.length === 2 && ls.every(l => l.telefone === ''), 'sem a coluna do telefone, a planilha vai à prévia e as consultas entram sem telefone');
  ok(!erros.length, 'sem erro de script (sem a coluna)' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}

// 3) Hoje e o filtro "Sem telefone"
SEM_TEL = [consulta(9701, 'Ana Exemplo', '', 5, 9), consulta(9702, 'Carla Exemplo', '', 6, 11), consulta(9703, 'Com Telefone', '11900000998', 7, 9)];
for (const w of [1024, 820, 390]) {
  const { ctx, page, erros } = await abrir(w, '#hoje');
  await page.locator('#hojeSemTel').waitFor();
  const t = await page.locator('#hojeSemTel').textContent();
  ok(/2 consultas sem telefone/.test(t) && /Sem lembrete enquanto estiver sem telefone/.test(t), `${w} px: Hoje mostra quantas consultas futuras estão sem telefone (a com telefone não conta)`);
  await foto(page, `hoje-sem-telefone-${w}.png`);
  await page.locator('#hojeSemTel').click();
  await page.locator('#agSemTelDica').waitFor();
  const lista = await page.locator('#agLista').textContent();
  ok(/Ana Exemplo/.test(lista) && /Carla Exemplo/.test(lista) && !/Com Telefone|Gil Exemplo/.test(lista), `${w} px: tocar abre a Agenda no filtro "Sem telefone", só com as sem telefone`);
  ok(/toque em "Remarcar", depois em "Outro dia ou hora à mão", e ponha o telefone/.test(await page.locator('#agSemTelDica').textContent()), `${w} px: a dica diz como completar`);
  await foto(page, `agenda-filtro-sem-telefone-${w}.png`);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${w} px: sem rolar para o lado`);
  ok(!erros.length, `${w} px: sem erro de script (Hoje e Agenda)` + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}

// 4) sem nenhuma consulta sem telefone
SEM_TEL = [];
{
  const { ctx, page, erros } = await abrir(1024, '#hoje');
  await page.locator('#hojeAtencao').waitFor(); await page.waitForTimeout(500);
  ok(!(await page.locator('#hojeSemTel').count()), 'sem consulta sem telefone, Hoje não mostra a linha');
  await page.evaluate(() => { location.hash = 'agenda'; });
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Lista', exact: true }).first().click(); await page.locator('#agChips button').first().waitFor();
  ok(!/Sem telefone/.test(await page.locator('#agChips').textContent()), 'e a Agenda não mostra o filtro "Sem telefone"');
  ok(!erros.length, 'sem erro de script (nenhuma sem telefone)' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}

// 5) o limite da lista (2.000): Hoje diz "2.000 ou mais", nunca um número que pareça o total
SEM_TEL = Array.from({ length: 2000 }, (_, i) => consulta(20000 + i, 'Paciente Exemplo ' + i, '', 3 + (i % 20), 8 + (i % 10)));
{
  const { ctx, page, erros } = await abrir(390, '#hoje');
  await page.locator('#hojeSemTel').waitFor();
  ok(/2\.000 ou mais consultas sem telefone/.test(await page.locator('#hojeSemTel').textContent()), 'no limite de 2.000, Hoje mostra "2.000 ou mais"');
  ok(!erros.length, 'sem erro de script (2.000 sem telefone)' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}

ok(!fora.length, 'nenhum pedido a outro endereço' + (fora.length ? ': ' + fora.join(', ') : ''));
await browser.close(); site.fechar();
console.log(falhas ? `${falhas} falha(s).` : 'Tudo certo: a planilha aceita a consulta sem telefone, e Hoje e a Agenda mostram onde completar.');
process.exit(falhas ? 1 : 0);
