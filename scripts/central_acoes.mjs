// Central RXSync: testa TODAS as ações pela tela, com o servidor SIMULADO (scripts/central_simulado.mjs).
// Para cada ação: abre o botão como o Jean faria, preenche, confirma e confere o que chegou ao "servidor":
//   - o nível (DEC-066): 1 = sem confirmação; 2 = confirmacao 'CONFIRMAR'; 3 = 'CONFIRMAR' + confirmacao_nome, com o
//     botão travado até o nome da clínica estar certo;
//   - os campos mandados (e que nada além do esperado foi junto).
// Confere também: interruptor de Ajustes num toque, com Desfazer; dados protegidos fora do armazenamento do navegador
// e escondidos quando a Central vai para o fundo; Desfazer do registro e da mensagem rápida.
// Uso (precisa do Playwright): node scripts/central_acoes.mjs
import { abrirNavegador, servirSite, entrar, CHAVES_LIGADAS, PRECOS_IA, NIVEIS, ficha } from './central_simulado.mjs';
let falhas = 0, feitos = 0; const ok = (c, m) => { if (!c) { console.log('✗ ' + m); falhas++; } return c; };
const NOME = 'Clínica Sorriso Odontologia Integrada';
const hoje = new Date().toISOString().slice(0, 10), daqui = n => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

const site = await servirSite(); const browser = await abrirNavegador();
const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true });
const page = await ctx.newPage(); page.setDefaultTimeout(6000); const erros = [];
page.on('pageerror', e => erros.push(String(e))); page.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
const chaves = CHAVES_LIGADAS(), chamadas = [];
let fichaExtra = {};
const respostas = { cliente: () => ({ ok: true, cliente: { ...ficha(), ...fichaExtra } }) };   // um caso pode trocar a resposta de uma ação
await entrar(page, site.base, chaves, chamadas, respostas);

const janela = '#camada .janela';
const botao = (nome, onde = '#conteudo') => page.locator(onde).getByRole('button', { name: nome, exact: true }).first();
async function abrir(rota, extra) {
  fichaExtra = extra || {};
  await page.evaluate(() => { while (document.querySelector('#camada .janela')) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
  await page.evaluate(r => { location.hash = r + '?' + Math.random(); location.hash = r; }, rota);
  await page.waitForFunction(() => !document.querySelector('#conteudo .esq') && document.querySelector('#conteudo h1'));
  await page.waitForTimeout(120);
}
const menu = async item => { await botao('Ações').click(); await page.locator('#camada .menu-acoes button', { hasText: item }).first().click(); };
// Espera a chamada da ação e devolve os dados.
async function chamada(acao, desde) {
  for (let i = 0; i < 60; i++) { const c = chamadas.slice(desde).find(x => x.acao === acao); if (c) return c.dados; await page.waitForTimeout(50); }
  return null;
}
// Um caso: abre, preenche a janela (se houver), confirma e confere nível e campos.
async function caso({ acao, rota, extra, abrirCom, campos = {}, nome, espera = {}, nivel, antes }) {
  nivel = nivel || NIVEIS[acao];
  await abrir(rota, extra);
  if (antes) await antes();
  const desde = chamadas.length;
  await abrirCom();
  if (nivel > 1 || Object.keys(campos).length) {
    await page.waitForSelector(janela);
    ok((await page.locator(janela + ' .nivel').count() > 0) === (nivel > 1), `${acao}: a janela mostra o nível ${nivel}`);
    for (const [k, v] of Object.entries(campos)) {
      const i = page.locator(`${janela} #c-${k}`);
      if (await i.evaluate(e => e.tagName) === 'SELECT') await i.selectOption(v); else await i.fill(v);
    }
    const conf = page.locator(`${janela} button[type=submit]`);
    if (nivel === 3) {
      ok(await conf.isDisabled(), `${acao}: nível 3 começa com o botão travado`);
      await page.fill(`${janela} #c-nome-clinica`, 'nome errado');
      ok(await conf.isDisabled(), `${acao}: nome errado não destrava`);
      // Sem diferença de maiúsculas e acentos.
      await page.fill(`${janela} #c-nome-clinica`, nome.toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, ''));
      ok(!(await conf.isDisabled()), `${acao}: o nome certo (sem acento, maiúsculo) destrava`);
    } else ok(await page.locator(`${janela} #c-nome-clinica`).count() === 0, `${acao}: nível ${nivel} não pede o nome`);
    await conf.click();
  } else ok(await page.locator(janela).count() === 0, `${acao}: nível 1 não abre janela de confirmação`);
  const d = await chamada(acao, desde);
  if (!ok(d, `${acao}: a ação não chegou ao servidor`)) return;
  feitos++;
  ok(nivel >= 2 ? d.confirmacao === 'CONFIRMAR' : d.confirmacao === undefined, `${acao}: confirmacao ${JSON.stringify(d.confirmacao)} no nível ${nivel}`);
  ok(nivel === 3 ? typeof d.confirmacao_nome === 'string' && d.confirmacao_nome.length > 0 : d.confirmacao_nome === undefined, `${acao}: confirmacao_nome ${JSON.stringify(d.confirmacao_nome)} no nível ${nivel}`);
  const resto = { ...d }; delete resto.confirmacao; delete resto.confirmacao_nome;
  ok(JSON.stringify(ordenar(resto)) === JSON.stringify(ordenar(espera)), `${acao}: campos enviados ${JSON.stringify(resto)}; esperado ${JSON.stringify(espera)}`);
  await page.waitForTimeout(150);
}
const ordenar = o => o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.keys(o).sort().map(k => [k, ordenar(o[k])])) : o;
const C = { cliente_id: 'CLI-001' }, M = 'motivo de teste';
const F = 'clientes/CLI-001';
// Formulário de grupo (details): abre, muda um campo, Salvar.
const grupo = (titulo, campo, valor) => async () => {
  const g = page.locator('#conteudo details.grupo', { has: page.locator('summary', { hasText: titulo }) }).first();
  await g.locator('summary').click(); const i = g.locator(`[id$="-${campo}"]`);
  if (await i.evaluate(e => e.tagName) === 'SELECT') await i.selectOption(valor); else await i.fill(valor);
  await g.getByRole('button', { name: 'Salvar' }).click();
};

