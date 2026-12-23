// Central RXSync: Leads como CRM, Clientes só com quem paga e a previsão do Financeiro (rxsync-sistema DEC-458 a DEC-460),
// com a chave tela_leads_crm ligada e o servidor SIMULADO (scripts/central_simulado.mjs: nada sai para a internet, dados inventados).
// Confere: 1) cada tela em 390, 820 e 1024 px, clara e escura, com as medidas do central_telas.mjs (nada espremido, cortado ou
// pequeno, contraste); 2) a lista vazia, carregando e com erro; 3) o balão do assistente fora do último botão da tela;
// 4) cada ação, com o que chega ao servidor; 5) com a chave desligada, as telas de antes.
// Uso (precisa do Playwright; NAVEGADOR=webkit roda no motor do Safari): node scripts/central_crm.mjs [pasta das fotos]
import fs from 'node:fs';
import { abrirNavegador, servirSite, entrar, medir, errosDaPagina, CHAVES_LIGADAS, CRM, N8N } from './central_simulado.mjs';
const OUT = process.argv[2]; if (OUT) fs.mkdirSync(OUT, { recursive: true });
let falhas = 0; const ok = (c, m) => { if (!c) { console.log('✗ ' + m); falhas++; } return c; };
const LIGADA = () => ({ ...CHAVES_LIGADAS(), tela_leads_crm: 'SIM' });
const SERRA = 'Odonto Serra Azul', RIO = 'Psicologia Rio Manso';
const TELAS = [['leads', 'Leads', 'para-fazer'], ['leads/funil', 'Leads', 'funil'], ['leads/funil/conversa', 'Em conversa', 'etapa'], ['leads/perdidos', 'Leads', 'perdidos'], ['leads/LEAD-000007', RIO, 'pessoa'], ['leads/LEAD-000030', 'Odonto Lago Sereno', 'pessoa-perdida'],
  ['clientes/CLI-001/acompanhamento', SERRA, 'ficha-do-lead'], ['clientes/CLI-002/acompanhamento', 'Clínica Monte Claro', 'ficha-do-cliente'], ['clientes', 'Clientes', 'clientes'], ['financeiro', 'Financeiro', 'financeiro'], ['financeiro/conta', 'A conta', 'a-conta'],
  ['financeiro/hoje', 'Entra por mês hoje', 'entra-hoje'], ['hoje', 'Hoje', 'hoje']];
const FOLHAS = [['leads/LEAD-000007', RIO, 'Mudar', 'folha-proxima-acao'], ['leads/LEAD-000007', RIO, 'Marcar como perdido', 'folha-perdido'], ['leads/LEAD-000007', RIO, 'Mudar a etapa', 'folha-etapa'], ['clientes/CLI-001/acompanhamento', SERRA, 'Ações', 'folha-acoes']];
const VAZIO = { crm_leads: d => ({ ok: true, dados: { contagem: { fazer: 0, funil: 0, perdidos: 0 }, etapas: [], leads: [], motivos: [], total: 0, maria: {}, mais: false }, d }), clientes: { ok: true, dados: { clientes: [] } },
  receita: { ok: true, dados: { hoje: { valor: 0, pagando: 0, clientes: [] }, leads: { clinicas: 0, valor: 0, provavel: 0, etapas: [] }, mes: [], fora: [] } },
  dinheiro: { ok: true, dados: { asaas_ambiente: 'producao', aviso_atraso: [], cancelamentos: [], receita_12_meses: [] } } };
const RUIM = { ok: false, mensagem: 'Sem conexão com a Central. Confira a internet e tente de novo.' };
const site = await servirSite(), browser = await abrirNavegador(); let fotos = 0;

