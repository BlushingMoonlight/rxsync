// Painel (rxsync-sistema DEC-299, sql/149): o programa de indicação, conferido pela tela, com o n8n SIMULADO aqui (nada sai
// para a internet; clínicas e códigos inventados):
//   1. Conta mostra "Indicar uma clínica" só para o dono e só com o programa aberto (conta.indicacao), com os meses a usar;
//   2. a página: o link e o código, "Compartilhar o link" como a ação principal e "Copiar o link"; os meses grátis com a
//      cobrança que não vai sair; as indicações (sem o nome antes do pagamento); o vazio; a clínica que ainda não pode
//      indicar (sem link); as regras com o link dos Termos;
//   3. Plano e pagamento mostra o mês grátis por indicação e a linha "Indicar uma clínica";
//   4. sem erro de página.
// Com FOTOS=pasta, grava as fotos em 390, 820 e 1024 px, claro e escuro, para o PR.
// Roda no Chrome e, com NAVEGADOR=webkit, no motor do Safari. Uso (precisa do Playwright): node scripts/painel_indicacao.mjs
import fs from 'node:fs'; import path from 'node:path';
import { abrirNavegador, servirSite } from './central_simulado.mjs';
let falhas = 0; const ok = (c, m) => { if (!c) { console.log('✗ ' + m); falhas++; } else console.log('✓ ' + m); return c; };
const N8N = 'https://rxsync-n8nwithpostgres-a30144-187-127-49-110.sslip.io/webhook/';
const LINK = 'https://rxsync.com.br/contratar.html?indicacao=K7M4PX';
const CHEIA = { pode: true, codigo: 'K7M4PX', link: LINK, meses: { ganhos: 2, usados: 1, a_usar: 1 }, gratis: ['15/01/2027'], lista: [
  { nome: 'Clínica Bem Viver', estado: 'mes_ganho', pago_em: '20/11', libera_em: '27/11', ganho_em: '27/11' },
  { nome: 'Odonto Exemplo', estado: 'aguardando', pago_em: '02/12', libera_em: '09/12' },
  { nome: null, estado: 'em_teste' }, { nome: null, estado: 'nao_valeu' }] };
const VAZIA = { pode: true, codigo: 'K7M4PX', link: LINK, meses: { ganhos: 0, usados: 0, a_usar: 0 }, gratis: [], lista: [] };
const FECHADA = { pode: false, trial_fim: '2026-12-12' };

function responder(caminho, b, op) {
  if (caminho === 'painel-entrada') {
    if (b.acao === 'assistente_estado') return { ok: true, ativo: true, status: 'Ativo', pode_pausar: true };
    return { ok: true, pendente: false, versao: '2026-12-v14' };
  }
  if (caminho === 'autoedicao') {
    if (b.acao === 'abrir') return { ok: true, papel: op.papel || 'dono', editaveis: { nome_exibicao: 'Clínica Inventada', fuso_horario: 'America/Sao_Paulo' },
      somenteLeitura: { plano: 'Gestão Inteligente', numero_whatsapp: '5548999990000' }, recursos: {}, limite_catalogo: 2000,
      conta: { situacao: 'ativo', no_ar: true, indicacao: op.ind ? { pode: !!op.ind.pode, a_usar: (op.ind.meses || {}).a_usar || 0 } : null } };
    if (b.acao === 'assinatura_ver') return { ok: true, assinatura: { situacao: 'em_dia', plano_chave: 'gestao', plano: 'Gestão Inteligente', forma: 'mensal', valor: '599', abertas: [], historico: [],
      indicacao: op.ind && op.ind.pode ? { gratis: op.ind.gratis, a_usar: op.ind.meses.a_usar } : null } };
    if (b.acao === 'assinatura_indicacao') { op.pedidas++; return op.ind ? { ok: true, indicacao: op.ind } : { ok: false, mensagem: 'A indicação ainda não está aberta.' }; }
    return { ok: true, data: [] };
  }
  return { ok: true };
}

const site = await servirSite(); const browser = await abrirNavegador();
async function abrir(op) {
  op.pedidas = 0;
  const ctx = await browser.newContext({ viewport: { width: op.largura || 390, height: 844 }, colorScheme: op.escuro ? 'dark' : 'light' });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('painel_sessao', 'a'.repeat(64)); } catch (e) {} });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => {
    const q = r.request(), url = q.url();
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
    if (!url.startsWith(N8N)) return r.abort();
    let b = {}; try { b = JSON.parse(q.postData() || '{}'); } catch {}
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(responder(url.slice(N8N.length), b, op)) });
  });
  const page = await ctx.newPage(); page.setDefaultTimeout(15000);
  const erros = []; page.on('pageerror', e => erros.push(e.message));
  await page.goto(site.base + '/painel/#' + (op.rota || 'conta')); await page.locator('#app').waitFor({ state: 'visible' }); await page.waitForTimeout(400);
  return { ctx, page, erros };
}
const texto = p => p.locator('section.ativa, [data-tela].ativa, main').first().innerText().catch(() => p.locator('body').innerText());

