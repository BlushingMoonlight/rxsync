// Painel: testa pela tela a consulta sem lembrete (rxsync-sistema DEC-470), com o n8n SIMULADO aqui (nada sai para a
// internet; qualquer pedido a outro endereço é falha). Nomes inventados, telefones de exemplo.
//   1. Hoje, em "Precisa de você", mostra quantas consultas dos próximos 3 dias ficam sem lembrete; tocar abre a Agenda no
//      filtro "Sem lembrete", com o motivo e quem precisa lembrar; a que já confirmou não entra na conta;
//   2. sem nenhuma, nem a linha em Hoje nem o filtro aparecem;
//   4. a lista que não carregou aparece como falha, com "Tentar de novo", nunca como "nenhuma";
//   5. a clínica que nunca teve conversa vê uma frase no lugar dos números; a que só teve um período parado vê os números
//      e o "Desde o início" (rxsync-sistema DEC-482);
//   3. "Confirmaram presença" (Hoje e Resultados) usa o número do servidor e some quando nenhum lembrete saiu.
// Fotos: FOTOS=pasta node scripts/painel_sem_lembrete.mjs grava Hoje e o filtro a 390, 820 e 1024 px.
// Uso (precisa do Playwright): node scripts/painel_sem_lembrete.mjs
import fs from 'node:fs'; import path from 'node:path';
import { abrirNavegador, servirSite } from './central_simulado.mjs';
let falhas = 0; const ok = (c, m) => { if (!c) { console.log('✗ ' + m); falhas++; } else console.log('✓ ' + m); return c; };
const N8N = 'https://rxsync-n8nwithpostgres-a30144-187-127-49-110.sslip.io/webhook/';
const SESSAO = 'a'.repeat(64);
const iso = (n, h) => { const d = new Date(Date.now() + n * 86400000); d.setHours(h, 0, 0, 0); return d.toISOString(); };
const consulta = (id, nome, tel, n, h) => ({ id, nome_paciente: nome, telefone_paciente: tel, servico: 'Consulta', inicio: iso(n, h), fim: iso(n, h + 1), status: 'confirmado', visto: true,
  criado_por: 'manual', lembrete_desligado: false, externo_plataforma: null, no_externo: false });
