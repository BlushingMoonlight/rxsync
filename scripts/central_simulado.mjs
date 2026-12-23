// Central RXSync: servidor SIMULADO para os testes (scripts/central_telas.mjs e scripts/central_acoes.mjs).
// Nada sai para a internet: o site é servido em 127.0.0.1 e o n8n é respondido aqui, com dados inventados.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const N8N = 'https://rxsync-n8nwithpostgres-a30144-187-127-49-110.sslip.io/webhook/central';
// NAVEGADOR=webkit roda no motor do Safari (o do iPhone e do iPad); sem ele, no Chrome (rxsync-sistema DEC-156).
export async function abrirNavegador() {
  let pw;
  try { pw = await import('playwright'); } catch { pw = await import('/opt/node-tools/node_modules/playwright/index.mjs'); }
  if (process.env.NAVEGADOR === 'webkit') return pw.webkit.launch();
  return pw.chromium.launch().catch(() => pw.chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }));
}
// Os erros de script da página, para o "nenhum erro de script" dos testes. O WebKit (o motor do Safari), ao recarregar
// ou fechar a página, cancela os pedidos ainda no ar e registra cada um como erro de script ("Fetch API cannot load
// <endereço> due to access control checks"), mesmo com o .catch do painel; o Playwright o entrega como "pageerror". O
// Chrome não registra nada numa página que está saindo. Por isso o teste falhava às vezes, só no Safari, conforme a
// recarga pegava um pedido no ar. Como o n8n simulado sempre responde, esse erro de um pedido a ele só pode ser o do
// cancelamento: ele não conta quando uma página nova carrega (ou a aba fecha) em até 5 segundos; sem isso, conta.
// Qualquer outro erro (outro texto, outro endereço) conta na hora.
// Uso: const conferir = errosDaPagina(page, erros, N8N); ... ok(!(await conferir()).length, ...)
export function errosDaPagina(page, erros, n8n) {
  const host = new URL(n8n).host.replace(/\./g, '\\.');
  const cancelado = new RegExp(`^Fetch API cannot load https://${host}/webhook/\\S+ due to access control checks\\.?$`);
  const pendentes = [];
  page.on('pageerror', e => {
    // o texto inteiro está na 1ª linha do stack: o Playwright corta a mensagem do WebKit no ": " do "https://" (o name
    // fica "Fetch API cannot load https" e o message, "//host/...")
    const m = String((e && e.stack) || e).split('\n')[0];
    if (!cancelado.test(m)) { erros.push(m); return; }
    pendentes.push(new Promise(fim => {
      const saiu = () => { clearTimeout(t); page.off('load', saiu); page.off('close', saiu); fim(); };
      const t = setTimeout(() => { page.off('load', saiu); page.off('close', saiu); erros.push(m); fim(); }, 5000);
      page.on('load', saiu); page.on('close', saiu);
    }));
  });
  return async () => { await Promise.all(pendentes); return erros; };
}
// Servidor local só com os arquivos do site (127.0.0.1).
const TIPOS = { '.webp': 'image/webp', '.json': 'application/json', '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.PNG': 'image/png', '.webmanifest': 'application/manifest+json' };
// raiz: a pasta servida (por padrão, este repositório; as capturas de antes servem a base do PR, scripts/central_capturas.mjs).
export async function servirSite(raiz = RAIZ) {
  raiz = path.resolve(raiz);
  const srv = http.createServer((q, s) => { let f = path.join(raiz, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(raiz)) { s.writeHead(403); return s.end(); } if (f.endsWith('/')) f += 'index.html';
    if (!fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  return { base: 'http://127.0.0.1:' + srv.address().port, fechar: () => srv.close() };
}

const dia = n => { const d = new Date(Date.now() - n * 86400000); return d.toISOString().slice(0, 10); };
const dias = (n, f) => Array.from({ length: n }, (_, i) => f(dia(n - 1 - i), i));
export const CHAVES = ['tela_inicio', 'tela_clientes', 'tela_dinheiro', 'tela_uso', 'tela_sistema', 'tela_avisos', 'tela_funil', 'tela_sessoes', 'tela_funil_completo', 'tela_sistema_github',
  'tela_registro', 'tela_chaves_api', 'tela_agregados_pacientes', 'editar_limites', 'editar_onboarding', 'editar_chaves_api', 'editar_avisos_eventos', 'tela_cliente_completa', 'tela_cliente_sensivel',
  'tela_cliente_asaas', 'editar_empresa', 'editar_assistente', 'editar_configuracoes', 'editar_recursos', 'liberar_recursos', 'editar_plano', 'editar_preco', 'editar_cobranca', 'editar_teste',
  'editar_situacao', 'editar_links',
  'tela_assistente', 'tela_metricas', 'tela_leads'];
// plano_nome e situacao_nome: o que o banco manda para mostrar (rxsync-sistema sql/218, DEC-402).
export const cli = (id, nome, plano, status, extra) => ({ cliente_id: id, nome, plano, status, plano_nome: String(plano || '').replace(/^gest[aã]o/i, 'Gestão'), situacao_nome: status, ativo: status === 'Ativo', modalidade: 'contratado', mensagens_mes: 1800, franquia: 5000, whatsapp: 'open', interna: false, ...extra });
export const ficha = () => ({ cliente_id: 'CLI-001', nome: 'Clínica Sorriso Odontologia Integrada', razao_social: 'Sorriso Ltda', representante: 'Ana', email: 'ana@exemplo.com', telefone: '48999990001', email_entrada: 'dono@clinica-sorriso.com.br',
  plano: 'Essencial', status: 'Ativo', plano_nome: 'Teste (Gestão)', situacao_nome: 'Em teste até 20/10/2026', modalidade: 'teste', ativo: true, interna: false, valor_mensal: 299, valor_setup: 999, ciclo: 'mensal', forma_pagamento: 'boleto', aceite: '2026-10-01',
  versao_termos: '2026-10-v3', go_live: '2026-10-05', fim_teste: '2026-10-20', onboarding: 'concluido', ultimo_pagamento: null, origem: 'site', sistema_gestao: 'Clinicorp', cidade: 'Florianópolis/SC',
  limites: { franquia_mensagens: '', limitar_franquia: '', dono_limite_dia: '', relac_limite_dia: '' }, funcoes: { fila: 'SIM', documentos: '', lembretes: 'SIM', agendamento: 'SIM' }, franquia: 5000,
  mensagens_mes: 1200, uso_30d: dias(30, (d, i) => ({ dia: d, recebidas: 10 + i, enviadas: 12 + i })), medicos_ativos: 2, whatsapp: { estado: 'open', desde: '2026-10-05T10:00:00Z' },
  integracao: { plataforma: 'reservio', ativo: true, ultimo_erro: '' }, chaves_api_ativas: 0, avisos_eventos: { ativo: true, servidor: 'api.exemplo.com' },
  ultimos_avisos: [{ recebido_em: '2026-10-15T10:00:00Z', categoria: 'clientes', tipo: 'no_ar' }], pode_reenviar_onboarding: true, suspensao_motivo: '',
  pausa_painel: null,
  // sql/147 (DEC-297): o bloco Indicação da Cobrança
  indicacao: { ligada: false, codigo: 'K7M4PX', pode_indicar: true, indicada_por: null, indicou: { total: 4, pagaram: 2, em_teste: 1, conferir: 0, nao_valeram: 1 },
    meses: { ganhos: 2, usados: [{ vencimento: '2026-12-15', cobranca: 'pay_old1' }], a_usar: 1, na_fila: ['pay_abc123'] } }, pedido_ajuda_agenda: '2026-10-27T13:30:00Z', conversas_envios: [{ pedido_em: '2026-10-22 10:00', situacao: 'enviado', enviado_em: '2026-10-22 10:12', mensagens: 1840, erro: null },
    { pedido_em: '2026-10-20 15:30', situacao: 'falhou', enviado_em: null, mensagens: null, erro: 'O e-mail do cadastro recusou o anexo.' }],
  completa: { campos: { nome_exibicao: 'Clínica Sorriso', servicos: 'Limpeza e clareamento', fuso_horario: 'America/Sao_Paulo', resumo_teste_frequencia: 'diario', func_fila: 'SIM', pesquisa_ativa: '', franquia_mensagens: '', limitar_franquia: '',
      dono_limite_dia: '', relac_limite_dia: '', limite_info_extra: '', envio_limite_dia: '' },
    recursos: { documentos: false, fila: true, pesquisa: false, reconhecer: false, tipo_visita: false, empilhamento: false, preconsulta: false, medicos: false, relacionamento: false, assistente_dono: false, pacientes: false, info_extra: 500, liberados: ['fila'] },
    liberacoes: [{ id: 7, recurso: 'fila', motivo: 'piloto', ate: '2026-12-31', liberado_em: '2026-10-14T12:00:00Z', em_vigor: true }],
    liberaveis: ['documentos', 'fila', 'pesquisa', 'reconhecer', 'tipo_visita', 'empilhamento', 'preconsulta', 'medicos', 'relacionamento', 'assistente_dono', 'pacientes'],
    linha_do_tempo: [{ quando: '2026-10-14 09:00', o_que: 'Central: recurso_liberado' }, { quando: '2026-10-05', o_que: 'No ar (go-live)' }],
    combinados: [{ id: 1, tipo: 'extensao_teste', motivo: 'feriado', combinado: 'por WhatsApp', criado_em: '2026-10-10T12:00:00Z' }],
    pedidos_asaas: [{ id: 3, tipo: 'foto', status: 'feito', criado_em: '2026-10-15T11:00:00Z', feito_em: '2026-10-15T11:15:00Z', resposta: 'ok' }],
    situacao: { teste_dias_estendidos: 5, cobranca_teste: false },
    asaas: { tirada_em: '2026-10-15T11:10:00Z', cobrancas: [{ id: 'pay_abc123', status: 'PENDING', valor: 299, vencimento: '2026-11-05', forma: 'BOLETO', descricao: 'RXSync — Plano Essencial' }] } } });
// IA da Central (sql/061, DEC-145): o que o 04 devolve depois do 06 (texto já mascarado e as propostas, uma de cada nível).
const daquiMin = n => new Date(Date.now() + n * 60000).toISOString();
export const IA_RESPOSTA = () => ({ ok: true, tokens_entrada: 3200, tokens_saida: 140,
  texto: 'Pela tela Clientes, 12 clínicas estão no ar.\n- A Clínica Sorriso está em teste até 20/10.\n- O e-mail dela é a•••@exemplo.com e o telefone [número oculto].\nDeixei três propostas para você confirmar.',
  propostas: [
    { id: 11, acao: 'editar_limites', resumo: 'Subir a franquia da Clínica Sorriso para 6.000', nivel: 1, nome_nivel3: '', vence_em: daquiMin(30),
      antes: { clinica: 'Clínica Sorriso Odontologia Integrada', situacao: 'Ativo', plano: 'Essencial', ativo: true, campos: { franquia_mensagens: '' } }, depois: { campos: { franquia_mensagens: '6000' }, cliente_id: 'CLI-001' } },
    { id: 12, acao: 'situacao_pausar', resumo: 'Pausar a assistente da Clínica Vida a pedido', nivel: 2, nome_nivel3: '', vence_em: daquiMin(30),
      antes: { clinica: 'Clínica Vida', situacao: 'Ativo', plano: 'Gestão', ativo: true }, depois: { cliente_id: 'CLI-002' } },
    { id: 13, acao: 'teste_estender', resumo: 'Estender o teste da Clínica Sorriso em 7 dias', nivel: 3, nome_nivel3: 'Clínica Sorriso Odontologia Integrada', vence_em: daquiMin(30),
      antes: { clinica: 'Clínica Sorriso Odontologia Integrada', situacao: 'Ativo', plano: 'Essencial', ativo: true }, depois: { cliente_id: 'CLI-001', dias: 7, motivo: 'pedido da clínica' } }] });
export const DADOS = {
  // #225 (sql/082): a central de avisos com o texto e as notificações (o app autenticador saiu, DEC-186).
  avisos_ver: { avisos: [{ id: 7, recebido_em: '2026-10-31T10:00:00Z', categoria: 'alertas', tipo: 'whatsapp_caiu', cliente_id: 'CLI-001', nome: 'Clínica Sorriso Odontologia Integrada', texto: '⚠️ WhatsApp DESCONECTADO (CLI-001). Reconecte em Conta › WhatsApp da clínica.', lido: false },
    { id: 6, recebido_em: '2026-10-31T09:00:00Z', categoria: 'entradas', tipo: 'outro', cliente_id: '', texto: '🔐 Central RXSync: entrada de iPad · Safari (app).', lido: true }], nao_lidos: { alertas: 1 }, total_nao_lidos: 1 },
  push_chave: { publica: '', inscrito: false },
  metricas: { dados: { mrr: { total: 5388, mensal: 4190, anual_parcelado: 599, anual_a_vista_mes: 599, regra: 'Clínicas contratadas e no ar; o anual à vista entra dividido por 12.' },
    pagantes_no_ar: 12, ticket_medio: 449, cancelamentos_mes: { clinicas: 1, receita_perdida: 299, regra: 'Clínicas contratadas com o cancelamento neste mês (o valor é o que ainda está no cadastro).' },
    conversao_teste_90d: { testes: 9, viraram_contrato: 4, percentual: 44.4, regra: 'Testes grátis começados nos últimos 90 dias e quantos viraram contrato.' }, dias_ate_go_live_90d: 6.5,
    custo_ia_mes: { nome: 'Custo de IA do mês', dolar: 5.59, limite_aviso_reais: 300, total_reais: 187.42, preco_preenchido: true,
      por_origem: [{ origem: '10', nome: 'Atendimento das clínicas', reais: 171.3 }, { origem: '13', nome: 'Assistente de gestão', reais: 14.7 }, { origem: '06', nome: 'Assistente da Central', reais: 1.42 }],
      por_modelo: [{ modelo: 'claude-sonnet-5-5', provedor: 'claude', reais: 180.1, tem_preco: true }, { modelo: 'gpt-5.6-luna', provedor: 'openai', reais: 7.32, tem_preco: true }],
      sem_preco: [], aviso: 'Entra toda a IA: o atendimento das clínicas (com o áudio e o documento), os dois assistentes, o mini teste do site e a volta da reserva.', mensagens_atendimento_mes: 24830 },
    uso_ia_central_mes: { perguntas: 37, propostas: 9, confirmadas: 6 } } },
  inicio: { dados: { pendencias: { whatsapp_fora: [{ cliente_id: 'CLI-002', nome: 'Clínica Vida', desde: '2026-10-15T08:00:00Z' }], suspensos: [{ cliente_id: 'CLI-003', nome: 'Odonto Mais' }], aviso_atraso: [],
      cancelamentos_agendados: [{ cliente_id: 'CLI-004', nome: 'Derma Sul', em: '2026-11-01' }], onboarding_vencido: [], franquia_80: [{ cliente_id: 'CLI-001', nome: 'Clínica Sorriso', usadas: 4100, franquia: 5000 }],
      falhas_24h: 2, integracoes_com_erro: 1, avisos_eventos_desistidos_7d: 0, pedidos_demonstracao_7d: 3, leads_sem_resposta: 3, leads_24h: 1, leads_mais_antigo: '2026-12-04T13:12:00Z', avisos_nao_lidos: 4,
      // sql/147 (DEC-297): as indicações para conferir (clínicas inventadas)
      indicacoes_conferir: 1, indicacao_mais_antiga: { id: 31, estado: 'conferir', motivo: 'mesmo_documento', quem: { cliente_id: 'CLI-031', nome: 'Clínica Aurora' }, indicado: { cliente_id: 'CLI-057', nome: 'Aurora Centro' } } },
    numeros: { asaas_ambiente: 'sandbox', pagantes_no_ar: 12, receita_mensal: 5388, em_teste: 4, em_implantacao: 2, mensagens_hoje: 830, falhas_hoje: 1, avisos_hoje: 27 },
    funil_30d: { totais: { pedidos_demonstracao: 9, mini_testes: 41, mini_testes_com_consulta: 12, cadastros_teste: 7, cadastros_contratacao: 3, go_lives: 4 }, por_dia: dias(30, (d, i) => ({ dia: d, pedidos: i % 3, mini_testes: i % 5, cadastros: i % 2 })) },
    ultimos_avisos: [{ recebido_em: '2026-10-15T10:00:00Z', categoria: 'vendas', tipo: 'pedido_demonstracao', cliente_id: '' }, { recebido_em: '2026-10-15T09:00:00Z', categoria: 'financeiro', tipo: 'mensalidade_recebida', cliente_id: 'CLI-001', nome: 'Clínica Sorriso' }] } },
  clientes: { dados: { clientes: [cli('CLI-001', 'Clínica Sorriso Odontologia Integrada', 'Essencial', 'Ativo', { modalidade: 'teste', plano_nome: 'Teste (Gestão)', situacao_nome: 'Em teste até 20/10/2026' }), cli('CLI-002', 'Clínica Vida', 'Gestao', 'Ativo', { whatsapp: 'close' }),
    cli('CLI-003', 'Odonto Mais', 'Gestao', 'Suspenso'), cli('CLI-004', 'Derma Sul', 'Enterprise', 'Aguardando dados'), cli('RX-TESTE-INTERNA', 'Clínica interna', 'Gestao', 'Ativo', { interna: true }),
    // sql/093 (DEC-206): pausada e congelada continuam em "Todas"; a cancelada só em "Canceladas e excluídas"
    cli('CLI-005', 'Instituto Pele', 'Gestao', 'Ativo', { ativo: false }), cli('CLI-006', 'Psico Centro', 'Gestao', 'Congelado', { congelado_ate: '2027-01-20' }),
    cli('CLI-007', 'Consultório Antigo', 'Essencial', 'Cancelado', { saiu: true })] } },
  dinheiro: { dados: { asaas_ambiente: 'sandbox', pagantes_no_ar: 12, receita_mensal: 5388, em_teste: 4, em_implantacao: 2, receita_12_meses: dias(12, (d, i) => ({ dia: d, receita_mensal: 300 * i })),
    pagantes: [{ cliente_id: 'CLI-002', nome: 'Clínica Vida', valor_no_mes: 599, plano: 'Gestao', plano_nome: 'Gestão' }], testes: [{ cliente_id: 'CLI-001', nome: 'Clínica Sorriso', fim_teste: '2026-10-20' }],
    aviso_atraso: [], suspensos: [{ cliente_id: 'CLI-003', nome: 'Odonto Mais', desde: '2026-10-01' }], cancelamentos: [{ cliente_id: 'CLI-004', nome: 'Derma Sul', em: '2026-11-01' }],
    indicacoes: { ligada: false, conferir: 1, esperando: 2, em_teste: 1, meses_a_usar: 3, clinicas_a_usar: 2, descontos_mes: 134.7, descontos_mes_n: 2, total: 9 } } },
  uso: { dados: { dia_do_mes: 15, dias_no_mes: 31, total_30d: dias(30, (d, i) => ({ dia: d, mensagens: 300 + i * 10 })), clinicas: [{ cliente_id: 'CLI-001', nome: 'Clínica Sorriso', mensagens_mes: 4100, franquia: 5000, franquia_padrao: true, plano: 'Essencial' },
    { cliente_id: 'CLI-002', nome: 'Clínica Vida', mensagens_mes: 5200, franquia: 5000, limitar_franquia: true, plano: 'Gestao', plano_nome: 'Gestão' }] } },
  sistema: { dados: { ultimo_aviso_recebido: '2026-10-15T10:00:00Z', ultima_foto_indicadores: '2026-10-14T23:50:00Z', whatsapp: [{ cliente_id: 'CLI-002', nome: 'Clínica Vida', estado: 'close', desde: '2026-10-15T08:00:00Z', verificado_em: '2026-10-15T10:00:00Z' },
      { cliente_id: 'CLI-001', nome: 'Clínica Sorriso', estado: 'open', desde: '2026-10-05T10:00:00Z', verificado_em: '2026-10-15T10:00:00Z' }],
    falhas_por_workflow_7d: [{ workflow: '10 - Atendimento - IA de atendimento', falhas: 3, ultima: '2026-10-15T07:00:00Z' }], ultimas_falhas: [{ workflow: '10 - Atendimento - IA de atendimento', quando: '2026-10-15T07:00:00Z', no: 'Agente IA', execucao_id: '12345' }],
    integracoes: [{ cliente_id: 'CLI-001', nome: 'Clínica Sorriso', plataforma: 'reservio', ativo: true, ultima_sync: '2026-10-15T10:00:00Z', ultimo_erro: '' }], avisos_eventos: [{ cliente_id: 'CLI-004', pendentes: 0, enviados_7d: 40, desistidos_7d: 0 }],
    sql_aplicados: [{ arquivo: 'sql/029_central_clientes.sql', aplicado_em: '2026-10-15T12:00:00Z' }],
    github: { recebido_em: '2026-10-15T12:00:00Z', dados: { actions: [{ nome: 'Publicar no n8n', quando: '2026-10-15T12:00:00Z', evento: 'push', resultado: 'success' }], issues: { abertas: 14, por_prioridade: { P1: 1, P2: 5 }, p1: [{ numero: 66, titulo: 'Sair do sandbox do Asaas' }] }, prs_abertos: 1 } } } },
  avisos: { dados: { por_categoria_7d: { vendas: 9, financeiro: 14 }, avisos: [{ recebido_em: '2026-10-15T10:00:00Z', categoria: 'vendas', tipo: 'pedido_demonstracao' }, { recebido_em: '2026-10-15T09:00:00Z', categoria: 'financeiro', tipo: 'mensalidade_recebida', cliente_id: 'CLI-001', nome: 'Clínica Sorriso' }] } },
  funil: { dados: { totais: { pedidos_demonstracao: 9, mini_testes: 41, mini_testes_com_consulta: 12, cadastros_teste: 7, cadastros_contratacao: 3, go_lives: 4 }, por_dia: dias(30, (d, i) => ({ dia: d, pedidos: i % 3, mini_testes: i % 5, cadastros: i % 2 })),
    // sql/124 (DEC-264): as listas saíram para Leads; fica a medição dos leads
    leads: { total: 23, pedidos: 9, testes: 11, cadastros: 3, respondidos_24h: 21, mediana_min: 100, clientes: 4, por_origem: [{ origem: 'ChatGPT', leads: 9 }, { origem: 'Google', leads: 8 }, { origem: 'direto', leads: 6 }] },
    // sql/155 (DEC-304): a medição do cadastro progressivo por semana, com o resumo das 4 últimas semanas fechadas
    cadastro: { desde: '2026-12-06T10:00:00-03:00', semanas: [
      { semana: '2026-12-28', comecaram: 4, contas: 2, whatsapp_24h: 0, resposta_7d: 0, mediana_resposta_h: null, plano: 0, pagaram: 0, mediana_pago_dias: null, codigos_pedidos: 5, codigos_usados: 2, retomados: 1, retomados_voltaram: 0, fechada: false },
      { semana: '2026-12-14', comecaram: 10, contas: 7, whatsapp_24h: 3, resposta_7d: 2, mediana_resposta_h: 30.5, plano: 1, pagaram: 1, mediana_pago_dias: 6.5, codigos_pedidos: 12, codigos_usados: 7, retomados: 3, retomados_voltaram: 1, fechada: true }],
      resumo: { semanas: 1, de: '2026-12-14', ate: '2026-12-14', meta_resposta_h: 24, mediana_resposta_h: 30.5, indicadores: [
        { id: 'conta', nome: 'Começou → conta criada', parte: 7, total: 10, meta: 60 }, { id: 'whatsapp', nome: 'Conta → WhatsApp em 24 horas', parte: 3, total: 7, meta: 50 },
        { id: 'resposta', nome: 'Primeira resposta em 7 dias', parte: 2, total: 7, meta: 35 }, { id: 'pago', nome: 'Conta → pagou', parte: 1, total: 7, meta: 6 },
        { id: 'retomada', nome: 'Parados que voltaram', parte: 1, total: 3, meta: 10 }] } } } },
  // sql/147 (DEC-297): as indicações (clínicas inventadas)
  indicacoes: { dados: { visao: 'conferir', cliente_id: null, ligada: false, contagem: { conferir: 1, andamento: 3, ganhos: 4, nao_valeram: 2 }, indicacoes: [
    { id: 31, estado: 'conferir', motivo: 'mesmo_documento', codigo: 'Q3TR8W', criada_em: '2026-12-03T17:20:00Z', conferir_desde: '2026-12-04T12:02:00Z', bate: { documento: true, whatsapp: false, email: false, asaas: false },
      quem: { cliente_id: 'CLI-031', nome: 'Clínica Aurora', status: 'Ativo', go_live: '2026-10-10' }, indicado: { cliente_id: 'CLI-057', nome: 'Aurora Centro', status: 'Ativo', fim_teste: '2026-12-10' } },
    { id: 28, estado: 'pagou', motivo: '', codigo: 'K7M4PX', criada_em: '2026-11-20T12:00:00Z', pago_em: '2026-12-02T12:00:00Z', libera_em: '2026-12-09', valor_primeira: 509.15, desconto_valor: 89.85, bate: {},
      quem: { cliente_id: 'CLI-012', nome: 'Clínica Bem Viver' }, indicado: { cliente_id: 'CLI-040', nome: 'Odonto Exemplo' } }] } },
  indicacao: { dados: { id: 31, estado: 'conferir', motivo: 'mesmo_documento', codigo: 'Q3TR8W', criada_em: '2026-12-03T17:20:00Z', conferir_desde: '2026-12-04T12:02:00Z', bate: { documento: true, whatsapp: false, email: false, asaas: false },
    quem: { cliente_id: 'CLI-031', nome: 'Clínica Aurora', status: 'Ativo', go_live: '2026-10-10' }, indicado: { cliente_id: 'CLI-057', nome: 'Aurora Centro', status: 'Ativo', fim_teste: '2026-12-10' },
    pode_desfazer: false, registro_id: null, linha: [{ quando: '2026-12-03T17:20:00Z', tipo: 'conta' }] } },
  // sql/124 (DEC-264): os leads, um por pessoa (nomes e telefones inventados)
  leads: { dados: { visao: 'sem_resposta', contagem: { sem_resposta: 3, sem_resposta_24h: 1, conversa: 2, teste: 2, contratou: 1, encerrados: 1 }, leads: [
    { id: 'a'.repeat(32), nome: 'Paulo Reis', clinica: 'Clínica Mar Azul', telefone: '48999990010', email: 'paulo@exemplo.com.br', origem: 'Google, anúncio, campanha frente-b (/precos.html)', fontes: ['pedido'], horas: 26, estado: 'sem_resposta',
      maria: { situacao: 'pediu_link', quando: '2026-12-04T15:00:00Z' } },
    { id: 'b'.repeat(32), nome: null, clinica: 'Clínica Pequenos Passos', telefone: '48999990011', email: null, origem: 'ChatGPT (página inicial)', fontes: ['teste', 'cadastro'], horas: 2, estado: 'sem_resposta' },
    // rxsync-sistema sql/224 (DEC-407): a clínica que criou a conta sem ter sido lead, no teste (sem fontes: o toque abre a ficha)
    { id: 'c-CLI-002', nome: 'Rita Lima', clinica: 'Clínica Sol Nascente', telefone: '48999990012', email: null, origem: null, fontes: [], horas: 30, estado: 'encerrado',
      cliente_id: 'CLI-002', etapa: 'teste', situacao: 'Em teste até 20/12/2026' }] } },
  lead: { dados: { id: 'a'.repeat(32), nome: 'Paulo Reis', clinica: 'Clínica Mar Azul', telefone: '48999990010', email: 'paulo@exemplo.com.br', origem: 'Google, anúncio, campanha frente-b (/precos.html)', fontes: ['pedido', 'cadastro'], horas: 26,
    primeiro: '2026-12-04T13:12:00Z', ultimo: '2026-12-04T13:12:00Z', estado: 'sem_resposta', aceite_whatsapp: true,
    // rxsync-sistema sql/182 (DEC-341): o que a Maria fez com o lead
    maria: { situacao: 'pediu_link', quando: '2026-12-04T15:00:00Z' },
    fontes_detalhe: [{ fonte: 'pedido', ref: '7', criado_em: '2026-12-04T13:12:00Z', detalhe: { plano_interesse: 'Gestão', sistema_atual: 'planilha' } },
      { fonte: 'cadastro', ref: 'CLI-001', criado_em: '2026-12-04T12:00:00Z', detalhe: { cliente_id: 'CLI-001', plano: 'Essencial', ciclo: 'mensal' } }],
    linha: [{ quando: '2026-12-04T15:00:00Z', tipo: 'maria_pediu_link' }, { quando: '2026-12-04T14:10:00Z', tipo: 'maria_respondeu' }, { quando: '2026-12-04T14:00:00Z', tipo: 'maria_conversa_abriu' },
      { quando: '2026-12-04T13:13:00Z', tipo: 'maria_recebeu' }, { quando: '2026-12-04T13:12:30Z', tipo: 'maria_avisada' }, { quando: '2026-12-04T13:12:00Z', tipo: 'pedido' }] } },
  // sql/060 (DEC-136): ficha › Histórico do painel, com o IP e o e-mail
  cliente_painel_historico: { dados: { acessos: [{ quando: '2026-10-15T12:00:00Z', evento: 'assistente_pausada', o_que: 'Pausou a assistente', quem: 'equipe · s•••@exemplo.com', quem_email: 'sec@exemplo.com', aparelho: 'iPad · Safari', ip: '10.0.0.5' },
    { quando: '2026-10-15T09:00:00Z', evento: 'entrada', o_que: 'Entrou', quem: 'dono · a•••@exemplo.com', quem_email: 'ana@exemplo.com', aparelho: 'iPhone · Safari', ip: '10.0.0.4' }] } },
  funil_completo: { dados: { funil_90d: { totais: { pedidos_demonstracao: 20, mini_testes: 90, mini_testes_com_consulta: 30 }, por_dia: dias(90, (d, i) => ({ dia: d, pedidos: i % 3, mini_testes: i % 4, cadastros: i % 2 })) },
    testes_que_viraram_contrato: 5, dias_ate_go_live_media: 6.5, mini_teste_por_origem_90d: [{ origem: 'instagram', testes: 40, com_consulta: 12 }], mini_teste_por_especialidade_90d: { odontologia: 50, dermatologia: 20 },
    cadastros_por_origem: [{ origem: 'site', cadastros: 8 }], cadastros_parados: [{ cliente_id: 'CLI-004', nome: 'Derma Sul', status: 'Aguardando dados', dias: 20 }], onboarding_vencido: [], testes_encerrados_sem_contrato: 3 } },
  sessoes: { dados: { senha_trocada_em: '2026-10-15T09:00:00Z', sessoes: [{ id: 1, navegador: 'iPad · Safari', esta: true, criada_em: '2026-10-15T09:00:00Z', ip: '10.0.0.1', ultimo_uso_em: '2026-10-15T12:00:00Z' },
    { id: 2, navegador: 'Mac · Safari', esta: false, criada_em: '2026-10-14T09:00:00Z', ip: '10.0.0.2', ultimo_uso_em: '2026-10-14T12:00:00Z' }] } },
  registro: { dados: { registro: [{ id: 50, evento: 'edicao_limites', quando: '2026-10-15T12:00:00Z', navegador: 'iPad · Safari', ip: '10.0.0.1', detalhe: { cliente_id: 'CLI-001', antes: { franquia_mensagens: '' }, depois: { franquia_mensagens: '8000' } } },
    { id: 49, evento: 'entrada', quando: '2026-10-15T09:00:00Z', navegador: 'iPad · Safari', ip: '10.0.0.1', detalhe: {} }] } },
  chaves_api: { dados: { chaves_desconhecidas_7d: 2, chaves: [{ id: 3, prefixo: 'rx_ab12', nome: 'Painel Enterprise', nome_clinica: 'Derma Sul', cliente_id: 'CLI-004', criada_em: '2026-10-01', ultimo_uso_em: '2026-10-15T11:00:00Z', limite_minuto: 60, limite_dia: 5000, uso_7d: { consultar: 120 } }] } },
  agregados: { dados: { clinicas: [{ nome: 'Clínica Sorriso', pacientes: 320, consultas_30d_ia: 80, consultas_30d_equipe: 40, lista_espera_ativa: 3, documentos_30d: 0, preconsulta_30d: 0, pesquisa_nota_media_90d: 9.2, relacionamento_30d: 12 }] } }
};

// Níveis das ações (cópia do sql/030, rx_central_niveis): 1 = sem confirmação, 2 = CONFIRMAR, 3 = CONFIRMAR + nome da clínica.
// Só as que a tela usa: o link_conectar_reenviar segue no servidor, mas saiu da tela (rxsync-sistema DEC-301).
export const NIVEIS = { cliente_editar_assistente: 1, cliente_editar_configuracoes: 1, cliente_editar_recursos: 1, editar_limites: 1, franquia_aviso_registrar: 1, chave_api_limites: 1, asaas_foto_atualizar: 1,
  situacao_pausar: 2, situacao_retomar: 2, situacao_reativar: 2, cancelamento_desfazer: 2, link_painel_reenviar: 2, reenviar_onboarding: 2, recurso_liberar: 2, recurso_revogar: 2,
  chave_api_criar: 2, aviso_destino_definir: 2, aviso_destino_desligar: 2, desfazer: 2, falha_feita_mao: 2,
  plano_trocar: 3, situacao_suspender: 3, cancelamento_agendar: 3, preco_especial: 3, cobranca_proxima_data: 3, cobranca_vencimento: 3, implantacao_isentar: 3, pagamento_receber_dinheiro: 3, cobranca_pix_combinado: 3,
  teste_estender: 3, link_painel_novo: 3, chave_api_revogar: 3, cobranca_teste_definir: 3,
  // o preço da OpenAI (custo de IA da Central, em Métricas)
  custo_ia_preco_salvar: 1,
  // histórico das conversas ao e-mail do cadastro (sql/059, DEC-131)
  conversas_enviar: 2,
  // excluir e marcar clínicas (sql/086, DEC-190; o e-mail de entrada do dono e a modalidade vão pelo cliente_editar_cadastro desde o sql/093)
  cliente_excluir: 3, cliente_excluir_lote: 3, cliente_marcar_teste: 3,
  // congelar, renovar, reativar e o cadastro numa folha só (sql/093, DEC-205 e DEC-206)
  cliente_congelar: 3, cliente_congelar_renovar: 2, cliente_descongelar: 3, cliente_editar_cadastro: 2,
  // o "Vale" e o "Não vale" das indicações (sql/147, DEC-297): nível 1, com o motivo
  indicacao_marcar: 1 };
// Os preços da IA (sql/239, DEC-429), que a folha "Mudar o preço" traz preenchidos.
export const PRECOS_IA = { ia_dolar: '5.59', 'ia_preco_claude-sonnet-5-5_entrada': '2', 'ia_preco_claude-sonnet-5-5_saida': '10', 'ia_preco_claude-sonnet-5-5_cache_leitura': '0.1', 'ia_preco_claude-sonnet-5-5_cache_escrita': '2.5',
  'ia_preco_gpt-5.6-luna_entrada': '0.2', 'ia_preco_gpt-5.6-luna_saida': '1.2', 'ia_preco_gpt-5.6-luna_cache_leitura': '0.02', 'ia_preco_gpt-5.6-luna_cache_escrita': '0.25' };
// tela_leads_crm (rxsync-sistema DEC-458) nasce desligada, como no banco: os testes de antes conferem as telas de hoje, e o
// central_crm.mjs e o painel_alcance.mjs ligam a chave.
export const CHAVES_LIGADAS = () => ({ ...PRECOS_IA, ...Object.fromEntries(CHAVES.map(k => [k, 'SIM'])), tela_leads_crm: 'NAO', asaas_ambiente: 'sandbox', cobranca_teste_cliente: '', assistente_politica: 'SIM' });
const SO_POR_SQL = ['cobranca_teste_cliente', 'asaas_ambiente', 'assistente_politica', ...Object.keys(PRECOS_IA)];
export const SENSIVEL = { ok: true, dados: { cliente_id: 'CLI-001', nome: 'Clínica Sorriso Odontologia Integrada', empresa: { razao_social: 'Sorriso Ltda', cnpj: '11222333000181', representante_nome: 'Ana Souza', representante_cpf: '11122233344', email: 'ana@exemplo.com', telefone: '48999990001' },
  aceite: { data_aceite: '01/10/2026, 10:00:00', versao_termos: '2026-10-v3', ip_aceite: '10.0.0.9', aceite_dpa: 'SIM' }, copia_do_aceite: null } };
// ---------------------------------------------------------------- Leads como CRM (tela_leads_crm; rxsync-sistema DEC-458 a DEC-460)
// Pessoas, clínicas, telefones e valores inventados; as somas batem entre a lista, as etapas e a receita.
const daqui = n => dia(-n), PESOS = { procurado: 0.01, chegou: 0.05, conversa: 0.1, teste: 0.18, fechando: 0.6 };
const lead = (i, clinica, nome, etapa_codigo, temperatura, dono, acao, em, extra) => ({ lead: 'LEAD-' + String(i).padStart(6, '0'), versao: 3, cliente_id: null, nome, clinica, telefone: '489999901' + String(i).padStart(2, '0'), email: null,
  origem: 'chat', etapa_codigo, temperatura, dono, acao_id: acao ? 4800 + i : null, acao, acao_nota: null, acao_em: em, acao_vencida: !!em && em < dia(0), acao_parada_por: null, valor: 299, ...extra });
export const LEADS_CRM = () => [
  lead(1, 'Clínica Boa Vereda', 'Otto', 'conversa', 'quente', 'jean', 'responder', dia(1), { acao_nota: 'quer falar com uma pessoa', valor: 599, email: 'otto@exemplo.com.br' }),
  lead(2, 'Odonto Serra Azul', 'Caio', 'teste', 'quente', 'jean', 'ligar', dia(0), { acao_nota: 'pediu desconto', origem: 'teste_ao_vivo', valor: 599, cliente_id: 'CLI-001', teste_fim: daqui(1) }),
  lead(3, 'Clínica Vale do Sol', null, 'chegou', 'quente', 'jean', 'outra', dia(0), { acao_nota: 'Telefone inválido: escrever por e-mail', origem: 'cadastro', telefone: null, email: 'contato@exemplo.com.br' }),
  lead(4, 'Dermato Pedra Clara', 'Nina', 'chegou', 'quente', 'jean', null, null, {}),
  lead(5, 'Clínica Ipê Amarelo', 'Marta', 'fechando', 'quente', 'maria', 'conferir_pagamento', dia(0), { origem: 'cadastro', valor: 599, cliente_id: 'CLI-004' }),
  lead(6, 'Fisio Pé de Vento', 'Lúcia', 'teste', 'quente', 'maria', 'ajudar_a_configurar', daqui(1), { origem: 'indicacao', cliente_id: 'CLI-008', teste_fim: daqui(5) }),
  lead(7, 'Psicologia Rio Manso', 'Irene', 'conversa', 'morno', 'maria', 'retorno', daqui(5), { origem: 'procurada', origem_detalhe: 'google' }),
  lead(8, 'Pediatria Lua Cheia', 'Davi', 'conversa', 'quente', 'maria', 'mandar_link', dia(0), { origem: 'demonstracao' }),
  lead(9, 'Pediatria Lua Cheia', 'Secretária', 'conversa', 'morno', 'maria', 'outra', daqui(2), { acao_nota: 'A conversa segue com Davi', junto_de: 'LEAD-000008', junto_de_nome: 'Davi', valor: 0 }),
  ...['Odonto Três Pinheiros', 'Clínica Nova Aurora', 'Psicologia Maré Alta', 'Odonto Bem-te-vi', 'Instituto de Fisioterapia e Reabilitação Trilha Verde'].map((c, i) =>
    lead(10 + i, c, null, 'procurado', 'frio', 'maria', 'retorno', daqui(3), { origem: 'procurada', origem_detalhe: 'google', acao_parada_por: 'prospeccao_pausada', tentativa: 1, tentativas_max: 2 }))];
const PERDIDOS_CRM = () => [['Odonto Lago Sereno', 'sem_resposta', 3], ['Clínica Porto Alto', 'preco', 5], ['Fisio Vento Norte', 'nao_quis', 8], ['Odonto Pedra Alta', 'sem_resposta', 11], ['Clínica Bom Retiro', 'cancelou', 12]]
  .map(([c, m, n], i) => lead(30 + i, c, null, 'perdido', 'frio', 'maria', null, null, { motivo_codigo: m, perdido_em: dia(n), valor: 0 }));
const etapasCrm = l => Object.keys(PESOS).map(codigo => { const g = l.filter(x => x.etapa_codigo === codigo), c = g.filter(x => !x.junto_de), valor = g.reduce((s, x) => s + x.valor, 0); return { codigo, pessoas: g.length, clinicas: c.length, valor, sem_preco: 0, peso: PESOS[codigo], provavel: valor * PESOS[codigo] }; });
const hora = (n, h) => dia(n) + 'T' + h + ':00-03:00';
const detalheCrm = l => ({ ...l, relacao: 'lead', cidade: 'Vila Exemplo', especialidade: l.nome === 'Irene' ? 'psicologia' : null, primeiro: hora(6, '10:40'), apagar_em: l.origem === 'procurada' ? daqui(180) : null,
  plano: { plano: l.valor === 599 ? 'gestao' : 'essencial', nome: l.valor === 599 ? 'Gestão' : 'Essencial', ciclo: 'mensal', valor: l.valor || 299, por_que: l.cliente_id ? 'Foi o que ela escolheu' : 'Ainda não escolheu', combinado: null },
  fontes_detalhe: l.origem === 'teste_ao_vivo' ? [{ fonte: 'teste', detalhe: { especialidade: 'odontologia', mensagens: 8, marcou_consulta: true, conversa: [{ r: 'u', t: 'Quero marcar uma limpeza' }, { r: 'a', t: 'Tenho amanhã às 9h.' }] } }] : [],
  atividades: l.cliente_id ? [{ em: hora(0, '08:20'), quem: 'maria', o_que: 'passou_ao_jean', texto: 'Pediu desconto' }, { em: hora(1, '09:00'), quem: 'maria', o_que: 'escreveu', assunto: 'fim_do_teste' }, { em: hora(6, '16:31'), quem: 'sistema', o_que: 'no_ar' },
    { em: hora(6, '15:10'), quem: 'sistema', o_que: 'conta', texto: 'Teste grátis de 7 dias' }, { em: hora(6, '14:52'), quem: 'pessoa', o_que: 'teste_ao_vivo', texto: 'Pela página inicial' }]
    : [{ em: hora(2, '09:12'), quem: 'maria', o_que: 'escreveu', assunto: 'retorno' }, { em: hora(3, '11:00'), quem: 'jean', o_que: 'nota', texto: 'Atende só à tarde. Prefere falar depois das férias.' }, { em: hora(6, '14:03'), quem: 'pessoa', o_que: 'respondeu' }, { em: hora(6, '10:40'), quem: 'maria', o_que: 'escreveu', assunto: 'abertura' }] });
const clientesCrm = () => [cli('CLI-002', 'Clínica Monte Claro', 'Gestao', 'Ativo', { relacao: 'cliente' }), cli('CLI-003', 'Odonto Vila Rosa', 'Essencial', 'Ativo', { relacao: 'cliente', situacao_nome: 'Em atraso', em_atraso: true }),
  cli('CLI-005', 'Instituto Pele', 'Essencial', 'Ativo', { relacao: 'cliente', ativo: false }), cli('CLI-006', 'Clínica Alto da Serra', 'Essencial', 'Suspenso', { relacao: 'cliente' }),
  cli('CLI-001', 'Odonto Serra Azul', 'Essencial', 'Ativo', { relacao: 'lead', modalidade: 'teste', situacao_nome: 'Em teste até amanhã' }), cli('CLI-004', 'Clínica Ipê Amarelo', 'Gestao', 'Aguardando dados', { relacao: 'lead' }),
  cli('CLI-008', 'Fisio Pé de Vento', 'Essencial', 'Ativo', { relacao: 'lead', modalidade: 'teste' }), cli('RX-TESTE-INTERNA', 'Clínica interna', 'Gestao', 'Ativo', { interna: true, relacao: null })];
export const CRM = {
  crm_leads: d => {
    const abertos = LEADS_CRM(), perd = PERDIDOS_CRM(), fazer = abertos.filter(l => l.dono === 'jean'), acha = l => !d.busca || (l.clinica + ' ' + l.nome + ' ' + l.telefone).toLowerCase().includes(d.busca.toLowerCase());
    const contagem = { fazer: fazer.length, funil: abertos.filter(l => !l.junto_de).length, perdidos: perd.length + 1 };
    if (d.visao === 'fazer') return { ok: true, dados: { contagem, leads: fazer, total: fazer.length, maria: { hoje: 2, depois: 3, paradas: 5, parada_por: 'prospeccao_pausada' }, mais: false } };
    if (d.visao === 'perdidos') { const l = perd.filter(acha); return { ok: true, dados: { contagem, leads: l, total: l.length, motivos: [{ codigo: 'sem_resposta', n: 2 }, { codigo: 'preco', n: 1 }, { codigo: 'nao_quis', n: 1 }, { codigo: 'cancelou', n: 1 }, { codigo: 'parou', n: 1 }], mais: false } }; }
    const l = abertos.filter(x => (!d.etapa || x.etapa_codigo === d.etapa) && (!d.temperatura || x.temperatura === d.temperatura) && (!d.dono || x.dono === d.dono) && acha(x));
    return { ok: true, dados: { contagem, etapas: etapasCrm(abertos), leads: l, total: l.length, clinicas: l.filter(x => !x.junto_de).length, mais: false } };
  },
  crm_lead: d => { const l = [...LEADS_CRM(), ...PERDIDOS_CRM()].find(x => d.lead ? x.lead === d.lead : x.cliente_id === d.cliente_id);
    return l ? { ok: true, dados: detalheCrm(l) } : d.cliente_id ? { ok: true, dados: { relacao: 'cliente', cliente_id: d.cliente_id, atividades: [{ em: hora(9, '10:00'), quem: 'maria', o_que: 'escreveu', assunto: 'configuracao' }] } } : { ok: false, mensagem: 'Não achei este lead.' }; },
  receita: () => { const e = etapasCrm(LEADS_CRM()), s = k => e.reduce((t, x) => t + x[k], 0), v = 599 + 299 + 299;
    return { ok: true, dados: { hoje: { valor: v, pagando: 3, clientes: [{ cliente_id: 'CLI-002', nome: 'Clínica Monte Claro', plano_nome: 'Gestão', ciclo: 'mensal', situacao_nome: 'No ar', valor: 599, entra: true }, { cliente_id: 'CLI-003', nome: 'Odonto Vila Rosa', plano_nome: 'Essencial', ciclo: 'mensal', situacao_nome: 'Em atraso', valor: 299, entra: true },
      { cliente_id: 'CLI-005', nome: 'Instituto Pele', plano_nome: 'Essencial', ciclo: 'mensal', situacao_nome: 'Pausada', valor: 299, entra: true }, { cliente_id: 'CLI-006', nome: 'Clínica Alto da Serra', plano_nome: 'Essencial', ciclo: 'mensal', situacao_nome: 'Suspensa', valor: 299, entra: false }] },
      leads: { clinicas: s('clinicas'), valor: s('valor'), provavel: s('provavel'), sem_preco: 1, etapas: e }, mes: [{ tipo: 'novo', n: 1, valor: 599 }, { tipo: 'saiu', n: 1, valor: 299 }], fora: [{ situacao: 'Suspensa', n: 1, valor: 299 }] } }; },
  clientes: () => ({ ok: true, dados: { clientes: clientesCrm() } }),
  cliente: d => { const x = clientesCrm().find(y => y.cliente_id === d.cliente_id); return { ok: true, cliente: { ...ficha(), ...(x && x.cliente_id !== 'CLI-001' ? { modalidade: x.modalidade, plano: x.plano, plano_nome: x.plano_nome, status: x.status, situacao_nome: x.situacao_nome, ativo: x.ativo } : {}), ...(x ? { cliente_id: x.cliente_id, nome: x.nome, relacao: x.relacao, interna: x.interna } : { relacao: 'lead' }) } }; },
  inicio: () => ({ ok: true, ...DADOS.inicio, dados: { ...DADOS.inicio.dados, pendencias: { ...DADOS.inicio.dados.pendencias, leads_esperam: LEADS_CRM().filter(l => l.dono === 'jean').length } } }),
  ...Object.fromEntries(['crm_acao', 'crm_dono', 'crm_mover', 'crm_plano', 'crm_nota', 'crm_reabrir', 'crm_perdido'].map(a => [a, d => ({ ok: true, registro_id: 77, pode_desfazer: !(a === 'crm_perdido' && d.motivo === 'parou') })]))
};
// Responde o n8n simulado. Guarda cada chamada em "chamadas" ({acao, dados}) para os testes conferirem.
export function servidor(chaves, chamadas = [], respostas = {}) {
  return async route => {
    const b = JSON.parse(route.request().postData() || '{}');
    chamadas.push({ acao: b.acao, dados: b.dados || {} });
    const r = o => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
    if (respostas[b.acao]) return r(typeof respostas[b.acao] === 'function' ? respostas[b.acao](b.dados || {}) : respostas[b.acao]);
    if (chaves.tela_leads_crm === 'SIM' && CRM[b.acao]) return r(CRM[b.acao](b.dados || {}));
    if (['crm_quadro', 'crm_marca', 'crm_resolvi'].includes(b.acao)) return r({ ok: false, mensagem: 'Ação inválida.' });   // o servidor de antes do quadro (o de agora: central_quadro_simulado.mjs)
    if (b.acao === 'estado') return r({ ok: true, tem_senha: true });
    if (b.acao === 'entrar') return r({ ok: true, desafio: 'd', mensagem: 'Mandei o código para o seu e-mail.' });
    if (b.acao === 'entrar_codigo') return r({ ok: true, sessao: 'a'.repeat(64) });
    if (b.acao === 'config') return r({ ok: true, chaves: Object.entries(chaves).map(([chave, valor]) => ({ chave, valor, descricao: 'Descrição da chave ' + chave, fase: 4, so_por_sql: SO_POR_SQL.includes(chave) })),
      sessao: {}, niveis: { acoes: NIVEIS, regras: {} } });
    if (b.acao === 'ligar_chave') { const antes = chaves[b.dados.chave]; chaves[b.dados.chave] = b.dados.valor; return r({ ok: true, antes, depois: b.dados.valor }); }
    if (b.acao === 'cliente') return r({ ok: true, cliente: ficha() });
    if (b.acao === 'cliente_sensivel') return r(SENSIVEL);
    if (b.acao === 'assistente_perguntar') return r(IA_RESPOSTA());
    if (b.acao === 'proposta_confirmar') return r({ ok: true, mensagem: 'Feito (simulado).', pode_desfazer: true, registro_id: 99 });
    if (b.acao === 'proposta_descartar') return r({ ok: true, mensagem: 'Proposta descartada.' });
    if (DADOS[b.acao]) return r({ ok: true, ...DADOS[b.acao] });
    if (NIVEIS[b.acao]) return r({ ok: true, mensagem: 'Feito (simulado).', pode_desfazer: NIVEIS[b.acao] === 1, registro_id: 99, chave: b.acao === 'chave_api_criar' ? 'rx_teste_' + 'x'.repeat(20) : undefined, segredo: b.acao === 'aviso_destino_definir' ? 'segredo-de-teste' : undefined });
    return r({ ok: true });
  };
}
// Liga o n8n simulado, bloqueia qualquer outro endereço de fora e entra (e-mail, senha e código).
export async function entrar(page, base, chaves, chamadas, respostas) {
  await page.route(N8N, servidor(chaves, chamadas, respostas));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.request().url().startsWith(N8N) ? r.fallback() : r.abort());
  await page.goto(base + '/central/');
  await page.fill('input[type=email]', 'jean@exemplo.com'); await page.fill('input[type=password]', 'senha-de-teste-123'); await page.click('button[type=submit]');
  await page.fill('input.codigo', '123456'); await page.click('button[type=submit]'); await page.waitForSelector('#conteudo h1');
}

// ---------------------------------------------------------------- as medidas feitas dentro da página (central_telas.mjs e central_crm.mjs)
export function medir() {
  const vis = e => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && !e.closest('[hidden]'); };
  const raiz = document.querySelector('#camada .janela') || document;
  const grandes = [...document.querySelectorAll('svg')].filter(vis).map(s => { const r = s.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), c: s.getAttribute('class') }; })
    .filter(x => !/grafico/.test(x.c || '') && (x.w > 48 || x.h > 48));
  // Texto espremido: um bloco de texto estreito (menos de 120 px) que ficou com mais de 3 linhas.
  const espremidos = [...raiz.querySelectorAll('li > *, .cresce, dd, dt, .btn, .etq, h1, h2, h3')].filter(vis).filter(e => {
    const r = e.getBoundingClientRect(), lh = parseFloat(getComputedStyle(e).lineHeight) || 20; return e.textContent.trim().length > 3 && r.width < 120 && r.height > lh * 3.2 && !e.querySelector('svg, table, input'); })
    .map(e => e.textContent.trim().slice(0, 30) + ' (' + Math.round(e.getBoundingClientRect().width) + ' px)');
  // Alvos de toque: 44 px (botões, campos, interruptores); 32 px nos links do caminho; links dentro do texto ficam de fora.
  const pequenos = [...raiz.querySelectorAll('button, input:not([type=hidden]), select, textarea, a[href], [role=switch]')].filter(vis).filter(e => {
    if (e.closest('#camada') === null && document.querySelector('#camada .janela')) return false;
    const b = (e.matches('[type=radio]') && e.closest('label') || e).getBoundingClientRect(), extra = e.matches('.toggle') && getComputedStyle(e, '::before').content !== 'none' ? 12 : 0; // o interruptor tem área de toque em volta (::before)
    const r = { width: b.width + extra, height: b.height + extra };
    if (e.matches('a') && e.closest('p, .aviso, .ajuda, .t2')) return false;
    const min = e.closest('.migalhas') ? 32 : 44;
    return r.height < min - 0.5 || (e.matches('button, [role=switch]') && r.width < min - 0.5);
  }).map(e => (e.getAttribute('aria-label') || e.textContent.trim() || e.tagName).slice(0, 24) + ` (${Math.round(e.getBoundingClientRect().width)}×${Math.round(e.getBoundingClientRect().height)})`);
  // Contraste: cada texto visível contra o fundo de verdade (sobe até achar uma cor de fundo sólida).
  // A cor vem como rgb(0-255) ou, quando a CSS usa color-mix, como color(srgb 0-1).
  const cor = s => { const m = (s.replace(/^color\(srgb/, '').match(/[\d.]+/g) || [0, 0, 0, 0]).map(Number), k = s.startsWith('color(') ? 255 : 1; return { r: m[0] * k, g: m[1] * k, b: m[2] * k, a: m[3] == null ? 1 : m[3] }; };
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const fundo = e => { const camadas = []; for (let x = e; x; x = x.parentElement) { const c = cor(getComputedStyle(x).backgroundColor); if (c.a > 0) { camadas.push(c); if (c.a >= 1) break; } }
    let b = { r: 255, g: 255, b: 255 }; for (const c of camadas.reverse()) b = { r: c.r * c.a + b.r * (1 - c.a), g: c.g * c.a + b.g * (1 - c.a), b: c.b * c.a + b.b * (1 - c.a) }; return b; };
  const baixos = [];
  for (const e of raiz.querySelectorAll('#app *, #camada *, #entrada *')) {
    if (!vis(e) || e.closest('svg') || e.closest('.esq')) continue;
    if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
    const cs = getComputedStyle(e); if (e.disabled || e.closest('[disabled]')) continue;
    const t = cor(cs.color), f = fundo(e); const tt = { r: t.r * t.a + f.r * (1 - t.a), g: t.g * t.a + f.g * (1 - t.a), b: t.b * t.a + f.b * (1 - t.a) };
    const L1 = lum(tt), L2 = lum(f), razao = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const px = parseFloat(cs.fontSize), grande = px >= 24 || (px >= 18.66 && +cs.fontWeight >= 700);
    if (razao < (grande ? 3 : 4.5)) baixos.push(`${e.textContent.trim().slice(0, 24)} ${razao.toFixed(2)}`);
  }
  const lixo = (document.body.innerText.match(/\b(null|undefined|NaN|\[object Object\])\b/g) || []);
  return { lixo, grandes, espremidos, pequenos: [...new Set(pequenos)].slice(0, 8), baixos: [...new Set(baixos)].slice(0, 8), rolagem: document.documentElement.scrollWidth > window.innerWidth + 1 };
}

