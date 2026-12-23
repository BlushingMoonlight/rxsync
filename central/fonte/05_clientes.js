// ---------------------------------------------------------------- Clientes: lista e ficha (5 abas + Ações)
// Lista + ficha lado a lado a partir de 1024 px. Cada bloco de edição só aparece com a sua chave ligada; o servidor
// confere a chave e o nível de novo. Plano, cobrança e situação também valem para a clínica de teste da cobrança.
const COBRANCA_TESTE = ['editar_plano', 'editar_preco', 'editar_cobranca', 'editar_teste', 'editar_situacao', 'tela_cliente_asaas'];
const ehTesteCobranca = x => !!x && !!x.cliente_id && est.chaves.cobranca_teste_cliente === x.cliente_id;
const podeEm = x => k => ligada(k) || (ehTesteCobranca(x) && COBRANCA_TESTE.includes(k));
// Os recursos do plano (rx_recursos): os que são uma chave de "O que ela faz" levam o nome do painel (AF-11).
const RECURSOS_NOMES = { documentos: ROTULOS_PAINEL.func_documentos, fila: ROTULOS_PAINEL.func_fila, pesquisa: 'Pesquisa de satisfação e Google', reconhecer: ROTULOS_PAINEL.func_reconhecer,
  tipo_visita: ROTULOS_PAINEL.func_tipo_visita, empilhamento: ROTULOS_PAINEL.func_empilhamento, preconsulta: ROTULOS_PAINEL.func_preconsulta, medicos: ROTULOS_PAINEL.func_medicos,
  relacionamento: 'Retorno, convite e "não contatar"', assistente_dono: ROTULOS_PAINEL.assistente_dono_ativa, pacientes: 'Aba Pacientes' };
// Campos de cada grupo (os mesmos do servidor, rx_central_campos).
const GRUPOS = {
  assistente: ['nome_exibicao', 'descricao_curta', 'servicos', 'nao_oferecemos', 'profissionais', 'como_chegar', 'endereco_atendimento', 'horario_funcionamento',
    'horario_humano', 'formas_pagamento', 'convenios_parcerias', 'politica_agendamento', 'politica_precos', 'tom_de_voz', 'saudacao', 'restricoes', 'nunca_dizer',
    'gatilhos_escalonamento', 'gatilhos_urgencia', 'resposta_urgencia', 'mensagem_fora_horario', 'telefone_urgencia', 'whatsapp_alerta', 'catalogo_de_vendas',
    'resp_tecnico_nome', 'resp_tecnico_conselho', 'sistema_gestao', 'usuarios_painel', 'numero_reserva'],
  configuracoes: ['pausa_humano_horas', 'fuso_horario', 'duracao_padrao_min', 'antecedencia_minima_h', 'janela_agendamento_dias', 'buffer_min', 'numeros_sem_ia',
    'lembrete_horarios', 'link_privacidade', 'pesquisa_horas', 'pesquisa_nota_minima', 'link_avaliacao_google', 'dono_whatsapp', 'briefing_horario',
    'briefing_dias', 'link_agendamento', 'retorno_prazo_dias', 'reativacao_dias', 'resumo_teste_frequencia'],
  recursos: ['func_documentos', 'func_agendamento', 'func_briefing', 'func_lembretes', 'func_fila', 'func_feriados', 'func_reservio', 'func_regras_linguagem',
    'func_reconhecer', 'func_tipo_visita', 'func_empilhamento', 'func_medicos', 'func_preconsulta', 'func_retorno', 'func_reativacao', 'pesquisa_ativa',
    'assistente_dono_ativa', 'dono_pode_editar', 'link_agendamento_ativo'],
  limites: ['franquia_mensagens', 'limitar_franquia', 'dono_limite_dia', 'relac_limite_dia', 'limite_info_extra', 'envio_limite_dia'],
  empresa: ['razao_social', 'cnpj', '_tipo_pessoa', '_nome_fantasia', 'representante_nome', 'representante_cpf', 'endereco_faturamento', '_cep', '_logradouro',
    '_numero', '_complemento', '_bairro', '_cidade', '_uf', 'email', 'telefone']
};
// Os rótulos (AF-10 e AF-11 do ajuste fino): os campos que o painel também mostra levam o nome do painel, lido do catálogo
// (ROTULOS_PAINEL, gerado pelo central_montar.mjs de painel/fonte/04_campos_dados.js, pela chave); a unidade vai na
// ajuda (UNIDADES). Só os campos que o painel não mostra (limites, a nota do Google, a frequência do resumo do teste e a
// empresa) têm o nome daqui.
const ROTULOS = { pesquisa_nota_minima: 'Nota mínima para o Google', resumo_teste_frequencia: 'Frequência do resumo do teste',
  franquia_mensagens: 'Franquia por mês (mínimo 5.000)', limitar_franquia: 'Limitar na franquia', dono_limite_dia: 'Perguntas ao assistente por dia',
  limite_info_extra: 'Tamanho das informações extras', envio_limite_dia: 'Envios por dia pela API',
  razao_social: 'Razão social', cnpj: 'CNPJ (só números)', _tipo_pessoa: 'Tipo (PJ ou PF)', _nome_fantasia: 'Nome fantasia', representante_nome: 'Representante',
  representante_cpf: 'CPF do representante (só números)', endereco_faturamento: 'Endereço de faturamento', _cep: 'CEP', _logradouro: 'Logradouro', _numero: 'Número',
  _complemento: 'Complemento', _bairro: 'Bairro', _cidade: 'Cidade', _uf: 'UF', email: 'E-mail', telefone: 'Telefone (só números)' };
for (const g of ['assistente', 'configuracoes', 'recursos', 'limites']) for (const k of GRUPOS[g]) if (ROTULOS_PAINEL[k]) ROTULOS[k] = ROTULOS_PAINEL[k];
const UNIDADES = { lembrete_horarios: 'os horários dos lembretes', dono_pode_editar: 'o assistente de gestão muda ajustes, sempre com a confirmação do dono', pausa_humano_horas: 'em horas; vazio ou menos de 12 = 12', duracao_padrao_min: 'em minutos', antecedencia_minima_h: 'em horas', janela_agendamento_dias: 'em dias',
  buffer_min: 'em minutos', pesquisa_horas: 'pesquisa de satisfação: horas depois da consulta', briefing_horario: 'a hora do resumo', retorno_prazo_dias: 'em dias', reativacao_dias: 'em dias',
  resumo_teste_frequencia: 'o e-mail do teste grátis com o que a assistente fez' };
// Campos de lista fechada (o servidor aceita só estes valores, rx_central_validar). rxsync-sistema DEC-330 (sql/176): a
// frequência do resumo do teste, diário (o padrão) ou semanal.
const LISTAS = { resumo_teste_frequencia: [['diario', 'Diário (o padrão)'], ['semanal', 'Semanal']] };
const nomeLista = (k, v) => ((LISTAS[k] || []).find(([o]) => o === v) || [])[1] || v;
const DICAS = { franquia_mensagens: 'vazio = 5.000', dono_limite_dia: 'vazio = 60', relac_limite_dia: 'vazio = 30', limite_info_extra: 'vazio = pelo plano', envio_limite_dia: 'vazio = 50/200' };
const LONGOS = new Set(['descricao_curta', 'servicos', 'nao_oferecemos', 'profissionais', 'como_chegar', 'endereco_atendimento', 'horario_funcionamento', 'formas_pagamento',
  'convenios_parcerias', 'politica_agendamento', 'politica_precos', 'tom_de_voz', 'saudacao', 'restricoes', 'nunca_dizer', 'gatilhos_escalonamento', 'gatilhos_urgencia',
  'resposta_urgencia', 'mensagem_fora_horario', 'catalogo_de_vendas', 'usuarios_painel', 'numeros_sem_ia', 'endereco_faturamento']);
const SIM_NAO = new Set([...GRUPOS.recursos, 'limitar_franquia']);
const STATUS_COB = { PENDING: ['em aberto', 'atencao'], OVERDUE: ['vencida', 'perigo'], RECEIVED: ['recebida', 'ok'], CONFIRMED: ['confirmada', 'ok'], RECEIVED_IN_CASH: ['recebida em dinheiro', 'ok'], REFUNDED: ['estornada', 'perigo'] };
const etqCob = s => { const [t, tom] = STATUS_COB[s] || [s || '—', '']; return etq(t, tom); };
const MOTIVO = { k: 'motivo', rot: 'Motivo (fica no registro)', longo: true, obrig: true, minimo: 5, erro: 'Escreva o motivo (5 letras ou mais).' };
// "Abrir Ajustes" leva à chave certa quando a nota diz qual (AF-16); a nota cita a chave pelo nome de Ajustes (nomeChave).
const nota = (texto, chave) => el('div', { class: 'aviso info' }, icone('info'), el('div', {}, texto, chave ? [' ', el('a', { href: '#ajustes' + (typeof chave === 'string' ? '/' + chave : ''), text: 'Abrir Ajustes' })] : null));

// Formulário de um grupo: mostra os valores atuais e manda só o que mudou (nível 1 = Salvar; "limitar" = SIM sobe para 2).
function formGrupo(x, grupo, valores, acao, titulo, aberto) {
  const chaves = GRUPOS[grupo].filter(k => Object.prototype.hasOwnProperty.call(valores || {}, k));
  const ins = {};
  const campo = k => {
    const v = valores[k] == null ? '' : String(valores[k]); const id = 'g-' + grupo + '-' + k; let i;
    if (SIM_NAO.has(k)) i = el('select', { class: 'entrada', id }, ['', 'SIM', 'NAO'].map(o => el('option', { value: o, text: o || '(vazio)', selected: v.toUpperCase() === o })));
    else if (LISTAS[k]) i = el('select', { class: 'entrada', id }, LISTAS[k].map(([o, t]) => el('option', { value: o, text: t, selected: (v || LISTAS[k][0][0]) === o })));
    else if (LONGOS.has(k)) i = el('textarea', { class: 'entrada', id, rows: '3', autocomplete: 'off', spellcheck: 'false', value: v });
    else i = el('input', { class: 'entrada', id, autocomplete: 'off', spellcheck: 'false', autocapitalize: 'none', value: v || null, placeholder: DICAS[k] || null });
    ins[k] = i;
    return el('label', { class: 'campo' + (LONGOS.has(k) ? ' largo' : ''), for: id }, el('span', { class: 'rot', text: ROTULOS[k] || k }), i, UNIDADES[k] || DICAS[k] ? el('span', { class: 'ajuda', text: [UNIDADES[k], DICAS[k]].filter(Boolean).join('; ') }) : null);
  };
  const enviar = async e => {
    e.preventDefault();
    const mudou = {}, linhas = [];
    for (const k of chaves) { const novo = ins[k].value.trim(), velho = valores[k] == null ? '' : String(valores[k]); if (novo !== velho) { mudou[k] = novo; linhas.push([ROTULOS[k] || k, nomeLista(k, velho), nomeLista(k, novo)]); } }
    if (!linhas.length) { rapida('Nada mudou.'); return; }
    await fazer(acao, { cliente_id: x.cliente_id, campos: mudou }, { titulo: titulo + ' · ' + x.nome, linhas, ok: 'Salvo.',
      texto: grupo === 'empresa' ? 'Antes da primeira edição, o servidor guarda a cópia fixa do aceite. Esta edição não tem "desfazer".' : 'Fica no registro e em Avisos (só os nomes dos campos).' });
  };
  return el('details', { class: 'grupo', open: aberto || null }, el('summary', { text: titulo }),
    el('div', { class: 'corpo-grupo' }, el('form', { onsubmit: enviar }, el('div', { class: 'form-2' }, chaves.map(campo)), el('button', { class: 'btn pri', type: 'submit', text: 'Salvar' }))));
}