async function abrirPagina(w, h, tema, respostas = {}, chaves = LIGADA()) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: OUT ? 2 : 1, hasTouch: true, ...(w < 768 && process.env.NAVEGADOR !== 'webkit' ? { isMobile: true } : {}) });
  const page = await ctx.newPage(), erros = [], chamadas = []; page.setDefaultTimeout(8000);
  const conferir = errosDaPagina(page, erros, N8N); page.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  if (tema === 'escuro') await page.addInitScript(() => localStorage.setItem('central_aparencia', 'escuro'));
  await entrar(page, site.base, chaves, chamadas, respostas);
  return { ctx, page, chamadas, conferir };
}
async function ir(page, rota, titulo) {
  await page.keyboard.press('Escape');
  await page.evaluate(r => { if (location.hash === '#' + r) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = r; }, rota);
  await page.waitForFunction(t => (!t || document.title.startsWith(t)) && !document.querySelector('#conteudo .esq') && document.querySelector('#conteudo h1'), titulo || '').catch(() => {});
  await page.waitForTimeout(150);
}
async function foto(page, nome, w, h, inteira) {
  if (!OUT) return;
  const alto = inteira ? Math.max(h, await page.evaluate(() => document.documentElement.scrollHeight)) : h;
  if (alto !== h) { await page.setViewportSize({ width: w, height: alto }); await page.waitForTimeout(120); }
  await page.screenshot({ path: `${OUT}/${nome}.png` }); fotos++;
  if (alto !== h) await page.setViewportSize({ width: w, height: h });
}
async function conferirMedidas(page, onde) {
  const m = await page.evaluate(medir);
  // Cortado: um botão, uma etiqueta ou um valor que passa da borda do cartão ou da janela, ou um rótulo de botão em duas linhas.
  const cortados = await page.evaluate(() => [...document.querySelectorAll('#conteudo .btn, #conteudo .etq, #conteudo .visoes button, #conteudo .abas button, #conteudo td.num, #conteudo .soma, #conteudo .etapa .v, #camada .btn, #camada label')].filter(e => {
    const r = e.getBoundingClientRect(); if (!r.width) return false; const linhas = e.matches('.btn, .visoes button, .soma') && r.height > 60;
    const pai = (e.closest('.cartao, .janela') || document.documentElement).getBoundingClientRect(); return r.right > Math.min(pai.right, innerWidth) + 0.5 || r.left < Math.max(pai.left, 0) - 0.5 || e.scrollWidth > e.clientWidth + 1 || linhas; }).map(e => e.textContent.trim().slice(0, 40)));
  // Vazio: um cartão sem nada além do título.
  const vazios = await page.evaluate(() => [...document.querySelectorAll('#conteudo .cartao')].filter(e => { const t = e.querySelector(':scope > .cab'); return e.getBoundingClientRect().height && e.textContent.trim() === (t ? t.textContent.trim() : ''); }).map(e => e.textContent.trim() || '(sem título)'));
  ok(!m.espremidos.length, `${onde}: texto espremido ${JSON.stringify(m.espremidos)}`); ok(!m.lixo.length, `${onde}: texto quebrado ${m.lixo}`); ok(!m.rolagem, `${onde}: rolagem para o lado`); ok(!m.grandes.length, `${onde}: ícone grande`);
  ok(!m.pequenos.length, `${onde}: alvo pequeno ${JSON.stringify(m.pequenos)}`); ok(!m.baixos.length, `${onde}: contraste baixo ${JSON.stringify(m.baixos)}`); ok(!cortados.length, `${onde}: cortado ${JSON.stringify(cortados)}`); ok(!vazios.length, `${onde}: cartão vazio ${JSON.stringify(vazios)}`);
}
// O balão do assistente não cobre nenhum botão com a tela rolada até o fim (pente fino, item 16b).
async function conferirBalao(page, onde) {
  const coberto = await page.evaluate(() => { scrollTo(0, document.documentElement.scrollHeight); const b = document.querySelector('.balao-ia'); if (!b) return ['sem balão']; const r = b.getBoundingClientRect();
    const fim = [...document.querySelectorAll('#conteudo button, #conteudo a[href]')].filter(e => e.getBoundingClientRect().height).pop(); if (!fim) return []; const q = fim.getBoundingClientRect(); scrollTo(0, 0);
    return q.right > r.left && q.left < r.right && q.bottom > r.top && q.top < r.bottom ? [fim.textContent.trim()] : []; });
  ok(!coberto.length, `${onde}: o balão cobre ${coberto}`);
}

// a 1280 px, os blocos da pessoa enchem a linha: nenhum vão ao lado do último
{
  const { ctx, page } = await abrirPagina(1280, 800, 'claro');
  for (const [rota, titulo, nome] of [['leads/LEAD-000007', RIO, 'pessoa'], ['clientes/CLI-001/acompanhamento', SERRA, 'ficha-do-lead']]) {
    await ir(page, rota, titulo); await page.locator('.crm-blocos').waitFor(); await conferirMedidas(page, `1280 ${nome}`); await foto(page, `1280-claro-${nome}`, 1280, 800, true);
    ok(await page.evaluate(() => { const g = document.querySelector('.crm-blocos'), a = g.getBoundingClientRect(), z = g.lastElementChild.getBoundingClientRect(); return Math.abs(a.right - z.right) < 2; }), `1280 ${nome}: um vão ao lado do último bloco`);
  }
  await ctx.close();
}