let SEM_LEMB = [], LEMBRETES = 0, FALHA = false, NUMEROS = null;
const chamadas = [], fora = [];
function responder(url, h, b) {
  const caminho = url.slice(N8N.length);
  chamadas.push({ caminho, acao: b.acao, dados: b.dados || {} });
  if (caminho === 'autoedicao' && b.acao === 'abrir') return { ok: true, editaveis: { nome_exibicao: 'Clínica Painel A', fuso_horario: 'America/Sao_Paulo' }, somenteLeitura: { plano: 'Essencial' },
    recursos: Object.fromEntries(['documentos', 'fila', 'pesquisa', 'reconhecer', 'tipo_visita', 'empilhamento', 'preconsulta', 'medicos', 'relacionamento', 'assistente_dono', 'pacientes'].map(k => [k, false])), limite_catalogo: 500 };
  if (FALHA && b.acao === 'agenda_listar' && b.dados && b.dados.sem_lembrete) return { ok: false };
  if (caminho === 'autoedicao' && b.acao === 'agenda_listar') return { ok: true, data: b.dados && b.dados.sem_lembrete ? SEM_LEMB : b.dados && b.dados.sem_telefone ? [] : [consulta(9601, 'Gil Exemplo', '11900000999', 2, 9)] };
  if (caminho === 'autoedicao' && b.acao === 'indicadores' && NUMEROS) return { ok: true, data: NUMEROS };
  if (caminho === 'autoedicao' && b.acao === 'indicadores') return { ok: true, data: { atual: { conversas: 12, agendadas_ia: 5, agendadas_manual: 3, taxa_agendamento: 41.7, com_lembrete: LEMBRETES, presenca_confirmada: LEMBRETES ? 2 : 0, canceladas: 1 },
    anterior: { conversas: 10, agendadas_ia: 4, agendadas_manual: 3, com_lembrete: 0, presenca_confirmada: 0, canceladas: 2 }, serie: [{ dia: '2026-12-01', ia: 2, manual: 1 }], semana: [0, 2, 3, 1, 2, 4, 0], hora: Array(24).fill(0) } };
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

// 1) Hoje e o filtro "Sem lembrete"
SEM_LEMB = [consulta(9801, 'Ana Exemplo', '11900000001', 1, 9), consulta(9802, 'Carla Exemplo', '11900000002', 2, 11), { ...consulta(9803, 'Ja Confirmou', '11900000003', 2, 9), presenca_confirmada: true }]; LEMBRETES = 3;
for (const w of [1024, 820, 390]) {
  const { ctx, page, erros } = await abrir(w, '#hoje');
  await page.locator('#hojeSemLemb').waitFor();
  const t = await page.locator('#hojeSemLemb').textContent();
  ok(/2 consultas sem lembrete/.test(t) && /A equipe precisa lembrar/.test(t), `${w} px: Hoje mostra quantas consultas ficam sem lembrete (a que já confirmou não conta)`);
  await page.getByText('2 de 3').first().waitFor();
  ok(/Confirmaram presença\s*2 de 3/.test(await page.locator('#hojeNumeros').textContent()), `${w} px: "Confirmaram presença" com o número do servidor`);
  await foto(page, `hoje-sem-lembrete-${w}.png`);
  await page.locator('#hojeSemLemb').click();
  await page.locator('#agSemLembDica').waitFor();
  const lista = await page.locator('#agLista').textContent();
  ok(/Ana Exemplo/.test(lista) && /Carla Exemplo/.test(lista) && !/Ja Confirmou|Gil Exemplo/.test(lista), `${w} px: tocar abre a Agenda no filtro "Sem lembrete", só com elas`);
  await foto(page, `agenda-filtro-sem-lembrete-${w}.png`);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${w} px: sem rolar para o lado`);
  ok(!erros.length, `${w} px: sem erro de script` + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}

// 2) e 3) sem nenhuma, e nenhum lembrete no período
SEM_LEMB = []; LEMBRETES = 0;
{
  const { ctx, page, erros } = await abrir(1024, '#hoje');
  await page.locator('#hojeNumeros .indicador').first().waitFor(); await page.waitForTimeout(500);
  ok(!(await page.locator('#hojeSemLemb').count()), 'sem consulta sem lembrete, Hoje não mostra a linha');
  ok(!/Confirmaram presença/.test(await page.locator('#hojeNumeros').textContent()), 'sem lembrete no período, Hoje não mostra "Confirmaram presença"');
  await page.evaluate(() => { location.hash = 'resultados'; });
  await page.locator('#grOrigem').waitFor();
  ok(!/Confirmaram presença|Presença nas consultas com lembrete/.test(await page.locator('#resCorpo').textContent()), 'nem Resultados mostra o número e o gráfico vazios');
  await page.evaluate(() => { location.hash = 'agenda'; });
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Lista', exact: true }).first().click(); await page.locator('#agChips button').first().waitFor();
  ok(!/Sem lembrete/.test(await page.locator('#agChips').textContent()), 'e a Agenda não mostra o filtro "Sem lembrete"');
  ok(!erros.length, 'sem erro de script (nenhuma sem lembrete)' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}

// 4) a lista não carregou: falha em Hoje e no filtro, nunca "nenhuma"
SEM_LEMB = [consulta(9801, 'Ana Exemplo', '11900000001', 1, 9)]; FALHA = true;
for (const w of [390, 1024]) {
  FALHA = true;
  const { ctx, page, erros } = await abrir(w, '#hoje');
  await page.locator('#hojeAtencao').getByText('Não deu para carregar').waitFor();
  ok(!/Nada pendente agora/.test(await page.locator('#hojeAtencao').textContent()), `${w} px: sem a lista, Hoje diz que não carregou, e não "Nada pendente agora"`);
  await page.evaluate(() => { location.hash = 'agenda'; });
  if (w < 768) { await page.locator('#calVisao').selectOption('lista'); await page.locator('#agFiltroBtn').click(); }
  else await page.getByRole('button', { name: 'Lista', exact: true }).first().click();
  await page.getByRole('button', { name: 'Sem lembrete', exact: true }).click();
  await page.locator('#agLista').getByText('As consultas sem lembrete não carregaram agora.').waitFor();
  ok(!/Nenhuma consulta dos próximos 3 dias/.test(await page.locator('#agLista').textContent()) && !/Sem lembrete \(0\)/.test(await page.locator('body').textContent()), `${w} px: o filtro diz que falhou, sem "nenhuma" nem "(0)"`);
  await foto(page, `agenda-sem-lembrete-falha-${w}.png`);
  FALHA = false;
  await page.locator('#agLista').getByRole('button', { name: 'Tentar de novo' }).click();
  await page.locator('#agLista').getByText('Ana Exemplo').waitFor();
  ok(true, `${w} px: "Tentar de novo" traz a lista`);
  ok(!erros.length, `${w} px: sem erro de script (falha)` + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}

ok(!fora.length, 'nenhum pedido a outro endereço' + (fora.length ? ': ' + fora.join(', ') : ''));
// 5) sem nenhuma conversa ainda, e o período parado de quem já tem história
{
  const zero = { conversas: 0, agendadas_ia: 0, agendadas_manual: 0, com_lembrete: 0, presenca_confirmada: 0, canceladas: 0, chegaram: 0, faltaram: 0 }, FRASE = 'Os números aparecem depois das primeiras conversas.';
  const base = { atual: zero, anterior: zero, serie: [{ dia: '2026-12-01', ia: 0, manual: 0 }], semana: [0, 0, 0, 0, 0, 0, 0], hora: Array(24).fill(0) };
  for (const [nome, dados, frase] of [
    ['a clínica nova', { ...base, totais: { ia: 0, manual: 0, presenca: 0, vagas: 0 }, uso: { mes: 0, total: 0, franquia: 5000 } }, true],
    ['o período parado', { ...base, totais: { ia: 42, manual: 7, presenca: 20, vagas: 0, desde: '2026-10-01' }, uso: { mes: 0, total: 900, franquia: 5000 } }, false]]) {
    NUMEROS = dados;
    const { ctx, page, erros } = await abrir(390, '#hoje');
    await page.locator(frase ? '#hojeNumeros .cartao p, #hojeNumeros .vazio' : '#hojeNumeros .indicador').first().waitFor();
    ok((await page.locator('#hojeNumeros').textContent()).includes(FRASE) === frase, `Hoje, ${nome}: ${frase ? 'a frase no lugar dos números' : 'os números'}`);
    await page.evaluate(() => { location.hash = 'resultados'; });
    await page.waitForFunction(f => { const t = document.getElementById('resCorpo'); return t && (t.textContent.includes(f) || t.textContent.includes('Desde o início')); }, FRASE);
    const t = await page.locator('#resCorpo').textContent();
    ok(t.includes(FRASE) === frase && t.includes('42 consultas marcadas pela assistente') === !frase, `Resultados, ${nome}: ${frase ? 'a frase no lugar dos gráficos' : 'o "Desde o início" continua na tela'}`);
    ok(!erros.length, `${nome}: sem erro de script` + (erros.length ? ': ' + erros.join(' | ') : ''));
    await ctx.close();
  }
  NUMEROS = null;
}
await browser.close(); site.fechar();
console.log(falhas ? `${falhas} falha(s).` : 'Tudo certo: Hoje e a Agenda mostram quem fica sem lembrete, e o número conta só o que saiu.');
process.exit(falhas ? 1 : 0);