// ---------- lista
// rxsync-sistema DEC-206 (sql/093): as que saíram (canceladas, com os dados apagados, sendo excluídas ou com o encerramento
// para hoje ou antes, "saiu" do servidor) ficam fora de "Todas" e só no filtro delas. Pausadas e congeladas continuam, com selo.
const FILTROS_CLI = [['todos', 'Todas', x => !x.saiu], ['ar', 'No ar', x => !x.saiu && x.ativo && x.modalidade === 'contratado'], ['teste', 'Em teste', x => !x.saiu && x.ativo && x.modalidade === 'teste'],
  ['implantacao', 'Implantação', x => !x.saiu && ['Pago', 'Aguardando dados', 'Em implantação', 'Aceite registrado'].includes(x.status)], ['suspensas', 'Suspensas', x => !x.saiu && x.status === 'Suspenso'],
  ['congeladas', 'Congeladas', x => x.status === 'Congelado'],
  ['fora', 'Canceladas e excluídas', x => !!x.saiu],
  ['interna', 'Clínicas de teste', x => !!x.interna && !['Excluir agora', 'Dados apagados'].includes(x.status)]];
// Com o CRM dos leads ligado, Clientes tem quem está no quadro de Clientes: dos 7 dias de teste em diante. Com o servidor de antes
// (sem o campo quadro), só quem já paga.
const ehCliente = x => !x.interna && (x.quadro ? x.quadro === 'clientes' && x.coluna !== 'saiu' : x.relacao !== 'lead') && !['Excluir agora', 'Dados apagados'].includes(x.status);
const FILTROS_PAGA = [['todos', 'Todos', ehCliente], ['teste', 'Em teste', x => ehCliente(x) && x.coluna === 'teste'], ['atraso', 'Em atraso', x => ehCliente(x) && (x.quadro ? x.coluna === 'atraso' : x.em_atraso === true || /atraso/i.test(x.situacao_nome || ''))], ['pausadas', 'Pausadas', x => ehCliente(x) && rotuloStatus(x) === 'Pausada'],
  ['suspensas', 'Suspensas', x => ehCliente(x) && x.status === 'Suspenso'], ['congeladas', 'Congeladas', x => ehCliente(x) && x.status === 'Congelado'],
  ['interna', 'Clínicas de teste', x => !!x.interna && !['Excluir agora', 'Dados apagados'].includes(x.status)], ['sairam', 'Saíram', x => !x.interna && x.quadro === 'clientes' && x.coluna === 'saiu' && !['Excluir agora', 'Dados apagados'].includes(x.status)], ['apagados', 'Dados apagados', x => ['Excluir agora', 'Dados apagados'].includes(x.status)]];
const filtrosCli = () => crmLigado() ? FILTROS_PAGA : FILTROS_CLI;
// O selo da clínica: "Pausada" (no ar, com a assistente parada) e "Congelada" no lugar do status do cadastro.
const saiuHoje = x => !!x.saiu || (!!x.cancelar_em && String(x.cancelar_em) <= hojeISO());
const rotuloStatus = x => x.status === 'Congelado' ? 'Congelada' : x.status === 'Ativo' && !x.ativo && !saiuHoje(x) ? 'Pausada' : (x.situacao_nome || x.status || '—');
const tomDe = x => x.status === 'Congelado' ? 'info' : x.status === 'Ativo' && !x.ativo && !saiuHoje(x) ? 'atencao' : tomStatus(x.situacao_nome || x.status);
est.filtroCli = 'todos'; est.buscaCli = '';
function listaDeClientes(todos, selecionado) {
  const lista = el('ul', { class: 'lista' }); const filtros = el('div', { class: 'filtros' + (crmLigado() ? ' quebra' : ''), role: 'toolbar', 'aria-label': 'Filtrar clínicas' }); const acoesLote = el('div', { class: 'acoes' });
  const busca = el('input', { class: 'entrada', type: 'search', placeholder: 'Filtrar por nome ou código', 'aria-label': 'Filtrar por nome ou código', autocomplete: 'off', enterkeyhint: 'search', value: est.buscaCli || null });
  if (!filtrosCli().some(f => f[0] === est.filtroCli)) est.filtroCli = 'todos';
  const desenhar = () => {
    // AF-23: só os filtros com alguma clínica, mais "Todas" e o escolhido (a fileira cabe no celular sem rolar para o lado).
    trocar(filtros, ...filtrosCli().filter(([k, , fn]) => k === 'todos' || k === est.filtroCli || todos.some(fn)).map(([k, n, fn]) => el('button', { type: 'button', 'aria-pressed': String(est.filtroCli === k), onclick: () => { est.filtroCli = k; desenhar(); } }, n, el('span', { class: 'n', text: todos.filter(fn).length }))));
    const fn = filtrosCli().find(f => f[0] === est.filtroCli)[2], q = semAcento(busca.value);
    // Com a busca em "Todas", as que saíram também aparecem (com o selo), para achar uma clínica pelo nome.
    const vis = todos.filter(x => (fn(x) || (q && est.filtroCli === 'todos' && !crmLigado())) && (!q || semAcento(x.nome + ' ' + x.cliente_id).includes(q)));
    // DEC-190: só no filtro "Clínicas de teste", "Selecionar" mostra uma caixa em cada linha e "Excluir as selecionadas".
    const sel = est.filtroCli === 'interna' && est.selCli ? est.selCli : null;
    trocar(acoesLote, ...(est.filtroCli === 'interna' && vis.length && ligada('editar_situacao') ? [
      sel ? btn('Excluir as selecionadas' + (sel.size ? ' (' + sel.size + ')' : ''), () => excluirLote([...sel]), 'perigo-sec', 'fechar') : null,
      btn(sel ? 'Cancelar a seleção' : 'Selecionar', () => { est.selCli = sel ? null : new Set(); desenhar(); }, 'sec')] : []));
    if (sel) { trocar(lista, ...vis.map(x => el('li', {}, el('label', { class: 'linha cli sel' }, el('input', { type: 'checkbox', checked: sel.has(x.cliente_id) || null,
      onchange: e => { if (e.target.checked) sel.add(x.cliente_id); else sel.delete(x.cliente_id); desenhar(); } }),
      el('div', { class: 'cresce' }, el('div', { class: 't1', text: x.nome }), el('div', { class: 't2', text: x.cliente_id + ' · ' + rotuloStatus(x) })))))); return; }
    trocar(lista, ...vis.map(x => el('li', {}, el('button', { class: 'linha cli', type: 'button', 'aria-current': selecionado === x.cliente_id ? 'true' : null, onclick: () => irCliente(x.cliente_id) },
      el('span', { class: 'avatar ' + tomDe(x), text: iniciais(x.nome), 'aria-hidden': 'true' }),
      el('div', { class: 'cresce' }, el('div', { class: 't1', text: x.nome }), el('div', { class: 't2', text: `${x.cliente_id} · ${planoMostrado(x)} · ${fmtNum(x.mensagens_mes)} de ${fmtNum(x.franquia)}` + (x.whatsapp && x.whatsapp !== 'open' ? ' · WhatsApp fora' : '') }), barraUso(x.mensagens_mes, x.franquia)),
      el('div', { class: 'direita' }, x.interna ? etq('clínica de teste', '', true) : null, etq(rotuloStatus(x), tomDe(x)))))));
    if (!vis.length) trocar(lista, el('li', {}, vazio(!crmLigado() ? 'Nenhuma clínica com esse filtro.' : todos.some(x => x.quadro) ? 'Nenhum cliente com esse nome ou filtro. Quem ainda não começou os 7 dias fica em Leads.' : q || est.filtroCli !== 'todos' ? 'Nenhum cliente com esse nome ou filtro. Quem ainda não paga fica em Leads.' : 'Nenhum cliente pagando ainda. Quem está no teste fica em Leads.', 'clientes')));
  };
  busca.oninput = () => { est.buscaCli = busca.value; desenhar(); };
  desenhar();
  return el('section', { class: 'cartao mestre', 'aria-label': 'Clínicas' }, el('div', { class: 'cab' }, el('div', { class: 'pilha' }, busca, filtros, acoesLote)), lista);
}
function excluirLote(ids) {
  if (!ids.length) { rapida('Escolha ao menos uma clínica de teste.'); return; }
  return fazer('cliente_excluir_lote', { ids }, { nivel: 3, titulo: 'Excluir ' + (ids.length === 1 ? '1 clínica de teste' : ids.length + ' clínicas de teste'), nome: 'EXCLUIR', rotuloNome: 'a palavra',
    botao: 'Excluir agora', texto: 'Só clínicas de teste. A agenda, os pacientes, o painel e as conversas saem agora; o WhatsApp e o Chatwoot, na rodada das 8h10. Não tem volta.',
    campos: [{ k: 'quantas', rot: 'Quantas clínicas você escolheu?', inputmode: 'numeric', obrig: true, ajuda: 'Digite o número: ' + ids.length + '.' }],
    depois: () => { est.selCli = null; est.clientes = null; rotear(); } });
}
TELAS.clientes = async (c, [id, aba]) => {
  // #clientes abre o quadro e #clientes/sairam, quem saiu (09_quadro.js); com o servidor de antes, a lista. #clientes/lista é a lista.
  if (crmLigado() && ligada('tela_clientes') && (!id || ['sairam', 'precisa'].includes(id)) && await (id === 'sairam' ? telaFora(c, 'clientes') : telaQuadro(c, 'clientes', id ? { filtro: { precisa: true } } : {}))) return;
  if (['lista', 'sairam', 'precisa'].includes(id)) id = '';
  // A ficha de um lead abre na largura toda: ele não está na lista de Clientes ao lado.
  const largo = matchMedia('(min-width: 1024px)').matches;
  if (id && largo && crmLigado() && !est.relacao[id] && !est.quadros[id]) await listaClientes();
  if (!id || (largo && !ehLead(id))) {
    topo('Clientes', id ? [['Clientes', 'clientes'], ['…']] : [['Clientes']]);
    if (!ligada('tela_clientes')) { if (falhou(c, { desligada: true, chave: 'tela_clientes' }, 'Clientes')) return; }
    const todos = await listaClientes();
    const ativas = todos.filter(x => !x.saiu);
    const novo = todos.some(x => x.quadro), cab = crmLigado() ? cabecalho('Clientes', novo ? 'dos 7 dias de teste em diante' : 'quem já pagou uma mensalidade', ...(novo && !id ? [qModo('lista', 'clientes')] : [])) : cabecalho('Clientes', `${fmtNum(ativas.length)} ${ativas.length === 1 ? 'clínica' : 'clínicas'} · ${fmtNum(ativas.filter(x => x.ativo && x.modalidade === 'contratado').length)} no ar`);
    if (!id) { trocar(c, cab, largo ? el('div', { class: 'mestre-detalhe' }, listaDeClientes(todos), cartao(null, null, vazio('Escolha uma clínica na lista para ver a ficha.', 'clientes'))) : listaDeClientes(todos)); return; }
    const detalhe = el('div', { class: 'pilha' }, esqueleto());
    trocar(c, cab, el('div', { class: 'mestre-detalhe' }, listaDeClientes(todos, id), detalhe));
    await ficha(detalhe, id, aba, true);
    return;
  }
  trocar(c, esqueleto());
  await ficha(c, id, aba, false);
};

