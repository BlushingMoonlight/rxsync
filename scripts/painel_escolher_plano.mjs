// Painel (rxsync-sistema DEC-283, o CP-4 do cadastro progressivo): confere pela tela, com o n8n e a consulta pública
// SIMULADOS aqui (nada sai para a internet; clínica, pessoas, CNPJ e CEP inventados),
//   1. a conta em teste sem plano chega ao pagar em 2 toques de Hoje ("Pagar" e "Escolher o plano"), sem o "Mudar de
//      plano" nem o "Quero continuar: gerar pagamento" de hoje;
//   2. Conta › Plano e pagamento › "Escolher o plano": o CNPJ preenche a razão social e o endereço; o plano, o ciclo e a
//      Implantação completa vão ao 24 (assinatura_escolher_plano) só com dígitos no documento e no CEP; depois volta a
//      Plano e pagamento, gerando o pagamento;
//   3. o CPF ou CNPJ errado não sai da página; o CNPJ que a consulta não acha pede a razão social; o campo que o servidor
//      recusa fica marcado;
//   4. antes de a assistente ir ao ar, a página não mostra o botão;
//   6. o resumo do contrato antes de pagar (DEC-302): os 4 pontos, com a Implantação completa e a franquia que o servidor
//      manda, o prazo que segue o ciclo, os 7 dias para desistir e o link para os Termos;
//   5. o caminho de hoje não muda: a conta com plano (em dia e em teste) não vê "Escolher o plano" e continua com o
//      "Mudar de plano" e o "Quero continuar: gerar pagamento".
// Com FOTOS=pasta, grava as fotos da página em 390, 820 e 1024 px, claro e escuro, para o PR.
// Roda no Chrome e, com NAVEGADOR=webkit, no motor do Safari. Uso (precisa do Playwright): node scripts/painel_escolher_plano.mjs
import fs from 'node:fs'; import path from 'node:path';
import { abrirNavegador, servirSite } from './central_simulado.mjs';
let falhas = 0; const ok = (c, m) => { if (!c) { console.log('✗ ' + m); falhas++; } else console.log('✓ ' + m); return c; };
const N8N = 'https://rxsync-n8nwithpostgres-a30144-187-127-49-110.sslip.io/webhook/';
const BRASILAPI = 'https://brasilapi.com.br/api/';
const SEM_PLANO = { situacao: 'teste', sem_plano: true, plano_chave: '', plano: '', forma: 'mensal', valor: '', trial_fim: '12/12/2026', primeira_cobranca: '12/12/2026',
  implantacao_valor: '999', email_cobranca: 'dono@clinica.test', franquia: 5000, abertas: [], historico: [] };

function responder(caminho, b, op) {
  if (caminho === 'painel-entrada') {
    if (b.acao === 'assistente_estado') return { ok: true, ativo: true, status: 'Ativo', pode_pausar: true };
    return { ok: true, pendente: false, versao: '2026-12-v16' };
  }
  if (caminho === 'autoedicao') {
    if (b.acao === 'abrir') return { ok: true, papel: 'dono', editaveis: { nome_exibicao: 'Clínica Inventada', fuso_horario: 'America/Sao_Paulo' },
      somenteLeitura: { plano: op.assin.plano || '', numero_whatsapp: '5548999990000' }, recursos: {}, limite_catalogo: 2000,
      conta: op.assin.situacao === 'teste' ? { situacao: 'em_teste', dias_restantes: 3, no_ar: !!op.assin.trial_fim } : { situacao: 'ativo', no_ar: true } };
    if (b.acao === 'assinatura_ver') return { ok: true, assinatura: op.assin };
    if (b.acao === 'assinatura_escolher_plano') { op.pedidos.push(b.dados); return op.resposta || { ok: true, mensagem: 'Gerando o seu pagamento...', recarregar_assinatura: true }; }
    return { ok: true, data: [] };
  }
  return { ok: true };
}