// A folha "Editar o cadastro" (DEC-206): abre pelo menu Ações (ou pelo botão da aba Cadastro), muda os campos e toca Salvar.
const folha = (mudar, abrirFolha) => async () => {
  await (abrirFolha ? abrirFolha() : menu('Editar o cadastro'));
  await page.waitForSelector('#camada form[aria-labelledby="tit-cadastro"]');
  for (const [k, v] of Object.entries(mudar)) { const i = page.locator('#ed-' + k); if (await i.evaluate(e => e.tagName) === 'SELECT') await i.selectOption(v); else await i.fill(v); }
  await page.locator('#camada form[aria-labelledby="tit-cadastro"] button[type=submit]').click();
};

const CASOS = [
  // Cobrança (nível 3, menos a foto)
  { acao: 'plano_trocar', rota: F + '/cobranca', abrirCom: () => botao('Trocar o plano').click(), campos: { plano: 'gestao', motivo: M }, nome: NOME, espera: { ...C, plano: 'gestao', valor: '', motivo: M, combinado: '' } },
  { acao: 'preco_especial', rota: F + '/cobranca', abrirCom: () => botao('Preço especial').click(), campos: { valor: '249,00', motivo: M, combinado: 'por WhatsApp' }, nome: NOME, espera: { ...C, valor: '249,00', motivo: M, combinado: 'por WhatsApp' } },
  { acao: 'cobranca_vencimento', rota: F + '/cobranca', abrirCom: () => botao('Mudar vencimento').click(), campos: { data: daqui(10), motivo: M }, nome: NOME, espera: { ...C, cobranca_id: 'pay_abc123', data: daqui(10), motivo: M } },
  { acao: 'pagamento_receber_dinheiro', rota: F + '/cobranca', abrirCom: () => botao('Recebi em dinheiro').click(), campos: { motivo: M }, nome: NOME, espera: { ...C, cobranca_id: 'pay_abc123', valor: '299', data: hoje, motivo: M } },
  { acao: 'asaas_foto_atualizar', rota: F + '/cobranca', abrirCom: () => botao('Atualizar a foto agora').click(), espera: C },
  { acao: 'cobranca_proxima_data', rota: F + '/cobranca', abrirCom: () => botao('Data da próxima cobrança').click(), campos: { data: daqui(20), motivo: M }, nome: NOME, espera: { ...C, data: daqui(20), motivo: M } },
  { acao: 'implantacao_isentar', rota: F + '/cobranca', abrirCom: () => botao('Cancelar a cobrança da implantação').click(), campos: { motivo: M, combinado: 'na reunião' }, nome: NOME, espera: { ...C, motivo: M, combinado: 'na reunião' } },
  // Pix combinado fora do Asaas (DEC-226): marcar só na contratada (com o combinado); desmarcar na marcada (só o motivo)
  { acao: 'cobranca_pix_combinado', rota: F + '/cobranca', extra: { modalidade: 'contratado' }, abrirCom: () => botao('Marcar Pix combinado').click(), campos: { motivo: M, combinado: 'por telefone' }, nome: NOME, espera: { ...C, valor: 'SIM', motivo: M, combinado: 'por telefone' } },
  { acao: 'cobranca_pix_combinado', rota: F + '/cobranca', extra: { modalidade: 'contratado', pagamento_fora_asaas: true }, abrirCom: () => botao('Voltar a cobrar pelo Asaas').click(), campos: { motivo: M }, nome: NOME, espera: { ...C, valor: 'NAO', motivo: M } },
  { acao: 'teste_estender', rota: F + '/cobranca', abrirCom: () => botao('Estender o teste').click(), campos: { dias: '5', motivo: M }, nome: NOME, espera: { ...C, dias: '5', volta_depois_de: '', motivo: M, combinado: '' } },
  // rxsync-sistema DEC-451: antes de ir ao ar, o mesmo botão faz o teste contar da volta da clínica.
  { acao: 'teste_estender', rota: F + '/cobranca', extra: { go_live: null, fim_teste: null, status: 'Em implantação' }, abrirCom: () => botao('Estender o teste').click(), campos: { volta_depois_de: daqui(12), motivo: M }, nome: NOME, espera: { ...C, volta_depois_de: daqui(12), motivo: M, combinado: '' } },
  // Plano e recursos
  { acao: 'recurso_liberar', rota: F + '/recursos', abrirCom: () => botao('Liberar um recurso').click(), campos: { recurso: 'pesquisa', ate: daqui(30), motivo: M }, espera: { ...C, recurso: 'pesquisa', ate: daqui(30), motivo: M } },
  { acao: 'recurso_revogar', rota: F + '/recursos', abrirCom: () => botao('Revogar').click(), campos: { motivo: M }, espera: { ...C, id: 7, motivo: M } },
  { acao: 'cliente_editar_recursos', rota: F + '/recursos', abrirCom: grupo('O que ela faz', 'func_fila', 'NAO'), espera: { ...C, campos: { func_fila: 'NAO' } } },
  { acao: 'editar_limites', rota: F + '/recursos', abrirCom: grupo('Limites e franquia', 'franquia_mensagens', '8000'), espera: { ...C, campos: { franquia_mensagens: '8000' } } },
  { acao: 'editar_limites', nivel: 2, rota: F + '/recursos', abrirCom: grupo('Limites e franquia', 'limitar_franquia', 'SIM'), espera: { ...C, campos: { limitar_franquia: 'SIM' } } },
  { acao: 'franquia_aviso_registrar', rota: F + '/recursos', abrirCom: () => botao('Registrar que avisei a clínica').click(), espera: C },
  { acao: 'aviso_destino_definir', rota: F + '/recursos', antes: () => page.fill('#av-url', 'https://api.exemplo.com/avisos'), abrirCom: () => botao('Definir o endereço').click(), espera: { ...C, url: 'https://api.exemplo.com/avisos' } },
  { acao: 'aviso_destino_desligar', rota: F + '/recursos', abrirCom: () => botao('Desligar').click(), espera: C },
  // Cadastro
  { acao: 'cliente_editar_assistente', rota: F + '/cadastro', abrirCom: grupo('Assistente', 'servicos', 'Limpeza, clareamento e canal'), espera: { ...C, campos: { servicos: 'Limpeza, clareamento e canal' } } },
  { acao: 'cliente_editar_configuracoes', rota: F + '/cadastro', abrirCom: grupo('Configurações', 'fuso_horario', 'America/Manaus'), espera: { ...C, campos: { fuso_horario: 'America/Manaus' } } },
  // rxsync-sistema DEC-330 (sql/176): a frequência do resumo do teste, lista fechada (diário ou semanal).
  { acao: 'cliente_editar_configuracoes', rota: F + '/cadastro', abrirCom: grupo('Configurações', 'resumo_teste_frequencia', 'semanal'), espera: { ...C, campos: { resumo_teste_frequencia: 'semanal' } } },
  // O reenvio do onboarding tem um lugar só (AF-7): Ações › "Reenviar o onboarding".
  { acao: 'reenviar_onboarding', rota: F + '/cadastro', abrirCom: () => menu('Reenviar o onboarding'), espera: C },
  // O cadastro numa folha só (rxsync-sistema DEC-206): Ações › "Editar o cadastro"; trocar o e-mail de entrada sobe para o nível 3.
  { acao: 'cliente_editar_cadastro', rota: F, abrirCom: folha({ razao_social: 'Sorriso Odontologia Ltda' }), espera: { ...C, campos: { razao_social: 'Sorriso Odontologia Ltda' } } },
  { acao: 'cliente_editar_cadastro', nivel: 3, rota: F + '/cadastro', abrirCom: folha({ email_entrada: 'novo@exemplo.com', telefone: '48999990777' }, () => botao('Editar o cadastro').click()), nome: NOME,
    espera: { ...C, campos: { telefone: '48999990777' }, login_email: 'novo@exemplo.com' } },
  { acao: 'cliente_editar_cadastro', rota: F, extra: { interna: true }, abrirCom: folha({ modalidade: 'contratado' }), espera: { ...C, campos: {}, modalidade: 'contratado' } },
  // Menu "Ações" da ficha
  { acao: 'situacao_pausar', rota: F, abrirCom: () => menu('Pausar'), espera: C },
  { acao: 'situacao_retomar', rota: F, extra: { ativo: false }, abrirCom: () => menu('Retomar'), espera: C },
  { acao: 'situacao_reativar', rota: F, extra: { status: 'Suspenso' }, abrirCom: () => menu('Reativar'), espera: C },
  { acao: 'situacao_suspender', rota: F, abrirCom: () => menu('Suspender'), campos: { suspensao_motivo: 'inadimplencia', motivo: M }, nome: NOME, espera: { ...C, suspensao_motivo: 'inadimplencia', motivo: M } },
  { acao: 'cancelamento_agendar', rota: F, abrirCom: () => menu('Agendar o cancelamento'), campos: { data: daqui(15), motivo: M }, nome: NOME, espera: { ...C, data: daqui(15), motivo: M } },
  { acao: 'cancelamento_desfazer', rota: F, extra: { cancelar_em: daqui(15) }, abrirCom: () => menu('Desfazer o cancelamento'), espera: C },
  { acao: 'link_painel_reenviar', rota: F, abrirCom: () => menu('Reenviar o endereço do painel'), espera: C },
  { acao: 'conversas_enviar', rota: F, abrirCom: () => menu('Enviar os dados ao e-mail do cadastro'), espera: C },
  { acao: 'link_painel_novo', rota: F, abrirCom: () => menu('Encerrar todos os acessos'), nome: NOME, espera: C },
  { acao: 'cobranca_teste_definir', rota: F, abrirCom: () => menu('Usar como clínica de teste'), nome: NOME, espera: C },
  // Excluir e marcar clínicas (sql/086, DEC-190): de verdade encerra hoje (com o motivo); de teste, na hora; várias de teste pela lista
  { acao: 'cliente_marcar_teste', rota: F, abrirCom: () => menu('É uma clínica de teste'), nome: NOME, espera: C },
  // DEC-205: a de verdade sem o pedido encerra hoje; a pedido dela (e como pediu), apaga na hora
  { acao: 'cliente_excluir', rota: F, abrirCom: () => menu('Excluir a clínica'), campos: { motivo: M }, nome: NOME, espera: { ...C, a_pedido: 'false', motivo: M, combinado: '' } },
  { acao: 'cliente_excluir', rota: F, abrirCom: () => menu('Excluir a clínica'), campos: { a_pedido: 'true', motivo: M, combinado: 'e-mail do dono' }, nome: NOME, espera: { ...C, a_pedido: 'true', motivo: M, combinado: 'e-mail do dono' } },
  // Congelar, renovar e reativar (DEC-206)
  { acao: 'cliente_congelar', rota: F, extra: { modalidade: 'contratado' }, abrirCom: () => menu('Congelar'), campos: { motivo: M, combinado: 'e-mail de 10/11' }, nome: NOME, espera: { ...C, motivo: M, combinado: 'e-mail de 10/11' } },
  { acao: 'cliente_congelar_renovar', rota: F, extra: { status: 'Congelado', ativo: false, congelado: { desde: daqui(-10), ate: daqui(80), sugerido: daqui(5) } }, abrirCom: () => menu('Renovar o congelamento'), espera: { ...C, combinado: '' } },
  { acao: 'cliente_descongelar', rota: F, extra: { status: 'Congelado', ativo: false, congelado: { desde: daqui(-10), ate: daqui(80), sugerido: daqui(5) } }, abrirCom: () => menu('Reativar'), campos: { vencimento: daqui(7) }, nome: NOME,
    espera: { ...C, vencimento: daqui(7), motivo: '' } },
  // DEC-215 (rxsync-sistema sql/103): no plano anual à vista, o vencimento vai até o sugerido, mesmo depois dos 90 dias
  { acao: 'cliente_descongelar', rota: F, extra: { status: 'Congelado', ativo: false, ciclo: 'anual', forma_pagamento: 'avista', congelado: { desde: daqui(-10), ate: daqui(80), sugerido: daqui(200) } },
    abrirCom: () => menu('Reativar'), campos: { vencimento: daqui(200) }, nome: NOME, espera: { ...C, vencimento: daqui(200), motivo: '' } },
  { acao: 'cliente_excluir', rota: F, extra: { interna: true }, abrirCom: () => menu('Excluir a clínica'), nome: NOME, espera: C },
  // rxsync-sistema sql/232 (DEC-422): o lead repetido de uma conta sai só com o motivo (sem o "a pedido" nem o combinado);
  // com algo fora do banco, segue o caminho de sempre, com os campos de antes.
  { acao: 'cliente_excluir', rota: F, extra: { status: 'Lead sem aceite', lead_repetido: { conta: 'CLI-002', por: 'o mesmo telefone', fora: false } }, abrirCom: () => menu('Excluir a clínica'), campos: { motivo: M }, nome: NOME, espera: { ...C, motivo: M } },
  { acao: 'cliente_excluir', rota: F, extra: { status: 'Lead sem aceite', lead_repetido: { conta: 'CLI-002', por: 'o mesmo e-mail', fora: true } }, abrirCom: () => menu('Excluir a clínica'), campos: { motivo: M }, nome: NOME, espera: { ...C, a_pedido: 'false', motivo: M, combinado: '' } },
  { acao: 'cliente_excluir_lote', rota: 'clientes', antes: async () => { await page.locator('.filtros button', { hasText: 'Clínicas de teste' }).click(); await botao('Selecionar').click();
      await page.locator('.linha.cli.sel input[type=checkbox]').first().check(); }, abrirCom: () => botao(/^Excluir as selecionadas/).click(), campos: { quantas: '1' }, nome: 'EXCLUIR',
    espera: { ids: ['RX-TESTE-INTERNA'], quantas: '1' } },
  { acao: 'cobranca_teste_definir', nivel: 2, rota: F, antes: async () => { chaves.cobranca_teste_cliente = 'CLI-001'; await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await page.waitForTimeout(300); await abrir(F); },
    abrirCom: () => menu('Deixar de ser a clínica de teste'), espera: { cliente_id: '' } },
  // API (Enterprise)
  { acao: 'chave_api_limites', rota: 'api', abrirCom: () => botao('Limites').click(), campos: { limite_minuto: '120', limite_dia: '9000' }, espera: { id: 3, limite_minuto: '120', limite_dia: '9000' } },
  { acao: 'chave_api_revogar', rota: 'api', abrirCom: () => botao('Revogar').click(), nome: 'Derma Sul', espera: { id: 3 } },
  { acao: 'chave_api_criar', rota: 'api', abrirCom: () => botao('Criar chave').click(), campos: { cliente_id: 'CLI-004', nome: 'Painel novo' }, espera: { cliente_id: 'CLI-004', nome: 'Painel novo' } },
  // Segurança
  { acao: 'desfazer', rota: 'seguranca/registro', abrirCom: () => botao('Desfazer').click(), espera: { registro_id: 50 } },
  // O preço da IA: a folha do cartão "Custo de IA do mês", em Métricas, já preenchida com o dólar e os preços por modelo.
  { acao: 'custo_ia_preco_salvar', rota: 'metricas', abrirCom: () => botao('Mudar o preço').click(), campos: { dolar: '5,40', pia_preco_claude_sonnet_5_5_saida: '10,5' },
    espera: { itens: Object.entries({ ...PRECOS_IA, ia_dolar: '5.40', 'ia_preco_claude-sonnet-5-5_saida': '10.5' }).map(([tipo, valor]) => ({ tipo, valor, descricao: '' })) } },
  { acao: 'sair_todos', nivel: 2, rota: 'seguranca', abrirCom: () => botao('Sair de todos os aparelhos').click(), espera: {} }
];
for (const k of CASOS) {
  try { await caso(k); } catch (e) { ok(false, `${k.acao}: ${e.message.split('\n')[0]}`); }
  if (k.acao === 'cobranca_teste_definir' && k.nivel === 2) { chaves.cobranca_teste_cliente = ''; }
  if (k.acao === 'sair_todos') { await page.waitForSelector('#entrada:not([hidden])'); ok(await page.evaluate(() => !sessionStorage.getItem('central_sessao')), 'sair_todos: a sessão saiu do navegador'); }
}
// Toda ação com nível no servidor foi testada pela tela.
const testadas = new Set(CASOS.map(k => k.acao));
testadas.add('indicacao_marcar');   // testada no bloco das indicações, mais abaixo (o "Vale" e o "Não vale" com o motivo)
testadas.add('falha_feita_mao');     // testada em scripts/central_avisos_app.mjs (o "Já troquei no Asaas" só aparece com a falha aberta do e-mail)
for (const a of Object.keys(NIVEIS)) ok(testadas.has(a), `${a}: ação sem teste pela tela`);