// ---------- ficha
const ABAS = [['geral', 'Visão geral'], ['cobranca', 'Cobrança'], ['recursos', 'Plano e recursos'], ['cadastro', 'Cadastro'], ['historico', 'Histórico']];
// O Acompanhamento (rxsync-sistema DEC-458): a primeira aba do lead; no cliente, o histórico com a Maria, antes do Histórico.
const ACOMP = ['acompanhamento', 'Acompanhamento'];
const abasDe = x => !crmLigado() || !x || !x.relacao ? ABAS : x.relacao === 'lead' ? [ACOMP, ...ABAS] : [...ABAS.slice(0, -1), ACOMP, ABAS[ABAS.length - 1]];
async function ficha(alvo, id, aba, embutida) {
  const r = await chamar('cliente', { cliente_id: id });
  const abas = abasDe(r.cliente);
  aba = abas.some(a => a[0] === aba) ? aba : abas[0][0];
  const nomeAba = abas.find(a => a[0] === aba)[1];
  if (r.desligada || !r.ok) { topo('Clínica', [['Clientes', 'clientes'], ['Clínica']], 'clientes'); falhou(alvo, r, 'Clínica'); return; }
  const x = r.cliente;
  if (x.relacao && est.relacao[x.cliente_id] !== x.relacao) est.relacao[x.cliente_id] = x.relacao;
  if (x.quadro) est.quadros[x.cliente_id] = x.quadro;
  const lead = ehLead(x.cliente_id), noFunil = lead || (crmLigado() && x.relacao === 'lead'); if (crmLigado()) montarNav();   // o menu marca Leads ou Clientes, conforme quem é
  const volta = lead ? est.rotaLeads || 'leads' : 'clientes';
  topo(x.nome, [[lead ? 'Leads' : 'Clientes', volta], ...(aba === 'acompanhamento' ? [[x.nome]] : [[x.nome, 'clientes/' + encodeURIComponent(x.cliente_id)], [nomeAba]])], embutida ? null : volta);
  const pode = podeEm(x);
  const cab = cartao(null, null, corpo(
    el('div', { class: 'ficha-cab' }, el('span', { class: 'avatar ' + tomDe(x), text: iniciais(x.nome), 'aria-hidden': 'true' }),
      el('div', { class: 'texto' }, el(embutida ? 'h2' : 'h1', { class: 'nome-ficha', text: x.nome }),
        el('div', { class: 'etqs' }, etq(rotuloStatus(x), tomDe(x)), etq(planoMostrado(x), 'info', true), etq(x.cliente_id, '', true), x.interna ? etq('clínica de teste', '', true) : null, ehTesteCobranca(x) ? etq('teste da cobrança', 'atencao') : null)),
      el('div', { class: 'acoes' }, noFunil ? [crmFalar(x, 'pri'), btn('Ações', () => menuAcoes(x), 'sec', 'mais')] : null, ligada('tela_assistente') ? btn('Perguntar ao assistente', () => abrirAssistente('Sobre a ' + x.cliente_id + ' (' + x.nome + '): '), 'sec', 'assistente') : null,
        noFunil ? null : btn('Ações', () => menuAcoes(x), 'sec', 'mais'))),
    el('div', { class: 'abas' + (abas.length > ABAS.length ? ' quebra' : ''), role: 'tablist', 'aria-label': 'Partes da ficha' }, abas.map(([k, n]) => el('button', { role: 'tab', type: 'button', 'aria-selected': String(aba === k), onclick: () => irCliente(x.cliente_id, k) }, n)))));
  const conteudo = el('div', { class: 'pilha', role: 'tabpanel', 'aria-label': nomeAba });
  trocar(alvo, el('div', { class: 'pilha ficha' }, cab, conteudo));
  const ABA = { geral: abaGeral, cobranca: abaCobranca, recursos: abaRecursos, cadastro: abaCadastro, historico: abaHistorico, acompanhamento: abaAcompanhamento };
  ABA[aba](conteudo, x, pode);
}
function abaGeral(c, x) {
  const comp = x.completa || null;
  const avisos = [];
  if (ehTesteCobranca(x)) avisos.push(el('div', { class: 'aviso atencao' }, icone('alerta'), el('div', {}, el('b', { text: 'Clínica de teste da cobrança. ' }), 'Plano, cobrança e situação mudam mesmo com as chaves desligadas.')));
  if (x.status === 'Suspenso') avisos.push(el('div', { class: 'aviso perigo' }, icone('alerta'), el('div', {}, el('b', { text: 'Suspensa' + (x.suspenso_em ? ' desde ' + fmtData(x.suspenso_em) : '') + '. ' }),
    x.suspensao_motivo === 'equipe' ? 'Pela equipe: só volta pela Central.' : 'Por inadimplência: volta sozinha quando pagar.')));
  // rxsync-sistema DEC-206 (sql/093): congelada (sem cobrança, painel nem assistente; os dados ficam). Renovar ou reativar em Ações.
  if (x.congelado) avisos.push(el('div', { class: 'aviso info' }, icone('info'), el('div', {}, el('b', { text: 'Congelada desde ' + fmtData(x.congelado.desde) + ' até ' + fmtData(x.congelado.ate) + '. ' }),
    'Sem cobrança, painel e assistente; os dados ficam. Para renovar ou reativar, toque em Ações.')));
  if (x.aviso_atraso_em) avisos.push(el('div', { class: 'aviso atencao' }, icone('alerta'), el('div', {}, el('b', { text: 'Aviso de atraso em ' + fmtData(x.aviso_atraso_em) + '. ' }), 'O 31 suspende no 10º dia de atraso (cláusula 11.7).')));
  if (x.cancelar_em) avisos.push(el('div', { class: 'aviso atencao' }, icone('relogio'), el('div', {}, el('b', { text: 'Cancelamento agendado para ' + fmtData(x.cancelar_em) + '.' }))));
  // Pausa feita pelo painel da clínica (sql/061, DEC-147): quando e o papel de quem pausou, nunca o nome nem o e-mail.
  if (x.pausa_painel && !x.ativo) avisos.push(el('div', { class: 'aviso atencao' }, icone('info'), el('div', {}, el('b', { text: 'Assistente pausada pelo painel em ' + fmtHora(x.pausa_painel.em) + ' (' + (x.pausa_painel.por === 'dono' ? 'dono' : x.pausa_painel.por === 'equipe' ? 'equipe' : 'quem pausou não está mais na equipe') + '). ' }),
    'O painel não retoma mais (DEC-334): só a Central, em Ações, no "Retomar o atendimento".')));
  // "Pedir ajuda para configurar" do painel (Agenda › Ajustes da agenda), dos últimos 30 dias (sql/071, S9 da #203).
  if (x.pedido_ajuda_agenda) avisos.push(el('div', { class: 'aviso info' }, icone('info'), el('div', {}, el('b', { text: 'Pediu ajuda para configurar a agenda em ' + fmtHora(x.pedido_ajuda_agenda) + '. ' }), 'Entre em contato com a clínica.')));
  const passos = [['Aceite dos Termos', x.aceite ? fmtData(x.aceite) + ' · ' + (x.versao_termos || '') : 'ainda não', !!x.aceite],
    ['Onboarding', x.onboarding || '—', /conclu/i.test(String(x.onboarding || '')) || !!x.go_live], ['No ar', x.go_live ? fmtData(x.go_live) : 'ainda não', !!x.go_live],
    x.modalidade === 'teste' ? ['Fim do teste', fmtData(x.fim_teste), false] : ['Último pagamento', fmtData(x.ultimo_pagamento), !!x.ultimo_pagamento],
    x.cancelar_em ? ['Cancelamento', fmtData(x.cancelar_em), false] : null].filter(Boolean);
  const integ = x.integracao;
  anexar(c, 
    el('div', { class: 'kpis' }, kpi('Mensal', fmtReal(x.valor_mensal), x.ciclo ? 'ciclo ' + x.ciclo : null), kpi('Mensagens no mês', fmtNum(x.mensagens_mes) + ' / ' + fmtNum(x.franquia), null, barraUso(x.mensagens_mes, x.franquia)),
      kpi('WhatsApp', x.whatsapp ? (x.whatsapp.estado === 'open' ? 'conectado' : x.whatsapp.motivo === 'whatsapp' ? 'desconectado pelo WhatsApp, precisa reconectar' : 'desconectado') : '—', x.whatsapp ? 'desde ' + fmtHora(x.whatsapp.desde) : 'não vigiado')),
    ...avisos,
    el('div', { class: 'grade-2 iguais' },
      cartao('Caminho da clínica', null, corpo(el('div', { class: 'passos' }, passos.map(([t, s, feito], i) => el('div', { class: 'passo ' + (feito ? '' : i === passos.findIndex(p => !p[2]) ? 'agora' : 'depois') },
        el('span', { class: 'bola' }, icone(feito ? 'ok' : 'relogio', 'p')), el('div', {}, el('div', { class: 'forte', text: t }), el('div', { class: 'mudo peq', text: s }))))))),
      cartao('Uso do mês', null, corpo(x.uso_30d && x.uso_30d.length ? grafBarras(x.uso_30d.map(u => ({ r: diaCurto(u.dia), v: (u.recebidas || 0) + (u.enviadas || 0) })), 'Mensagens por dia (30 dias)') : vazio('Sem mensagens nos últimos 30 dias.', 'uso'),
        el('div', { class: 'mt' }, dados([['Franquia', x.limites && x.limites.franquia_mensagens ? fmtNum(x.limites.franquia_mensagens) : '5.000 (padrão)'], ['Limitar na franquia', (x.limites && x.limites.limitar_franquia) || 'NAO']]))))),
    cartao('Integrações', null, corpo(dados([['WhatsApp', x.whatsapp ? `${x.whatsapp.estado === 'open' ? 'conectado' : x.whatsapp.motivo === 'whatsapp' ? 'desconectado pelo WhatsApp, precisa reconectar' : x.whatsapp.estado} (desde ${fmtHora(x.whatsapp.desde)})` : 'não vigiado'],
      ['Agenda externa', integ ? `${integ.plataforma} · ${integ.ativo ? 'ligada' : 'desligada'}${integ.ultimo_erro ? ' · erro: ' + integ.ultimo_erro : ''}` : '—'],
      ['Médicos ativos', fmtNum(x.medicos_ativos)], ['Chaves da API ativas', fmtNum(x.chaves_api_ativas)],
      ['Avisos de eventos', x.avisos_eventos ? `${x.avisos_eventos.ativo ? 'ligados' : 'desligados'} · ${x.avisos_eventos.servidor || ''}` : '—'], x.pacientes != null ? ['Pacientes cadastrados', fmtNum(x.pacientes)] : null]))),
    comp ? null : nota('A ficha completa (cobranças, recursos, histórico) está desligada.', 'tela_cliente_completa'));
}