// 1, 2 e 3: as telas, as folhas e os estados
for (const [w, h] of [[390, 844], [820, 1180], [1024, 768]]) for (const tema of ['claro', 'escuro']) {
  const { ctx, page, conferir } = await abrirPagina(w, h, tema), pre = `${w}-${tema}`;
  for (const [rota, titulo, nome] of TELAS) { await ir(page, rota, titulo); ok((await page.title()).startsWith(titulo), `${pre} ${nome}: abriu "${await page.title()}"`); await conferirMedidas(page, `${pre} ${nome}`); await conferirBalao(page, `${pre} ${nome}`); await foto(page, `${pre}-${nome}`, w, h, true); }
  for (const [rota, titulo, botao, nome] of FOLHAS) { await ir(page, rota, titulo); await page.locator('#conteudo').getByRole('button', { name: botao, exact: true }).first().click(); await page.waitForSelector('#camada .janela'); await page.waitForTimeout(150); await conferirMedidas(page, `${pre} ${nome}`); await foto(page, `${pre}-${nome}`, w, h); }
  // os endereços do menu: a ficha do lead marca Leads
  await ir(page, 'clientes/CLI-001/acompanhamento', SERRA);
  ok(await page.locator('.barra, .trilho, .lateral').locator('[aria-current=page]:visible').first().innerText().then(t => /Leads/.test(t)), `${pre}: a ficha do lead marca Leads no menu`);
  const e1 = await conferir(); ok(!e1.length, `${pre}: erro no console ${e1.join(' | ')}`); await ctx.close();
  if (tema === 'escuro') continue;
  const v = await abrirPagina(w, h, tema, { ...VAZIO });
  for (const [rota, titulo, nome] of TELAS.filter(t => ['para-fazer', 'funil', 'etapa', 'perdidos', 'clientes', 'financeiro', 'entra-hoje'].includes(t[2]))) { await ir(v.page, rota, titulo); await conferirMedidas(v.page, `${pre} ${nome} vazio`); await foto(v.page, `${pre}-${nome}-vazio`, w, h, true); }
  await v.ctx.close();
  const respostas = {}, x = await abrirPagina(w, h, tema, respostas); Object.assign(respostas, { crm_leads: RUIM, crm_lead: RUIM, receita: RUIM });
  for (const [rota, titulo, nome] of [['leads', 'Leads', 'para-fazer'], ['clientes/CLI-001/acompanhamento', SERRA, 'ficha-do-lead'], ['financeiro', 'Financeiro', 'financeiro']]) { await ir(x.page, rota, titulo); ok(await x.page.getByRole('button', { name: 'Tentar de novo' }).count() === 1, `${pre} ${nome} com erro: "Tentar de novo"`); await conferirMedidas(x.page, `${pre} ${nome} com erro`); await foto(x.page, `${pre}-${nome}-erro`, w, h, true); }
  await x.ctx.close();
}
// carregando: o esqueleto enquanto o servidor não responde
{
  const { ctx, page } = await abrirPagina(390, 844, 'claro'); await page.route(N8N, async r => { if (/crm_leads/.test(r.request().postData() || '')) await new Promise(f => setTimeout(f, 900)); await r.fallback(); });
  await page.evaluate(() => { location.hash = 'leads/funil'; }); await page.waitForTimeout(250);
  ok(await page.locator('#conteudo [aria-busy=true]').count() === 1, 'carregando: o esqueleto aparece'); await foto(page, '390-claro-funil-carregando', 390, 844);
  await page.waitForSelector('.etapa'); await ctx.close();
}