const site = await servirSite(); const browser = await abrirNavegador();
async function abrir(op) {
  op.pedidos = []; op.consultas = [];
  const ctx = await browser.newContext({ viewport: { width: op.largura || 390, height: 844 }, colorScheme: op.escuro ? 'dark' : 'light' });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('painel_sessao', 'a'.repeat(64)); } catch (e) {} });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => {
    const q = r.request(), url = q.url();
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
    if (url.startsWith(BRASILAPI)) {
      op.consultas.push(url.slice(BRASILAPI.length));
      const corpo = url.includes('cnpj/v1/11222333000181') ? { razao_social: 'Clínica Inventada Ltda', cep: '80000000', descricao_tipo_de_logradouro: 'Rua', logradouro: 'Inventada', numero: '10', complemento: '', bairro: 'Centro', municipio: 'Curitiba', uf: 'PR' }
        : url.includes('cep/v2/80000000') ? { street: 'Rua Inventada', neighborhood: 'Centro', city: 'Curitiba', state: 'PR' } : null;
      return r.fulfill({ status: corpo ? 200 : 404, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(corpo || { message: 'não encontrado' }) });
    }
    if (!url.startsWith(N8N)) return r.abort();
    let b = {}; try { b = JSON.parse(q.postData() || '{}'); } catch {}
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(responder(url.slice(N8N.length), b, op)) });
  });
  const page = await ctx.newPage(); page.setDefaultTimeout(15000);
  const erros = []; page.on('pageerror', e => erros.push(e.message));
  await page.goto(site.base + '/painel/#hoje'); await page.locator('#app').waitFor({ state: 'visible' }); await page.waitForTimeout(300);
  return { ctx, page, erros };
}
const ir = async (page, t) => { await page.evaluate(x => { location.hash = x; }, t); await page.locator(`section[data-tela="${t}"]`).waitFor({ state: 'visible' }); await page.waitForTimeout(250); };
const tela = (page, t) => page.locator(`section[data-tela="${t}"]`);