// ---------- Cobrança: plano e preço, foto do Asaas, teste, pedidos e combinados
function abaCobranca(c, x, pode) {
  const comp = x.completa || null, sit = (comp && comp.situacao) || {};
  if (x.interna) { anexar(c, nota('A clínica de teste não tem cobrança (DEC-020).')); return; }
  const acoesPlano = [];
  if (pode('editar_plano')) acoesPlano.push(btn('Trocar o plano', () => {
    const atual = semAcento(x.plano).split(' ')[0];
    fazer('plano_trocar', { cliente_id: x.cliente_id }, { titulo: 'Trocar o plano de ' + x.nome, nome: x.nome, ok: 'Plano trocado.',
      texto: 'Essencial e Gestão: o valor oficial da tabela. Enterprise: o valor da proposta. A assinatura do Asaas muda pela fila (até 15 minutos) e a clínica recebe um e-mail.',
      campos: [{ k: 'plano', rot: 'Plano novo', opcoes: [['essencial', 'Essencial'], ['gestao', 'Gestão'], ['enterprise', 'Enterprise']].filter(([k]) => k !== atual) },
        { k: 'valor', rot: 'Valor da proposta (só no Enterprise)', inputmode: 'decimal', ph: 'ex.: 1.490,00' }, MOTIVO, { k: 'combinado', rot: 'Como foi combinado com a clínica (obrigatório no Enterprise)', longo: true }] });
  }));
  if (pode('editar_preco')) acoesPlano.push(btn('Preço especial', () => fazer('preco_especial', { cliente_id: x.cliente_id }, { titulo: 'Preço especial para ' + x.nome, nome: x.nome, ok: 'Preço especial gravado.',
    texto: 'Fica em "Combinados" e a clínica recebe um e-mail. O Asaas muda pela fila.',
    campos: [{ k: 'valor', rot: 'Valor mensal novo', inputmode: 'decimal', obrig: true }, MOTIVO, { k: 'combinado', rot: 'Como foi combinado com a clínica', longo: true, obrig: true, minimo: 5, erro: 'Escreva como foi combinado (obrigatório).' }] })));
  // Pix combinado fora do Asaas (DEC-223, DEC-226): nível 3, com motivo; para marcar, também o combinado. Marcar só a contratada.
  if (pode('editar_cobranca') && x.pagamento_fora_asaas) acoesPlano.push(btn('Voltar a cobrar pelo Asaas', () => fazer('cobranca_pix_combinado', { cliente_id: x.cliente_id, valor: 'NAO' }, { titulo: 'Voltar a cobrar ' + x.nome + ' pelo Asaas', nome: x.nome,
    texto: 'A clínica volta ao atraso e à suspensão de sempre, pelas cobranças do Asaas, e o painel volta a mostrar as cobranças.',
    campos: [MOTIVO] }), 'perigo-sec'));
  else if (pode('editar_cobranca') && x.modalidade === 'contratado') acoesPlano.push(btn('Marcar Pix combinado', () => fazer('cobranca_pix_combinado', { cliente_id: x.cliente_id, valor: 'SIM' }, { titulo: 'Pix combinado fora do Asaas para ' + x.nome, nome: x.nome,
    texto: 'A clínica paga por Pix combinado com a RXSync: não recebe atraso, aviso de suspensão nem suspensão; a mensalidade vencida só avisa você. O painel mostra "Pagamento por Pix combinado com a RXSync".',
    campos: [MOTIVO, { k: 'combinado', rot: 'Como foi combinado com a clínica', longo: true, obrig: true, minimo: 5, erro: 'Escreva como foi combinado.' }] })));
  anexar(c, cartao('Plano e preço', null, corpo(dados([['Plano', planoMostrado(x)], ['Valor mensal', fmtReal(x.valor_mensal)], ['Implantação', fmtReal(x.valor_setup)], ['Ciclo', x.ciclo], ['Forma', x.forma_pagamento],
      ['Pagamento', x.pagamento_fora_asaas ? 'Pix combinado fora do Asaas' : 'Pelo Asaas']]),
    acoesPlano.length ? el('div', { class: 'acoes mt' }, acoesPlano) : null)));
  // O bloco Indicação (rxsync-sistema sql/147, DEC-297): quem a indicou, o código dela, quem ela indicou e os meses grátis.
  const ind = x.indicacao;
  if (ind) {
    const ip = ind.indicada_por, ic = ind.indicou || {}, im = ind.meses || {};
    const partes = [Number(ic.pagaram) ? pl(ic.pagaram, 'pagou', 'pagaram') : null, Number(ic.em_teste) ? fmtNum(ic.em_teste) + ' em teste' : null,
      Number(ic.conferir) ? fmtNum(ic.conferir) + ' para conferir' : null, Number(ic.nao_valeram) ? pl(ic.nao_valeram, 'não valeu', 'não valeram') : null].filter(Boolean);
    const usados = (im.usados || []).filter(u => u && u.vencimento);
    // Tirar do programa (rxsync-sistema sql/237, DEC-428): o caso de abuso. Nível 2, com o motivo; o estado em palavra na
    // linha "Programa". Fora, o link dela não vale e ela não ganha meses novos; o que já ganhou fica.
    const fora = ind.fora;
    const tirar = () => fazer('indicacao_marcar', { cliente_id: x.cliente_id, valor: 'fora' }, { nivel: 2, titulo: 'Tirar ' + x.nome + ' do programa de indicação?', nome: x.nome,
      botao: 'Tirar do programa', perigo: true, rotuloNivel: 'afeta a clínica',
      texto: 'O link dela deixa de valer e ela não ganha meses novos: a indicação que ainda espera o mês não vale mais. O que ela já ganhou fica. A clínica que ela indicou e está em teste continua com os 15%.',
      campos: [{ k: 'motivo', rot: 'Por que sai do programa', longo: true, obrig: true, minimo: 5, max: 300, erro: 'Escreva o motivo (fica no registro).' }] });
    const devolver = () => fazer('indicacao_marcar', { cliente_id: x.cliente_id, valor: 'volta' }, { nivel: 2, titulo: 'Devolver ' + x.nome + ' ao programa de indicação?', nome: x.nome,
      botao: 'Devolver ao programa', texto: 'O mesmo link volta a valer. As indicações que não valeram enquanto ela estava fora continuam sem valer.' });
    anexar(c, cartao('Indicação', btn('Ver as indicações', () => ir('financeiro/indicacoes/clinica/' + encodeURIComponent(x.cliente_id)), 'fant'), corpo(dados([
      ['Programa', fora ? 'Fora do programa desde ' + fmtData(fora.desde) + (fora.motivo ? ': ' + fora.motivo : '') : 'Participa'],
      ['Foi indicada por', ip ? (ip.nome || ip.cliente_id) + ' · ' + (ip.estado === 'conferir' ? 'para conferir' : ip.estado === 'nao_valeu' ? 'não valeu' : ip.desconto_valor ? '15% na primeira mensalidade' : 'sem desconto ainda') : 'ninguém'],
      ['Código dela', ind.codigo && fora ? ind.codigo + ' (não vale enquanto ela estiver fora)' : ind.codigo || (ind.pode_indicar ? '—' : 'ainda não pode indicar (só depois da primeira mensalidade paga)')],
      ['Indicou', Number(ic.total) ? pl(ic.total, 'clínica', 'clínicas') + (partes.length ? ': ' + partes.join(', ') : '') : 'ninguém'],
      ['Meses grátis', Number(im.ganhos) ? [pl(im.ganhos, 'ganho', 'ganhos'), usados.length ? pl(usados.length, 'usado', 'usados') + ' (' + usados.map(u => fmtData(u.vencimento)).join(', ') + ')' : null,
        Number(im.a_usar) ? fmtNum(im.a_usar) + ' a usar' : null].filter(Boolean).join(' · ') : 'nenhum']]),
      el('div', { class: 'acoes mt' }, fora ? btn('Devolver ao programa', devolver, 'sec') : btn('Tirar do programa de indicação', tirar, 'perigo-sec')))));
  }
  // Cobranças (foto diária do Asaas; a Central só mexe em cobrança que está na foto).
  const verAsaas = pode('tela_cliente_asaas'), editar = pode('editar_cobranca');
  if (!comp) anexar(c, nota('Para ver as cobranças do Asaas, ligue "' + nomeChave('tela_cliente_completa') + '" em Ajustes (só leitura).', 'tela_cliente_completa'));
  else if (verAsaas || editar) {
    const foto = comp.asaas, cobs = (foto && foto.cobrancas) || [];
    const lista = cobs.length ? el('ul', { class: 'lista' }, cobs.map(cb => el('li', {}, el('div', { class: 'linha' },
      el('div', { class: 'cresce' }, el('div', { class: 't1', text: (cb.taxa ? 'Taxa de implantação' : (cb.descricao || 'Cobrança')) + ' · ' + fmtReal(cb.valor) }),
        el('div', { class: 't2', text: 'vence ' + fmtData(cb.vencimento) + (cb.pago_em ? ' · paga ' + fmtData(cb.pago_em) : '') + (cb.forma ? ' · ' + cb.forma : '') + ' · ' + cb.id }),
        ind && ((ind.meses || {}).na_fila || []).includes(cb.id) ? el('div', { class: 't2', text: 'Mês grátis por indicação: esta cobrança sai pela fila.' }) : null),
      el('div', { class: 'direita' }, etqCob(cb.status)),
      editar && ['PENDING', 'OVERDUE'].includes(cb.status) ? el('div', { class: 'acoes' },
        btn('Mudar vencimento', () => fazer('cobranca_vencimento', { cliente_id: x.cliente_id, cobranca_id: cb.id }, { titulo: 'Mudar o vencimento', nome: x.nome, linhas: [['Vencimento', fmtData(cb.vencimento), '(a escolher)']],
          campos: [{ k: 'data', rot: 'Novo vencimento', tipo: 'date', min: somaDias(hojeISO(), 1), max: somaDias(hojeISO(), 60), obrig: true }, MOTIVO] })),
        btn('Recebi em dinheiro', () => fazer('pagamento_receber_dinheiro', { cliente_id: x.cliente_id, cobranca_id: cb.id }, { titulo: 'Recebido em dinheiro', nome: x.nome,
          texto: 'O Asaas marca esta cobrança como recebida (pela fila). O 30 só marca "Pago" quando o aviso do Asaas chegar.',
          campos: [{ k: 'valor', rot: 'Valor recebido', inputmode: 'decimal', valor: String(cb.valor || '').replace('.', ',') }, { k: 'data', rot: 'Data do pagamento', tipo: 'date', valor: hojeISO(), max: hojeISO(), min: somaDias(hojeISO(), -60) }, MOTIVO] }))) : null))))
      : vazio(foto ? 'Nenhuma cobrança na foto.' : 'Ainda sem foto do Asaas (o 31 tira todo dia às 8h10).', 'financeiro');
    const acoes = [];
    if (verAsaas) acoes.push(btn('Atualizar a foto agora', () => fazer('asaas_foto_atualizar', { cliente_id: x.cliente_id }, { ok: 'A foto do Asaas é atualizada em até 15 minutos.' }), 'sec', 'atualizar'));
    if (editar) {
      acoes.push(btn('Data da próxima cobrança', () => fazer('cobranca_proxima_data', { cliente_id: x.cliente_id }, { titulo: 'Data da próxima cobrança', nome: x.nome,
        campos: [{ k: 'data', rot: 'Nova data', tipo: 'date', min: somaDias(hojeISO(), 1), max: somaDias(hojeISO(), 60), obrig: true }, MOTIVO] })));
      if (Number(x.valor_setup) > 0) acoes.push(btn('Cancelar a cobrança da implantação', () => fazer('implantacao_isentar', { cliente_id: x.cliente_id }, { titulo: 'Cancelar a cobrança da implantação de ' + x.nome, nome: x.nome,
        linhas: [['Implantação completa', fmtReal(x.valor_setup), fmtReal(0)]], texto: 'Se a cobrança da Implantação completa está em aberto no Asaas, ela é cancelada (pela fila). Já paga: o estorno fica fora da Central.',
        campos: [MOTIVO, { k: 'combinado', rot: 'Como foi combinado com a clínica', longo: true, obrig: true, minimo: 5, erro: 'Escreva como foi combinado.' }] }), 'perigo-sec'));
    }
    anexar(c, cartao('Cobranças no Asaas', foto ? el('span', { class: 'mudo peq', text: 'foto de ' + fmtHora(foto.tirada_em) }) : null, lista, acoes.length ? corpo(el('div', { class: 'acoes' }, acoes)) : null));
  }
  if (x.modalidade === 'teste' && pode('editar_teste')) {
    const usados = Number(sit.teste_dias_estendidos) || 0;
    anexar(c, cartao('Teste grátis', null, corpo(dados([['Fim do teste', fmtData(x.fim_teste)], x.teste_volta ? ['Conta da volta', x.teste_volta.sem_dia ? 'sem dia aberto na agenda' : fmtData(x.teste_volta.volta)] : null, comp ? ['Dias já estendidos', usados + ' de 30'] : null]),
      // rxsync-sistema DEC-451: o teste pode contar da volta da clínica (o primeiro dia de atendimento da agenda depois da data).
      // Antes de ir ao ar, só isso; no ar, a data (se houver) vale no lugar dos dias.
      el('div', { class: 'acoes mt' }, btn('Estender o teste', () => fazer('teste_estender', { cliente_id: x.cliente_id }, { titulo: 'Estender o teste de ' + x.nome, nome: x.nome,
        texto: x.go_live ? 'Até 30 dias a mais no total por clínica. Se o teste já acabou, a assistente volta a atender. Se a cobrança do fim do teste já existe, o vencimento vai junto.'
          : 'A assistente atende desde a conexão do WhatsApp, e os 7 dias grátis contam do primeiro dia em que a agenda da clínica atende depois da data. Se a agenda mudar antes, a conta acompanha.',
        campos: [x.go_live ? { k: 'dias', rot: 'Quantos dias a mais', inputmode: 'numeric', obrig: true, valor: '7' } : null,
          { k: 'volta_depois_de', rot: x.go_live ? 'Ou contar da volta: atende depois de (no lugar dos dias)' : 'Contar da volta: atende depois de', tipo: 'date', min: hojeISO(), max: somaDias(hojeISO(), 30), obrig: !x.go_live },
          MOTIVO, { k: 'combinado', rot: 'Combinado com a clínica (se houver)', longo: true }].filter(Boolean) }))))));
  }
  if (comp) {
    const peds = comp.pedidos_asaas || [], comb = comp.combinados || [];
    anexar(c, el('div', { class: 'grade-2 iguais' },
      cartao('Pedidos ao Asaas', null, peds.length ? el('ul', { class: 'lista' }, peds.map(p => el('li', {}, el('div', { class: 'linha' }, el('div', { class: 'cresce' },
        el('div', { class: 't1', text: String(p.tipo || '').replace(/_/g, ' ') + ' · pedido ' + p.id }), el('div', { class: 't2', text: fmtHora(p.criado_em) + (p.feito_em ? ' → ' + fmtHora(p.feito_em) : '') + (p.resposta ? ' · ' + p.resposta : '') })),
        el('div', { class: 'direita' }, etq(p.status, p.status === 'feito' ? 'ok' : p.status === 'falhou' ? 'perigo' : 'atencao')))))) : vazio('Nenhum pedido ao Asaas.', 'financeiro')),
      cartao('Combinados com a clínica', null, comb.length ? el('ul', { class: 'lista' }, comb.map(k => el('li', {}, el('div', { class: 'linha' }, el('div', { class: 'cresce' },
        el('div', { class: 't1', text: String(k.tipo || '').replace(/_/g, ' ') + ' · ' + fmtHora(k.criado_em) }), el('div', { class: 't2', text: 'Motivo: ' + (k.motivo || '—') + (k.combinado ? ' · Combinado: ' + k.combinado : '') })))))) : vazio('Nenhum combinado.', 'info'))));
  }
  if (!ehTesteCobranca(x) && !['editar_plano', 'editar_preco', 'editar_cobranca', 'editar_teste'].some(ligada)) anexar(c, nota('As edições de dinheiro estão desligadas até o teste no sandbox.', true));
}

