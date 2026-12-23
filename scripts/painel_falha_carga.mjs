// Painel (painel/, rxsync-sistema DEC-480): a falha de carga nunca aparece como "está tudo em dia", e a tela não salva o que
// não leu. Com o n8n SIMULADO aqui (nada sai para a internet) e a clínica inventada do painel_prints.mjs:
//   1. Horários de atendimento: sem a grade, "Não deu para carregar" e nenhum "Salvar horários"; "Tentar de novo" traz a
//      grade; a semana vazia só vai com a janela confirmada (confirmar_vazia); no celular, o botão não passa da tela nem
//      fica embaixo do balão;
//   2. Hoje: a falha dos pedidos ou das consultas não vira "Nada pendente agora" nem "Nenhuma consulta hoje";
//   3. Agenda: a falha aparece na caixa à vista, no "Dia" do celular, na Lista e na Semana do iPad.
// Uso (precisa do Playwright): node scripts/painel_falha_carga.mjs [pasta das fotos]
import fs from 'node:fs';
import { abrirNavegador, servirSite } from './central_simulado.mjs';
import { responder, mascarar, AGORA, N8N } from './painel_prints.mjs';
const FOTOS = process.argv[2]; if (FOTOS) fs.mkdirSync(FOTOS, { recursive: true });
let falhas = 0; const ok = (c, m) => { if (!c) falhas++; console.log((c ? '✓ ' : '✗ ') + m); return c; };
const site = await servirSite(), browser = await abrirNavegador(), erros = [];
const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
// falham: as ações que respondem { ok: false } (o servidor com problema); mude a lista para "voltar".
async function abrir(falham, largura = 390, altura = 844) {
  const ctx = await browser.newContext({ viewport: { width: largura, height: altura }, reducedMotion: 'reduce', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
  const est = { falham, salvos: [] };
  await ctx.clock.setFixedTime(AGORA);
  await ctx.addInitScript(() => { try { sessionStorage.setItem('painel_sessao', 'e'.repeat(64)); localStorage.setItem('painel_instalar_depois', String(Date.now())); } catch (e) { /* nada */ } });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => {
    const q = r.request(); if (!q.url().startsWith(N8N)) return r.abort();
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
    let b = {}; try { b = JSON.parse(q.postData() || '{}'); } catch { /* corpo vazio */ }
    let x = est.falham.includes(b.acao) ? { ok: false } : responder(q.url().slice(N8N.length), b);
    if (b.acao === 'agenda_grade_salvar') { est.salvos.push(b.dados); x = { ok: true, data: { ok: true } }; }
    return r.fulfill({ status: 200, contentType: 'application/json', headers: H, body: JSON.stringify(x) });
  });
  const p = await ctx.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', e => erros.push(String(e)));
  await p.goto(site.base + '/painel/#hoje'); await p.locator('#app').waitFor({ state: 'visible' });
  await p.locator('#hojeAtencao .esq').first().waitFor({ state: 'detached' });
  const ir = async rota => { await p.evaluate(r => { location.hash = r; }, rota); await p.locator(`[data-tela="${rota}"]`).waitFor(); };
  const foto = async nome => { if (!FOTOS) return; await p.evaluate(mascarar); await p.screenshot({ path: `${FOTOS}/${largura}_${nome}.png` }); };
  return { p, est, ir, foto, fechar: () => ctx.close() };
}

// 1. Horários de atendimento
let t = await abrir(['agenda_grade_listar']);
await t.ir('agenda/horarios/grade');
await t.p.getByText('Os horários não carregaram agora.').waitFor();
ok(!(await t.p.locator('#gradeSalvar').isVisible()), 'sem ler a grade, não há "Salvar horários"');
ok(!/Sem atendimento/.test(await t.p.locator('#gradeBox').innerText()), 'sem ler a grade, a semana não aparece vazia');
await t.foto('horarios-falha');
t.est.falham = [];
await t.p.locator('#gradeBox').getByRole('button', { name: 'Tentar de novo' }).click();
await t.p.locator('#gradeSalvar').waitFor({ state: 'visible' });
ok(await t.p.locator('#gradeBox .faixa-hora').count() === 10, '"Tentar de novo" traz a grade guardada');
await t.foto('horarios');
const caixa = await t.p.evaluate(() => { const b = document.getElementById('gradeSalvar').getBoundingClientRect(), q = document.querySelector('.balao-ia').getBoundingClientRect(); return { esq: b.left, dir: b.right, balao: q.left }; });
ok(caixa.esq === 16 && caixa.dir < caixa.balao && caixa.dir > 280, `no celular, "Salvar horários" cabe na tela, ao lado do balão (${Math.round(caixa.esq)} a ${Math.round(caixa.dir)}, o balão em ${Math.round(caixa.balao)})`);
while (await t.p.locator('#gradeBox .faixa-hora button').count()) await t.p.locator('#gradeBox .faixa-hora button').first().click();
await t.p.locator('#gradeSalvar').click(); await t.p.locator('#confJanela').waitFor();
await t.foto('horarios-vazios');
await t.p.locator('#confJanela').getByRole('button', { name: 'Cancelar' }).click();
ok(!t.est.salvos.length, 'a semana vazia pede confirmação, e "Cancelar" não manda nada');
await t.p.locator('#gradeSalvar').click(); await t.p.locator('#confOk').click(); await t.p.getByText('Horários salvos.').waitFor();
ok(JSON.stringify(t.est.salvos) === '[{"grade":[],"confirmar_vazia":true}]', 'confirmada, vai com o confirmar_vazia');
await t.p.locator('#gradeBox .faixa-hora').first().waitFor();
await t.p.locator('#gradeSalvar').click(); await t.p.waitForFunction(() => !document.getElementById('gradeSalvar').disabled);
ok(t.est.salvos.length === 2 && t.est.salvos[1].grade.length === 10 && !('confirmar_vazia' in t.est.salvos[1]), 'com horários, salva direto, sem a janela');
await t.fechar();

// 2. Hoje
t = await abrir(['agenda_chamados', 'agenda_listar']);
await t.p.locator('#hojeLinha').getByText('Não deu para carregar').waitFor();
let txt = await t.p.locator('#hojeCorpo').innerText();
ok(!/Nada pendente agora|Nenhuma consulta hoje/.test(txt), 'Hoje: a falha não vira "Nada pendente agora" nem "Nenhuma consulta hoje"');
await t.foto('hoje-falha');
t.est.falham = [];
await t.p.locator('#hojeAtencao').getByRole('button', { name: 'Tentar de novo' }).click();
await t.p.locator('#hojeAtencao').getByText('Marta S.').first().waitFor(); await t.p.locator('#hojeLinha .linha').first().waitFor();
ok(!(await t.p.locator('#hojeCorpo').getByText('Não deu para carregar').count()), 'Hoje: "Tentar de novo" traz os pedidos e as consultas');
await t.fechar();
t = await abrir(['agenda_chamados']);
ok(await t.p.locator('#hojeAtencao').getByText('Uma parte não carregou').count() === 1 && await t.p.locator('#hojeAtencao').getByText('consultas novas para ver').count() === 1, 'Hoje: com uma parte, mostra o que veio e diz que falta');
await t.fechar();

// 3. Agenda
t = await abrir(['agenda_listar']);
await t.ir('agenda');
await t.p.locator('#agLista').getByText('As consultas do dia não carregaram agora.').waitFor();
ok(await t.p.locator('#agLista').isVisible() && !(await t.p.locator('#agLista .esq').count()), 'Agenda no celular: a falha aparece no lugar do carregando');
await t.foto('agenda-falha');
await t.p.locator('#calVisao').selectOption('lista');
await t.p.locator('#agLista').getByText('A agenda não carregou agora.').waitFor(); ok(true, 'Agenda, Lista: a falha aparece');
t.est.falham = [];
await t.p.locator('#agLista').getByRole('button', { name: 'Tentar de novo' }).click(); await t.p.locator('#agLista .linha').first().waitFor();
ok(true, 'Agenda, Lista: "Tentar de novo" traz as consultas');
await t.fechar();
t = await abrir(['agenda_listar'], 820, 1180);
await t.ir('agenda');
await t.p.locator('#calBox').getByText('O calendário não carregou agora.').waitFor(); await t.foto('agenda-falha');
t.est.falham = [];
await t.p.locator('#calBox').getByRole('button', { name: 'Tentar de novo' }).click(); await t.p.locator('#calBox .cal-ev').first().waitFor();
ok(true, 'Agenda no iPad: a falha e o "Tentar de novo" na semana');
await t.fechar();

ok(!erros.length, 'nenhum erro de script' + (erros.length ? ': ' + erros.join(' | ') : ''));
await browser.close(); site.fechar();
console.log(falhas ? `${falhas} falha(s).` : 'Tudo certo.'); process.exit(falhas ? 1 : 0);