// 1 e 2. A conta sem plano: 2 toques de Hoje e o pagar completo.
{
  const op = { assin: SEM_PLANO }; const { ctx, page, erros } = await abrir(op);
  await page.locator('section[data-tela="hoje"]').getByRole('button', { name: 'Pagar', exact: true }).first().click();
  await tela(page, 'conta/assinatura').getByRole('button', { name: 'Escolher o plano' }).waitFor();
  ok(true, 'toque 1: "Pagar" em Hoje leva a Plano e pagamento, com "Escolher o plano"');
  const t = tela(page, 'conta/assinatura');
  ok(!(await t.getByText('Mudar de plano').count()) && !(await t.getByText('Quero continuar: gerar pagamento').count()), 'sem plano: sem o "Mudar de plano" e sem o "Quero continuar: gerar pagamento"');
  ok((await t.innerText()).includes('A primeira cobrança vence em 12/12/2026'), 'Plano e pagamento diz a data da primeira cobrança');
  await t.getByRole('button', { name: 'Escolher o plano' }).click();
  await tela(page, 'conta/assinatura/plano').locator('#plnIr').waitFor();
  ok(await page.evaluate(() => location.hash) === '#conta/assinatura/plano', 'toque 2: "Escolher o plano" abre a página do pagar (Conta › Plano e pagamento › Escolher o plano)');
  const p = tela(page, 'conta/assinatura/plano');
  ok(await p.locator('.btn.pri').count() === 1, 'uma ação principal na página: "Ir para o pagamento"');
  ok((await p.innerText()).includes('dono@clinica.test'), 'a página diz o e-mail que recebe o link');
  ok((await p.locator('#plnPlano button[aria-pressed="true"]').innerText()) === 'Gestão Inteligente' && (await p.locator('#plnForma button[aria-pressed="true"]').innerText()) === 'Mensal', 'começa no Gestão Inteligente, mensal (como a prancheta)');
  if (process.env.FOTOS) fs.mkdirSync(process.env.FOTOS, { recursive: true });
  // 6. O resumo do contrato, antes do botão.
  const r = p.locator('#plnResumo'), rt = await r.innerText();
  ok(['Prazo e cancelamento', 'Implantação completa', 'Limite de mensagens', 'O que a assistente não faz'].every(x => rt.includes(x + ':')), 'o resumo do contrato tem os 4 pontos');
  ok(rt.includes('no mensal, sem fidelidade') && rt.includes('30 dias de aviso') && rt.includes('desistir em até 7 dias depois do primeiro pagamento'), 'no mensal: sem fidelidade, 30 dias de aviso e os 7 dias para desistir');
  ok(/R\$\s999/.test(rt) && rt.includes('uma vez só') && rt.includes('até 5.000 por mês'), 'a Implantação completa e a franquia vêm do servidor (999 e 5.000)');
  ok(rt.includes('não dá diagnóstico') && !/garant|100\s*%|melhor/i.test(rt), 'o que a assistente não faz, sem promessa (linguagem do CFM)');
  ok(await r.locator('a[href="/termos/"][target="_blank"]').count() === 1, 'o resumo leva aos Termos de Uso (em outra aba)');
  ok(await page.evaluate(() => { const a = document.getElementById('plnResumo'), b = document.getElementById('plnIr'); return !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING); }), 'o resumo vem antes do "Ir para o pagamento"');
  await p.locator('#plnForma button', { hasText: 'Anual à vista' }).click();
  ok((await r.innerText()).includes('contrato é de 12 meses'), 'no anual: o resumo diz o contrato de 12 meses');
  await p.locator('#plnForma button', { hasText: 'Mensal' }).click();
  if (process.env.FOTOS) for (const [w, escuro] of [[390, false], [820, false], [1024, false], [390, true]]) {
    await page.setViewportSize({ width: w, height: 844 }); await page.emulateMedia({ colorScheme: escuro ? 'dark' : 'light' }); await page.waitForTimeout(150);
    await r.screenshot({ path: path.join(process.env.FOTOS, `cp5-resumo-contrato-${w}${escuro ? '-escuro' : ''}.png`) });
  }
  await page.setViewportSize({ width: 390, height: 844 }); await page.emulateMedia({ colorScheme: 'light' });
  // 3. O documento errado não sai da página.
  await p.locator('#plnDoc').fill('111.111.111-11'); await p.locator('#plnIr').click();
  ok(await p.locator('#plnDoc.com-erro').count() === 1 && (await p.locator('#plnDocErro').innerText()).includes('Este CPF não existe'), 'CPF inválido: o campo fica marcado, com a mensagem');
  ok(!op.pedidos.length, 'CPF inválido: nada vai ao servidor');
  await p.locator('#plnDoc').fill('11.444.777/0001-61'); await p.locator('#plnDoc').blur();
  await p.locator('#plnDocErro').filter({ hasText: 'Não achamos este CNPJ na consulta pública' }).waitFor();
  ok(true, 'CNPJ que a consulta não acha: pede para conferir ou preencher a razão social, sem travar');
  if (process.env.FOTOS) await page.screenshot({ path: path.join(process.env.FOTOS, 'cp4-escolher-plano-erro-390.png'), fullPage: true });
  // O CNPJ achado preenche a razão social e o endereço.
  await p.locator('#plnDoc').fill('11222333000181'); await p.locator('#plnDoc').blur();
  await page.waitForFunction(() => document.getElementById('plnNome').value === 'Clínica Inventada Ltda');
  ok(await p.locator('#plnDoc').inputValue() === '11.222.333/0001-81', 'o CNPJ fica com a máscara');
  ok(await p.locator('#plnCep').inputValue() === '80000-000' && await p.locator('#plnRua').inputValue() === 'Rua Inventada' && await p.locator('#plnCidade').inputValue() === 'Curitiba' && await p.locator('#plnUf').inputValue() === 'PR',
    'a consulta do CNPJ preenche a razão social, o CEP e o endereço');
  ok(op.consultas.some(c => c.startsWith('cnpj/v1/')), 'a consulta do CNPJ vai à BrasilAPI (permitida pela CSP do painel)');
  ok(!erros.some(e => /Content Security Policy|CSP/i.test(e)), 'sem bloqueio da CSP');
  await p.locator('#plnPlano button', { hasText: 'Essencial' }).click(); await p.locator('#plnForma button', { hasText: 'Anual em 12x' }).click();
  ok((await p.innerText()).includes('R$ 269,10/mês'), 'o preço muda com o plano e o ciclo (a cópia dos preços oficiais)');
  await p.locator('#plnCompl').fill('sala 2'); await p.locator('#plnImpl').check();
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'sem rolar para o lado em 390 px');
  await p.locator('#plnIr').click();
  await page.waitForFunction(() => location.hash === '#conta/assinatura');
  const d = op.pedidos[0] || {};
  ok(op.pedidos.length === 1 && d.plano === 'essencial' && d.forma === 'parcelado' && d.implantacao === true && d.documento === '11222333000181' && d.cep === '80000000'
    && d.nome === 'Clínica Inventada Ltda' && d.logradouro === 'Rua Inventada' && d.numero === '10' && d.complemento === 'sala 2' && d.cidade === 'Curitiba' && d.uf === 'PR',
    '"Ir para o pagamento" manda ao 24 o plano, o ciclo, a Implantação e quem paga, com o documento e o CEP só com dígitos' + (op.pedidos.length ? '' : ' (nada foi mandado)'));
  ok(!('valor' in d) && !('preco' in d), 'a página não manda valor: o preço é do servidor (tabela precos)');
  await page.getByText('Gerando o seu pagamento').first().waitFor();
  ok(true, 'depois do ok, volta a Plano e pagamento, gerando o pagamento');
  ok(!erros.length, 'sem erro de JavaScript (o pagar)' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}