// Entra de novo para os testes que sobram.
await page.fill('input[type=email]', 'jean@exemplo.com'); await page.fill('input[type=password]', 'senha-de-teste-123'); await page.click('button[type=submit]');
await page.fill('input.codigo', '123456'); await page.click('button[type=submit]'); await page.waitForSelector('#conteudo h1');

// A lista (rxsync-sistema DEC-206): "Todas" sem as que saíram; pausada e congelada com selo; a cancelada só no filtro
// "Canceladas e excluídas"; com a busca em "Todas", a cancelada aparece (para achar pelo nome).
{
  await abrir('clientes');
  const lista = page.locator('#conteudo ul.lista').first(), linha = nome => lista.locator('li', { hasText: nome });
  await page.locator('.filtros button', { hasText: 'Todas' }).click();   // o filtro escolhido antes fica guardado
  ok(await linha('Consultório Antigo').count() === 0, 'lista: "Todas" não mostra a cancelada');
  ok(/Pausada/.test(await linha('Instituto Pele').innerText()) && /Congelada/.test(await linha('Psico Centro').innerText()), 'lista: pausada e congelada continuam, com selo');
  ok(/7 clínicas/.test(await page.locator('#conteudo').innerText()), 'lista: o topo conta só as que não saíram (7 de 8)');
  await page.locator('.filtros button', { hasText: 'Canceladas e excluídas' }).click();
  ok(await linha('Consultório Antigo').count() === 1 && await linha('Clínica Vida').count() === 0, 'lista: a cancelada fica no filtro "Canceladas e excluídas"');
  await page.locator('.filtros button', { hasText: 'Congeladas' }).click();
  ok(await linha('Psico Centro').count() === 1 && await linha('Clínica Vida').count() === 0, 'lista: o filtro "Congeladas"');
  await page.locator('.filtros button', { hasText: 'Todas' }).click();
  await page.fill('#conteudo input[type=search]', 'antigo');
  ok(await linha('Consultório Antigo').count() === 1, 'lista: a busca em "Todas" acha também a cancelada');
  await page.fill('#conteudo input[type=search]', '');
  feitos += 6;
}

