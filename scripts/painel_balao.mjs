// Painel (painel/, DEC-156): testa pela tela o balão do assistente de gestão (rxsync-sistema DEC-326), com o n8n SIMULADO
// aqui (nada sai para a internet):
//   1. o balão fica no canto de baixo (sem o ícone no alto), ao lado da ação fixa no celular, sem cobri-la, e com o nome
//      do iPad em diante;
//   2. o primeiro toque mostra a apresentação (3 passos, os exemplos do plano); "Começar" marca como vista no servidor
//      (tour_marcar, assistente_gestao) e abre a conversa; fechar e abrir de novo não mostra outra vez; "Como funciona" revê;
//   3. o "Desfazer" do "O que mudou" manda o número da proposta ao workflow 13 e mostra o que foi desfeito;
//   4. a resposta que chega com a conversa fechada põe o número no balão;
//   5. no Essencial: o balão também; a conversa sem a linha do WhatsApp nem os documentos; os exemplos do plano; tocar num
//      exemplo começa a conversa com ele; a Conta sem o recado aos pacientes nem o resumo do dia;
//   6. ao abrir a conversa (depois de recarregar, ou outra pessoa da equipe), o "O que mudou" volta com o "Desfazer" do que
//      ainda dá para desfazer (a lista do workflow 13); a recusa de vez deixa o botão desligado, a passageira não; o toque
//      entra no histórico da conversa;
//   7. Conta › Assistente de gestão explica como chamar no WhatsApp (rxsync-sistema DEC-498), com o nome da "Primeira
//      mensagem" da clínica; sem um nome claro, só "assistente"; no Essencial e desligado, não aparece. PASTA_FOTOS grava as fotos.
// Uso (precisa do Playwright): node scripts/painel_balao.mjs
import { abrirNavegador, servirSite } from './central_simulado.mjs';
let falhas = 0; const ok = (c, m) => { if (!c) { console.log('✗ ' + m); falhas++; } else console.log('✓ ' + m); return c; };
const N8N = 'https://rxsync-n8nwithpostgres-a30144-187-127-49-110.sslip.io/webhook/';
const SESSAO = 'a'.repeat(64);
const site = await servirSite(); const browser = await abrirNavegador();
const erros = [];

async function abrir(plano, largura, op = {}) {
  const chamadas = [];
  const gestao = plano !== 'Essencial';
  const responder = (caminho, b) => {
    chamadas.push({ caminho, ...b });
    if (caminho === 'autoedicao' && b.acao === 'abrir') return { ok: true, papel: 'dono', somenteLeitura: { plano },
      editaveis: { nome_exibicao: 'Clínica Balão', fuso_horario: 'America/Sao_Paulo', assistente_dono_ativa: op.desligado ? '' : 'SIM', dono_pode_editar: 'SIM', dono_whatsapp: gestao ? '48999990000' : '', saudacao: op.saudacao || '' },
      recursos: { pacientes: gestao, assistente_dono: gestao, assistente_painel: true, assistente_limite_dia: gestao ? 60 : 20 } };
    if (caminho === 'painel-entrada' && b.acao === 'tour_ler') return { ok: true, tour: op.visto ? { assistente_gestao: 'visto', '*': 'pulado' } : { '*': 'pulado' } };
    if (caminho === 'assistente-dono') {
      if (b.desfazer === 'listar') return { ok: true, desfazer_lista: op.lista || [] };
      if (b.desfazer === '8') return { ok: true, resposta: 'O "Desfazer" vale por 24 horas, e esse prazo passou. Mude em Assistente › Valores, convênios e regras.', desfeito: false, erro: 'vencida' };
      if (b.desfazer === '9') return { ok: true, resposta: 'Essa mudança já está sendo desfeita. Espere um instante.', desfeito: false, erro: 'em_andamento' };
      if (b.desfazer) return { ok: true, resposta: 'Desfeito: Preços voltou a ficar como estava (Consulta particular: R$ 350).', desfeito: true, mudou: ['Ajuste desfeito: Preços'], areas: ['ajustes'] };
      if (/^Sim, confirmo/.test(b.mensagem)) return { ok: true, resposta: 'Pronto. A assistente já usa o valor novo.', confirmar: false, mudou: ['Ajuste do painel alterado'], areas: ['ajustes'],
        desfazer: [{ proposta: '7', o_que: 'Preços (Assistente › Valores, convênios e regras)' }] };
      return { ok: true, resposta: 'Vou mudar os *Preços*: de R$ 350 para R$ 280. Confirma?', confirmar: true, mudou: [], areas: [] };
    }
    if (caminho === 'integracao-agenda') return { ok: true, conectado: false };
    return { ok: true, data: [] };
  };
  const ctx = await browser.newContext({ viewport: { width: largura, height: largura < 700 ? 844 : 1100 } });
  await ctx.addInitScript(s => { try { sessionStorage.setItem('painel_sessao', s); } catch (e) {} }, SESSAO);
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, async r => {
    const q = r.request();
    if (!q.url().startsWith(N8N)) return r.abort();
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
    let b = {}; try { b = JSON.parse(q.postData() || '{}'); } catch {}
    if (b.mensagem === 'devagar') await new Promise(f => setTimeout(f, 700));
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(responder(q.url().slice(N8N.length), b)) });
  });
  const page = await ctx.newPage(); page.setDefaultTimeout(8000); page.on('pageerror', e => erros.push(String(e)));
  await page.goto(site.base + '/painel/#' + (op.rota || 'hoje')); await page.locator('#btnBalao').waitFor();
  return { page, ctx, chamadas };
}
const chat = page => page.locator('#painelChat');