// 3b. O campo que o servidor recusa fica marcado.
{
  const op = { assin: SEM_PLANO, resposta: { ok: false, campo: 'numero', mensagem: 'Escreva o número do endereço (ou "s/n").' } }; const { ctx, page, erros } = await abrir(op);
  await ir(page, 'conta/assinatura/plano'); const p = tela(page, 'conta/assinatura/plano');
  await p.locator('#plnDoc').fill('529.982.247-25'); await p.locator('#plnNome').fill('Ana Inventada'); await p.locator('#plnCep').fill('80000-000');
  await page.waitForFunction(() => document.getElementById('plnRua').value === 'Rua Inventada'); await p.locator('#plnNumero').fill('10');
  await p.locator('#plnIr').click();
  await p.locator('#plnNumero.com-erro').waitFor();
  ok((await p.locator('#plnNumeroErro').innerText()).includes('número do endereço') && await page.evaluate(() => location.hash) === '#conta/assinatura/plano', 'a recusa do servidor marca o campo e fica na página');
  ok(op.pedidos[0] && op.pedidos[0].documento === '52998224725' && op.pedidos[0].plano === 'gestao' && op.pedidos[0].forma === 'mensal' && op.pedidos[0].implantacao === false, 'com o CPF: o documento só com dígitos, o plano e o ciclo de começo, sem a Implantação');
  ok(!erros.length, 'sem erro de JavaScript (a recusa)' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}
// 6b. O servidor sem a franquia (o site publicado antes do 24): o resumo cita o Anexo I, sem número escrito à mão.
{
  const op = { assin: { ...SEM_PLANO, franquia: '' } }; const { ctx, page, erros } = await abrir(op);
  await ir(page, 'conta/assinatura/plano'); const rt = await page.locator('#plnResumo').innerText();
  ok(rt.includes('a franquia do mês do Anexo I dos Termos') && !rt.includes('5.000'), 'sem a franquia do servidor: o resumo cita o Anexo I dos Termos');
  ok(!erros.length, 'sem erro de JavaScript (sem a franquia)' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}
// 4. Antes de ir ao ar: sem o botão.
{
  const op = { assin: { ...SEM_PLANO, trial_fim: '', primeira_cobranca: '' } }; const { ctx, page, erros } = await abrir(op);
  await ir(page, 'conta/assinatura'); const t = tela(page, 'conta/assinatura');
  await t.getByText('O plano é escolhido depois que a assistente entrar no ar.').waitFor();
  ok(!(await t.getByRole('button', { name: 'Escolher o plano' }).count()), 'antes do go-live: sem o "Escolher o plano", com a explicação');
  await ir(page, 'conta/assinatura/plano');
  ok((await tela(page, 'conta/assinatura/plano').innerText()).includes('Conecte o WhatsApp primeiro') && !(await page.locator('#plnIr').count()), 'antes do go-live: a página do pagar explica e não mostra o formulário');
  ok(!erros.length, 'sem erro de JavaScript (antes do go-live)' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}
// 5. O caminho de hoje: a conta com plano.
for (const [nome, assin, espera] of [
  ['em dia', { situacao: 'em_dia', plano_chave: 'gestao', plano: 'Gestão Inteligente', forma: 'mensal', valor: '599', abertas: [], historico: [] }, 'Mudar para Essencial'],
  ['em teste com plano (o contratar de hoje)', { situacao: 'teste', plano_chave: 'essencial', plano: 'Essencial', forma: 'mensal', valor: '299', trial_fim: '12/12/2026', abertas: [], historico: [] }, 'Quero continuar: gerar pagamento']]) {
  const op = { assin }; const { ctx, page, erros } = await abrir(op);
  await ir(page, 'conta/assinatura'); const t = tela(page, 'conta/assinatura');
  await t.getByRole('button', { name: espera }).waitFor();
  ok(!(await t.getByRole('button', { name: 'Escolher o plano' }).count()), `conta ${nome}: sem o "Escolher o plano", com o "${espera}" de hoje`);
  await ir(page, 'conta/assinatura/plano');
  ok((await tela(page, 'conta/assinatura/plano').innerText()).includes('O plano desta conta já está escolhido') && !(await page.locator('#plnIr').count()), `conta ${nome}: a página do pagar só diz que o plano já está escolhido`);
  ok(!op.pedidos.length && !erros.length, `conta ${nome}: nada vai ao servidor e sem erro de JavaScript` + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}
// As fotos para o PR (FOTOS=pasta): a página preenchida pela consulta do CNPJ, em 390, 820 e 1024 px, claro e escuro.
if (process.env.FOTOS) for (const [lg, esc] of [[390, false], [820, false], [1024, false], [390, true], [820, true], [1024, true]]) {
  const op = { assin: SEM_PLANO, largura: lg, escuro: esc }; const { ctx, page } = await abrir(op);
  await ir(page, 'conta/assinatura/plano'); const p = tela(page, 'conta/assinatura/plano');
  await p.locator('#plnDoc').fill('11222333000181'); await p.locator('#plnDoc').blur();
  await page.waitForFunction(() => document.getElementById('plnNome').value === 'Clínica Inventada Ltda'); await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(process.env.FOTOS, `cp4-escolher-plano-${lg}${esc ? '-escuro' : ''}.png`), fullPage: true });
  await ctx.close();
}
await browser.close(); site.fechar();
console.log(falhas ? `${falhas} falha(s).` : 'Tudo certo.');
process.exit(falhas ? 1 : 0);