// ---------------------------------------------------------------- QR de mentira (painel: conectar o WhatsApp)
// Uma imagem PNG de verdade (33 × 33 módulos, 8 px cada), feita aqui, para a foto da janela do código.
function crc32(b) { let c, t = crc32.t || (crc32.t = Array.from({ length: 256 }, (_, n) => { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; }));
  let x = 0xffffffff; for (const v of b) x = t[(x ^ v) & 0xff] ^ (x >>> 8); return (x ^ 0xffffffff) >>> 0; }
export function qrDeMentira() {
  const M = 33, E = 8, L = M * E; let semente = 7; const sorte = () => { semente = (semente * 1103515245 + 12345) >>> 0; return (semente >>> 16) & 1; };
  const mod = Array.from({ length: M }, () => Array.from({ length: M }, () => sorte()));
  const quadro = (x0, y0) => { for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) mod[y0 + y][x0 + x] = (x === 0 || y === 0 || x === 6 || y === 6 || (x >= 2 && x <= 4 && y >= 2 && y <= 4)) ? 1 : 0; };
  quadro(0, 0); quadro(M - 7, 0); quadro(0, M - 7);
  const linhas = []; for (let y = 0; y < L; y++) { const l = Buffer.alloc(1 + L); for (let x = 0; x < L; x++) l[1 + x] = mod[Math.floor(y / E)][Math.floor(x / E)] ? 0 : 255; linhas.push(l); }
  const pedaco = (tipo, dados) => { const t = Buffer.from(tipo), tam = Buffer.alloc(4), crc = Buffer.alloc(4); tam.writeUInt32BE(dados.length); crc.writeUInt32BE(crc32(Buffer.concat([t, dados]))); return Buffer.concat([tam, t, dados, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(L, 0); ihdr.writeUInt32BE(L, 4); ihdr[8] = 8; ihdr[9] = 0;
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), pedaco('IHDR', ihdr), pedaco('IDAT', zlib.deflateSync(Buffer.concat(linhas))), pedaco('IEND', Buffer.alloc(0))]);
  return 'data:image/png;base64,' + png.toString('base64');
}