// Ajustes: um toque desliga (sem janela, sem CONFIRMAR) e o Desfazer liga de novo.
{
  await abrir('ajustes'); const desde = chamadas.length;
  await page.getByRole('switch', { name: 'Avisos', exact: true }).click();
  const d = await chamada('ligar_chave', desde);
  ok(d && d.chave === 'tela_avisos' && d.valor === 'NAO' && d.confirmacao === undefined && Object.keys(d).length === 2, `ligar_chave: um toque manda só {chave, valor} (${JSON.stringify(d)})`);
  ok(await page.locator(janela).count() === 0, 'ligar_chave: sem janela de confirmação');
  ok(await page.locator('#lateral').getByRole('button', { name: 'Avisos' }).count() === 1, 'ligar_chave: a seção continua no menu (Avisos mostra a tela desligada)');
  const d2desde = chamadas.length; await page.locator('#rapida').getByRole('button', { name: 'Desfazer' }).click();
  const d2 = await chamada('ligar_chave', d2desde);
  ok(d2 && d2.chave === 'tela_avisos' && d2.valor === 'SIM', `ligar_chave: Desfazer liga de novo (${JSON.stringify(d2)})`);
  feitos += 2;
  // Aparência: só ela vai para o localStorage. Clara é o padrão; o aparelho em modo escuro não muda a Central (P12).
  await page.emulateMedia({ colorScheme: 'dark' });
  ok(await page.evaluate(() => getComputedStyle(document.body).backgroundColor === 'rgb(255, 255, 255)' && !document.documentElement.dataset.tema), 'aparência: com o aparelho no escuro, a Central continua clara');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.getByRole('radio', { name: 'Escura' }).click();
  ok(await page.evaluate(() => document.documentElement.dataset.tema === 'escuro' && localStorage.getItem('central_aparencia') === 'escuro' && localStorage.length === 1), 'aparência: escura guardada (só ela no localStorage)');
  await page.getByRole('radio', { name: 'Clara' }).click();
  ok(await page.evaluate(() => localStorage.length === 0 && !document.documentElement.dataset.tema), 'aparência: clara (o padrão) apaga a escolha');
  // No Mais, Clara e Escura num toque, sem abrir os Ajustes (AF-12).
  await abrir('mais');
  await page.locator('#conteudo').getByRole('radio', { name: 'Escura' }).click();
  ok(await page.evaluate(() => location.hash === '#mais' && document.documentElement.dataset.tema === 'escuro'), 'aparência: escura direto no Mais, sem sair dele');
  await page.locator('#conteudo').getByRole('radio', { name: 'Clara' }).click();
  ok(await page.evaluate(() => localStorage.length === 0 && !document.documentElement.dataset.tema), 'aparência: clara de novo pelo Mais');
}
// Mensagem rápida com Desfazer depois de uma edição de nível 1.
{
  // Espera a aba da ficha: a troca de aparência logo antes redesenha Ajustes depois da mudança de endereço, e Ajustes também
  // tem um h1. Se Ajustes ganhou a corrida, abre de novo (uma vez).
  await abrir(F + '/recursos');
  await page.waitForSelector('#conteudo details.grupo', { timeout: 3000 }).catch(async () => { await abrir(F + '/recursos'); await page.waitForSelector('#conteudo details.grupo'); });
  await grupo('Limites e franquia', 'dono_limite_dia', '30')(); await page.waitForSelector('#rapida:not([hidden])');
  const desde = chamadas.length; await page.locator('#rapida').getByRole('button', { name: 'Desfazer' }).click();
  await page.waitForSelector(janela); await page.locator(`${janela} button[type=submit]`).click();
  const d = await chamada('desfazer', desde);
  ok(d && d.registro_id === 99 && d.confirmacao === 'CONFIRMAR', `desfazer pela mensagem rápida (${JSON.stringify(d)})`);
}
// Dados protegidos: nada no armazenamento do navegador nem no endereço; somem quando a Central vai para o fundo.
{
  await abrir(F + '/cadastro'); await botao('Mostrar os dados protegidos').click(); await page.waitForSelector('[data-sensivel]');
  ok(await page.locator('#conteudo').getByText('11222333000181').count() > 0, 'dados protegidos: aparecem na tela');
  const guardado = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + location.href + document.cookie);
  ok(!/11222333000181|11122233344|ana@exemplo/.test(guardado), 'dados protegidos: nada no localStorage, sessionStorage, cookie ou endereço');
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  ok(await page.locator('[data-sensivel]').count() === 0 && await page.getByText('11222333000181').count() === 0, 'dados protegidos: somem quando a Central vai para o fundo');
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); });
}
// Encerrar outra sessão: sem confirmação.
{
  await abrir('seguranca'); const desde = chamadas.length; await botao('Encerrar').click();
  const d = await chamada('encerrar_sessao', desde); ok(d && d.id === 2 && Object.keys(d).length === 1, `encerrar_sessao (${JSON.stringify(d)})`); feitos++;
}
// Ajustes: desligar o assistente é um toque; ligar pede o nível 2.
{
  await abrir('ajustes'); let desde = chamadas.length;
  await page.getByRole('switch', { name: 'Assistente (IA da Central)', exact: true }).click();
  let d = await chamada('ligar_chave', desde);
  ok(d && d.chave === 'tela_assistente' && d.valor === 'NAO' && d.confirmacao === undefined && await page.locator(janela).count() === 0, `tela_assistente: desligar num toque (${JSON.stringify(d)})`);
  await page.waitForTimeout(300); await abrir('ajustes'); desde = chamadas.length;
  await page.getByRole('switch', { name: 'Assistente (IA da Central)', exact: true }).click();
  await page.waitForSelector(janela); await page.locator(janela + ' button[type=submit]').click();
  d = await chamada('ligar_chave', desde);
  ok(d && d.chave === 'tela_assistente' && d.valor === 'SIM' && d.confirmacao === 'CONFIRMAR', `tela_assistente: ligar pede o nível 2 (${JSON.stringify(d)})`);
  feitos += 2;
}
// PR 2 de 22/10/2026 (DEC-131, DEC-133, DEC-134, DEC-136): Histórico do painel na ficha (com IP) e mini testes no
// Funil. A chave do link do painel saiu dos Ajustes (rxsync-sistema DEC-212).
{
  await abrir('clientes/CLI-001/historico');
  const hist = page.locator('#conteudo .cartao', { has: page.getByRole('heading', { name: 'Acessos recentes' }) });
  await hist.getByText('Pausou a assistente').waitFor().catch(() => {});
  ok(await hist.getByText('Pausou a assistente').count() === 1 && /equipe · sec@exemplo\.com/.test(await hist.innerText()) && /IP 10\.0\.0\.5/.test(await hist.innerText()), 'histórico do painel: o quê, quem (e-mail) e o IP');
  ok(chamadas.some(x => x.acao === 'cliente_painel_historico' && x.dados.cliente_id === 'CLI-001'), 'histórico do painel: lê cliente_painel_historico da clínica');
  // Os leads (sql/124, DEC-264): o Crescimento fica só com a medição; a lista, o lead, o "Já respondi" com "Desfazer" e o "Encerrar o lead".
  await abrir('crescimento');
  ok(await page.getByRole('heading', { name: 'Mini testes do site' }).count() === 0 && /Respondidos em 24 horas/.test(await page.locator('#conteudo').innerText()), 'crescimento: as listas saíram, fica a medição dos leads');
  // A medição do cadastro progressivo (DEC-304, sql/155): o resumo com a meta em palavra e uma linha por semana.
  const cresc = await page.locator('#conteudo').innerText();
  ok(/Começou → conta criada[\s\S]*70%[\s\S]*7 de 10 · meta 60%[\s\S]*na meta/.test(cresc) && /Conta → WhatsApp em 24 horas[\s\S]*43%[\s\S]*abaixo da meta/.test(cresc)
    && /Da conta à primeira resposta[\s\S]*30,5 h/.test(cresc), 'crescimento: o resumo do cadastro com a meta em palavra');
  const semana = page.locator('#conteudo .cartao', { has: page.getByRole('heading', { name: 'Cadastro por semana' }) });
  ok(await semana.locator('li').count() === 2 && /Semana de 14\/12[\s\S]*10 começaram · 7 contas · 3 com WhatsApp em 24 h · 2 com resposta em 7 dias · 1 pagou/.test(await semana.innerText())
    && /retomada: 1 de 3 voltaram/.test(await semana.innerText()) && await semana.getByText('em andamento').count() === 1, 'crescimento: uma linha por semana, a aberta "em andamento"');
  await abrir('leads');
  const item = page.locator('#conteudo ul.lista li', { hasText: 'Clínica Mar Azul · Paulo Reis' });
  ok(/Sem resposta há mais de 24 horas/.test(await item.innerText()) && await item.getByRole('link', { name: 'WhatsApp' }).getAttribute('href') === 'https://wa.me/5548999990010', 'leads: o item com o estado e o WhatsApp');
  // O que a Maria fez com o lead (rxsync-sistema sql/182, DEC-341): a situação mais nova no item, sem trocar o estado.
  ok(/Pediu o link à Maria/.test(await item.innerText()) && await page.locator('#conteudo ul.lista li', { hasText: 'Pequenos Passos' }).getByText(/Maria/).count() === 0, 'leads: a situação da Maria no item (e nada no lead sem a Maria)');
  respostas.lead_marcar = { ok: true, registro_id: 91, pode_desfazer: true, mensagem: 'Marcado como em conversa.' };
  respostas.desfazer = { ok: true, mensagem: 'Desfeito.' };
  await item.getByRole('button', { name: 'Já respondi' }).click();
  await page.locator('#rapida button', { hasText: 'Desfazer' }).click();
  await page.waitForTimeout(300);
  ok(chamadas.some(x => x.acao === 'lead_marcar' && x.dados.id === 'a'.repeat(32)) && chamadas.some(x => x.acao === 'desfazer' && x.dados.registro_id === 91), 'leads: "Já respondi" num toque, sem janela, e o "Desfazer"');
  await abrir('leads/' + 'a'.repeat(32));
  ok(/Linha do tempo/.test(await page.locator('#conteudo').innerText()) && /\(48\) 9••••-0010/.test(await page.locator('#conteudo').innerText()) && await botao('Abrir a ficha').count() === 1, 'lead: quem, a linha do tempo e "Abrir a ficha"');
  const linhaMaria = await page.locator('#conteudo').innerText();
  ok(await page.locator('#conteudo .etqs').getByText('Pediu o link à Maria', { exact: true }).count() === 1 && /A Maria abriu a conversa/.test(linhaMaria) && /Respondeu à Maria/.test(linhaMaria) && !/maria_/.test(linhaMaria), 'lead: a situação da Maria no alto e na linha do tempo, sem código cru');
  ok(await page.locator('#conteudo .etqs').getByText('Aceitou o WhatsApp', { exact: true }).count() === 1 && await page.locator('#conteudo').getByText('Pediu resposta').count() === 0, 'lead com a caixa marcada: "Aceitou o WhatsApp"');
  // O pedido do chat sem a caixa (rxsync-sistema DEC-291, sql/143): "Pediu resposta", nunca "Aceitou o WhatsApp".
  respostas.lead = { ok: true, dados: { id: 'c'.repeat(32), nome: 'Marta Inventada', telefone: '48999990012', origem: 'direto', fontes: ['chat'], horas: 1,
    primeiro: '2026-12-07T10:00:00Z', ultimo: '2026-12-07T10:00:00Z', estado: 'sem_resposta', aceite_whatsapp: false,
    fontes_detalhe: [{ fonte: 'chat', ref: 'CHT-1', criado_em: '2026-12-07T10:00:00Z', detalhe: { duvida: 'Quanto custa?', rota: 'maria', base_legal: 'pedido_do_titular' } }],
    linha: [{ quando: '2026-12-07T10:00:00Z', tipo: 'chat' }] } };
  await abrir('leads/' + 'c'.repeat(32));
  ok(await page.locator('#conteudo .etqs').getByText('Pediu resposta', { exact: true }).count() === 1 && await page.locator('#conteudo').getByText('Aceitou o WhatsApp').count() === 0, 'lead do chat sem a caixa: "Pediu resposta"');
  delete respostas.lead;
  await abrir('leads/' + 'a'.repeat(32));
  respostas.lead_encerrar = { ok: true, registro_id: 92, pode_desfazer: true, mensagem: 'Lead encerrado.' };
  await botao('Encerrar o lead').click();
  await page.selectOption('#c-motivo', 'nao_quis');
  await page.locator(janela).getByRole('button', { name: 'Encerrar' }).click();
  await page.waitForTimeout(300);
  ok(chamadas.some(x => x.acao === 'lead_encerrar' && x.dados.motivo === 'nao_quis'), 'lead: "Encerrar o lead" com o motivo');
  delete respostas.lead_marcar; delete respostas.desfazer; delete respostas.lead_encerrar;
  await abrir('ajustes');
  ok(await page.getByRole('switch', { name: /link\s+antigo/ }).count() === 0 && await page.getByRole('switch').count() > 5, 'ajustes: a chave do link do painel saiu, e as outras continuam');
  feitos += 6;
}
// As chaves dos Termos saíram da Central (rxsync-sistema DEC-290, sql/142): nenhum interruptor "Termos v…" em Ajustes.
// Uma chave que o servidor sobe de nível sem a página saber (aqui, tela_avisos no nível 2) abre a janela, em vez de só mostrar "Toque em Confirmar para seguir".
{
  const servidorChave = d => {
    const antes = chaves[d.chave], liga = () => { chaves[d.chave] = d.valor; return { ok: true, antes, depois: d.valor }; };
    if (d.valor !== 'SIM') return liga();
    if (d.chave === 'tela_avisos' && d.confirmacao !== 'CONFIRMAR') return { ok: false, nivel: 2, mensagem: 'Toque em Confirmar para seguir.' };
    return liga();
  };
  respostas.ligar_chave = servidorChave;
  await abrir('ajustes');
  ok(await page.getByRole('switch', { name: /Termos v\d/ }).count() === 0, 'ajustes: nenhuma chave dos Termos (DEC-290)');
  let desde;
  chaves.tela_avisos = 'NAO'; await abrir('ajustes'); desde = chamadas.length;
  await page.getByRole('switch', { name: 'Avisos', exact: true }).click();
  await page.waitForSelector(janela, { timeout: 2000 }).catch(() => {});
  ok(await page.locator(janela + ' .nivel', { hasText: 'Nível 2' }).count() === 1, 'chave com nível só do servidor: abre a janela do nível 2');
  if (await page.locator(janela).count()) await page.locator(janela + ' button[type=submit]').click();
  await page.waitForTimeout(300);
  const e2 = chamadas.slice(desde).filter(x => x.acao === 'ligar_chave').map(x => x.dados);
  ok(e2.length === 2 && e2[1].confirmacao === 'CONFIRMAR' && chaves.tela_avisos === 'SIM', `chave com nível só do servidor: liga com o Confirmar (${JSON.stringify(e2)})`);
  ok(await page.locator('#rapida').getByText('Toque em Confirmar').count() === 0, 'chave com nível só do servidor: sem "Toque em Confirmar para seguir"');
  delete respostas.ligar_chave; chaves.tela_avisos = 'SIM';
  feitos += 2;
}
// O programa de indicação (rxsync-sistema sql/147, DEC-297): o Hoje leva à indicação, o bloco do Financeiro leva à lista,
// o "Não vale" e o "Vale" pedem o motivo (nível 1, sem CONFIRMAR) e o "Desfazer" volta para conferir.
{
  await abrir('hoje');
  const linha = page.locator('#conteudo ul.lista li', { hasText: '1 indicação para conferir' });
  ok(/Clínica Aurora indicou Aurora Centro · o mesmo CNPJ ou CPF/.test(await linha.innerText()), 'hoje: a indicação para conferir, com quem e o que bate');
  await linha.getByRole('button').click(); await page.waitForFunction(() => document.title.startsWith('Clínica Aurora → Aurora Centro'));
  ok(true, 'hoje: a linha abre a indicação');
  await abrir('financeiro');
  await page.locator('#conteudo').getByRole('button', { name: 'Ver as indicações' }).click(); await page.waitForFunction(() => document.title.startsWith('Indicações'));
  ok(/Para conferir\s*1/.test(await page.locator('#conteudo .filtros').innerText()) && chamadas.some(x => x.acao === 'indicacoes' && x.dados.visao === 'conferir'), 'financeiro: "Ver as indicações" abre a lista em Para conferir');
  await page.locator('#conteudo .filtros').getByRole('button', { name: /Meses ganhos/ }).click(); await page.waitForTimeout(300);
  ok(chamadas.some(x => x.acao === 'indicacoes' && x.dados.visao === 'ganhos'), 'indicações: o filtro Meses ganhos');
  respostas.indicacao_marcar = d => ({ ok: true, registro_id: 93, pode_desfazer: true, mensagem: d.valor === 'vale' ? 'A indicação vale.' : 'A indicação não vale.' });
  respostas.desfazer = { ok: true, mensagem: 'Desfeito.' };
  await abrir('financeiro/indicacoes/31');
  ok(await page.locator('#conteudo button.pri', { hasText: 'Não vale' }).count() === 1 && await botao('Vale').count() === 1, 'indicação: "Não vale" é a principal (a regra diz que não vale) e "Vale" ao lado');
  await botao('Não vale').click(); await page.waitForSelector(janela);
  ok(await page.locator(janela).getByText('CONFIRMAR').count() === 0, 'indicação: "Não vale" é nível 1 (sem CONFIRMAR)');
  await page.locator(janela).getByRole('button', { name: 'Não vale', exact: true }).click(); await page.waitForTimeout(200);
  ok(!chamadas.some(x => x.acao === 'indicacao_marcar'), 'indicação: sem o motivo, nada sai');
  await page.fill('#c-motivo', 'Mesmo dono, mesma clínica.'); await page.locator(janela).getByRole('button', { name: 'Não vale', exact: true }).click();
  // espera o diálogo sair e a mensagem desta ação (não a de uma anterior) antes do "Desfazer": na CI lenta o véu ainda cobria o botão
  await page.waitForSelector(janela, { state: 'detached' });
  await page.locator('#rapida', { hasText: 'A indicação não vale.' }).locator('button', { hasText: 'Desfazer' }).click(); await page.waitForTimeout(300);
  ok(chamadas.some(x => x.acao === 'indicacao_marcar' && x.dados.id === 31 && x.dados.valor === 'nao_vale' && x.dados.motivo === 'Mesmo dono, mesma clínica.')
    && chamadas.some(x => x.acao === 'desfazer' && x.dados.registro_id === 93), 'indicação: "Não vale" com o motivo e o "Desfazer"');
  await abrir('financeiro/indicacoes/31');
  await botao('Vale').click(); await page.waitForSelector(janela);
  ok(/15% na primeira mensalidade/.test(await page.locator(janela).innerText()), 'indicação: a janela do "Vale" diz o que acontece');
  await page.fill('#c-motivo', 'Clínicas diferentes do mesmo dono.'); await page.locator(janela).getByRole('button', { name: 'Vale', exact: true }).click(); await page.waitForTimeout(300);
  ok(chamadas.some(x => x.acao === 'indicacao_marcar' && x.dados.valor === 'vale'), 'indicação: "Vale" com o motivo');
  delete respostas.indicacao_marcar; delete respostas.desfazer;
  await abrir('clientes/CLI-001/cobranca');
  const bloco = page.locator('#conteudo section, #conteudo .cartao', { hasText: 'Foi indicada por' }).first();
  ok(/K7M4PX/.test(await bloco.innerText()) && /4 clínicas: 2 pagaram, 1 em teste, 1 não valeu/.test(await bloco.innerText()), 'ficha › Cobrança: o bloco Indicação');
  ok(/Mês grátis por indicação/.test(await page.locator('#conteudo').innerText()), 'ficha › Cobrança: a cobrança do mês grátis marcada');
  await bloco.getByRole('button', { name: 'Ver as indicações' }).click(); await page.waitForTimeout(400);
  ok(chamadas.some(x => x.acao === 'indicacoes' && x.dados.cliente_id === 'CLI-001' && x.dados.visao === 'todas'), 'ficha › Cobrança: "Ver as indicações" filtrado pela clínica');
  // Tirar do programa (rxsync-sistema sql/237, DEC-428): nível 2, com o motivo; o estado em palavra; "Devolver ao programa".
  respostas.indicacao_marcar = d => ({ ok: true, registro_id: 94, mensagem: d.valor === 'fora' ? 'A clínica saiu do programa de indicação.' : 'A clínica voltou ao programa de indicação.' });
  await abrir('clientes/CLI-001/cobranca');
  ok(/Programa\s*Participa/.test(await page.locator('#conteudo').innerText()), 'ficha › Cobrança: o estado em palavra (Participa)');
  await botao('Tirar do programa de indicação').click(); await page.waitForSelector(janela);
  ok(/Nível 2/.test(await page.locator(janela).innerText()) && /O que ela já ganhou fica/.test(await page.locator(janela).innerText()), 'indicação: "Tirar do programa" é nível 2 e diz o que acontece');
  await page.locator(janela).getByRole('button', { name: 'Tirar do programa', exact: true }).click(); await page.waitForTimeout(200);
  ok(!chamadas.some(x => x.acao === 'indicacao_marcar' && x.dados.valor === 'fora'), 'indicação: sem o motivo, a clínica não sai');
  await page.fill('#c-motivo', 'Indicações falsas.'); await page.locator(janela).getByRole('button', { name: 'Tirar do programa', exact: true }).click(); await page.waitForTimeout(300);
  ok(chamadas.some(x => x.acao === 'indicacao_marcar' && x.dados.cliente_id === 'CLI-001' && x.dados.valor === 'fora' && x.dados.motivo === 'Indicações falsas.' && x.dados.confirmacao === 'CONFIRMAR'),
    'indicação: "Tirar do programa" manda a clínica, o motivo e o CONFIRMAR');
  respostas.cliente = () => { const f = ficha(); return { ok: true, cliente: { ...f, ...fichaExtra, indicacao: { ...f.indicacao, fora: { desde: '2026-12-11T18:00:00Z', motivo: 'Indicações falsas.' } } } }; };
  await abrir('clientes/CLI-001/cobranca');
  ok(/Fora do programa desde 11\/12\/2026: Indicações falsas\./.test(await page.locator('#conteudo').innerText()) && /não vale enquanto ela estiver fora/.test(await page.locator('#conteudo').innerText()),
    'ficha › Cobrança: o estado em palavra (Fora do programa desde)');
  await botao('Devolver ao programa').click(); await page.waitForSelector(janela);
  await page.locator(janela).getByRole('button', { name: 'Devolver ao programa', exact: true }).click(); await page.waitForTimeout(300);
  ok(chamadas.some(x => x.acao === 'indicacao_marcar' && x.dados.valor === 'volta' && x.dados.confirmacao === 'CONFIRMAR'), 'indicação: "Devolver ao programa" (nível 2)');
  respostas.cliente = () => ({ ok: true, cliente: { ...ficha(), ...fichaExtra } }); delete respostas.indicacao_marcar;
  feitos += 15;
}
// rxsync-sistema sql/232 (DEC-422): o diálogo do lead repetido cita os dois códigos; o "Ver mais" dos Leads traz os
// próximos no mesmo lugar e some no fim; o endereço "#leads/c-CLI-…" aberto à mão leva à ficha.
{
  await abrir(F, { status: 'Lead sem aceite', lead_repetido: { conta: 'CLI-002', por: 'o mesmo telefone', fora: false } });
  await menu('Excluir a clínica');
  const txt = await page.locator(janela).innerText();
  ok(/Este lead \(CLI-001\) ainda não aceitou os Termos e tem o mesmo telefone da conta CLI-002/.test(txt) && /a conta CLI-002 continua igual e a clínica não recebe e-mail/.test(txt)
    && !/Nos dois casos/.test(txt), 'lead repetido: o diálogo cita o lead e a conta pelos códigos');
  await page.keyboard.press('Escape');
  const pessoa = i => ({ id: String(i).padStart(32, '0'), nome: 'Pessoa ' + i, clinica: 'Clínica ' + i, telefone: '4890000' + String(i).padStart(4, '0'), email: null, origem: null,
    fontes: ['pedido'], horas: 3, estado: 'sem_resposta', etapa: 'sem_resposta' });
  respostas.leads = d => ({ ok: true, dados: { visao: 'sem_resposta', contagem: { sem_resposta: 3, sem_resposta_24h: 0, conversa: 0, teste: 0, contratou: 0, encerrados: 0 },
    desde: Number(d.desde) || 0, mais: !d.desde, leads: d.desde ? [pessoa(3)] : [pessoa(1), pessoa(2)] } });
  const antes = chamadas.length;
  await abrir('leads');
  ok(/Mostrando 2 de 3\./.test(await page.locator('#conteudo').innerText()), 'Leads: "Mostrando 2 de 3" com o "Ver mais"');
  await botao('Ver mais').click(); await page.waitForTimeout(400);
  ok(chamadas.slice(antes).some(x => x.acao === 'leads' && x.dados.desde === 2), 'Leads: o "Ver mais" pede a partir do 2');
  ok(await page.locator('#conteudo .lista > li').count() === 3 && !(await botao('Ver mais').isVisible()), 'Leads: os 3 na lista e o "Ver mais" some no fim');
  delete respostas.leads;
  await page.evaluate(() => { location.hash = 'leads/c-CLI-001'; });
  await page.waitForFunction(() => location.hash.startsWith('#clientes/CLI-001'));
  await page.waitForTimeout(600);
  const tela = await page.locator('#conteudo').innerText();
  ok(tela.includes(NOME) && !/não existe mais/.test(tela) && (await page.evaluate(() => location.hash)) === '#clientes/CLI-001', 'Leads: "#leads/c-CLI-…" abre a ficha');
  feitos += 4;
}
// Nenhuma chamada saiu sem a origem certa: o simulado só responde ao n8n da Central (o resto é bloqueado).
ok(!erros.length, 'erro no console: ' + erros.join(' | '));
await browser.close(); site.fechar();
console.log(`${feitos} ações testadas pela tela. ` + (falhas ? falhas + ' falha(s).' : 'Tudo certo: nível e campos de cada ação, interruptores, Desfazer e dados protegidos.'));
process.exit(falhas ? 1 : 0);
