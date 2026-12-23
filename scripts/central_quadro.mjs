// Central RXSync: o quadro (Kanban) de Leads e de Clientes, com o servidor SIMULADO (scripts/central_quadro_simulado.mjs: nada sai para a internet,
// dados inventados). Confere: 1) as telas em 390, 820, 1024 e 1280 px, claras e escuras, com as medidas do central_telas.mjs e nada cortado;
// 2) mover com o mouse, com o dedo e pelo "Mover", com "Desfazer", e o que não se move à mão; 3) a atualização sozinha: só a marca quando nada mudou, a
// rolagem no lugar, nada durante o arraste ou com uma janela aberta, a volta da aba, as falhas espaçadas e sem mensagem; 4) a ficha, "Resolvi", perdido e
// reabrir; 5) os endereços de antes; 6) o teclado e "Reduzir movimento"; 7) o servidor de antes: valem as telas de antes.
// Uso (precisa do Playwright; NAVEGADOR=webkit roda no motor do Safari): node scripts/central_quadro.mjs [pasta das fotos]
import fs from 'node:fs';
import { abrirNavegador, servirSite, entrar, medir, errosDaPagina, CHAVES_LIGADAS, N8N } from './central_simulado.mjs';
import { quadroSimulado, mais } from './central_quadro_simulado.mjs';
const OUT = process.argv[2], SAFARI = process.env.NAVEGADOR === 'webkit'; if (OUT) fs.mkdirSync(OUT, { recursive: true });
let falhas = 0; const ok = (c, m) => { if (!c) { console.log('✗ ' + m); falhas++; } return c; };
const site = await servirSite(), browser = await abrirNavegador();
async function abrir(w, h, op = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, reducedMotion: op.parado ? 'reduce' : 'no-preference', ...(w < 768 && !SAFARI ? { isMobile: true } : {}) });
  const page = await ctx.newPage(), erros = [], chamadas = [], s = quadroSimulado(op); page.setDefaultTimeout(8000);
  const conferir = errosDaPagina(page, erros, N8N); page.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  if (op.escuro) await page.addInitScript(() => localStorage.setItem('central_aparencia', 'escuro'));
  if (op.relogio) await page.clock.install();
  await entrar(page, site.base, { ...CHAVES_LIGADAS(), tela_leads_crm: 'SIM' }, chamadas, s.respostas);
  await ir(page, op.rota || 'leads');
  const n = acao => chamadas.filter(x => x.acao === acao).length, ultima = acao => (chamadas.filter(x => x.acao === acao).pop() || {}).dados || {};
  return { ctx, page, s, chamadas, n, ultima, fim: async onde => { const e = await conferir(); ok(!e.length, onde + ': erro no console ' + e.join(' | ')); await ctx.close(); } };
}
async function ir(page, rota) { await page.evaluate(r => { location.hash = r; }, rota); await page.waitForFunction(() => !document.querySelector('#conteudo .esq') && document.querySelector('#conteudo h1')); await page.waitForTimeout(150); }
const col = (page, id) => page.evaluate(i => { const n = document.querySelector(`.quadro [data-id="${i}"]`); return n && n.closest('.q-col').dataset.col; }, id);
const espera = (page, id, c) => page.waitForFunction(([i, x]) => { const n = document.querySelector(`.quadro [data-id="${i}"]`); return (n ? n.closest('.q-col').dataset.col : null) === x; }, [id, c], { timeout: 4000 }).then(() => true).catch(() => false);
const caixa = async (page, sel) => page.locator(sel).first().boundingBox();
const janela = '#camada .janela';

