// contratar.html: testa pela tela a contratação inteira, com o n8n SIMULADO aqui (nada sai para a internet). Só dados
// inventados: o CPF 000.000.001-91 e o CNPJ 11.222.333/0001-81 são números de exemplo (passam na conferência, não são
// de ninguém).
//   1. o plano e o ciclo vêm do endereço;
//   2. com o aceite de cookies, o que vai ao Google Analytics tem o plano e o ciclo;
//   3. cada etapa confere os campos (nome, e-mail, WhatsApp, CNPJ, CPF) antes de seguir;
//   4. a etapa 1 registra o contato e a etapa 3 só manda com os dois aceites; o cadastro vai com o plano, o ciclo, os
//      documentos só com dígitos e a versão dos Termos, sem a origem do clique nem a do anúncio;
//   5. "Voltar aos planos" leva à página inicial;
//   6. a regra de segurança (CSP) está ligada e bloqueia de verdade; em todas as etapas, com o CEP e o CNPJ (BrasilAPI
//      simulada), os Termos dentro da página e o Google Analytics (simulado) depois do aceite, nenhum bloqueio.
// Uso (precisa do Playwright): node scripts/contratar_fluxo.mjs
import { abrirNavegador, servirSite } from './central_simulado.mjs';
import { contextoCsp, bloqueios, regraDa, provarBloqueio } from './csp_teste.mjs';
let falhas = 0; const ok = (c, m) => { if (!c) { console.log('✗ ' + m); falhas++; } else console.log('✓ ' + m); return c; };
const N8N = 'https://rxsync-n8nwithpostgres-a30144-187-127-49-110.sslip.io/webhook/';
const site = await servirSite(); const browser = await abrirNavegador();
// A BrasilAPI simulada: o CEP 80000-000 e o CNPJ de exemplo.
const outras = url => url.startsWith('https://brasilapi.com.br/api/cep/v2/80000000') ? { status: 200, contentType: 'application/json', body: JSON.stringify({ street: 'Rua do CEP', neighborhood: 'Centro', city: 'Curitiba', state: 'PR' }) }
  : url.startsWith('https://brasilapi.com.br/api/cnpj/v1/11222333000181') ? { status: 200, contentType: 'application/json', body: JSON.stringify({ razao_social: 'Clínica Teste Ltda' }) } : null;
const { ctx, chamadas: pedidos } = await contextoCsp(browser, { outras, responder: caminho => caminho === 'cadastro' ? { ok: true, cliente_id: 'RX-TESTE-0001' } : { ok: true },
  antes: { fn: () => { try { localStorage.setItem('rx_cookies', 'sim'); } catch (e) {} } } });
for (const p of ctx.pages()) await p.close();
const comBloqueio = [];
const anotar = async (p, onde) => { const b = await bloqueios(p); if (b.length) comBloqueio.push(onde + ': ' + b.join(' | ')); };
const nova = async () => { const p = await ctx.newPage(); p.setDefaultTimeout(30000); p.on('pageerror', e => erros.push(String(e))); return p; };
const erros = [];
const chegou = async f => { for (const fim = Date.now() + 30000; Date.now() < fim; await new Promise(r => setTimeout(r, 50))) if (pedidos.some(f)) return pedidos.find(f); return null; };
// O que a página entregou ao Google Analytics (o script do Google não carrega aqui: só a fila de comandos).
const configGA = p => p.evaluate(() => (Array.from(window.dataLayer || []).map(a => Array.from(a)).find(a => a[0] === 'config') || [])[2] || null);
const marcado = (p, sel) => p.locator(sel).evaluate(b => b.className.includes('bg-primary-900'));

// 1 e 2. Plano, ciclo e Google Analytics
let page = await nova();
await page.goto(site.base + `/contratar.html?plano=gestao&ciclo=anual`);
ok(await marcado(page, '[data-plano="gestao"]') && await marcado(page, '[data-ciclo="anual"]') && !(await marcado(page, '[data-plano="essencial"]')), 'o plano (Gestão) e o ciclo (anual) vêm do endereço');
ok(/default-src 'none'/.test(await regraDa(page)) && /frame-src 'self'/.test(await regraDa(page)) && await provarBloqueio(page), 'a regra de segurança está na página (com os Termos dentro) e bloqueia de verdade');
await page.waitForFunction(() => (window.dataLayer || []).some(a => a[0] === 'config'));
await page.waitForFunction(() => window.__gaCarregou === true);
ok(true, 'com o aceite, o script do Google (simulado) carrega');
let ga = await configGA(page);
ok(ga && /plano=gestao/.test(ga.page_location) && /ciclo=anual/.test(ga.page_location), 'Google Analytics: o endereço vai com o plano e o ciclo (' + (ga && ga.page_location || '').replace(site.base, '') + ')');