// 1. A linha em Conta.
{
  const { ctx, page, erros } = await abrir({ ind: CHEIA });
  const linha = page.locator('#listaConta button.linha', { hasText: 'Indicar uma clínica' });
  ok(await linha.count() === 1 && /1 mês a usar/.test(await linha.innerText()), 'Conta: "Indicar uma clínica", com 1 mês a usar');
  await linha.click(); await page.waitForTimeout(400);
  ok(/#conta\/indicar$/.test(page.url()), 'a linha abre Conta › Indicar uma clínica (2 toques do painel)');
  const t = await page.locator('body').innerText();
  ok(t.includes('rxsync.com.br/contratar.html?indicacao=K7M4PX') && t.includes('K7M4PX'), 'o link e o código');
  const pri = page.locator('#indConteudo .btn.pri'); ok(await pri.count() === 1 && /Compartilhar o link/.test(await pri.innerText()), 'uma ação principal: "Compartilhar o link"');
  ok(await page.locator('#indConteudo button', { hasText: 'Copiar o link' }).count() === 1, '"Copiar o link" é o secundário');
  ok(t.includes('a cobrança de 15/01/2027 não vai sair'), 'os meses grátis: a cobrança que não vai sair');
  ok(t.includes('Clínica Bem Viver') && t.includes('Mês ganho') && t.includes('Odonto Exemplo') && t.includes('Aguardando'), 'as indicações pagas, com o nome e o estado');
  ok(t.includes('Uma clínica em teste') && t.includes('O nome aparece quando ela pagar.') && t.includes('Não valeu') && !/teste acabou/.test(t), 'a em teste sem o nome; o Não valeu sem o motivo');
  ok(await page.locator('#indConteudo a[href*="/termos/2026-12-v14.html#anexo-v"]').count() === 1, 'as regras com o link do Anexo V dos Termos');
  ok(!erros.length, 'sem erro de página' + (erros.length ? ': ' + erros.join('; ') : ''));
  await ctx.close();
}
// 2. O vazio, a que ainda não pode indicar, o programa fechado e a equipe.
{
  const { ctx, page } = await abrir({ ind: VAZIA, rota: 'conta/indicar' });
  const t = await page.locator('body').innerText();
  ok(t.includes('Nenhuma indicação ainda') && !t.includes('Seus meses grátis'), 'sem indicações: o vazio, sem os meses');
  await ctx.close();
}
{
  const { ctx, page } = await abrir({ ind: FECHADA, rota: 'conta/indicar' });
  const t = await page.locator('body').innerText();
  ok(t.includes('A indicação abre depois do primeiro pagamento.') && t.includes('12/12') && !t.includes('Compartilhar o link'), 'antes do primeiro pagamento: sem o link');
  await ctx.close();
}
{
  const { ctx, page } = await abrir({ ind: null });
  ok(await page.locator('#listaConta', { hasText: 'Indicar uma clínica' }).count() === 0, 'programa fechado: Conta sem a linha');
  await ctx.close();
}
{
  const { ctx, page } = await abrir({ ind: CHEIA, papel: 'equipe' });
  ok(await page.locator('#listaConta', { hasText: 'Indicar uma clínica' }).count() === 0, 'a equipe não vê a linha');
  await ctx.close();
}
// 3. Plano e pagamento.
{
  const { ctx, page } = await abrir({ ind: CHEIA, rota: 'conta/assinatura' });
  await page.locator('#assinConteudo .cartao h2').first().waitFor();
  const t = await page.locator('#assinConteudo').innerText();
  ok(t.includes('1 mês grátis por indicação. A cobrança de 15/01/2027 não vai sair.'), 'Plano e pagamento: o mês grátis por indicação');
  ok(await page.locator('#assinConteudo button.linha', { hasText: 'Indicar uma clínica' }).count() === 1, 'Plano e pagamento: a linha "Indicar uma clínica"');
  await ctx.close();
}
// As fotos para o PR (FOTOS=pasta).
if (process.env.FOTOS) {
  fs.mkdirSync(process.env.FOTOS, { recursive: true });
  for (const [lg, esc] of [[390, false], [820, false], [1024, false], [390, true], [820, true], [1024, true]]) {
    for (const [nome, op] of [['indicar', { ind: CHEIA, rota: 'conta/indicar' }], ['indicar-vazio', { ind: VAZIA, rota: 'conta/indicar' }], ['indicar-fechada', { ind: FECHADA, rota: 'conta/indicar' }],
      ['conta', { ind: CHEIA, rota: 'conta' }], ['plano', { ind: CHEIA, rota: 'conta/assinatura' }]]) {
      if (esc && nome !== 'indicar') continue;
      const { ctx, page } = await abrir({ ...op, largura: lg, escuro: esc }); await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(process.env.FOTOS, `ind-${nome}-${lg}${esc ? '-escuro' : ''}.png`), fullPage: true });
      await ctx.close();
    }
  }
}
await browser.close(); site.fechar();
console.log(falhas ? `${falhas} falha(s).` : 'Tudo certo.');
process.exit(falhas ? 1 : 0);