// 7. como chamar no WhatsApp
for (const [saudacao, nome] of [['Oi! Aqui é a Rúbia, assistente virtual da Clínica Balão.', 'Rúbia'], ['Olá! Aqui é a assistente virtual da Clínica Balão.', ''], ['Aqui é a Balão, tudo bem?', ''], ['Sou a Clínica Balão.', '']]) {
  const { page, ctx } = await abrir('Gestão', 390, { visto: true, rota: 'conta/gestao', saudacao });
  const c = page.locator('#comoChamar'); await c.waitFor();
  const t = await c.textContent(), ex = nome || 'Assistente';
  ok(t.includes('“' + ex + ', como está a agenda de amanhã?”') && t.includes(nome ? 'começa com “Rúbia” ou “assistente”' : 'começa com “assistente”') && t.includes('O resto ele ignora') && (!!nome || t.includes('Para chamar por um nome')), 'Como chamar: ' + (nome || 'sem nome claro, só "assistente"') + ' (' + saudacao + ')');
  if (nome) { await page.click('#btnBalao'); await page.locator('#chatTexto').waitFor(); ok((await chat(page).textContent()).includes('comece a mensagem com “Rúbia”.'), 'o balão ensina com o nome da clínica');
    await chat(page).getByRole('button', { name: 'Fechar' }).click();
    await c.getByRole('button', { name: 'Assistente › Jeito de conversar' }).click(); await page.locator('#campo_saudacao').waitFor();
    await page.fill('#campo_saudacao', 'Aqui é a Lia, tudo bem?'); await page.locator('#campo_saudacao').blur(); await page.waitForTimeout(300);
    await page.evaluate(() => { location.hash = 'conta/gestao'; }); await c.waitFor();
    ok((await c.textContent()).includes('“Lia, como está') && await c.count() === 1, 'mudou a "Primeira mensagem": o nome muda junto'); }
  await ctx.close();
}
for (const [plano, op] of [['Essencial', {}], ['Gestão', { desligado: true }]]) {
  const { page, ctx } = await abrir(plano, 390, { visto: true, rota: 'conta/gestao', ...op }); await page.locator('#fld_dono_whatsapp').waitFor({ state: 'attached' }); await page.waitForTimeout(200);
  ok(!(await page.locator('#comoChamar').isVisible()), plano + (op.desligado ? ', assistente desligado' : '') + ': sem o "Como chamar"'); await ctx.close();
}
for (const largura of [390, 820, 1024]) {
  const { page, ctx } = await abrir('Gestão', largura, { visto: true, rota: 'conta/gestao', saudacao: 'Oi! Aqui é a Rúbia, assistente virtual da Clínica Balão.' });
  await page.locator('#comoChamar').waitFor();
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), largura + ' px: sem rolar para o lado');
  if (process.env.PASTA_FOTOS) { await page.locator('#comoChamar').scrollIntoViewIfNeeded(); await page.waitForTimeout(300); await page.screenshot({ path: process.env.PASTA_FOTOS + '/como-chamar-' + largura + '.png', fullPage: largura > 390 }); }
  await ctx.close();
}