// 3. Etapa 1: os campos são conferidos antes de seguir
// Auditoria de 01/11/2026, FD-33: a Implantação completa fica no passo do plano, e o preço diz quando ela está marcada.
ok(await page.locator('section[data-etapa="1"] #querImplantacao').count() === 1 && await page.locator('section[data-etapa="5"] #querImplantacao').count() === 0, 'a Implantação completa fica no passo 1 (o plano), não no Confira suas respostas');
await page.check('#querImplantacao');
ok((await page.locator('#precoDetalhe').textContent()).includes('Implantação completa'), 'marcada, o preço do passo 1 diz "+ R$ … da Implantação completa"');
await page.uncheck('#querImplantacao');
ok(!(await page.locator('#precoDetalhe').textContent()).includes('Implantação completa'), 'desmarcada, o preço volta');
await page.locator('section[data-etapa="1"] .proximo').click();   // passo 1: o plano
await page.locator('section[data-etapa="2"] .proximo').click();
ok(await page.locator('.msg-erro.on').count() >= 3 && await page.locator('section[data-etapa="2"]').evaluate(s => s.classList.contains('ativa')), 'etapa 1 vazia: mostra os erros e não segue');
await page.fill('#nome', 'Maria Teste Silva'); await page.fill('#clinica', 'Clínica Teste'); await page.fill('#email', 'maria@exemplo.test'); await page.fill('#whatsapp', '41999990000');
// rxsync-sistema DEC-259: a caixa do WhatsApp fica no passo do contato, desmarcada; a campanha da chegada (na aba) vai junto.
ok(await page.locator('section[data-etapa="2"] #aceiteWhatsapp').count() === 1 && !(await page.isChecked('#aceiteWhatsapp')), 'a caixa do WhatsApp fica no passo do contato, desmarcada (DEC-259)');
await page.check('#aceiteWhatsapp');
await page.evaluate(() => sessionStorage.setItem('rx_utm', JSON.stringify({ utm_source: 'google', utm_campaign: 'teste' })));
await page.locator('section[data-etapa="2"] .proximo').click();
await page.locator('section[data-etapa="3"].ativa').waitFor();
const lead = await chegou(p => p.caminho === 'cadastro' && p.corpo._evento === 'lead');
ok(lead && lead.corpo.aceite_whatsapp === true && lead.corpo.utm_source === 'google' && lead.corpo.utm_campaign === 'teste', 'etapa 1: o contato vai com a caixa do WhatsApp marcada e a campanha da chegada (DEC-259)');
ok(lead && lead.corpo.plano === 'Gestao' && lead.corpo._ciclo === 'anual' && lead.corpo.telefone === '41999990000' && lead.corpo._origem === 'direto' && !Object.keys(lead.corpo).some(k => /^origem_/.test(k)), 'etapa 1: o contato é registrado com o plano, o ciclo e o telefone só com dígitos, sem a origem do clique nem a do anúncio');

// Etapa 2: CNPJ e CPF conferidos
let buscou = false;
const etapa2 = async (cnpj, cpf) => {
  await page.evaluate(() => { document.getElementById('cepMsg').textContent = ''; });
  for (const [id, v] of [['cnpj', cnpj], ['razao', 'Clínica Teste Ltda'], ['cep', '80000-000']]) await page.fill('#' + id, v);
  // Espera a busca do CEP terminar antes de seguir: ela põe o foco no número, e o que fosse digitado iria para lá.
  await page.waitForFunction(() => /Endereço encontrado|Não localizei/.test(document.getElementById('cepMsg').textContent));
  await page.fill('#cpf', cpf);
  if (!buscou) { await page.locator('#blocoEndereco:not(.hidden)').waitFor(); buscou = await page.inputValue('#logradouro') === 'Rua do CEP'; ok(buscou, 'o CEP busca o endereço (BrasilAPI simulada)'); }
  await page.evaluate(() => { document.getElementById('blocoEndereco').className = 'space-y-4'; });
  for (const [id, v] of [['logradouro', 'Rua de Teste'], ['numero', '10'], ['bairro', 'Centro'], ['cidade', 'Curitiba'], ['uf', 'PR']]) await page.fill('#' + id, v);
  await page.locator('section[data-etapa="3"] .proximo').click();
};
await etapa2('11.222.333/0001-80', '000.000.001-90');
ok(await page.locator('#cnpj.erro').count() === 1 && await page.locator('#cpf.erro').count() === 1 && await page.locator('section[data-etapa="3"].ativa').count() === 1, 'etapa 2: CNPJ e CPF com dígito errado são recusados');
await etapa2('11.222.333/0001-81', '000.000.001-91');
await page.locator('section[data-etapa="4"].ativa').waitFor();
ok(true, 'etapa 2: com CNPJ e CPF válidos, segue para os Termos');
await page.frameLocator('#frameTermos').locator('[data-cli="rep"]').filter({ hasText: 'Maria Teste Silva' }).waitFor({ state: 'attached' });
ok(true, 'os Termos aparecem dentro da página, com os dados de quem contrata');
await anotar(page, 'etapas 1 a 3');