// 1: as telas
for (const [w, h] of [[390, 844], [820, 1180], [1024, 768], [1280, 800]]) for (const escuro of [false, true]) {
  const { page, fim } = await abrir(w, h, { escuro }), pre = `${w} ${escuro ? 'escuro' : 'claro'}`;
  const medidas = async onde => {
    const m = await page.evaluate(medir), cortados = await page.evaluate(() => [...document.querySelectorAll('.q-chips, .q-cartao .c3 span, .q-cartao .c4, .q-chips button, .q-abas button, .nome-col, .soma-col, .q-tit, .q-ficha .btn, .q-ficha h2, .q-lin-f .btn, #camada .btn')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' || (e.matches('.btn') && r.height > 60)); }).map(e => e.textContent.trim().slice(0, 40)));
    ok(!m.espremidos.length && !m.lixo.length && !m.rolagem && !m.grandes.length && !m.pequenos.length && !m.baixos.length && !cortados.length, `${pre} ${onde}: ${JSON.stringify({ ...m, cortados })}`);
    if (OUT) await page.screenshot({ path: `${OUT}/${w}${escuro ? '-escuro' : ''}-${onde.replace(/\W+/g, '-')}.png` });
  };
  for (const r of ['leads', 'clientes', 'leads/lista', 'leads/perdidos', 'clientes/sairam', 'clientes/lista']) { await ir(page, r); await medidas(r); }
  await ir(page, 'leads'); if (w < 768) { await page.click('.q-abas [data-col=conversa]'); await page.waitForTimeout(500); }
  await page.click('.q-col[data-col=conversa] .q-abre'); await page.locator('.q-ficha .q-tempo').waitFor(); await medidas('ficha');
  await page.locator('.q-ficha').getByRole('button', { name: 'Mover', exact: true }).click(); await page.locator(janela).waitFor(); await medidas('mover'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  await fim(pre);
}

// 2 e 4: mover com o mouse, "Desfazer", perdido, "Resolvi" e reabrir
{
  const { page, s, n, ultima, fim } = await abrir(1180, 820), A = 'LEAD-000002';
  ok(await page.locator('[data-id=LEAD-000005] .c3').count() === 0 && /^Sem preço/.test(await page.locator('[data-id=LEAD-000034] .v').innerText()) && /Espera você/.test(await page.locator('[data-id=LEAD-000053]').innerText()), 'contatado sem próximo passo, sem preço e motivo desconhecido');
  const pegar = async (id, dx, dy) => { const r = await caixa(page, `[data-id=${id}] .q-abre`); await page.mouse.move(r.x + 40, r.y + 20); await page.mouse.down(); await page.mouse.move(r.x + 40 + dx, r.y + 20 + dy, { steps: 3 }); };
  const soltar = async sel => { const d = await caixa(page, sel); await page.mouse.move(d.x + d.width / 2, d.y + Math.min(d.height / 2, 200), { steps: 6 }); await page.mouse.up(); };
  await pegar(A, 20, 5); await soltar('.q-col[data-col=conversa]');
  ok(await espera(page, A, 'conversa') && ultima('crm_mover').coluna === 'conversa' && ultima('crm_mover').versao === 3, 'o mouse arrasta, com a versão'); ok(!await page.locator('.q-ficha').count(), 'soltar não abre a ficha');
  await page.waitForTimeout(300); await page.locator('#rapida').getByRole('button', { name: 'Desfazer' }).click(); ok(await espera(page, A, 'chegou'), '"Desfazer" volta o cartão');
  const antes = n('crm_mover');
  await pegar('LEAD-000001', 20, 5); await soltar('.q-col[data-col=conta]'); ok(await espera(page, 'LEAD-000001', 'chegou') && /ela mesma cria a conta/.test(await page.locator('#rapida').innerText()), 'não entra em "Criou a conta" à mão');
  await pegar('LEAD-000056', -20, 5); await soltar('.q-col[data-col=proposta]'); ok(await espera(page, 'LEAD-000056', 'conta') && n('crm_mover') === antes, 'não sai de "Criou a conta" à mão, e o servidor nem é chamado');
  await pegar('LEAD-000001', 20, 5); await page.keyboard.press('Escape'); await page.mouse.up(); ok(!await page.locator('.q-voa').count() && n('crm_mover') === antes, 'Esc larga o cartão onde estava');
  await page.click('[data-id=LEAD-000004] .q-menu'); await page.locator(janela).getByText('Proposta enviada').click(); await page.locator(janela).getByRole('button', { name: 'Mover' }).click(); ok(await espera(page, 'LEAD-000004', 'proposta'), '"Mover" pelo ⋯');
  // recusado pelo servidor: o cartão volta e a mensagem é a dele
  await page.waitForTimeout(300); s.itens.find(l => l.lead === 'LEAD-000001').versao++; await page.click('[data-id=LEAD-000001] .q-menu'); await page.locator(janela).getByText('Contatado').click(); await page.locator(janela).getByRole('button', { name: 'Mover' }).click();
  await page.getByText('mudou enquanto a tela').waitFor(); ok(await espera(page, 'LEAD-000001', 'chegou'), 'versão velha: avisa, e o cartão volta ao lugar');
  // perdido: soltar embaixo pede o motivo
  await pegar('LEAD-000003', 30, 0); await soltar('.q-solta'); await page.locator(janela).getByText('Achou caro').click(); await page.locator(janela).getByRole('button', { name: 'Marcar como perdido' }).click();
  await page.waitForFunction(() => /31/.test((document.querySelector('[data-chip=fora]') || {}).textContent)); ok(ultima('crm_perdido').motivo === 'preco' && await col(page, 'LEAD-000003') === null, 'perdido: com o motivo, e a contagem sobe');
  // "Precisa de você": o filtro, a ficha e "Resolvi"
  await page.click('[data-chip=precisa]'); await page.waitForFunction(() => document.querySelectorAll('.q-cartao').length === 3); ok(await page.locator('#lateral [aria-current=page]').count() === 1, 'o filtro "Precisa de você": 3 cartões');
  await page.click('[data-id=LEAD-000033] .q-abre'); await page.locator('.q-ficha .q-tempo').waitFor(); const t = await page.locator('.q-ficha').innerText();
  ok(/Pediu para falar com uma pessoa/.test(t) && /Também escreveu\s+Secretária/.test(t) && /A Maria marcou o retorno/.test(t) && /Mostrou interesse/.test(t) && /\(48\) 9••••-1032/.test(t) && /Chat do site/.test(t), 'a ficha: o motivo, quem é e a outra pessoa da clínica');
  await page.getByRole('button', { name: 'Resolvi' }).click(); await page.waitForFunction(() => /2/.test(document.querySelector('[data-chip=precisa] .n').textContent)); ok(ultima('crm_resolvi').lead === 'LEAD-000033', '"Resolvi" devolve à Maria e a contagem cai');
  await page.click('[data-chip=precisa]'); await page.waitForFunction(() => document.querySelectorAll('.q-cartao').length > 30);
  await page.locator('.q-ficha').getByRole('button', { name: 'Escrever nota' }).click(); await page.fill('#c-nota', 'Prefere à tarde'); await page.locator(janela).getByRole('button', { name: 'Salvar' }).click(); await page.locator('.q-ficha').getByText('Prefere à tarde').waitFor();
  await page.locator('.q-ficha').getByRole('button', { name: 'Marcar', exact: true }).click(); await page.selectOption('#c-acao', 'mandar_link'); await page.fill('#c-em', mais(2)); await page.locator(janela).getByRole('button', { name: 'Salvar' }).click(); await page.waitForTimeout(400);
  ok(ultima('crm_acao').acao === 'mandar_link' && ultima('crm_acao').dono === 'maria' && ultima('crm_acao').em === mais(2) && /Mandar o link/.test(await page.locator('.q-ficha').innerText()), 'o próximo passo muda, sempre com a Maria');
  await page.keyboard.press('Escape'); await page.fill('.q-busca input', 'farol'); await page.waitForFunction(() => document.querySelectorAll('.q-cartao').length === 1); ok(await page.evaluate(() => document.activeElement.type === 'search'), 'a busca vai ao servidor e o cursor fica no campo');
  await page.fill('.q-busca input', ''); await page.waitForFunction(() => document.querySelectorAll('.q-cartao').length > 30);
  await page.locator('.q-col[data-col=contatado]').getByRole('button', { name: 'Ver mais 8' }).click(); await page.waitForFunction(() => document.querySelectorAll('[data-col=contatado] .q-cartao').length === 28); ok(ultima('crm_quadro').ate.contatado === 40, '"Ver mais" da coluna');
  await ir(page, 'leads/perdidos'); ok(await page.locator('.q-lin-f').count() === 20, 'Perdidos: os primeiros 20'); await page.getByRole('button', { name: 'Ver mais' }).click(); await page.waitForFunction(() => document.querySelectorAll('.q-lin-f').length === 31);
  await page.locator('.filtros').getByText('Achou caro').click(); await page.waitForFunction(() => document.querySelectorAll('.q-lin-f').length === 4); await page.locator('.q-lin-f', { hasText: 'Fisio Pé de Vento' }).getByRole('button', { name: 'Reabrir' }).click(); await page.waitForFunction(() => /30/.test((document.querySelector('.filtros .n') || {}).textContent)); ok(ultima('crm_reabrir').lead === 'LEAD-000003', 'Reabrir');
  await page.locator('.q-pessoa').first().click(); await page.locator('.q-ficha').getByRole('button', { name: 'Reabrir' }).waitFor();
  await ir(page, 'clientes'); const a6 = await page.locator('[data-id=LEAD-000906]').innerText(); ok(/Suspensa/.test(a6) && /Sai em/.test(a6) && !/Pausada|R\$ 0/.test(a6) && /Sem cobrança/.test(a6), 'no máximo 2 selos, e o valor 0 por extenso'); await page.click('.q-abre'); ok(await page.locator('.q-ficha').getByRole('button', { name: 'Ficha completa' }).count() === 1 && await page.locator('.q-ficha').getByRole('button', { name: 'Mover' }).count() === 0, 'a ficha do cliente: "Ficha completa", sem "Mover"');
  await page.locator('.q-ficha').getByRole('button', { name: 'Ações' }).click(); await page.locator(janela).getByText('Editar o cadastro').waitFor(); ok(await page.locator(janela).getByText('Marcar como perdido').count() === 0, 'o menu Ações de sempre'); await page.keyboard.press('Escape');
  await page.locator('.q-ficha').getByRole('button', { name: 'Ficha completa' }).click(); await page.waitForFunction(() => /^#clientes\/CLI-/.test(location.hash) && document.querySelector('.ficha')); ok(!await page.locator('.q-ficha').count(), 'a ficha completa fecha a do lado');
  await ir(page, 'clientes/lista'); await page.locator('.filtros').getByText('Clínicas de teste').click(); ok(await page.locator('.linha.cli').count() === 1, 'a lista de Clientes, com os filtros'); await fim('o mouse');
}

// 2: a internet cai ao mover, a coluna com mais de 20, duas ações seguidas, Esc depois de "Resolvi" e "Desfazer", e a data do outro ano
{
  const { ctx, page, s, n, ultima, fim } = await abrir(820, 1180), mover = async (id, nome) => { await page.click(`[data-id=${id}] .q-menu`); await page.locator(janela).getByText(nome, { exact: true }).click(); await page.locator(janela).getByRole('button', { name: 'Mover' }).click(); };
  const total = c => page.locator(`.q-col[data-col=${c}] .n-col`).innerText(), aVista = id => page.evaluate(i => { const r = document.querySelector(`[data-id=${i}] .q-cartao`).getBoundingClientRect(), u = document.querySelector(`[data-id=${i}]`).closest('.q-lista').getBoundingClientRect(); return r.top >= u.top - 2 && r.bottom <= u.bottom + 2 && r.left >= 0 && r.right <= innerWidth + 1; }, id);
  let caiu = true; await page.route(N8N, r => caiu ? r.abort() : r.fallback()); await mover('LEAD-000002', 'Proposta enviada'); await page.getByText('Sem conexão').waitFor(); await page.waitForTimeout(400);
  ok(await col(page, 'LEAD-000002') === 'chegou' && await total('chegou') === '4' && await total('proposta') === '6', 'sem internet, o cartão e os totais voltam ao lugar'); caiu = false;
  // Contatado tem 28 e mostra 20: o cartão movido (o próximo passo dele é o mais longe) continua à vista, e a ficha não fecha
  s.maria('LEAD-000003', { acao: 'retorno', acao_em: mais(200) }); await page.click('[data-id=LEAD-000003] .q-abre'); await page.locator('.q-ficha .q-tempo').waitFor(); await page.locator('.q-ficha').getByRole('button', { name: 'Fechar' }).click();
  await page.getByRole('button', { name: 'Atualizar' }).click(); await page.waitForSelector('[data-id=LEAD-000003]'); await page.click('[data-id=LEAD-000003] .q-abre'); await page.locator('.q-ficha .q-tempo').waitFor(); await page.locator('.q-ficha').getByRole('button', { name: 'Mover' }).click(); await page.locator(janela).getByText('Contatado', { exact: true }).click(); await page.locator(janela).getByRole('button', { name: 'Mover' }).click();
  await page.waitForFunction(() => document.querySelectorAll('[data-col=contatado] .q-cartao').length === 29); await page.waitForTimeout(400);
  ok(await col(page, 'LEAD-000003') === 'contatado' && ultima('crm_quadro').ate.contatado === 29 && await page.locator('.q-ficha').count() === 1 && await aVista('LEAD-000003'), 'na coluna com mais de 20, o cartão movido fica à vista e a ficha, aberta');
  ok(await page.locator('[data-id=LEAD-000003] .c3').innerText().then(t => /· \d{2}\/\d{2}$/.test(t)) && await page.locator('[data-id=LEAD-000003] .c3 span').evaluate(e => e.scrollWidth <= e.clientWidth + 1), 'a data do outro ano cabe no cartão, sem o ano');
  // duas ações seguidas, sem esperar a tela: a segunda usa a versão que a primeira devolveu
  const m0 = n('crm_mover'); await page.keyboard.press('Escape'); await mover('LEAD-000001', 'Contatado'); await mover('LEAD-000001', 'Em conversa'); await page.waitForTimeout(900);
  ok(await col(page, 'LEAD-000001') === 'conversa' && n('crm_mover') === m0 + 2 && s.itens.find(l => l.lead === 'LEAD-000001').coluna === 'conversa' && ultima('crm_mover').versao === 4, 'duas ações seguidas no mesmo cartão valem');
  await page.locator('#rapida').getByRole('button', { name: 'Desfazer' }).click(); ok(await espera(page, 'LEAD-000001', 'contatado'), '"Desfazer" depois de duas ações');
  // arrastar outro cartão enquanto o anterior ainda grava: entra na fila
  { const m1 = n('crm_mover'), rota = async r => { if (/crm_mover/.test(r.request().postData() || '')) await new Promise(f => setTimeout(f, 1500)); await r.fallback(); }; await page.route(N8N, rota); const lev = async (id, c) => { await page.evaluate(() => { document.querySelector('.quadro').scrollLeft = 0; }); const a = await caixa(page, `[data-id=${id}] .q-abre`), d = await caixa(page, `.q-col[data-col=${c}]`); await page.mouse.move(a.x + 40, a.y + 20); await page.mouse.down(); await page.mouse.move(a.x + 60, a.y + 25, { steps: 3 }); await page.mouse.move(d.x + 60, d.y + 200, { steps: 6 }); await page.mouse.up(); };
    await lev('LEAD-000002', 'contatado'); await lev('LEAD-000004', 'contatado'); ok(await page.waitForFunction(() => ['LEAD-000002', 'LEAD-000004'].every(i => { const x = document.querySelector(`[data-id=${i}]`); return x && x.closest('.q-col').dataset.col === 'contatado'; })).then(() => true).catch(() => false) && await page.waitForTimeout(3600).then(() => n('crm_mover') === m1 + 2) && ['LEAD-000002', 'LEAD-000004'].every(i => s.itens.find(l => l.lead === i).coluna === 'contatado'), 'dois arrastes seguidos: os dois valem'); await page.unroute(N8N, rota); }
  // Esc fecha a ficha mesmo com o botão tocado fora da tela
  await page.waitForTimeout(400); await page.click('[data-id=LEAD-000033] .q-abre'); await page.getByRole('button', { name: 'Resolvi' }).click(); await page.waitForFunction(() => !document.querySelector('.q-ficha .aviso')); await page.waitForTimeout(300); await page.keyboard.press('Escape'); ok(!await page.locator('.q-ficha').count(), 'Esc fecha a ficha depois de "Resolvi"');
  await page.click('[data-id=LEAD-000042] .q-abre'); await page.getByRole('button', { name: 'Resolvi' }).click(); await page.waitForFunction(() => !document.querySelector('.q-ficha .aviso')); await page.locator('#rapida').getByRole('button', { name: 'Desfazer' }).click(); await page.locator('.q-ficha .aviso').waitFor(); await page.waitForTimeout(300); await page.keyboard.press('Escape'); ok(!await page.locator('.q-ficha').count(), 'Esc fecha a ficha depois de "Desfazer"');
  // a lista de Clientes bate com o quadro
  await ir(page, 'clientes'); const abertos = await page.locator('.q-cartao').count(), atraso = await total('atraso'); await ir(page, 'clientes/lista'); const chip = nome => page.locator('.filtros button', { hasText: nome }).locator('.n').innerText();
  ok(await chip('Todos') === String(abertos) && await chip('Em atraso') === atraso && await chip('Saíram') === '3', 'Clientes: "Todos" e "Em atraso" da lista batem com o quadro');
  await page.unroute(N8N).catch(() => {}); await ctx.close();
}

// 4: a ficha de quem está além dos 20 à vista se atualiza: "Resolvi", a Maria com a ficha aberta, e a nota e o plano pelo endereço
{
  const { page, s, n, fim } = await abrir(1180, 820, { relogio: true }), ficha = () => page.locator('.q-ficha').innerText(), passar = async ms => { await page.clock.runFor(ms); await page.waitForTimeout(200); await page.clock.runFor(400); }, longe = 'LEAD-000006';
  const abrirLonge = async muda => { s.maria(longe, { precisa_jean: null, esfriando: false, acao: 'retorno', acao_em: '9999-12-31', ...muda }); await ir(page, 'hoje'); await ir(page, 'leads/' + longe); await page.locator('.q-ficha .q-tempo').waitFor(); ok(await col(page, longe) === null, 'o cartão está além dos 20'); };
  s.itens.forEach(l => { if (l.coluna === 'contatado' && l.lead !== longe) l.precisa_jean = 'pergunta'; });   // 27 na frente: ele continua fora mesmo quando precisa do Jean
  await abrirLonge({ precisa_jean: 'desconto_ou_pagamento' }); await page.getByRole('button', { name: 'Resolvi' }).click(); ok(await page.waitForFunction(() => document.querySelector('.q-ficha') && !document.querySelector('.q-ficha .aviso')).then(() => true).catch(() => false), 'além dos 20: "Resolvi" tira o aviso da ficha');
  await abrirLonge({ precisa_jean: 'desconto_ou_pagamento' }); ok(/Pediu desconto/.test(await ficha()), 'o aviso aparece'); s.maria(longe, { precisa_jean: null }); await page.mouse.click(5, 5); await passar(15000); ok(await page.waitForFunction(() => document.querySelector('.q-ficha') && !document.querySelector('.q-ficha .aviso')).then(() => true).catch(() => false), 'além dos 20: a Maria resolveu, e a ficha aberta mostra');
  await abrirLonge({}); await page.locator('.q-ficha').getByRole('button', { name: 'Escrever nota' }).click(); await page.fill('#c-nota', 'Só depois das férias'); await page.locator(janela).getByRole('button', { name: 'Salvar' }).click(); ok(await page.locator('.q-ficha').getByText('Só depois das férias').waitFor().then(() => true).catch(() => false), 'além dos 20: a nota aparece');
  await page.locator('.q-bloco', { hasText: 'Se fechar' }).getByRole('button', { name: 'Mudar' }).click(); await page.selectOption('#c-plano', 'gestao'); await page.locator(janela).getByRole('button', { name: 'Salvar' }).click(); ok(await page.locator('.q-ficha').getByText('R$ 599 por mês').waitFor().then(() => true).catch(() => false), 'além dos 20: o plano aparece');
  // fechou enquanto a resposta vinha: não reabre
  const espere = async r => { if (/crm_lead"/.test(r.request().postData() || '')) await new Promise(f => setTimeout(f, 700)); await r.fallback(); }; await page.route(N8N, espere); await page.locator('.q-ficha').getByRole('button', { name: 'Escrever nota' }).click(); await page.fill('#c-nota', 'Outra'); const l0 = n('crm_lead'); await page.locator(janela).getByRole('button', { name: 'Salvar' }).click(); await page.waitForTimeout(400); await page.keyboard.press('Escape'); await page.waitForTimeout(1200); ok(!await page.locator('.q-ficha').count() && n('crm_lead') > l0, 'fechada no meio, a ficha não reabre'); await fim('além dos 20');
}

// 3: a atualização sozinha
{
  const { page, s, n, ultima, fim } = await abrir(1180, 820, { relogio: true });
  const passar = async ms => { await page.clock.runFor(ms); await page.waitForTimeout(150); await page.clock.runFor(400); }, q0 = n('crm_quadro');
  await passar(15000); await passar(15000); ok(n('crm_marca') === 2 && n('crm_quadro') === q0, `nada mudou: só a marca (${n('crm_marca')} marcas, ${n('crm_quadro') - q0} quadros)`);
  const pos = () => page.evaluate(() => { const u = document.querySelector('[data-col=contatado] .q-lista'), t = u.getBoundingClientRect().top, x = [...u.children].find(l => l.getBoundingClientRect().bottom > t); return x.dataset.id + ' ' + Math.round(x.getBoundingClientRect().top - t); });
  await page.evaluate(() => { document.querySelector('[data-col=contatado] .q-lista').scrollTop = 700; }); const a = await pos();
  s.maria('LEAD-000005', { coluna: 'conversa', parado_dias: 0 }); await passar(15000);
  ok(await espera(page, 'LEAD-000005', 'conversa') && a === await pos(), 'a Maria passou um cartão: aparece sozinho, e a rolagem não pula'); ok(ultima('crm_quadro').sozinha === true, 'o quadro pedido sozinho não renova a sessão'); ok(/foi para Em conversa/.test(await page.locator('#q-dizer').textContent()), 'o leitor de tela ouve a mudança');
  // com uma janela aberta, espera; entra ao fechar
  await page.click('[data-col=conversa] .q-menu'); s.maria('LEAD-000036', { coluna: 'proposta' }); await passar(15000); ok(await col(page, 'LEAD-000036') === 'conversa', 'com a janela aberta, nada muda'); await page.keyboard.press('Escape'); await passar(500); ok(await espera(page, 'LEAD-000036', 'proposta'), 'entra ao fechar a janela');
  // durante o arraste, espera; entra ao soltar
  const r = await caixa(page, '[data-id=LEAD-000001] .q-abre'); await page.mouse.move(r.x + 40, r.y + 20); await page.mouse.down(); await page.mouse.move(r.x + 70, r.y + 25, { steps: 3 }); s.maria('LEAD-000002', { coluna: 'contatado' }); await passar(15000);
  ok(await col(page, 'LEAD-000002') === 'chegou' && await page.locator('.q-voa').count() === 1, 'durante o arraste, nada muda'); await page.mouse.move(r.x + 40, r.y + 20); await page.mouse.up(); await passar(500); ok(await espera(page, 'LEAD-000002', 'contatado'), 'entra ao soltar');
  // a aba escondida para; ao voltar, pergunta na hora
  const esconder = v => page.evaluate(x => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => x }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => x ? 'hidden' : 'visible' }); document.dispatchEvent(new Event('visibilitychange')); }, v);
  await esconder(true); const m0 = n('crm_marca'); await passar(60000); ok(n('crm_marca') === m0, 'a aba escondida não pergunta'); await esconder(false); await passar(300); ok(n('crm_marca') === m0 + 1, 'ao voltar, pergunta na hora');
  // as falhas: sem mensagem, e cada vez mais espaçadas (30, 60, 120 segundos)
  await page.evaluate(() => { document.querySelector('#rapida').hidden = true; }); const certa = s.respostas.crm_marca; s.respostas.crm_marca = { ok: false, mensagem: 'Falhou.' }; const m1 = n('crm_marca'); await passar(16000); await passar(20000); ok(n('crm_marca') === m1 + 1, 'depois de falhar, espera mais'); await passar(12000); await passar(40000); ok(n('crm_marca') === m1 + 2, 'e mais ainda');
  ok(await page.locator('#rapida').isHidden() && await page.locator('#conteudo [role=alert]').count() === 0 && await page.locator('.q-cartao').count() > 30, 'a falha não enche a tela'); s.respostas.crm_marca = certa; await passar(30000); await passar(16000); ok(n('crm_marca') >= m1 + 4, 'voltou: o ritmo de sempre');
  // sair da tela para de perguntar, e a sessão vencida leva à entrada sem a ficha por cima
  await ir(page, 'ajustes'); const m2 = n('crm_marca'); await passar(60000); ok(n('crm_marca') === m2, 'fora do quadro, não pergunta');
  await ir(page, 'leads'); await page.click('[data-id=LEAD-000001] .q-abre'); s.respostas.crm_marca = { ok: false, sair: true, mensagem: 'Sua sessão terminou. Entre de novo.' }; await passar(16000); ok(await page.locator('#entrada').waitFor({ state: 'visible' }).then(() => true).catch(() => false) && !await page.locator('.q-ficha').isVisible(), 'a sessão que venceu leva à entrada'); await fim('sozinha');
}

{
  // o aparelho lembrado: a consulta sozinha não reabre a sessão; a pessoa, ao tocar, sim
  const { page, s, n, fim } = await abrir(390, 844, { relogio: true }); await page.evaluate(() => localStorage.setItem('central_lembranca', 'b'.repeat(64)));
  s.respostas.crm_marca = { ok: false, sair: true, mensagem: 'Sua sessão terminou. Entre de novo.' }; s.respostas.retomar = { ok: true, sessao: 'c'.repeat(64), lembranca: 'd'.repeat(64) };
  await page.clock.runFor(15500); await page.getByRole('button', { name: 'Voltar à Central' }).waitFor(); await page.clock.runFor(120000); ok(n('retomar') === 0, 'a aba esquecida não reabre a sessão sozinha');
  delete s.respostas.crm_marca; await page.getByRole('button', { name: 'Voltar à Central' }).click(); await page.locator('.quadro').waitFor(); ok(n('retomar') === 1, 'a pessoa toca, e a Central volta no mesmo lugar'); await fim('o aparelho lembrado');
}

// 2: o dedo. No Chrome, o toque de verdade; no motor do Safari, os mesmos eventos, mandados pela página.
for (const [w, h] of [[390, 844], [820, 1180], [1180, 820]]) {
  const { ctx, page, fim } = await abrir(w, h), cdp = SAFARI ? null : await ctx.newCDPSession(page);
  const toque = (tipo, x, y) => cdp ? cdp.send('Input.dispatchTouchEvent', { type: tipo, touchPoints: tipo === 'touchEnd' ? [] : [{ x, y }] }) : page.evaluate(([t, px, py]) => {
    const alvo = window.__alvo = t === 'touchStart' ? document.elementFromPoint(px, py) : window.__alvo, op = { bubbles: true, cancelable: true, clientX: px, clientY: py, pointerId: 7, pointerType: 'touch', isPrimary: true };
    alvo.dispatchEvent(new PointerEvent({ touchStart: 'pointerdown', touchMove: 'pointermove', touchEnd: 'pointerup' }[t], op)); if (t === 'touchMove') { const e = new Event('touchmove', { bubbles: true, cancelable: true }); alvo.dispatchEvent(e); window.__travou = e.defaultPrevented; }
  }, [tipo, x, y]);
  const r = await caixa(page, '[data-id=LEAD-000002] .q-abre'), d = await caixa(page, w < 768 ? '.q-abas [data-col=contatado]' : '.q-col[data-col=contatado]'), x = r.x + 60, y = r.y + 30, X = d.x + d.width / 2, Y = d.y + Math.min(d.height / 2, 300);
  await toque('touchStart', x, y); await page.waitForTimeout(400); ok(await page.locator('.q-solta').count() === 1, `${w}: segurar pega o cartão`); for (let i = 1; i <= 10; i++) { await toque('touchMove', x + (X - x) * i / 10, y + (Y - y) * i / 10); await page.waitForTimeout(16); }
  if (OUT) await page.screenshot({ path: `${OUT}/${w}-arrastando.png` }); if (SAFARI) ok(await page.evaluate(() => window.__travou), `${w}: o dedo que arrasta não rola a tela`);
  await toque('touchEnd', X, Y); ok(await espera(page, 'LEAD-000002', 'contatado'), `${w}: o dedo arrasta e solta`); ok(!await page.locator('.q-ficha').count(), `${w}: soltar não abre a ficha`);
  // sem segurar, o dedo não pega o cartão: a coluna rola
  await page.waitForTimeout(600); if (w < 768) { await page.click('.q-abas [data-col=contatado]'); await page.waitForTimeout(500); }
  const l = await page.locator('.q-col[data-col=contatado] .q-abre').nth(3).boundingBox(), rol = () => page.evaluate(() => document.querySelector('[data-col=contatado] .q-lista').scrollTop), y0 = await rol(), lx = l.x + 60, ly = l.y + 40;
  await toque('touchStart', lx, ly); for (let i = 1; i <= 10; i++) { await toque('touchMove', lx, ly - i * 20); await page.waitForTimeout(16); } ok(!await page.locator('.q-voa.dedo').count(), `${w}: mexer sem segurar não pega o cartão`); await toque('touchEnd', lx, ly - 200); await page.waitForTimeout(350); if (cdp) ok(await rol() > y0 + 50, `${w}: o dedo rola a coluna`);
  await fim(`${w}, o dedo`);
}

// 5 e 6: os endereços, o Hoje, o teclado, o celular e "Reduzir movimento"
{
  const { page, s, fim } = await abrir(390, 844, { rota: 'hoje', parado: true }), aba = () => page.locator('.q-abas [aria-selected=true]').getAttribute('data-col');
  ok(/3 leads precisam de você/.test(await page.locator('#conteudo').innerText()) && await page.locator('.barra button', { hasText: 'Leads' }).locator('.contador').innerText() === '3', 'Hoje e o menu contam "Precisa de você"');
  await page.getByText('3 leads precisam de você').click(); await page.waitForSelector('.quadro'); ok(await page.locator('[data-chip=precisa]').getAttribute('aria-pressed') === 'true' && await page.locator('.q-cartao').count() === 3, 'do Hoje, o quadro já filtrado');
  for (const [rota, c] of [['leads/funil/procurado', 'contatado'], ['leads/funil/fechando', 'proposta'], ['leads/conversa', 'conversa'], ['leads/funil/chegou', 'chegou']]) { await ir(page, rota); ok(await aba() === c, `#${rota} abre em ${c}`); }
  for (const [rota, para] of [['leads/encerrados', '#leads/perdidos'], ['leads/funil/teste', '#clientes'], ['leads/contratou', '#clientes']]) { await page.evaluate(r => { location.hash = r; }, rota); ok(await page.waitForFunction(p => location.hash === p && document.querySelector('.q-cab'), para).catch(() => false), `#${rota} abre ${para}`); await page.waitForTimeout(200); }
  await ir(page, 'leads/LEAD-000033'); await page.locator('.q-ficha .q-tempo').waitFor(); ok(await page.evaluate(() => document.querySelector('.coluna').inert && document.querySelector('.q-ficha').contains(document.activeElement)), 'o endereço da pessoa abre a ficha, e no celular o foco fica nela');
  await page.keyboard.press('Escape'); ok(await page.evaluate(() => location.hash === '#leads' && !document.querySelector('.coluna').inert && !!document.activeElement.closest('[data-id=LEAD-000033]')), 'Esc fecha, e o foco volta ao cartão');
  await page.keyboard.press('Tab'); await page.keyboard.press('Enter'); await page.locator(janela).waitFor(); await page.waitForTimeout(100); await page.locator(janela).getByLabel('Proposta enviada').focus(); await page.keyboard.press('Space'); await page.keyboard.press('Enter'); ok(await espera(page, 'LEAD-000033', 'proposta') && !await page.locator('.q-voa').count(), 'só pelo teclado, move; com "Reduzir movimento", nada voa');
  await ir(page, 'leads/LEAD-100000'); await page.locator('.q-ficha').getByRole('button', { name: 'Reabrir' }).waitFor(); await page.locator('.q-ficha').getByRole('button', { name: 'Fechar' }).click();
  await page.evaluate(() => { location.hash = 'leads/LEAD-000912'; }); ok(await page.waitForFunction(() => location.hash === '#clientes/CLI-012/acompanhamento' && document.querySelector('.ficha')).catch(() => false), 'o endereço de quem já é cliente abre a ficha da clínica');
  await ir(page, 'leads'); await page.setViewportSize({ width: 820, height: 1180 }); await page.waitForTimeout(300); ok(await page.locator('.q-tit .mudo').isVisible() && await page.locator('.q-abas').isHidden(), 'girar o aparelho redesenha o quadro'); await fim('os endereços');
}
{
  const { page, fim } = await abrir(1180, 820, { vazio: true, rota: 'clientes' }), t = await page.locator('#conteudo').innerText(); ok(/os 7 dias começam/.test(t) && /Nenhuma mensalidade atrasada/.test(t), 'as colunas vazias dizem quem aparece ali');
  ok(await page.locator('.casca.recolhida').count() === 1, 'no iPad deitado, o menu recolhe'); await ir(page, 'hoje'); ok(await page.locator('.casca.recolhida').count() === 0, 'e volta ao sair do quadro');
  // 7: o servidor de antes (não conhece as ações novas): as telas de antes. O central_crm.mjs confere cada uma.
  await fim('vazio'); const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage(); p.setDefaultTimeout(8000); await entrar(p, site.base, { ...CHAVES_LIGADAS(), tela_leads_crm: 'SIM' }, [], {});
  await ir(p, 'leads'); ok(await p.locator('.visoes').count() === 1 && !await p.locator('.quadro').count(), 'servidor de antes: Leads como antes'); await ir(p, 'clientes'); ok(await p.locator('.linha.cli').count() === 4 && !await p.locator('.q-modo').count(), 'servidor de antes: Clientes como antes'); await ctx.close();
}
await browser.close(); site.fechar();
console.log(falhas ? falhas + ' falha(s).' : 'Tudo certo: o quadro de Leads e de Clientes, o arraste com o mouse e com o dedo, a ficha, a atualização sozinha e os endereços.');
process.exit(falhas ? 1 : 0);