// ---------- Plano e recursos: rx_recursos, liberações, "O que ela faz", limites, Enterprise
function abaRecursos(c, x) {
  const comp = x.completa || null;
  if (comp) {
    const rec = comp.recursos || {}, libs = (comp.liberacoes || []).filter(l => l.em_vigor), essencial = /^essencial/i.test(String(x.plano || '').trim());
    // DEC-392: no teste grátis em curso (a mesma regra da rx_teste_em_curso, sql/209), a liberação fica marcada qualquer
    // que seja o plano escolhido e passa a valer sozinha quando a clínica fica num plano sem o recurso.
    const emTeste = x.modalidade === 'teste' && !['Teste encerrado', 'Suspenso', 'Cancelado', 'Dados apagados'].includes(String(x.status || '').trim());
    const liberados = rec.liberados || [];
    const acoes = [];
    if (ligada('liberar_recursos') && (essencial || emTeste)) acoes.push(btn('Liberar um recurso', () => {
      const ops = (comp.liberaveis || []).filter(k => !liberados.includes(k) && (emTeste || !rec[k])).map(k => [k, RECURSOS_NOMES[k] || k]);
      if (!ops.length) { rapida('Todos os recursos já estão liberados.'); return; }
      fazer('recurso_liberar', { cliente_id: x.cliente_id }, { titulo: 'Liberar recurso para ' + x.nome, ok: 'Recurso liberado.',
        texto: (emTeste ? 'No teste, a clínica já usa tudo do Gestão. A liberação fica marcada e passa a valer sozinha se ela escolher um plano sem o recurso. ' : '')
          + 'Os recursos do Enterprise (API, avisos de eventos, envio de mensagens) não se liberam: troque o plano. A chave do recurso em "O que ela faz" continua valendo.',
        campos: [{ k: 'recurso', rot: 'Recurso', opcoes: ops }, { k: 'ate', rot: 'Até (vazio = sem data de fim)', tipo: 'date', min: somaDias(hojeISO(), 1) }, MOTIVO] });
    }, 'pri'));
    anexar(c, cartao('Recursos', null, el('ul', { class: 'lista' }, Object.keys(RECURSOS_NOMES).map(k => el('li', {}, el('div', { class: 'linha' },
      el('div', { class: 'cresce t1', text: RECURSOS_NOMES[k] }),
      el('div', { class: 'direita' }, etq(rec[k] ? ((essencial || emTeste) && liberados.includes(k) ? 'liberado' : 'pelo plano') : 'não', rec[k] ? 'ok' : '')))))),
      corpo(el('p', { class: 'mudo peq', text: 'Informações extras: até ' + fmtNum(rec.info_extra) + ' letras.' }), acoes.length ? el('div', { class: 'acoes' }, acoes) : null)));
    if (libs.length) anexar(c, cartao('Liberações em vigor', null, el('ul', { class: 'lista' }, libs.map(l => el('li', {}, el('div', { class: 'linha' }, el('div', { class: 'cresce' },
      el('div', { class: 't1', text: RECURSOS_NOMES[l.recurso] || l.recurso }), el('div', { class: 't2', text: 'desde ' + fmtData(l.liberado_em) + (l.ate ? ' · até ' + fmtData(l.ate) : ' · sem data de fim') + ' · ' + (l.motivo || '') })),
      ligada('liberar_recursos') ? el('div', { class: 'direita' }, btn('Revogar', () => fazer('recurso_revogar', { cliente_id: x.cliente_id, id: l.id }, { titulo: 'Revogar ' + (RECURSOS_NOMES[l.recurso] || l.recurso), ok: 'Liberação revogada.', campos: [MOTIVO] }), 'perigo-sec')) : null))))));
  } else anexar(c, nota('Para ver os recursos e as liberações, ligue "' + nomeChave('tela_cliente_completa') + '" em Ajustes.', 'tela_cliente_completa'));
  const grupos = [];
  if (comp && ligada('editar_recursos')) grupos.push(formGrupo(x, 'recursos', comp.campos, 'cliente_editar_recursos', 'O que ela faz'));
  if (ligada('editar_limites')) grupos.push(formGrupo(x, 'limites', comp ? comp.campos : x.limites, 'editar_limites', 'Limites e franquia'));
  if (grupos.length) anexar(c, cartao('Editar', null, ...grupos));
  if (ligada('editar_limites')) anexar(c, cartao('Limitar na franquia (cláusula 11.4)', null, corpo(el('p', { class: 'mudo', text: 'Só depois de 2 meses seguidos acima da franquia e de 15 dias do aviso à clínica.' }),
    btn('Registrar que avisei a clínica', () => fazer('franquia_aviso_registrar', { cliente_id: x.cliente_id }, { ok: 'Aviso registrado.' })))));
  if (!grupos.length && !['editar_recursos', 'editar_limites'].some(ligada)) anexar(c, nota('As edições de recursos e limites estão desligadas.', 'editar_recursos'));
  // Enterprise: avisos de eventos (o segredo aparece uma vez só).
  if (ligada('editar_avisos_eventos')) {
    const url = el('input', { class: 'entrada', id: 'av-url', type: 'url', inputmode: 'url', autocomplete: 'off', placeholder: 'https://…', spellcheck: 'false' });
    anexar(c, cartao('Avisos de eventos (Enterprise)', null, corpo(dados([['Agora', x.avisos_eventos ? `${x.avisos_eventos.ativo ? 'ligados' : 'desligados'} · ${x.avisos_eventos.servidor || ''}` : 'sem endereço']]),
      el('label', { class: 'campo mt', for: 'av-url' }, el('span', { class: 'rot', text: 'Endereço que recebe os avisos' }), url),
      el('div', { class: 'acoes' }, btn('Definir o endereço', () => {
        if (!/^https:\/\//.test(url.value.trim())) { rapida('Use um endereço https://.'); url.focus(); return; }
        fazer('aviso_destino_definir', { cliente_id: x.cliente_id, url: url.value.trim() }, { titulo: 'Avisos de eventos de ' + x.nome, texto: 'Gera um segredo novo; o antigo deixa de valer.',
          linhas: [['Servidor', x.avisos_eventos ? x.avisos_eventos.servidor : '—', (url.value.match(/^https:\/\/([^/]+)/) || [])[1] || url.value]],
          depois: async r => { await rotear(); mostrarSegredo('Segredo dos avisos de eventos', r.segredo, r.mensagem); } });
      }, 'sec'), x.avisos_eventos && x.avisos_eventos.ativo ? btn('Desligar', () => fazer('aviso_destino_desligar', { cliente_id: x.cliente_id }, { titulo: 'Desligar os avisos de eventos de ' + x.nome, linhas: [['Avisos', 'ligados', 'desligados']] }), 'perigo-sec') : null))));
  }
}

// ---------- Cadastro: contato, assistente, configurações, onboarding e Dados protegidos
function abaCadastro(c, x) {
  const comp = x.completa || null;
  anexar(c, cartao('Contato', null, corpo(dados([['Razão social', x.razao_social], ['Representante', x.representante], ['E-mail', x.email], ['Telefone', x.telefone], ['Cidade', x.cidade], ['Sistema de gestão', x.sistema_gestao], ['Origem', x.origem],
    // rxsync-sistema DEC-182 e DEC-183: a Implantação completa e o aceite dos e-mails de novidades.
    ['Implantação completa', x.implantacao_completa === 'SIM' ? 'Sim' + (x.implantacao_suporte_ate ? ', suporte até ' + String(x.implantacao_suporte_ate).split('-').reverse().join('/') : '') : 'Não'],
    ['E-mails de novidades', x.aceite_novidades === 'SIM' ? 'Aceitou' + (x.aceite_novidades_em ? ' em ' + String(x.aceite_novidades_em).slice(0, 10).split('-').reverse().join('/') : '') : 'Não aceitou']]))));
  const grupos = [];
  if (comp && ligada('editar_assistente')) grupos.push(formGrupo(x, 'assistente', comp.campos, 'cliente_editar_assistente', 'Assistente (o que o onboarding grava)'));
  if (comp && ligada('editar_configuracoes')) grupos.push(formGrupo(x, 'configuracoes', comp.campos, 'cliente_editar_configuracoes', 'Configurações'));
  if (grupos.length) anexar(c, cartao('Editar', null, ...grupos));
  else anexar(c, nota(comp ? 'As edições da assistente e das configurações estão desligadas.' : 'Para editar, ligue "' + nomeChave('tela_cliente_completa') + '" e as edições em Ajustes.', comp ? 'editar_assistente' : 'tela_cliente_completa'));
  // AF-7: o reenvio tem um nome e um lugar, "Reenviar o onboarding" em Ações; aqui fica a situação.
  anexar(c, cartao('Onboarding', null, corpo(dados([['Situação', x.onboarding], ['Vence', fmtData(x.onboarding_expira)]]),
    ligada('editar_onboarding') ? el('p', { class: 'mudo peq mt', text: x.pode_reenviar_onboarding ? 'Para mandar o e-mail "Entrar no painel" de novo, use "Reenviar o onboarding" em Ações.'
      : 'Só dá para reenviar quando a clínica está em "Aguardando dados".' }) : null)));
  // Dados protegidos (CPF, CNPJ, faturamento, aceite): só com a chave própria, carregados sob pedido, nunca guardados.
  if (ligada('tela_cliente_sensivel')) {
    const area = el('div', {});
    const mostrar = async () => {
      trocar(area, esqueleto());
      const r = await chamar('cliente_sensivel', { cliente_id: x.cliente_id });
      if (!r.ok) { trocar(area, el('div', { class: 'aviso perigo' }, icone('alerta'), el('div', { text: r.mensagem || 'Não consegui carregar.' }))); return; }
      const d = r.dados, e = d.empresa || {}, a = d.aceite || {}, cp = d.copia_do_aceite;
      trocar(area, el('div', { class: 'aviso atencao', 'data-sensivel': '1' }, icone('cadeado'), el('div', { text: 'Só nesta tela. Ao sair dela, ou quando a Central vai para o fundo, os dados somem da página. Ver estes dados fica no registro.' })),
        el('h3', { class: 'mt', text: 'Empresa' }), dados(GRUPOS.empresa.map(k => [ROTULOS[k] || k, e[k]])),
        el('h3', { class: 'mt', text: 'Registro do aceite (não editável)' }), dados([['Data do aceite', a.data_aceite], ['Versão dos termos', a.versao_termos], ['IP do aceite', a.ip_aceite], ['Acordo de tratamento (DPA)', a.aceite_dpa]]),
        el('h3', { class: 'mt', text: 'Cópia fixa do aceite' }), cp ? dados([['Guardada em', fmtHora(cp.copiado_em)], ['Razão social', cp.razao_social], ['CNPJ', cp.cnpj], ['Representante', cp.representante_nome], ['CPF', cp.representante_cpf], ['E-mail', cp.email], ['Telefone', cp.telefone], ['Data do aceite', cp.data_aceite], ['Versão', cp.versao_termos], ['IP', cp.ip_aceite]])
          : el('p', { class: 'mudo', text: 'Ainda sem cópia: ela é guardada antes da primeira edição dos dados da empresa.' }),
        el('div', { class: 'acoes mt' }, btn('Esconder os dados protegidos', esconder, 'sec', 'cadeado')));
    };
    const esconder = () => trocar(area, el('div', { class: 'acoes' }, btn('Mostrar os dados protegidos', mostrar, 'sec', 'cadeado')));
    esconder();
    anexar(c, cartao('Dados protegidos', etq('CPF, CNPJ e faturamento', '', true), corpo(area)));
  }
  // rxsync-sistema DEC-206 (sql/093): o e-mail de entrada do dono só para ler aqui; para mudar (com o contato, a empresa e,
  // na clínica de teste, a modalidade), Ações › "Editar o cadastro".
  anexar(c, cartao('Entrada no painel', x.interna ? etq('clínica de teste', '', true) : null, corpo(dados([['E-mail de entrada do dono', x.email_entrada || 'ainda sem conta no painel'],
    ['Código da clínica', x.cliente_id + ' (não muda)']]), ligada('editar_empresa') ? el('div', { class: 'acoes mt' }, btn('Editar o cadastro', () => editarCadastro(x), 'sec', 'ajustes')) : null)));
}
// ---------- a folha "Editar o cadastro" (rxsync-sistema DEC-206, sql/093)
// Um formulário só, em uma coluna: o contato e a empresa (os dados protegidos, carregados ao abrir, ficam no registro), o
// e-mail de entrada do dono e, na clínica de teste, a modalidade. "Salvar" mostra o antes e depois e pede a confirmação do
// nível maior entre o que mudou: 2; 3 (o nome da clínica) quando o e-mail de entrada muda. O código da clínica não muda.
async function editarCadastro(x) {
  const sens = ligada('tela_cliente_sensivel');
  let e = { email: x.email || '', telefone: x.telefone || '' };
  if (sens) {
    const r = await chamar('cliente_sensivel', { cliente_id: x.cliente_id });
    if (!r.ok) { rapida(r.mensagem || 'Não consegui carregar os dados protegidos.'); return; }
    e = (r.dados && r.dados.empresa) || e;
  }
  const ins = {}, campo = (k, rot, valor, extra) => {
    const id = 'ed-' + k;
    const i = extra && extra.opcoes ? el('select', { class: 'entrada', id }, extra.opcoes.map(([v, t]) => el('option', { value: v, text: t, selected: String(valor || '') === v })))
      : el('input', { class: 'entrada', id, type: (extra && extra.tipo) || 'text', inputmode: extra && extra.inputmode, autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', value: valor == null ? null : String(valor) });
    ins[k] = { i, antes: valor == null ? '' : String(valor), rot };
    return el('label', { class: 'campo', for: id }, el('span', { class: 'rot', text: rot }), i, extra && extra.ajuda ? el('span', { class: 'ajuda', text: extra.ajuda }) : null);
  };
  const contato = ['email', 'telefone'], empresa = sens ? GRUPOS.empresa.filter(k => !contato.includes(k) && Object.prototype.hasOwnProperty.call(e, k)) : [];
  const erro = el('p', { class: 'erro', role: 'alert' });
  let fechar;
  const salvar = ev => {
    ev.preventDefault(); erro.textContent = '';
    const campos = {}, linhas = [];
    for (const k of [...contato, ...empresa]) { const v = ins[k].i.value.trim(); if (v !== ins[k].antes) { campos[k] = v; linhas.push([ins[k].rot, ins[k].antes, v]); } }
    const login = ins.email_entrada ? ins.email_entrada.i.value.trim().toLowerCase() : '';
    const loginMuda = !!ins.email_entrada && login !== ins.email_entrada.antes.toLowerCase();
    if (loginMuda) linhas.push(['E-mail de entrada do dono', ins.email_entrada.antes, login]);
    const modalidade = ins.modalidade ? ins.modalidade.i.value : '';
    if (ins.modalidade && modalidade !== ins.modalidade.antes) linhas.push(['Modalidade', ins.modalidade.antes, modalidade]);
    if (!linhas.length) { erro.textContent = 'Nada mudou.'; return; }
    fechar();
    fazer('cliente_editar_cadastro', { cliente_id: x.cliente_id, campos, ...(loginMuda ? { login_email: login } : {}), ...(ins.modalidade && modalidade !== ins.modalidade.antes ? { modalidade } : {}) }, {
      titulo: 'Editar o cadastro de ' + x.nome, nome: x.nome, nivel: loginMuda ? 3 : 2, linhas, ok: 'Salvo.',
      texto: (loginMuda ? 'O dono entra no painel com o e-mail novo e a mesma senha; as sessões e os aparelhos lembrados dele saem, e o aviso vai ao e-mail antigo e ao novo. ' : '')
        + (Object.keys(campos).length ? 'Antes da primeira edição da empresa, o servidor guarda a cópia fixa do aceite. Esta edição não tem "desfazer".' : '') });
  };
  const blocos = [el('h3', { text: 'Contato' }), campo('email', 'E-mail do cadastro', e.email, { tipo: 'email', inputmode: 'email' }), campo('telefone', 'Telefone (só números)', e.telefone, { inputmode: 'numeric' })];
  if (x.email_entrada) blocos.push(el('h3', { class: 'mt', text: 'Entrada no painel' }),
    campo('email_entrada', 'E-mail de entrada do dono', x.email_entrada, { tipo: 'email', inputmode: 'email', ajuda: 'Trocar pede o nome da clínica para confirmar; o aviso vai ao e-mail antigo e ao novo.' }));
  if (empresa.length) blocos.push(el('h3', { class: 'mt', text: 'Empresa (dados protegidos)' }), ...empresa.map(k => campo(k, ROTULOS[k] || k, e[k])));
  else if (!sens) blocos.push(nota('Para editar a empresa (CNPJ, razão social, endereço), ligue "' + nomeChave('tela_cliente_sensivel') + '" em Ajustes.', 'tela_cliente_sensivel'));
  if (x.interna) blocos.push(el('h3', { class: 'mt', text: 'Clínica de teste' }), campo('modalidade', 'Modalidade', x.modalidade, { opcoes: [['teste', 'Teste grátis'], ['contratado', 'Contratada']] }));
  const form = el('form', { class: 'janela', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'tit-cadastro', onsubmit: salvar },
    el('div', { class: 'alca', 'aria-hidden': 'true' }),
    el('div', { class: 'cab' }, el('div', { class: 'texto' }, el('h2', { id: 'tit-cadastro', text: 'Editar o cadastro' }), el('span', { class: 'mudo peq', text: x.nome + ' · ' + x.cliente_id + ' (o código não muda)' })),
      el('button', { class: 'btn-ic', type: 'button', 'aria-label': 'Fechar', onclick: () => fechar() }, icone('fechar'))),
    el('div', { class: 'corpo' }, el('div', { class: 'pilha' }, ...blocos), erro),
    el('div', { class: 'pe' }, el('button', { class: 'btn sec', type: 'button', text: 'Cancelar', onclick: () => fechar() }), el('button', { class: 'btn pri', type: 'submit', text: 'Salvar' })));
  // Os dados protegidos somem da tela quando a Central vai para o fundo, como na aba Cadastro: a folha fecha.
  const fundo = () => { if (document.visibilityState === 'hidden') fechar(); };
  document.addEventListener('visibilitychange', fundo);
  fechar = janela(form, { aoFechar: () => document.removeEventListener('visibilitychange', fundo) });
}
// A Central foi para o fundo: tira da tela os dados protegidos (voltam com "Mostrar").
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'hidden') return;
  for (const a of document.querySelectorAll('[data-sensivel]')) { const area = a.parentElement; if (area) trocar(area, el('p', { class: 'mudo', text: 'Dados protegidos escondidos porque a Central saiu da tela. Toque em Atualizar para mostrar de novo.' })); }
});