// 4. Etapa 3: só manda com os dois aceites
await page.locator('section[data-etapa="4"] .proximo').click();   // dos Termos para o Confira suas respostas
await page.locator('section[data-etapa="5"].ativa').waitFor();
ok(/Maria Teste Silva/.test(await page.locator('#resumo').textContent()), 'Confira suas respostas mostra o que foi digitado');
ok(/Implantação completa\s*Não/.test(await page.locator('#resumo').textContent()), 'Confira suas respostas tem a linha "Implantação completa: Não", com "Alterar"');
await page.click('#btnTeste');
await page.locator('#erroAceite:not(.hidden)').waitFor();
ok(!pedidos.some(p => p.corpo._evento === 'aceite'), 'sem os aceites, mostra o aviso e não manda nada');
await page.check('#aceiteTermos'); await page.check('#aceiteDpa'); await page.click('#btnTeste');
await page.locator('#sucesso:not(.hidden)').waitFor();
const aceite = await chegou(p => p.caminho === 'cadastro' && p.corpo._evento === 'aceite');
ok(aceite && aceite.corpo.modalidade === 'teste' && aceite.corpo.cliente_id === 'RX-TESTE-0001' && aceite.corpo.plano === 'Gestao' && aceite.corpo._ciclo === 'anual',
  'teste grátis: o cadastro vai com o plano, o ciclo e o código do contato da etapa 1');
ok(aceite && aceite.corpo.cnpj === '11222333000181' && aceite.corpo.representante_cpf === '00000000191' && aceite.corpo.telefone === '41999990000', 'CNPJ, CPF e telefone vão só com dígitos');
ok(aceite && aceite.corpo.versao_termos === '2026-12-v10' && aceite.corpo.aceite_dpa === 'SIM' && aceite.corpo._origem === 'direto' && !Object.keys(aceite.corpo).some(k => /^origem_/.test(k)) && aceite.origem === 'rxsync-site-2026', 'com a versão dos Termos e o aceite do acordo de dados, sem a origem do clique nem a do anúncio');
ok(aceite && aceite.corpo.aceite_whatsapp === true && aceite.corpo.utm_campaign === 'teste', 'o cadastro leva a caixa do WhatsApp e a campanha (DEC-259)');
ok(aceite && aceite.corpo.implantacao_completa === false && aceite.corpo.aceite_novidades === false && aceite.corpo.valor_setup === '0', 'as caixas da Implantação completa e dos e-mails de novidades vêm desmarcadas (rxsync-sistema DEC-182 e DEC-183)');
ok(await page.locator('#sucessoTitulo').textContent() === 'Teste grátis registrado', 'a tela de sucesso do teste grátis aparece');
await anotar(page, 'aceite e sucesso');

// 5. "Voltar aos planos" leva à página inicial.
await page.goto(site.base + '/contratar.html?plano=essencial&ciclo=mensal');
ok(await page.getAttribute('#voltarPlanos', 'href') === '/#precos', '"Voltar aos planos" leva aos preços da página inicial');
await page.click('#voltarPlanos');
await page.waitForURL(u => u.pathname === '/');
await page.waitForFunction(() => (window.dataLayer || []).some(a => a[0] === 'config'));
ga = await configGA(page);
ok(ga && /contratar\.html\?plano=essencial&ciclo=mensal$/.test(ga.page_referrer), 'página inicial: o Google recebe a página anterior (' + (ga && ga.page_referrer || '').replace(site.base, '') + ')');
await anotar(page, 'página inicial');
ok(!comBloqueio.length, 'com a regra ligada, nenhum bloqueio em toda a contratação' + (comBloqueio.length ? ': ' + comBloqueio.join(' · ') : ''));
ok(!erros.length, 'sem erro de script na página' + (erros.length ? ': ' + erros.join(' | ') : ''));
await browser.close(); site.fechar();
console.log(falhas ? `${falhas} falha(s).` : 'Tudo certo: contratação pela tela.');
process.exit(falhas ? 1 : 0);