// 1. o lugar do balão
{
  const { page, ctx } = await abrir('Gestão', 390, { rota: 'agenda' });
  ok(await page.locator('header #btnChat, .topo #btnBalao').count() === 0, 'sem o ícone do assistente no alto');
  const fixa = page.locator('.acao-fixa:visible').first();
  if (await fixa.count()) {
    const a = await fixa.boundingBox(), b = await page.locator('#btnBalao').boundingBox();
    ok(a.x + a.width <= b.x && Math.abs((a.y + a.height / 2) - (b.y + b.height / 2)) < 12, 'celular: a ação fixa encolhe e o balão fica ao lado dela, na mesma linha');
  } else ok(false, 'a Agenda do celular tem a ação fixa');
  ok(!(await page.locator('#btnBalao .balao-rotulo').isVisible()), 'celular: só o desenho do balão (o nome fica para o leitor de tela)');
  await ctx.close();
  const p2 = await abrir('Gestão', 820, { visto: true });
  ok(await p2.page.locator('#btnBalao .balao-rotulo').isVisible(), 'iPad: o balão com o nome "Assistente de gestão"');
  await p2.ctx.close();
}

// 2 a 4. Gestão: a apresentação, a conversa, o "Desfazer" e o número no balão
{
  const { page, ctx, chamadas } = await abrir('Gestão', 390);
  await page.click('#btnBalao');
  await chat(page).getByText('1 de 3').waitFor();
  ok(await chat(page).getByText('Peça, em vez de procurar nos ajustes').isVisible(), 'primeira vez: a apresentação, passo 1 de 3');
  await chat(page).getByRole('button', { name: 'Continuar' }).click();
  const ex = await chat(page).locator('.apres-exemplo').allTextContents();
  ok(ex.length === 3 && /R\$\s280/.test(ex[0]) && ex[2].includes('Dra. Clara'), 'passo 2: os 3 exemplos do Gestão, do simples ao mais completo');
  await chat(page).getByRole('button', { name: 'Continuar' }).click();
  ok(await chat(page).getByText('Nada muda sem o seu “sim”').isVisible(), 'passo 3: nada muda sem o "sim" e o "Desfazer" por 24 horas');
  await chat(page).getByRole('button', { name: 'Começar' }).click();
  await page.locator('#chatTexto').waitFor();
  ok(chamadas.some(c => c.acao === 'tour_marcar' && c.dados && c.dados.tela === 'assistente_gestao' && c.dados.estado === 'visto'), '"Começar" marca a apresentação como vista no servidor (assistente_gestao)');
  const corpo = await chat(page).textContent();
  ok(corpo.includes('Também no WhatsApp da clínica, pelos números autorizados: comece a mensagem com “Assistente”.') && corpo.includes('documentos dos pacientes') && corpo.includes('Convida para voltar'), 'Gestão: a linha do WhatsApp, os documentos e as sugestões do plano');
  await chat(page).getByRole('button', { name: 'Fechar' }).click();
  await page.waitForTimeout(150);
  ok(await page.locator('#btnBalao').isVisible() && await page.evaluate(() => document.activeElement.id === 'btnBalao'), 'fechar: o balão volta, com o foco nele');
  await page.click('#btnBalao'); await page.locator('#chatTexto').waitFor();
  ok(await chat(page).locator('.apres').count() === 0, 'abrir de novo: direto na conversa');
  await chat(page).getByRole('button', { name: 'Como funciona' }).click();
  ok(await chat(page).getByText('1 de 3').isVisible(), '"Como funciona" revê a apresentação');
  await chat(page).getByRole('button', { name: 'Pular' }).click(); await page.locator('#chatTexto').waitFor();
  // 3. o "Desfazer"
  await page.fill('#chatTexto', 'A consulta particular passou para R$ 280.'); await page.click('#chatEnviar');
  await chat(page).getByRole('button', { name: 'Confirmar' }).click();
  const des = chat(page).getByRole('button', { name: 'Desfazer' });
  await des.waitFor();
  ok(await chat(page).getByText('Dá para desfazer por 24 horas.').isVisible(), '"O que mudou" com "Desfazer" e o prazo de 24 horas');
  await des.click();
  await chat(page).getByText('Ajuste desfeito: Preços').waitFor();
  const d = chamadas.filter(c => c.caminho === 'assistente-dono').pop();
  ok(d.desfazer === '7' && d.mensagem === '', '"Desfazer" manda o número da proposta ao workflow 13, sem mensagem');
  ok(await des.isDisabled(), 'depois de desfeito, o botão se desliga');
  // 4. a resposta que chega com a conversa fechada
  await page.fill('#chatTexto', 'devagar'); await page.click('#chatEnviar');
  await chat(page).getByRole('button', { name: 'Fechar' }).click();
  await page.locator('#balaoSelo').waitFor({ state: 'visible' });
  ok((await page.locator('#balaoSelo').textContent()) === '1', 'a resposta com a conversa fechada põe o número no balão');
  await page.click('#btnBalao');
  ok(await page.locator('#balaoSelo').isHidden(), 'abrir a conversa tira o número');
  await ctx.close();
}