// 4: as ações, com o que chega ao servidor
{
  const respostas = {}, { ctx, page, chamadas, conferir } = await abrirPagina(390, 844, 'claro', respostas);
  const b = (nome, onde = '#conteudo') => page.locator(onde).getByRole('button', { name: nome, exact: true }).first(), J = '#camada .janela', texto = () => page.locator('#conteudo').innerText();
  const ultima = async acao => { for (let i = 0; i < 60; i++) { const x = chamadas.filter(y => y.acao === acao).pop(); if (x) return x.dados; await page.waitForTimeout(50); } return {}; };
  const daqui = n => new Date(Date.now() - new Date().getTimezoneOffset() * 60000 + n * 86400000).toISOString().slice(0, 10);
  await ir(page, 'leads', 'Leads');
  ok(await page.locator('.item-lead').count() === 4 && /Responder: quer falar com uma pessoa · venceu ontem/.test(await texto()) && /Sem próxima ação marcada/.test(await texto()) && /a prospecção está pausada/.test(await texto()), 'Para fazer: só o que espera o Jean, com a vencida e a sem ação');
  ok(await page.locator('.barra [aria-current=page] .contador').innerText() === '4', 'Para fazer: o contador do menu');
  await b('Feito').click(); await page.selectOption('#c-acao', 'ligar'); await page.fill('#c-nota', 'depois das 14h'); await page.locator(J).getByText('A Maria', { exact: true }).click(); await page.fill('#c-em', daqui(3)); await b('Salvar', J).click();
  let d = await ultima('crm_acao'); ok(d.lead === 'LEAD-000001' && d.versao === 3 && d.acao_feita === 4801 && d.acao === 'ligar' && d.nota === 'depois das 14h' && d.dono === 'maria' && d.em === daqui(3) && !d.confirmacao, 'Feito: fecha a ação e marca a próxima numa gravação só ' + JSON.stringify(d));
  await page.locator('#rapida').getByRole('button', { name: 'Desfazer' }).click(); d = await ultima('desfazer'); ok(d.registro_id === 77, 'Feito: "Desfazer"');
  await ir(page, 'leads/funil', 'Leads');
  ok(await page.locator('.etapa').count() === 5 && /Procurados pela Maria[\s\S]*5[\s\S]*Fechando/.test(await texto()) && !(await page.locator('.crm-lista').isVisible()), 'Funil: as 5 etapas; no celular, as pessoas entram pela etapa');
  await page.fill('.crm-filtros input', 'rio manso'); await page.waitForFunction(() => document.querySelectorAll('.crm-lista .item-lead').length === 1);
  d = await ultima('crm_leads'); ok(d.busca === 'rio manso' && await page.evaluate(() => document.activeElement.type === 'search'), 'Funil: a busca vai ao servidor e o cursor fica no campo');
  await page.fill('.crm-filtros input', 'zzz'); await page.getByText('Ninguém com essa busca ou esses filtros.').waitFor(); await page.fill('.crm-filtros input', ''); await page.waitForFunction(() => document.querySelector('.crm-lista').hidden);
  await page.getByLabel('Temperatura').selectOption('morno'); await page.waitForFunction(() => document.querySelectorAll('.crm-lista .item-lead').length === 2); await page.getByLabel('Quem cuida').selectOption('maria'); await page.waitForTimeout(200);
  d = await ultima('crm_leads'); ok(d.temperatura === 'morno' && d.dono === 'maria', 'Funil: os filtros de temperatura e de quem cuida');
  await page.locator('.visoes button').nth(1).click(); await page.waitForTimeout(300);
  await page.locator('.etapa', { hasText: 'a pessoa respondeu' }).click(); await page.waitForFunction(() => location.hash === '#leads/funil/conversa' && document.querySelectorAll('.item-lead').length === 4);
  ok(/4 pessoas de 3 clínicas/.test(await texto()) && /Da mesma clínica de Davi: conta uma vez só/.test(await texto()), 'a etapa: pessoas e clínicas, e a segunda pessoa da mesma clínica');
  await page.locator('.item-lead', { hasText: RIO }).locator('.abre-lead').click(); await page.waitForFunction(t => location.hash === '#leads/LEAD-000007' && document.querySelector('#conteudo h1')?.textContent === t, RIO);
  ok(/A Maria escreveu\s+[\s\S]*A pessoa respondeu/.test(await texto()) && /Número público no Google/.test(await texto()) && /\(48\) 9••••-0107/.test(await texto()), 'a pessoa: a linha do tempo, a origem e o telefone');
  await b('Eu cuido').click(); d = await ultima('crm_dono'); ok(d.dono === 'jean' && d.versao === 3 && await page.locator(J).count() === 0, '"Eu cuido" num toque'); await page.waitForTimeout(300);
  await b('Mudar a etapa').click(); await page.locator(J).getByText('Mandei a proposta: Fechando').click(); await b('Salvar', J).click(); d = await ultima('crm_mover'); ok(d.etapa === 'fechando', 'mover: a proposta enviada'); await page.waitForTimeout(300);
  await b('Mudar o plano').click(); ok(await page.locator('#c-preco_combinado').count() === 0, 'o preço combinado não se muda aqui: vem da Maria'); await page.selectOption('#c-plano', 'gestao'); await b('Salvar', J).click(); d = await ultima('crm_plano'); ok(d.plano === 'gestao' && d.ciclo === 'mensal' && d.preco_combinado === '', 'o plano provável, sem preço combinado'); await page.waitForTimeout(300);
  // com um preço combinado (da Maria), mudar o plano manda o mesmo valor de volta: o servidor recusa qualquer outro
  respostas.crm_lead = q => { const x = CRM.crm_lead(q); return { ...x, dados: { ...x.dados, plano: { ...x.dados.plano, valor: 249.5, combinado: 249.5, por_que: 'É o preço que você combinou' } } }; };
  await ir(page, 'leads', 'Leads'); await ir(page, 'leads/LEAD-000007', RIO); await b('Mudar o plano').click(); await page.selectOption('#c-ciclo', 'anual'); await b('Salvar', J).click(); d = await ultima('crm_plano');
  ok(d.ciclo === 'anual' && d.preco_combinado === '249,5', 'o preço combinado volta como estava'); delete respostas.crm_lead; await ir(page, 'leads', 'Leads'); await ir(page, 'leads/LEAD-000007', RIO);
  await b('Escrever uma nota').click(); await page.fill('#c-nota', 'Ligou de volta'); await b('Salvar', J).click(); d = await ultima('crm_nota'); ok(d.nota === 'Ligou de volta', 'a nota'); await page.waitForTimeout(300);
  await b('Marcar como perdido').click(); await b('Marcar como perdido', J).click(); ok(/Escolha o motivo/.test(await page.locator(J).innerText()), 'perdido: pede o motivo');
  await page.locator(J).getByText('Achou caro').click(); await b('Marcar como perdido', J).click(); d = await ultima('crm_perdido'); ok(d.motivo === 'preco' && !d.confirmacao, 'perdido: com o motivo, nível 1'); await page.waitForFunction(() => location.hash === '#leads/perdidos');
  await ir(page, 'leads/LEAD-000007', RIO); await b('Marcar como perdido').click(); await page.locator(J).getByText('Pediu para não chamar').click(); const antes = chamadas.filter(x => x.acao === 'crm_perdido').length; await b('Marcar como perdido', J).click(); await b('Apagar o contato', J).waitFor();
  ok(chamadas.filter(x => x.acao === 'crm_perdido').length === antes && /Nível 2/.test(await page.locator(J).innerText()), '"Pediu para não chamar": confirma antes de apagar'); await b('Apagar o contato', J).click(); await page.waitForTimeout(300);
  d = await ultima('crm_perdido'); ok(d.motivo === 'parou' && d.confirmacao === 'CONFIRMAR' && await page.locator('#rapida').getByRole('button', { name: 'Desfazer' }).count() === 0, '"Pediu para não chamar": nível 2, sem "Desfazer"');
  await ir(page, 'leads/perdidos', 'Leads'); await b('Reabrir').click(); d = await ultima('crm_reabrir'); ok(d.lead === 'LEAD-000030', 'Reabrir num toque'); await page.waitForTimeout(300);
  // O lead mudou no meio (a Maria ou outro aparelho): a mensagem do servidor e a tela de novo.
  respostas.crm_dono = { ok: false, versao_velha: true, mensagem: 'Este lead mudou agora há pouco. Confira e tente de novo.' }; await ir(page, 'leads/LEAD-000007', RIO); const lidas = chamadas.filter(x => x.acao === 'crm_lead').length; await b('Eu cuido').click(); await page.waitForTimeout(400);
  ok(/mudou agora há pouco/.test(await page.locator('#rapida').innerText()) && chamadas.filter(x => x.acao === 'crm_lead').length === lidas + 1, 'versão velha: avisa e carrega de novo'); delete respostas.crm_dono;
  // A ficha única: o lead abre no Acompanhamento e o cliente, na Visão geral; Clientes só com quem paga.
  await ir(page, 'clientes/CLI-001', SERRA); ok(await page.locator('.abas [aria-selected=true]').innerText() === 'Acompanhamento' && await page.locator('.abas button').first().innerText() === 'Acompanhamento', 'ficha do lead: o Acompanhamento é a primeira aba');
  await b('Ações').click(); await page.locator(J).getByText('Mudar o plano provável').click(); await page.waitForSelector('#c-plano'); await page.keyboard.press('Escape');
  await page.locator('#topo').getByRole('button', { name: 'Voltar' }).click(); await page.waitForFunction(() => location.hash.startsWith('#leads'));
  await ir(page, 'clientes/CLI-002', 'Clínica Monte Claro'); ok(await page.locator('.abas [aria-selected=true]').innerText() === 'Visão geral' && await page.locator('.abas button').count() === 6, 'ficha do cliente: a Visão geral primeiro, com o Acompanhamento');
  await ir(page, 'clientes', 'Clientes'); ok(await page.locator('.linha.cli').count() === 4 && !/Serra Azul|Ipê Amarelo|Pé de Vento|Clínica interna/.test(await texto()), 'Clientes: só quem já paga'); await page.locator('.filtros button', { hasText: 'Em atraso' }).click(); ok(await page.locator('.linha.cli').count() === 1, 'Clientes: o filtro "Em atraso"');
  // O Financeiro: as somas da tela batem com as da conta aberta.
  await ir(page, 'financeiro', 'Financeiro'); const R = CRM.receita().dados, real = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }), fin = await texto();
  ok(fin.includes(real(R.hoje.valor)) && fin.includes(real(R.hoje.valor + R.leads.valor)) && fin.includes(real(R.hoje.valor + R.leads.provavel)) && /\+\s*R\$\s*300,00/.test(fin), 'Financeiro: hoje, se todos fecharem, o mais provável e o saldo do mês');
  await page.getByRole('button', { name: 'Ver a conta' }).click(); await page.waitForSelector('.conta .total'); ok((await page.locator('.conta .total').innerText()).includes(real(R.hoje.valor + R.leads.valor)), 'a conta: o mesmo total do cartão');
  await ir(page, 'hoje', 'Hoje'); ok(/4 leads esperam você/.test(await texto()) && !/sem resposta/.test(await texto()), 'Hoje: "4 leads esperam você"');
  await page.getByRole('button', { name: 'Buscar clínica ou tela' }).click(); await page.fill('.paleta input', 'rio manso'); await page.locator('.paleta .linha', { hasText: RIO }).click(); await page.waitForFunction(() => location.hash === '#leads/LEAD-000007'); ok(true, '');
  await page.evaluate(() => { location.hash = 'leads/encerrados'; }); await page.waitForFunction(() => location.hash === '#leads/perdidos');
  const e = await conferir(); ok(!e.length, 'erro no console: ' + e.join(' | ')); await ctx.close();
}
// 5: com a chave desligada, as telas de antes, e o balão fora do "Encerrar o lead"
{
  const { ctx, page, chamadas } = await abrirPagina(390, 844, 'claro', {}, CHAVES_LIGADAS());
  await ir(page, 'leads', 'Leads'); ok(/Sem resposta/.test(await page.locator('.filtros').innerText()) && !chamadas.some(x => x.acao.startsWith('crm_') || x.acao === 'receita'), 'chave desligada: a tela de antes, sem chamar nada novo');
  await ir(page, 'leads/' + 'a'.repeat(32), 'Clínica Mar Azul'); await conferirBalao(page, 'chave desligada, o lead: "Encerrar o lead"'); await page.evaluate(() => scrollTo(0, 1e6)); await foto(page, '390-claro-encerrar-o-lead-item-16b', 390, 844);
  await ir(page, 'clientes/CLI-001'); ok(await page.locator('.abas button').count() === 5, 'chave desligada: a ficha com as 5 abas'); await ctx.close();
}
await browser.close(); site.fechar();
console.log((fotos ? fotos + ' fotos. ' : '') + (falhas ? falhas + ' falha(s).' : 'Tudo certo: Leads, a pessoa, a ficha, Clientes e o Financeiro, com os estados, as ações e a chave desligada.'));
process.exit(falhas ? 1 : 0);