// ---------- Histórico
const SIT_ENVIO = { na_fila: ['na fila', 'atencao'], montando: ['montando', 'info'], enviado: ['enviado', 'ok'], falhou: ['falhou', 'perigo'] };
function abaHistorico(c, x) {
  const comp = x.completa || null;
  const lt = (comp && comp.linha_do_tempo) || [];
  anexar(c, cartao('Linha do tempo', null, comp ? (lt.length ? el('ul', { class: 'lista' }, lt.map(t => {
    const o = String(t.o_que || ''); const txt = o.startsWith('Aviso: ') ? 'Aviso: ' + rotuloTipo(o.slice(7)) : o.startsWith('Central: ') ? 'Central: ' + (NOMES_EVENTO[o.slice(9)] || o.slice(9)) : o;
    return el('li', {}, el('div', { class: 'linha' }, el('div', { class: 'cresce' }, el('div', { class: 't1', text: txt }), el('div', { class: 't2', text: String(t.quando || '').length > 10 ? fmtHora(t.quando) : fmtData(t.quando) }))));
  })) : vazio('Nada na linha do tempo.', 'relogio')) : corpo(nota('Ligue "' + nomeChave('tela_cliente_completa') + '" em Ajustes para ver a linha do tempo.', 'tela_cliente_completa'))),
  cartao('Últimos avisos desta clínica', null, listaAvisos(x.ultimos_avisos, false)),
  // Envios das conversas ao e-mail do cadastro (sql/059 e sql/061, DEC-131 e DEC-147): só a situação e a contagem.
  cartao('Envios das conversas', el('span', { class: 'mudo peq', text: 'os 5 mais recentes · o arquivo não passa pela Central' }), (x.conversas_envios || []).length
    ? el('ul', { class: 'lista' }, x.conversas_envios.map(e => el('li', {}, el('div', { class: 'linha' }, el('div', { class: 'cresce' },
      el('div', { class: 't1', text: 'Pedido em ' + fmtHora(e.pedido_em) }),
      el('div', { class: 't2', text: [e.enviado_em ? 'enviado em ' + fmtHora(e.enviado_em) : '', e.mensagens != null ? pl(e.mensagens, 'mensagem', 'mensagens') : '', e.erro ? 'motivo: ' + e.erro : ''].filter(Boolean).join(' · ') || 'aguardando o workflow 31' })),
      el('div', { class: 'direita' }, etq(SIT_ENVIO[e.situacao] ? SIT_ENVIO[e.situacao][0] : (e.situacao || '—'), SIT_ENVIO[e.situacao] ? SIT_ENVIO[e.situacao][1] : '')))))) : vazio('Nenhum envio das conversas pedido.', 'relogio')));
  // Acessos recentes (sql/060, DEC-136, #184; antes "Histórico do painel", o nome do painel desde a entrega 5): quem entrou e o
  // que fez no painel da clínica, com o IP e o e-mail (o dono vê o mesmo em Conta › Acessos recentes, sem o IP). Só com a ficha completa ligada.
  if (!comp) return;
  const area = el('div', {}, corpo(el('p', { class: 'mudo', text: 'Carregando…' })));
  anexar(c, cartao('Acessos recentes', el('span', { class: 'mudo peq', text: 'os 100 mais recentes · 12 meses' }), area));
  chamar('cliente_painel_historico', { cliente_id: x.cliente_id }).then(r => {
    if (!r.ok) { trocar(area, corpo(nota(r.mensagem || 'Não consegui carregar os acessos recentes.', true))); return; }
    const l = (r.dados && r.dados.acessos) || [];
    trocar(area, l.length ? el('ul', { class: 'lista' }, l.map(a => el('li', {}, el('div', { class: 'linha' }, el('div', { class: 'cresce' },
      el('div', { class: 't1', text: a.o_que || a.evento || '' }),
      el('div', { class: 't2', text: [fmtHora(a.quando), a.quem_email ? (String(a.quem || '').split(' · ')[0] + ' · ' + a.quem_email) : a.quem, a.aparelho, a.ip ? 'IP ' + a.ip : ''].filter(Boolean).join(' · ') })))))) : vazio('Ninguém entrou no painel ainda.', 'relogio'));
  });
}