// 5. Essencial
{
  const { page, ctx, chamadas } = await abrir('Essencial', 390, { visto: true });
  ok(await page.locator('#btnBalao').isVisible(), 'Essencial: o balão também');
  await page.click('#btnBalao'); await page.locator('#chatTexto').waitFor();
  const corpo = await chat(page).textContent();
  ok(!corpo.includes('WhatsApp') && !corpo.includes('documentos') && corpo.includes('Sábado agora atendemos'), 'Essencial: sem a linha do WhatsApp nem os documentos; as sugestões do plano');
  await chat(page).getByRole('button', { name: 'Como funciona' }).click();
  await chat(page).getByRole('button', { name: 'Continuar' }).click();
  const ex = chat(page).locator('.apres-exemplo');
  ok((await ex.allTextContents()).join(' ').includes('Assistente › Urgência e equipe'), 'Essencial: os exemplos do plano dele');
  await ex.first().click(); await page.locator('#chatTexto').waitFor();
  ok(await page.inputValue('#chatTexto') === 'Sábado agora atendemos das 8h às 12h.', 'tocar num exemplo começa a conversa com ele');
  ok(!chamadas.some(c => c.acao === 'tour_marcar'), 'rever a apresentação já vista não marca de novo');
  await page.evaluate(() => { document.querySelector('#painelChat [aria-label="Fechar"]').click(); location.hash = 'conta/gestao'; });
  await page.locator('#fld_dono_pode_editar, [data-campo="dono_pode_editar"], #campo_dono_pode_editar').first().waitFor({ state: 'attached' });
  const tela = await page.locator('#telas').textContent();
  ok(tela.includes('Até 20 perguntas por dia'), 'Essencial: Conta › Assistente de gestão diz o limite de 20 por dia');
  ok(!tela.includes('avisa os pacientes do dia'), 'Essencial: Conta › Assistente de gestão sem o recado aos pacientes');
  await page.evaluate(() => { location.hash = 'conta'; });
  await page.getByText('Seu assistente pessoal, aqui no painel').waitFor();
  ok(await page.getByText('Seu assistente pessoal e o resumo do dia').count() === 0, 'Essencial: a Conta sem o resumo do dia');
  await ctx.close();
}

// 6. o "Desfazer" ao abrir a conversa de novo
{
  const lista = [{ proposta: '8', o_que: 'Preços (Assistente › Valores, convênios e regras)', quando: 'hoje às 09:10' },
    { proposta: '9', o_que: 'Horário de funcionamento (Assistente › Jeito de conversar)', quando: 'hoje às 09:40' }];
  const { page, ctx, chamadas } = await abrir('Gestão', 820, { visto: true, lista });
  await page.click('#btnBalao'); await page.locator('#chatTexto').waitFor();
  const b8 = chat(page).getByRole('button', { name: 'Desfazer: Preços' }), b9 = chat(page).getByRole('button', { name: 'Desfazer: Horário de funcionamento' });
  await b8.waitFor();
  ok(chamadas.some(c => c.caminho === 'assistente-dono' && c.desfazer === 'listar'), 'abrir a conversa pede ao workflow 13 a lista do que dá para desfazer');
  ok(await chat(page).getByText('Preços, hoje às 09:10').isVisible() && await b9.isVisible(), 'o "O que mudou" volta com cada mudança, a hora e o "Desfazer"');
  await b8.click(); await chat(page).getByText('esse prazo passou').waitFor();
  ok(await b8.isDisabled(), 'recusa de vez (o prazo passou): o botão fica desligado');
  await b9.click(); await chat(page).getByText('já está sendo desfeita').waitFor();
  await page.waitForTimeout(100);
  ok(await b9.isEnabled(), 'recusa passageira (outro pedido em andamento): dá para tocar de novo');
  await page.fill('#chatTexto', 'E agora?'); await page.click('#chatEnviar');
  await chat(page).getByRole('button', { name: 'Confirmar' }).waitFor();
  const ult = chamadas.filter(c => c.caminho === 'assistente-dono' && c.mensagem === 'E agora?').pop();
  ok(ult && (ult.historico || []).some(h => h.de === 'dono' && h.texto === 'Desfazer: Preços'), 'o "Desfazer" entra no histórico da conversa');
  await ctx.close();
}
ok(!erros.length, 'sem erro de script na página' + (erros.length ? ': ' + erros.join(' | ') : ''));
await browser.close(); site.fechar();
console.log(falhas ? `${falhas} falha(s).` : 'Tudo certo: o balão do assistente de gestão.');
process.exit(falhas ? 1 : 0);