// rxsync-sistema DEC-215 (sql/103): o último dia do vencimento ao reativar. Até 90 dias; no plano anual à vista (assinatura
// anual no Asaas), até o sugerido (o vencimento que ela tinha mais os dias congelados), que pode passar disso.
function maxReativar(x) {
  const noventa = somaDias(hojeISO(), 90), sug = (x.congelado && x.congelado.sugerido) || '';
  const anualAvista = String(x.ciclo || '').trim().toLowerCase() === 'anual' && String(x.forma_pagamento || '').trim().toLowerCase() === 'avista';
  return anualAvista && sug > noventa ? sug : noventa;
}
// ---------- menu Ações (AF-4 do ajuste fino): primeiro o de todo dia (o cadastro, os reenvios e os dados), depois a
// situação leve (pausar, retomar, reativar, renovar), e só depois, separados por uma linha, os perigosos; no fim, como antes,
// "É uma clínica de teste" e "Excluir a clínica", depois de outra linha.
function menuAcoes(x) {
  const pode = podeEm(x), itens = [];
  const st = x.status, parada = ['Suspenso', 'Cancelado', 'Teste encerrado', 'Congelado'].includes(st);
  const item = (t, s, fn, perigoso) => itens.push(el('li', {}, el('button', { type: 'button', class: perigoso ? 'perigoso' : null, onclick: () => { fechar(); fn(); } }, el('div', {}, t, el('span', { class: 't2', text: s })))));
  const linha = () => { if (itens.length && !itens[itens.length - 1].classList.contains('separador')) itens.push(el('li', { class: 'separador', role: 'separator', 'aria-hidden': 'true' })); };
  // 1) Todo dia.
  if (ligada('editar_empresa') && !['Excluir agora', 'Dados apagados'].includes(st)) item('Editar o cadastro', 'Contato, empresa e o e-mail de entrada do dono.', () => editarCadastro(x));
  if (ligada('editar_links')) {
    item('Reenviar o endereço do painel', 'Vai para o e-mail do cadastro, com o endereço e como entrar.', () => fazer('link_painel_reenviar', { cliente_id: x.cliente_id }, { titulo: 'Reenviar o endereço do painel', texto: 'Vai para o e-mail do cadastro de ' + x.nome + ', com o endereço do painel e como entrar. Nada muda no acesso.' }));
    // O "Reenviar o link de conexão" saiu (rxsync-sistema DEC-301, o CP-5): o conectar.html só leva ao painel, e a clínica conecta no painel.
  }
  if (ligada('editar_onboarding') && x.pode_reenviar_onboarding) item('Reenviar o onboarding', 'O e-mail "Entrar no painel" vai ao e-mail do cadastro em até 10 minutos.', () => fazer('reenviar_onboarding', { cliente_id: x.cliente_id }, { titulo: 'Reenviar o onboarding de ' + x.nome, linhas: [['E-mail "Entrar no painel"', 'já mandado', 'mandado de novo']], texto: 'O workflow 21 manda de novo o e-mail "Entrar no painel" em até 10 minutos. A clínica entra pelo código no e-mail e continua de onde parou.' }));
  // Histórico das conversas a pedido da clínica (sql/059, DEC-131, #67; cláusula 19.2): o 31 monta o CSV e manda direto
  // ao e-mail do cadastro. O arquivo não passa pela Central. Nível 2.
  // rxsync-sistema DEC-206 (sql/093): junto com as conversas, a agenda e os pacientes (cláusula 19.2); vale também congelada.
  if (!['Dados apagados', 'Excluir agora'].includes(st)) item('Enviar os dados ao e-mail do cadastro', 'Nível 2. Conversas, agenda e pacientes, só a pedido da clínica; os arquivos não passam pela Central.', () => fazer('conversas_enviar', { cliente_id: x.cliente_id }, {
    titulo: 'Enviar os dados de ' + x.nome, ok: 'Pedido na fila.',
    texto: 'Em até 15 minutos, três planilhas (CSV) vão para o e-mail do cadastro' + (x.email ? ' (' + x.email + ')' : '') + ': o histórico das conversas (uma linha por mensagem, sem as notas internas), a agenda e os pacientes. Os arquivos não passam pela Central nem pelo banco; a Central avisa em Avisos quando sair ou se falhar.' }));
  // O lead com conta (rxsync-sistema DEC-458): o plano provável e o perdido, também daqui, sem sair da ficha.
  const doLead = fn => async () => { const r = await chamar('crm_lead', { cliente_id: x.cliente_id }); if (r.ok && r.dados && r.dados.lead) return fn(r.dados); rapida(r.mensagem || 'Não consegui abrir. Tente de novo.'); };
  if (ehLead(x.cliente_id)) item('Mudar o plano provável', 'Só para a previsão do Financeiro; não muda a conta nem a cobrança.', doLead(crmPlano));
  // 2) A situação leve.
  if (pode('editar_situacao')) {
    if (x.ativo && !parada) item('Pausar a pedido da clínica', 'Cláusula 8.4: a assistente para; a mensalidade continua. Só a Central retoma, em Ações; o painel não retoma.', () => fazer('situacao_pausar', { cliente_id: x.cliente_id }, { titulo: 'Pausar a assistente de ' + x.nome, linhas: [['Assistente', 'atendendo', 'pausada']], ok: 'Pausada.' }));
    if (!x.ativo && !parada) item('Retomar o atendimento', 'A assistente volta a atender.', () => fazer('situacao_retomar', { cliente_id: x.cliente_id }, { titulo: 'Retomar a assistente de ' + x.nome, linhas: [['Assistente', 'pausada', 'atendendo']], ok: 'Retomada.' }));
    if (st === 'Suspenso') item('Reativar', 'A assistente volta a atender na hora.', () => fazer('situacao_reativar', { cliente_id: x.cliente_id }, { titulo: 'Reativar ' + x.nome, linhas: [['Situação', 'Suspenso', 'Ativo']], ok: 'Reativada.' }));
    if (st === 'Congelado') {
      item('Reativar', 'Nível 3. Volta ao normal com uma assinatura nova no Asaas; a clínica conecta o WhatsApp pelo painel.', () => fazer('cliente_descongelar', { cliente_id: x.cliente_id }, {
        titulo: 'Reativar ' + x.nome, nome: x.nome, botao: 'Reativar', ok: 'Reativada.',
        texto: 'A clínica volta ao que era e a cobrança recomeça com uma assinatura nova no Asaas (em até 15 minutos), no vencimento abaixo. O sugerido é o vencimento que ela tinha mais os dias congelados. A clínica recebe um e-mail com o passo para conectar o WhatsApp.',
        linhas: [['Situação', 'Congelada', 'Ativo']],
        campos: [{ k: 'vencimento', rot: 'Próximo vencimento', tipo: 'date', valor: x.congelado && x.congelado.sugerido, min: somaDias(hojeISO(), 1), max: maxReativar(x), obrig: true },
          { k: 'motivo', rot: 'Motivo (fica no registro)', longo: true }] }));
      item('Renovar o congelamento', 'Nível 2. Mais 90 dias, sem cobrança.', () => fazer('cliente_congelar_renovar', { cliente_id: x.cliente_id }, {
        titulo: 'Renovar o congelamento de ' + x.nome, ok: 'Congelamento renovado.',
        linhas: [['Congelada até', x.congelado ? fmtData(x.congelado.ate) : '—', '90 dias depois']],
        campos: [{ k: 'combinado', rot: 'Como foi combinado com a clínica', ph: 'Ex.: e-mail de 10/11' }] }));
    }
    if (x.cancelar_em) item('Desfazer o cancelamento', 'A clínica recebe um e-mail.', () => fazer('cancelamento_desfazer', { cliente_id: x.cliente_id }, { titulo: 'Desfazer o cancelamento de ' + x.nome, linhas: [['Cancelamento', fmtData(x.cancelar_em), '(nenhum)']], ok: 'Cancelamento desfeito.' }));
  }
  // 3) Os perigosos, depois de uma linha.
  const antesPerigosos = itens.length;
  if (ehLead(x.cliente_id)) item('Marcar como perdido', 'Sai dos leads, com o motivo. Se a pessoa voltar a escrever, ela volta sozinha.', doLead(crmPerder), true);
  if (pode('editar_situacao')) {
    if (!parada) item('Suspender', 'Nível 3. Equipe: só volta pela Central. Inadimplência: volta ao pagar.', () => fazer('situacao_suspender', { cliente_id: x.cliente_id }, { titulo: 'Suspender ' + x.nome, nome: x.nome, botao: 'Suspender a clínica', ok: 'Suspensa.',
      texto: 'A assistente para de atender os pacientes desta clínica na hora. O aviso vai para Avisos (sem dados pessoais).', linhas: [['Situação', st, 'Suspenso'], ['Assistente', x.ativo ? 'atendendo' : 'parada', 'parada']],
      campos: [{ k: 'suspensao_motivo', rot: 'Por quê?', opcoes: [['equipe', 'Decisão da equipe (só volta pela Central)'], ['inadimplencia', 'Inadimplência (volta sozinha ao pagar)']] }, MOTIVO] }), true);
    if (st === 'Ativo' && x.modalidade === 'contratado' && !x.cancelar_em) item('Congelar', 'Nível 3. Para a cobrança, o painel, a assistente e o WhatsApp; os dados ficam. Por 90 dias.', () => fazer('cliente_congelar', { cliente_id: x.cliente_id }, {
      titulo: 'Congelar ' + x.nome, nome: x.nome, botao: 'Congelar a clínica', ok: 'Congelada.',
      texto: 'A assinatura do Asaas é cancelada (em até 15 minutos), o painel fecha, a assistente e as rotinas param e o WhatsApp é desconectado agora. A agenda, os pacientes, as conversas e a configuração ficam guardados. Vale 90 dias, renovável; a Central avisa 7 dias antes. A clínica recebe um e-mail.',
      linhas: [['Situação', st, 'Congelada'], ['Cobrança', 'mensal', 'parada']],
      campos: [MOTIVO, { k: 'combinado', rot: 'Como foi combinado com a clínica', obrig: true, minimo: 5, erro: 'Escreva como foi combinado (5 letras ou mais).', ph: 'Ex.: e-mail de 10/11' }] }), true);
    if (!x.cancelar_em && st !== 'Cancelado') item('Agendar o cancelamento', 'Nível 3. No dia, o 31 cancela a assinatura e desconecta o WhatsApp.', () => fazer('cancelamento_agendar', { cliente_id: x.cliente_id }, { titulo: 'Agendar o cancelamento de ' + x.nome, nome: x.nome, botao: 'Agendar o cancelamento', ok: 'Cancelamento agendado.',
      texto: 'A clínica recebe um e-mail agora.', campos: [{ k: 'data', rot: 'Data', tipo: 'date', min: somaDias(hojeISO(), 1), obrig: true }, MOTIVO] }), true);
  }
  if (ligada('editar_links')) {
    item('Encerrar todos os acessos', 'Nível 3. Quem está no painel sai e os aparelhos lembrados não valem mais.', () => fazer('link_painel_novo', { cliente_id: x.cliente_id }, { titulo: 'Encerrar todos os acessos ao painel', nome: x.nome, botao: 'Encerrar os acessos',
      linhas: [['Quem está no painel', 'dentro', 'sai'], ['Aparelhos lembrados', 'valem', 'não valem mais']], texto: 'Use se alguém que não devia está com acesso. A senha continua a mesma, e a clínica recebe um e-mail avisando.' }), true);
  }
  if (est.chaves.asaas_ambiente === 'sandbox' && !x.interna) {
    if (ehTesteCobranca(x)) item('Deixar de ser a clínica de teste da cobrança', 'As edições de dinheiro voltam a depender das chaves.', async () => {
      const r = await fazer('cobranca_teste_definir', { cliente_id: '' }, { titulo: 'Limpar a clínica de teste da cobrança', linhas: [['Clínica de teste', x.cliente_id, '(nenhuma)']], ok: 'Clínica de teste limpa.', depois: async () => { await carregarConfig(); await rotear(); } });
      return r;
    });
    else item('Usar como clínica de teste da cobrança', 'Nível 3. Só uma clínica nova de teste, criada por você no contratar.html.', () => fazer('cobranca_teste_definir', { cliente_id: x.cliente_id }, { titulo: 'Clínica de teste da cobrança', nome: x.nome,
      texto: 'Nela, plano, cobrança e situação mudam mesmo com as chaves desligadas. O servidor recusa clínica que já pagou ou que é cliente de verdade. Chega um aviso em Avisos.', ok: 'Clínica de teste da cobrança definida.',
      depois: async () => { await carregarConfig(); await rotear(); } }), true);
  }
  if (antesPerigosos && itens.length > antesPerigosos) itens.splice(antesPerigosos, 0, el('li', { class: 'separador', role: 'separator', 'aria-hidden': 'true' }));
  // sql/086 (DEC-190): no fim, separados por uma linha. A clínica de teste sai na hora; a de verdade encerra
  // hoje e os dados saem em 15 dias. "É uma clínica de teste" só para quem nunca pagou (o servidor confere).
  if (pode('editar_situacao') && !['Excluir agora', 'Dados apagados'].includes(st)) {
    linha();
    if (!x.interna) item('É uma clínica de teste', 'Nível 3. Só para quem nunca pagou: ela sai dos números e pode ser excluída na hora.', () => fazer('cliente_marcar_teste', { cliente_id: x.cliente_id }, {
      titulo: 'Marcar ' + x.nome + ' como clínica de teste', nome: x.nome, botao: 'Marcar como teste', ok: 'Marcada como clínica de teste.',
      texto: 'Use para as clínicas que você criou para testar. O servidor recusa quem já pagou alguma vez.', linhas: [['Clínica de teste', 'não', 'sim']] }), true);
    if (x.interna) item('Excluir a clínica', 'Nível 3. Clínica de teste: apaga tudo agora.', () => fazer('cliente_excluir', { cliente_id: x.cliente_id }, {
      titulo: 'Excluir ' + x.nome, nome: x.nome, botao: 'Excluir agora', ok: 'Clínica de teste excluída.', depois: () => { est.clientes = null; ir('clientes'); },
      texto: 'É uma clínica de teste: a agenda, os pacientes, o painel, as conversas, o WhatsApp e o Chatwoot dela saem agora. Não tem volta.' }), true);
    // rxsync-sistema DEC-205 (sql/093): a clínica de verdade sai na hora só se ela pediu e abriu mão dos 15 dias (cláusula
    // 19.2); sem o pedido, encerra hoje (a assistente para e o WhatsApp desconecta agora) e os dados saem em 15 dias.
    // rxsync-sistema sql/232 (DEC-422): o lead sem aceite que repete uma conta da mesma clínica (sql/212 e sql/213) sai na hora,
    // sem e-mail; o diálogo diz qual lead sai e qual conta continua igual, só pelos códigos (nunca nome nem e-mail).
    else if (x.lead_repetido && !x.lead_repetido.fora) item('Excluir a clínica', 'Nível 3. Lead repetido da conta ' + x.lead_repetido.conta + ': os dados do lead saem agora, sem e-mail.', () => fazer('cliente_excluir', { cliente_id: x.cliente_id }, {
      titulo: 'Excluir o lead repetido ' + x.cliente_id, nome: x.nome, botao: 'Excluir', ok: 'Pronto.', depois: () => { est.clientes = null; ir('clientes'); },
      texto: 'Este lead (' + x.cliente_id + ') ainda não aceitou os Termos e tem ' + x.lead_repetido.por + ' da conta ' + x.lead_repetido.conta + '. Os dados do lead ' + x.cliente_id + ' saem agora, a conta ' + x.lead_repetido.conta + ' continua igual e a clínica não recebe e-mail.',
      linhas: [['Lead ' + x.cliente_id, 'Lead sem aceite', 'Dados apagados'], ['Conta ' + x.lead_repetido.conta, 'como está', 'continua igual']],
      campos: [MOTIVO] }), true);
    else if (st !== 'Cancelado') item('Excluir a clínica', 'Nível 3. A pedido dela, apaga agora; sem o pedido, encerra hoje e os dados saem em 15 dias.', () => fazer('cliente_excluir', { cliente_id: x.cliente_id }, {
      titulo: 'Excluir ' + x.nome, nome: x.nome, botao: 'Excluir', ok: 'Pronto.', depois: () => { est.clientes = null; ir('clientes'); },
      // O lead repetido com algo fora do banco (instância na Evolution, cliente no Asaas ou caixa no Chatwoot) segue o caminho de
      // sempre, pelo 31 (sql/213); o diálogo diz qual lead é e qual conta continua igual.
      texto: (x.lead_repetido ? 'Este lead (' + x.cliente_id + ') tem ' + x.lead_repetido.por + ' da conta ' + x.lead_repetido.conta + ', mas tem algo fora do banco (WhatsApp, Asaas ou Chatwoot): segue o caminho de sempre, abaixo, e a conta ' + x.lead_repetido.conta + ' continua igual. ' : '')
        + 'Pedido da clínica: a agenda, os pacientes, o painel, as conversas, o WhatsApp e o Chatwoot saem agora; ficam só o cadastro, o aceite e o pedido, por 5 anos. Sem o pedido: o contrato termina hoje, a assistente para e o WhatsApp desconecta agora, e os dados saem em 15 dias. Nos dois casos, a clínica recebe um e-mail e ela some da lista.',
      campos: [{ k: 'a_pedido', rot: 'A clínica pediu para apagar agora?', opcoes: [['false', 'Não: encerrar hoje, dados saem em 15 dias'], ['true', 'Sim: ela pediu e abriu mão dos 15 dias']], valor: 'false' },
        MOTIVO, { k: 'combinado', rot: 'Como a clínica pediu (se pediu)', ph: 'Ex.: e-mail do dono de 10/11' }] }), true);
  }
  const fechar = janela(el('div', { class: 'janela', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'tit-menu' }, el('div', { class: 'alca', 'aria-hidden': 'true' }),
    el('div', { class: 'cab' }, el('div', { class: 'texto' }, el('h2', { id: 'tit-menu', text: 'Ações · ' + x.nome })), el('button', { class: 'btn-ic', type: 'button', 'aria-label': 'Fechar', onclick: () => fechar() }, icone('fechar'))),
    itens.length ? el('ul', { class: 'menu-acoes' }, itens) : el('div', { class: 'corpo' }, nota('As ações de situação e links estão desligadas.', 'editar_situacao'), el('div', { class: 'acoes mt' }, btn('Fechar', () => fechar())))));
}
