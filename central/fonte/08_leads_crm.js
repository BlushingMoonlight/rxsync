// ---------------------------------------------------------------- Leads como CRM (rxsync-sistema DEC-458 a DEC-460), atrás da chave tela_leads_crm
// Cliente é só quem já paga (relacao = cliente, dita pelo servidor); o resto é lead, sempre numa etapa só. Com a chave desligada,
// Leads, Clientes, Hoje e Financeiro ficam como antes (06_telas.js e 05_clientes.js). O contrato e a prancheta: rxsync-sistema docs/front/leads-crm.md.
// Os códigos vêm do servidor; aqui só o nome de cada um. Código que a página não conhece aparece por extenso, nunca adivinhado.
const crmLigado = () => ligada('tela_leads_crm');
const CRM_ETAPAS = [['procurado', 'Procurados pela Maria', 'ela escreveu, sem resposta'], ['chegou', 'Vieram até nós', 'ainda sem conversa'], ['conversa', 'Em conversa', 'a pessoa respondeu'],
  ['teste', 'Em teste', 'os 7 dias grátis'], ['fechando', 'Fechando', 'falta só pagar']];
const CRM_MOTIVO = { nao_quis: 'Não quis', sem_resposta: 'Não respondeu', preco: 'Achou caro', ja_tem_outro: 'Já usa outro sistema', falta_funcao: 'Falta algo que precisa', nao_e_o_publico: 'Não é clínica ou número errado',
  parou: 'Pediu para não chamar', teste_encerrado: 'O teste terminou', cancelou: 'Cancelou' };
const CRM_ACAO = { responder: 'Responder', ligar: 'Ligar', retorno: 'Escrever de novo', mandar_link: 'Mandar o link do teste', ajudar_a_configurar: 'Ajudar a configurar', conferir_pagamento: 'Conferir o pagamento',
  voltar_a_falar: 'Voltar a falar mais para a frente', abrir: 'Abrir a conversa', outra: 'Outra coisa' };
const CRM_ORIGEM = { procurada: 'Procurada pela Maria', site: 'Site', chat: 'Chat do site', cadastro: 'Cadastro no site', teste_ao_vivo: 'Teste ao vivo', demonstracao: 'Pedido de demonstração', indicacao: 'Indicação', escreveu_primeiro: 'Escreveu primeiro' };
const CRM_PARADA = { prospeccao_pausada: 'a prospecção está pausada', fora_do_horario: 'espera o horário da clínica', recesso: 'espera o fim do recesso', limite_do_dia: 'o limite do dia acabou', segurada: 'a conversa está segurada',
  parar_tudo: 'a Maria está parada', numero_da_assistente: 'o número é de uma assistente' };
const CRM_TEMP = { quente: ['Quente', 'ok'], morno: ['Morno', 'atencao'], frio: ['Frio', ''] };
const CRM_FEITO = { escreveu: 'A Maria escreveu', respondeu: 'A pessoa respondeu', so_robo: 'Só um robô respondeu', passou_ao_jean: 'A Maria passou para você', fim_das_tentativas: 'Acabaram as tentativas', sem_interesse: 'Disse que não quer',
  agora_nao: 'Pediu para falar depois', acao_mudou: 'Você mudou a próxima ação', acao_feita: 'Você marcou como feito', dono_mudou: 'Mudou quem cuida', resolveu: 'Você resolveu', moveu: 'Você moveu', resolvido: 'A Maria viu que já está resolvido', retorno_marcado: 'A Maria marcou o retorno', reuniao: 'Reunião marcada', interesse: 'Mostrou interesse', nota: 'Sua nota', proposta: 'Você mandou a proposta', conversou: 'Você conversou com a pessoa',
  plano_mudou: 'Você mudou o plano provável', perdido: 'Marcado como perdido', reabriu: 'Reaberto', chegou: 'Chegou pelo site', pedido: 'Pediu uma demonstração', teste_ao_vivo: 'Fez o teste ao vivo', chat: 'Escreveu no chat do site',
  cadastro: 'Começou o cadastro', conta: 'Criou a conta', no_ar: 'Foi ao ar', plano: 'Escolheu o plano', cobranca: 'Recebeu a cobrança', pagou: 'Pagou', cancelou: 'Cancelou', teste_encerrado: 'O teste terminou' };
const CRM_ASSUNTO = { abertura: 'Abertura', retorno: 'Retorno', duvida: 'Dúvida', preco: 'Preço', link: 'Link do teste', teste: 'Teste', configuracao: 'Configuração', fim_do_teste: 'Fim do teste', outro: '' };
const crmNome = (mapa, k) => !k ? '' : mapa[k] != null ? mapa[k] : String(k).replace(/_/g, ' ').replace(/^./, s => s.toUpperCase());
const crmEtapa = k => (CRM_ETAPAS.find(e => e[0] === k) || [])[1] || (k === 'perdido' ? 'Perdido' : crmNome({}, k));
const crmCuida = d => d === 'jean' ? 'você' : d === 'maria' ? 'a Maria' : 'ninguém ainda';
const crmReal = v => fmtReal(v).replace(/,00$/, '');
const crmPessoa = l => [l.clinica, l.nome].filter(Boolean).join(' · ') || l.email || leadTel(l.telefone) || 'Sem nome';
// O dia de uma data ou de uma hora, no fuso do aparelho (AAAA-MM-DD).
const crmDia = v => { if (!v) return ''; if (String(v).length === 10) return String(v); const d = new Date(String(v).replace(' ', 'T')); if (isNaN(d)) return ''; d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const crmDiaTxt = v => { const d = crmDia(v), h = hojeISO(); return !d ? '' : d === h ? 'hoje' : d === somaDias(h, 1) ? 'amanhã' : d === somaDias(h, -1) ? 'ontem' : d.slice(0, 4) === h.slice(0, 4) ? diaCurto(d) : fmtData(d); };
const crmQuando = v => { const t = crmDiaTxt(v); if (!t || String(v).length === 10) return t; return t + ', ' + new Date(String(v).replace(' ', 'T')).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
const crmVencida = l => l.acao_vencida === true || (l.acao_vencida == null && !!l.acao_em && crmDia(l.acao_em) < hojeISO());
const crmAcaoTxt = l => !l.acao ? '' : l.acao === 'outra' && l.acao_nota ? l.acao_nota : crmNome(CRM_ACAO, l.acao) + (l.acao_nota ? ': ' + l.acao_nota : '');
const crmPrazo = l => l.acao_parada_por ? 'parada: ' + crmNome(CRM_PARADA, l.acao_parada_por) : !l.acao_em ? '' : crmVencida(l) ? 'venceu ' + (/^\d/.test(crmDiaTxt(l.acao_em)) ? 'em ' : '') + crmDiaTxt(l.acao_em) : crmDiaTxt(l.acao_em);
const crmProx = l => { const falta = !l.acao, v = !falta && !l.acao_parada_por && crmVencida(l); return el('div', { class: 'prox' + (v || falta ? ' vencida' : '') }, icone(v || falta ? 'alerta' : 'relogio', 'p'),
  el('span', { text: falta ? 'Sem próxima ação marcada' : [crmAcaoTxt(l), crmPrazo(l)].filter(Boolean).join(' · ') })); };
const crmTemp = l => l.temperatura ? etq(...(CRM_TEMP[l.temperatura] || [crmNome({}, l.temperatura), ''])) : null;
// Os sinais da linha (não são etapas): o teste perto do fim e as tentativas da Maria.
function crmSinais(l) {
  const fim = crmDia(l.teste_fim), s = [];
  if (fim && fim < hojeISO()) s.push(etq('Teste acabou ' + (/^\d/.test(crmDiaTxt(fim)) ? 'em ' : '') + crmDiaTxt(fim), 'atencao'));
  else if (fim && fim <= somaDias(hojeISO(), 3)) s.push(etq('Teste acaba ' + (/^\d/.test(crmDiaTxt(fim)) ? 'em ' : '') + crmDiaTxt(fim), 'atencao'));
  if (Number(l.tentativa) && l.etapa_codigo === 'procurado') s.push(etq(Number(l.tentativas_max) ? l.tentativa + ' de ' + pl(l.tentativas_max, 'tentativa', 'tentativas') : pl(l.tentativa, 'tentativa', 'tentativas'), '', true));
  return s;
}
// Quem já tem conta abre a ficha da clínica (uma só), no Acompanhamento; quem não tem, a tela da pessoa.
const crmAbrir = l => l.cliente_id ? irCliente(l.cliente_id, 'acompanhamento') : ir('leads/' + encodeURIComponent(l.lead));
const crmFalar = (l, tom) => leadWa(l.telefone) ? el('a', { class: 'btn ' + tom, href: leadWa(l.telefone), target: '_blank', rel: 'noopener noreferrer', text: 'WhatsApp' })
  : l.email ? el('a', { class: 'btn ' + tom, href: 'mailto:' + l.email, text: 'E-mail' }) : null;

// ---------- o que o Jean muda (nível 1, com "Desfazer"; "Pediu para não chamar" é nível 2, porque apaga)
// Se a Maria ou outro aparelho mudou o lead no meio, o servidor recusa pela versão, e a tela mostra o estado novo.
const crmOp = op => ({ nivel: 1, silencioso: true, erro: r => { rapida(r.mensagem || 'Não consegui. Tente de novo.'); if (r.versao_velha) redesenhar(); }, ...op });
const crmChave = l => ({ lead: l.lead, versao: l.versao });
async function crmFim(pedido, texto) { const r = await pedido; if (r) rapida(r.mensagem || texto, r.pode_desfazer && r.registro_id ? leadDesfazer(r) : null); return r; }
// "Mudar" e "Feito" abrem a mesma folha: o "Feito" fecha a ação de agora e já marca a próxima, numa gravação só (todo lead aberto tem uma).
const crmMudarAcao = (l, feita) => crmFim(fazer('crm_acao', { ...crmChave(l), ...(feita && l.acao_id ? { acao_feita: l.acao_id } : {}) }, crmOp({
  titulo: feita ? 'Feito. E depois?' : 'Próxima ação', texto: crmPessoa(l), botao: 'Salvar',
  campos: [{ k: 'acao', rot: 'O que fazer', opcoes: Object.entries(CRM_ACAO), valor: feita ? 'retorno' : l.acao || 'retorno' },
    { k: 'nota', rot: 'Detalhe (se precisar)', valor: feita ? '' : l.acao_nota || '', max: 120, ph: 'Ex.: pediu desconto' },
    { k: 'dono', rot: 'Quem faz', radio: [['maria', 'A Maria'], ['jean', 'Eu']], valor: l.dono || 'jean', ajuda: 'A Maria escreve no horário dela. Se a prospecção estiver pausada, ela espera.' },
    { k: 'em', rot: 'Quando', tipo: 'date', min: hojeISO(), obrig: true, erro: 'Escolha o dia.', valor: !feita && crmDia(l.acao_em) >= hojeISO() ? crmDia(l.acao_em) : somaDias(hojeISO(), 1) }] })), 'Próxima ação marcada.');
const crmMudarDono = l => { const dono = l.dono === 'jean' ? 'maria' : 'jean'; return crmFim(fazer('crm_dono', { ...crmChave(l), dono }, crmOp({})), dono === 'jean' ? 'Agora você cuida.' : 'Agora a Maria cuida.'); };
const crmMover = l => crmFim(fazer('crm_mover', crmChave(l), crmOp({ titulo: 'Mudar a etapa', botao: 'Salvar',
  texto: crmPessoa(l) + ' está na etapa "' + crmEtapa(l.etapa_codigo) + '". As outras mudam sozinhas: quem cria a conta entra em teste, e quem paga vira cliente.',
  campos: [{ k: 'etapa', rot: 'O que aconteceu', radio: [['conversa', 'Conversei com a pessoa: Em conversa'], ['fechando', 'Mandei a proposta: Fechando']], valor: l.etapa_codigo === 'conversa' ? 'fechando' : 'conversa' }] })), 'Etapa mudada.');
// O preço combinado vem só da Maria (rxsync-sistema DEC-485): vai como está, e o servidor recusa mudar.
const crmPlano = l => { const p = l.plano || {}; return crmFim(fazer('crm_plano', { ...crmChave(l), preco_combinado: p.combinado ? String(p.combinado).replace('.', ',') : '' }, crmOp({ titulo: 'Plano provável', texto: 'Serve para a previsão do Financeiro. Nada muda na conta nem na cobrança de ' + crmPessoa(l) + '.', botao: 'Salvar',
  campos: [{ k: 'plano', rot: 'Plano', opcoes: [['essencial', 'Essencial'], ['gestao', 'Gestão'], ['enterprise', 'Enterprise']], valor: p.plano || 'essencial' }, { k: 'ciclo', rot: 'Pagamento', opcoes: [['mensal', 'Mensal'], ['anual', 'Anual']], valor: p.ciclo || 'mensal' }] })), 'Plano provável mudado.'); };
const crmNota = l => crmFim(fazer('crm_nota', { lead: l.lead }, crmOp({ titulo: 'Escrever uma nota', texto: 'Só você vê. Não escreva dado de paciente.', botao: 'Salvar',
  campos: [{ k: 'nota', rot: 'Nota', longo: true, obrig: true, max: 500, erro: 'Escreva a nota.' }] })), 'Nota guardada.');
const crmReabrir = l => crmFim(fazer('crm_reabrir', crmChave(l), crmOp({})), 'De volta aos leads.');
async function crmPerder(l) {
  const v = await pedirAcao('crm_perdido', crmChave(l), { nivel: 1, titulo: 'Marcar como perdido', botao: 'Marcar como perdido', perigo: true,
    texto: crmPessoa(l) + '. Se a pessoa voltar a escrever, o cartão volta sozinho.',
    campos: [{ k: 'motivo', rot: 'Por quê', radio: ['nao_quis', 'sem_resposta', 'preco', 'ja_tem_outro', 'falta_funcao', 'nao_e_o_publico', 'parou'].map(k => [k, CRM_MOTIVO[k]]), obrig: true, erro: 'Escolha o motivo.' }] });
  if (!v) return null;
  const parou = v.motivo === 'parou';
  return crmFim(fazer('crm_perdido', v, crmOp({ nivel: parou ? 2 : 1, rotuloNivel: 'apaga o contato', titulo: 'Apagar e não chamar mais', botao: 'Apagar o contato', perigo: true,
    texto: 'Os dados de ' + crmPessoa(l) + ' saem daqui e da Maria agora, e ninguém escreve de novo. Fica só um código que não permite ler o número. Não tem volta.' + (l.cliente_id ? ' O cadastro da clínica segue as regras dele, em Ações.' : ''),
    depois: () => noQuadro() ? (qFechar(), qAtualizar({ forca: true })) : ir(parou || !l.cliente_id ? 'leads/perdidos' : 'clientes/' + encodeURIComponent(l.cliente_id) + '/acompanhamento') })), parou ? 'Contato apagado.' : 'Marcado como perdido.');
}

// ---------- as listas
est.crm = { busca: '', temperatura: '', dono: '' };   // a busca e os filtros valem nesta aba, só na memória
const crmFiltrando = () => !!(est.crm.busca || est.crm.temperatura || est.crm.dono);
const crmItem = (l, modo) => el('li', {}, el('div', { class: 'item-lead' + (modo === 'fazer' ? ' com-acao' : modo === 'perdido' ? ' perdido' : '') },
  el('button', { type: 'button', class: 'abre-lead', onclick: () => crmAbrir(l) }, el('span', { class: 't1', text: crmPessoa(l) }),
    el('span', { class: 't2', text: modo === 'perdido' ? [crmNome(CRM_MOTIVO, l.motivo_codigo), crmDiaTxt(l.perdido_em)].filter(Boolean).join(' · ') : [crmNome(CRM_ORIGEM, l.origem), 'cuida: ' + crmCuida(l.dono)].filter(Boolean).join(' · ') }),
    l.junto_de && modo !== 'perdido' ? el('span', { class: 't2', text: 'Da mesma clínica' + (l.junto_de_nome ? ' de ' + l.junto_de_nome : '') + ': conta uma vez só' }) : null),
  modo === 'perdido' ? null : el('div', { class: 'etqs' }, modo === 'etapa' || !l.etapa_codigo ? null : etq(crmEtapa(l.etapa_codigo), 'info', true), crmTemp(l), crmSinais(l)),
  modo === 'perdido' ? null : crmProx(l),
  modo === 'fazer' ? el('div', { class: 'acoes' }, crmFalar(l, 'sec'), l.acao ? btn('Feito', () => crmMudarAcao(l, true), 'fant') : btn('Marcar', () => crmMudarAcao(l), 'fant'))
    : modo === 'perdido' ? el('div', { class: 'acoes' }, btn('Reabrir', () => crmReabrir(l), 'fant')) : null));
// Uma lista com o próprio carregando, vazio, erro e "Ver mais": a busca troca só ela, sem tirar o cursor do campo.
function crmLista({ pedido, modo, titulo, vazios, inicial }) {
  const cx = el('div', { class: 'crm-lista', 'aria-live': 'polite' }); let vez = 0;
  const desenhar = d => {
    const lista = el('ul', { class: 'lista' }, (d.leads || []).map(l => crmItem(l, modo))); let n = (d.leads || []).length; const total = Math.max(Number(d.total) || 0, n);
    if (!n) { trocar(cx, cartao(null, null, vazio(crmFiltrando() ? 'Ninguém com essa busca ou esses filtros.' : vazios, 'leads'))); return; }
    const resumo = el('p', { class: 'mudo peq', role: 'status' }), erro = el('p', { class: 'erro', role: 'alert' });
    const mais = btn('Ver mais', async () => {
      mais.disabled = true; erro.textContent = '';
      const r = await chamar('crm_leads', { ...pedido(), desde: n }); mais.disabled = false;
      if (!r.ok) { erro.textContent = r.mensagem || 'Não consegui carregar mais. Tente de novo.'; return; }
      const novos = (r.dados && r.dados.leads) || []; novos.forEach(l => lista.append(crmItem(l, modo))); n += novos.length; mostrar(!!r.dados.mais && novos.length > 0);
    }, 'sec');
    const fim = corpo(resumo, erro, el('div', { class: 'acoes' }, mais));
    const mostrar = tem => { fim.hidden = !tem; resumo.textContent = 'Mostrando ' + fmtNum(n) + ' de ' + fmtNum(Math.max(total, n)) + '.'; };
    mostrar(!!d.mais);
    const quantos = pl(total, 'pessoa', 'pessoas') + (Number(d.clinicas) && Number(d.clinicas) !== total ? ' de ' + pl(d.clinicas, 'clínica', 'clínicas') : '');
    trocar(cx, cartao(titulo, el('span', { class: 'mudo peq', text: quantos }), lista, fim));
  };
  cx.carregar = async () => {
    const minha = ++vez; trocar(cx, cartao(titulo, null, corpo(esqueleto())));
    const r = await chamar('crm_leads', pedido()); if (minha !== vez) return;
    if (!r.ok) { trocar(cx, el('div', { class: 'aviso perigo', role: 'alert' }, icone('alerta'), el('div', { text: r.mensagem || 'Não consegui carregar a lista.' })), el('div', { class: 'acoes mt' }, btn('Tentar de novo', () => cx.carregar(), 'sec'))); return; }
    desenhar(r.dados || {});
  };
  if (inicial) desenhar(inicial);
  return cx;
}
// A busca e, no Funil, os dois filtros. aoMudar troca só o que depende deles.
function crmFiltros(aoMudar, soBusca) {
  const busca = el('input', { class: 'entrada', type: 'search', placeholder: 'Buscar nome, clínica ou telefone', 'aria-label': 'Buscar nome, clínica ou telefone', autocomplete: 'off', enterkeyhint: 'search', value: est.crm.busca || null });
  let espera; const mudou = () => { clearTimeout(espera); if (busca.value.trim() === est.crm.busca) return; est.crm.busca = busca.value.trim(); aoMudar(); };
  busca.addEventListener('input', () => { clearTimeout(espera); espera = setTimeout(mudou, 350); }); busca.addEventListener('change', mudou);
  const escolha = (k, rot, ops) => el('select', { class: 'entrada', 'aria-label': rot, onchange: e => { est.crm[k] = e.target.value; aoMudar(); } }, ops.map(([v, t]) => el('option', { value: v, text: t, selected: est.crm[k] === v })));
  return el('div', { class: 'crm-filtros' + (soBusca ? ' so-busca' : '') }, busca, soBusca ? null : escolha('temperatura', 'Temperatura', [['', 'Toda temperatura'], ['quente', 'Só quentes'], ['morno', 'Só mornos'], ['frio', 'Só frios']]),
    soBusca ? null : escolha('dono', 'Quem cuida', [['', 'A Maria e eu'], ['jean', 'Só comigo'], ['maria', 'Só com a Maria']]));
}
const crmVisoes = (atual, n) => el('div', { class: 'visoes', role: 'toolbar', 'aria-label': 'Visões dos leads' }, [['fazer', 'Para fazer', 'leads'], ['funil', 'Funil', 'leads/funil'], ['perdidos', 'Perdidos', 'leads/perdidos']].map(([k, nome, rota]) =>
  el('button', { type: 'button', 'aria-pressed': String(k === atual), onclick: () => { est.crm = { busca: '', temperatura: '', dono: '' }; ir(rota); } }, el('span', { class: 't1', text: nome }), el('span', { class: 'n', text: ' ' + fmtNum(n[k] || 0) }))));
const crmContador = n => { est.contadores.leads = Number(n.fazer) || 0; montarNav(); };
const crmEtapasCartao = (etapas, atual) => cartao('Etapas', atual ? btn('Ver todas', () => ir('leads/funil'), 'fant') : null, el('ul', { class: 'lista' }, CRM_ETAPAS.map(([k, nome, sub]) => { const e = etapas.find(x => x.codigo === k) || {};
  return el('li', {}, el('button', { type: 'button', class: 'etapa', 'aria-current': k === atual ? 'true' : null, onclick: () => ir('leads/funil/' + k) },
    el('span', {}, el('span', { class: 't1', text: nome }), el('span', { class: 'mudo peq s', text: sub })), el('span', { class: 'mudo num v', text: Number(e.valor) ? crmReal(e.valor) : '' }),
    el('span', { class: 'q num', text: fmtNum(e.clinicas || 0) }))); })),
  corpo(el('p', { class: 'mudo peq mt', text: 'O número conta clínicas. O valor é a mensalidade de todas, se fecharem.' })));

async function telaCrm(c, [visao, etapa]) {
  // Os endereços de antes da chave continuam abrindo o lugar de hoje.
  const antigo = { conversa: 'leads/funil/conversa', teste: 'leads/funil/teste', encerrados: 'leads/perdidos', contratou: 'clientes' }[visao];
  if (antigo) { location.replace('#' + antigo); return; }
  if (visao && !['funil', 'perdidos'].includes(visao)) return telaPessoa(c, visao);
  const v = visao || 'fazer'; etapa = v === 'funil' && CRM_ETAPAS.some(e => e[0] === etapa) ? etapa : '';
  est.rotaLeads = ['leads', visao, etapa].filter(Boolean).join('/');
  const largo = matchMedia('(min-width: 1024px)').matches, nomeEtapa = etapa ? crmEtapa(etapa) : '';
  if (etapa) topo(nomeEtapa, [['Leads', 'leads'], ['Funil', 'leads/funil'], [nomeEtapa]], 'leads/funil');
  else topo('Leads', v === 'fazer' ? [['Leads']] : [['Leads', 'leads'], [v === 'funil' ? 'Funil' : 'Perdidos']]);
  const pedido = () => v === 'fazer' ? { visao: v } : { visao: v, ...(etapa ? { etapa } : {}), ...(est.crm.busca ? { busca: est.crm.busca } : {}),
    ...(v === 'funil' && est.crm.temperatura ? { temperatura: est.crm.temperatura } : {}), ...(v === 'funil' && est.crm.dono ? { dono: est.crm.dono } : {}) };
  const r = await chamar('crm_leads', pedido()); if (falhou(c, r, 'Leads')) return;
  const d = r.dados || {}, n = d.contagem || {}; crmContador(n);
  const cab = cabecalho(etapa ? nomeEtapa : 'Leads', etapa ? CRM_ETAPAS.find(e => e[0] === etapa)[2] : 'quem ainda não paga');
  if (v === 'fazer') {
    const m = d.maria || {}, linhas = [Number(m.hoje) ? ['Hoje', pl(m.hoje, 'ação', 'ações')] : null, Number(m.depois) ? ['Depois', pl(m.depois, 'ação marcada', 'ações marcadas')] : null,
      Number(m.paradas) ? ['Paradas', fmtNum(m.paradas) + (m.parada_por ? ': ' + crmNome(CRM_PARADA, m.parada_por) : '')] : null].filter(Boolean);
    trocar(c, cab, el('div', { class: 'pilha' }, crmVisoes(v, n), crmLista({ pedido, modo: 'fazer', titulo: 'Espera você', vazios: 'Nada espera você agora.', inicial: d }),
      cartao('Com a Maria', btn('Ver no funil', () => { est.crm = { busca: '', temperatura: '', dono: 'maria' }; ir('leads/funil'); }, 'fant'), corpo(linhas.length ? dados(linhas) : el('p', { class: 'mudo', text: 'Nenhuma ação marcada com ela.' })))));
    return;
  }
  if (v === 'perdidos') {
    const motivos = (d.motivos || []).filter(x => Number(x.n));
    const lista = crmLista({ pedido, modo: 'perdido', titulo: 'Pessoas', vazios: 'Nenhum lead perdido.', inicial: d });
    trocar(c, cab, el('div', { class: 'pilha' }, crmVisoes(v, n),
      motivos.length ? cartao('Por quê', null, corpo(dados(motivos.map(x => [crmNome(CRM_MOTIVO, x.codigo), fmtNum(x.n) + (x.codigo === 'parou' ? ', sem nenhum dado guardado' : '')])))) : null,
      Number(n.perdidos) ? crmFiltros(() => lista.carregar(), true) : null, lista));
    return;
  }
  const lista = crmLista({ pedido, modo: etapa ? 'etapa' : 'funil', titulo: 'Pessoas', vazios: etapa ? 'Ninguém nesta etapa agora.' : 'Nenhum lead aberto agora.', inicial: d });
  // No iPad deitado e no computador, as etapas ficam ao lado das pessoas. No celular e no iPad em pé, a primeira tela são as etapas,
  // e as pessoas entram ao escolher uma etapa, buscar ou filtrar.
  const etapas = largo || !etapa ? crmEtapasCartao(d.etapas || [], etapa) : null;
  const lado = () => { lista.hidden = !largo && !etapa && !crmFiltrando(); }; lado();
  trocar(c, cab, el('div', { class: 'pilha' }, etapa && !largo ? null : crmVisoes(v, n), crmFiltros(() => { lado(); lista.carregar(); }),
    largo ? el('div', { class: 'mestre-detalhe' }, etapas, lista) : [lista, etapas]));
}

// ---------- a pessoa e o Acompanhamento da ficha (os mesmos blocos)
// O nome do que aconteceu e o detalhe, para a linha do tempo daqui e a da ficha ao lado (09_quadro.js).
const crmFeito = a => [a.quem === 'maria' && a.o_que === 'escreveu' ? 'A Maria escreveu' : a.quem === 'jean' && a.o_que === 'escreveu' ? 'Você escreveu' : crmNome(CRM_FEITO, a.o_que),
  a.o_que === 'moveu' ? 'Para ' + qNomeCol('leads', a.assunto) : a.texto || (a.assunto ? crmNome(CRM_ASSUNTO, a.assunto) : '') || (a.motivo ? crmNome(CRM_MOTIVO, a.motivo) : '')];
const crmLinhaTempo = a => { const [nome, sub] = crmFeito(a);
  return el('li', {}, el('div', { class: 'linha-t' }, el('span', { class: 't1', text: nome }), el('span', { class: 'q num', text: crmQuando(a.em) }), sub ? el('span', { class: 'mudo peq texto-t', text: sub }) : null)); };
const crmAconteceu = l => cartao('O que aconteceu', l.lead ? btn('Escrever uma nota', () => crmNota(l), 'fant') : null, (l.atividades || []).length ? el('ul', { class: 'lista' }, l.atividades.map(crmLinhaTempo)) : vazio('Nada registrado ainda.', 'relogio'));
const crmProxima = l => cartao('Próxima ação', null, corpo(el('p', { class: 'forte', text: l.acao ? crmAcaoTxt(l) : 'Nenhuma marcada' }),
  el('p', { class: 'mudo peq', text: l.acao ? (l.dono === 'jean' ? 'Você' : 'A Maria') + (crmPrazo(l) ? ', ' + crmPrazo(l) : '') + '.' + (l.dono === 'maria' && !l.acao_parada_por ? ' Ela escreve no horário da clínica.' : '') : 'Marque o que fazer e quando, para ninguém esquecer.' }),
  el('div', { class: 'acoes' }, btn(l.acao ? 'Mudar' : 'Marcar', () => crmMudarAcao(l), 'sec'), l.acao && l.dono === 'jean' ? btn('Feito', () => crmMudarAcao(l, true), 'fant') : null,
    btn(l.dono === 'jean' ? 'A Maria cuida' : 'Eu cuido', () => crmMudarDono(l), 'fant'))));
const crmSeFechar = l => { const p = l.plano || {}; return cartao('Se fechar', null, corpo(dados([['Plano provável', [p.nome || 'Essencial', p.ciclo].filter(Boolean).join(', ')], ['Por mês', Number(p.valor) ? fmtReal(p.valor) : 'sem preço combinado'],
  p.por_que ? ['Por que este plano', p.por_que] : null]), el('div', { class: 'acoes mt' }, btn('Mudar o plano', () => crmPlano(l), 'sec')))); };
const crmFimDaTela = l => l.quadro === 'clientes' ? null : el('div', { class: 'acoes-fim' }, btn('Mudar a etapa', () => crmMover(l), 'sec'), btn('Marcar como perdido', () => crmPerder(l), 'perigo-sec'));
const crmEtiquetas = l => el('div', { class: 'etqs' }, etq(l.etapa_codigo === 'perdido' ? 'Perdido' + (l.motivo_codigo ? ': ' + crmNome(CRM_MOTIVO, l.motivo_codigo).replace(/^./, s => s.toLowerCase()) : '') : crmEtapa(l.etapa_codigo), l.etapa_codigo === 'perdido' ? '' : 'info'),
  l.etapa_codigo === 'perdido' ? null : [crmTemp(l), crmSinais(l), etq(crmCuida(l.dono).replace(/^./, s => s.toUpperCase()) + (l.dono ? ' cuida' : ''), '', true)]);
// O que a pessoa pediu no site: o pedido, o teste ao vivo, o cadastro e a dúvida do chat (o que já saiu pelos prazos não aparece).
function crmPediuCorpo(l) {
  const f = l.fontes_detalhe || [], de = t => { const x = f.find(y => y.fonte === t); return x ? x.detalhe || {} : null; }, ped = de('pedido'), tst = de('teste'), cad = de('cadastro'), cht = de('chat');
  const linhas = [ped && ped.plano_interesse ? ['Plano de interesse', ped.plano_interesse] : null, ped && ped.sistema_atual ? ['Sistema de agenda', ped.sistema_atual] : null,
    tst ? ['Teste ao vivo', [tst.especialidade, pl(tst.mensagens, 'mensagem', 'mensagens'), tst.marcou_consulta ? 'marcou uma consulta de exemplo' : 'não marcou'].filter(Boolean).join(' · ')] : null,
    cad ? ['Cadastro', [cad.plano, cad.ciclo].filter(Boolean).join(', ') || 'parado antes do plano'] : null, cht && cht.duvida ? ['Dúvida no chat', cht.duvida] : null].filter(Boolean);
  const conversa = tst && Array.isArray(tst.conversa) ? tst.conversa : [];
  return linhas.length ? el('div', {}, dados(linhas), conversa.length ? el('details', { class: 'mt' }, el('summary', { text: 'Ver a conversa do teste' }),
    el('ul', { class: 'lista' }, conversa.map(t => el('li', {}, el('div', { class: 't2', text: (t.r === 'a' ? 'Assistente: ' : 'Pessoa: ') + String(t.t || '') }))))) : null) : null;
}
const crmPediu = l => { const x = crmPediuCorpo(l); return x ? cartao('O que pediu', null, corpo(x)) : null; };
async function telaPessoa(c, id) {
  const volta = est.rotaLeads || 'leads';
  topo('Lead', [['Leads', volta], ['Lead']], volta);
  const r = await chamar('crm_lead', { lead: id }); if (falhou(c, r, 'Lead')) return;
  const l = r.dados || {};
  // Quem já tem conta tem uma ficha só (no lugar do endereço, para o "Voltar" não cair de novo aqui).
  if (l.cliente_id) { location.replace('#clientes/' + encodeURIComponent(l.cliente_id) + '/acompanhamento'); return; }
  const titulo = l.clinica || crmPessoa(l), perdido = l.etapa_codigo === 'perdido'; topo(titulo, [['Leads', volta], [titulo]], volta);
  trocar(c, cabecalho(titulo, l.clinica ? [l.nome, l.especialidade].filter(Boolean).join(' · ') : l.especialidade || null, ...[perdido ? btn('Reabrir', () => crmReabrir(l), 'pri') : crmFalar(l, 'pri'), perdido ? crmFalar(l, 'sec') : null,
      !perdido && leadWa(l.telefone) && l.email ? el('a', { class: 'btn sec', href: 'mailto:' + l.email, text: 'E-mail' }) : null].filter(Boolean)),
    el('div', { class: 'pilha' }, crmEtiquetas(l),
      l.junto_de ? el('div', { class: 'aviso info' }, icone('info'), el('div', { text: 'É da mesma clínica' + (l.junto_de_nome ? ' de ' + l.junto_de_nome : ' de outra pessoa daqui') + '. Na previsão, a clínica conta uma vez só.' })) : null,
      el('div', { class: 'grade-2 iguais crm-blocos' }, perdido ? null : crmProxima(l),
        cartao('Quem é', null, corpo(dados([l.telefone ? ['WhatsApp', leadTel(l.telefone)] : null, l.email ? ['E-mail', l.email] : null, l.cidade ? ['Cidade', l.cidade] : null, ['Origem', crmNome(CRM_ORIGEM, l.origem)],
          l.origem_detalhe ? ['De onde veio', l.origem_detalhe === 'google' ? 'Número público no Google' : l.origem_detalhe] : null, l.primeiro ? ['Chegou', crmQuando(l.primeiro)] : null, l.apagar_em ? ['Os dados saem em', fmtData(l.apagar_em)] : null]))),
        perdido || l.junto_de ? null : crmSeFechar(l), crmPediu(l)),
      crmAconteceu(l), perdido ? null : crmFimDaTela(l)));
}
async function abaAcompanhamento(c, x) {
  trocar(c, cartao(null, null, corpo(el('div', { class: 'mt' }, esqueleto()))));
  const r = await chamar('crm_lead', { cliente_id: x.cliente_id });
  if (!r.ok) { trocar(c, el('div', { class: 'aviso perigo', role: 'alert' }, icone('alerta'), el('div', { text: r.mensagem || 'Não consegui carregar o acompanhamento.' })), el('div', { class: 'acoes' }, btn('Tentar de novo', () => abaAcompanhamento(c, x), 'sec'))); return; }
  const l = { quadro: x.quadro, ...(r.dados || {}) };
  // O cliente que paga: só o histórico dele com a Maria (a próxima ação e o funil são dos leads).
  if (x.relacao !== 'lead' || !l.lead) { trocar(c, crmAconteceu(l)); return; }
  const perdido = l.etapa_codigo === 'perdido';
  trocar(c, crmEtiquetas(l), el('div', { class: 'grade-2 iguais crm-blocos' }, perdido ? null : crmProxima(l), perdido ? null : crmSeFechar(l), crmPediu(l)), crmAconteceu(l),
    perdido ? el('div', { class: 'acoes-fim' }, btn('Reabrir', () => crmReabrir(l), 'sec')) : crmFimDaTela(l));
}

// ---------- o Financeiro: o que entra hoje e a previsão (rxsync-sistema DEC-460). As contas são do servidor (rx_crm_receita), uma função só.
const CRM_MES = { novo: ['Cliente novo', 1], voltou: ['Voltou', 1], aumentou: ['Aumentou', 1], diminuiu: ['Diminuiu', -1], saiu: ['Saiu', -1] };
const crmAbre = (texto, rota) => el('button', { class: 'abre', type: 'button', onclick: () => ir(rota) }, texto, icone('seta'));
const crmSinal = v => (v < 0 ? '− ' : v > 0 ? '+ ' : '') + fmtReal(Math.abs(v));
async function telaReceita(c, sub) {
  const nome = { hoje: 'Entra por mês hoje', conta: 'Se todos os leads fecharem' }[sub];
  const curto = sub === 'conta' ? 'A conta' : nome;   // o título do alto cabe no celular; o inteiro fica na página
  topo(curto || 'Financeiro', nome ? [['Financeiro', 'financeiro'], [curto]] : [['Operação'], ['Financeiro']], nome ? 'financeiro' : null);
  const [r, rd] = await Promise.all([chamar('receita'), nome ? null : chamar('dinheiro')]); if (falhou(c, r, nome || 'Financeiro')) return;
  const d = r.dados || {}, h = d.hoje || {}, ld = d.leads || {}, hoje = Number(h.valor) || 0, todos = Number(ld.valor) || 0, prov = Number(ld.provavel) || 0, clientes = h.clientes || [];
  const semPreco = Number(ld.sem_preco) ? pl(ld.sem_preco, 'clínica sem preço combinado fica fora da soma', 'clínicas sem preço combinado ficam fora da soma') + '.' : '';
  if (sub === 'hoje') {
    trocar(c, cabecalho(nome, 'a mensalidade de cada cliente'), el('div', { class: 'pilha' }, clientes.length ? cartao('Clientes', el('span', { class: 'mudo peq', text: pl(h.pagando, 'pagando', 'pagando') }), corpo(el('table', { class: 'conta' },
      el('tbody', {}, clientes.map(x => el('tr', {}, el('td', {}, el('a', { href: '#clientes/' + encodeURIComponent(x.cliente_id) + '/cobranca', text: x.nome }), el('small', { text: [x.plano_nome, x.ciclo, x.situacao_nome].filter(Boolean).join(' · ') })),
        el('td', { class: 'num' }, x.entra === false ? 'não entra' : fmtReal(x.valor)))), el('tr', { class: 'total' }, el('td', { text: 'Total' }), el('td', { class: 'num', text: fmtReal(hoje) })))),
      el('p', { class: 'mudo peq mt', text: 'O anual à vista conta 1/12 por mês. Em atraso ainda conta; suspensa e congelada, não.' }))) : cartao(null, null, vazio('Nenhum cliente pagando ainda.', 'financeiro'))));
    return;
  }
  if (sub === 'conta') {
    const linhas = CRM_ETAPAS.map(([k, n]) => [n, (ld.etapas || []).find(e => e.codigo === k) || {}]);
    trocar(c, cabecalho(nome, 'a conta, etapa por etapa'), el('div', { class: 'pilha' },
      cartao('Leads abertos', null, corpo(el('table', { class: 'conta' }, el('thead', {}, el('tr', {}, ['Etapa', 'Se fecharem', 'Provável'].map(t => el('th', { scope: 'col', text: t })))),
        el('tbody', {}, linhas.map(([n, e]) => el('tr', {}, el('td', {}, n, el('small', { text: pl(e.clinicas, 'clínica', 'clínicas') + (Number(e.sem_preco) ? ', ' + fmtNum(e.sem_preco) + ' sem preço' : '') })), el('td', { class: 'num', text: fmtReal(e.valor) }),
          el('td', { class: 'num' }, fmtReal(e.provavel), el('small', { text: 'conta ' + fmtNum(Math.round((Number(e.peso) || 0) * 100)) + '%' })))),
          el('tr', {}, el('td', { text: 'Leads' }), el('td', { class: 'num', text: fmtReal(todos) }), el('td', { class: 'num', text: fmtReal(prov) })), el('tr', {}, el('td', { text: 'Entra hoje' }), el('td', { class: 'num', text: fmtReal(hoje) }), el('td', { class: 'num', text: fmtReal(hoje) })),
          el('tr', { class: 'total' }, el('td', { text: 'Total' }), el('td', { class: 'num', text: fmtReal(hoje + todos) }), el('td', { class: 'num', text: fmtReal(hoje + prov) }))))), corpo(el('div', { class: 'acoes' }, btn('Ver os leads', () => ir('leads/funil'), 'sec')))),
      cartao('Como a conta é feita', null, corpo(dados([['Quem entra', 'Cada clínica uma vez, mesmo com duas pessoas'], ['Quem fica fora', 'Clientes, perdidos e clínicas de teste'], ['O preço', 'O combinado ou o plano escolhido; sem isso, o Essencial mensal'],
        ['Implantação', 'Fica fora: é paga uma vez só'], ['As porcentagens', 'Estimativa nossa, até haver história de verdade']]), semPreco ? el('p', { class: 'mudo peq mt', text: semPreco }) : null))));
    return;
  }
  const g = rd && rd.ok ? rd.dados : {}, mes = (d.mes || []).filter(x => Number(x.valor) || Number(x.n)), saldo = mes.reduce((s, x) => s + Math.abs(Number(x.valor) || 0) * (CRM_MES[x.tipo] || [0, 1])[1], 0), fora = (d.fora || []).filter(x => Number(x.n));
  const soma = (titulo, valor, texto, abre) => cartao(titulo, null, corpo(el('p', { class: 'soma num', text: fmtReal(valor) }), el('p', { class: 'mudo peq', text: texto })), abre);
  const lista = (titulo, arr, fn, aba) => (arr || []).length ? cartao(titulo, null, listaCli(arr, fn, aba)) : null;
  const pares = [lista('Aviso de atraso enviado', g.aviso_atraso, x => 'desde ' + fmtData(x.desde), 'cobranca'), lista('Cancelamentos agendados', g.cancelamentos, x => fmtData(x.em), 'geral')].filter(Boolean);
  trocar(c, cabecalho('Financeiro', 'o que entra e o que pode entrar'), el('div', { class: 'pilha' },
    g.asaas_ambiente === 'sandbox' ? el('div', { class: 'aviso atencao' }, icone('alerta'), el('div', { text: 'O Asaas está no ambiente de testes: os valores não são dinheiro real.' })) : null,
    el('div', { class: 'grade-2 iguais somas' }, soma('Entra por mês hoje', hoje, Number(h.pagando) ? pl(h.pagando, 'cliente pagando', 'clientes pagando') : 'nenhum cliente pagando ainda', clientes.length ? crmAbre('Ver os clientes', 'financeiro/hoje') : null),
      soma('Se todos os leads fecharem', hoje + todos, Number(ld.clinicas) ? `${fmtReal(hoje)} de hoje + ${fmtReal(todos)} de ${pl(ld.clinicas, 'clínica', 'clínicas')}. ${semPreco}`.trim() : 'nenhum lead aberto agora', Number(ld.clinicas) ? crmAbre('Ver a conta', 'financeiro/conta') : null),
      soma('O mais provável', hoje + prov, prov ? `Dos leads, contamos ${fmtReal(prov)}. Quem está mais perto de fechar conta mais. É uma estimativa.` : 'sem leads abertos, é igual ao de hoje'),
      cartao('Este mês', null, corpo(mes.length ? dados([...mes.map(x => { const [n, s] = CRM_MES[x.tipo] || [crmNome({}, x.tipo), 1]; return [n + (Number(x.n) > 1 ? ' (' + fmtNum(x.n) + ')' : ''), crmSinal(Math.abs(Number(x.valor) || 0) * s)]; }), ['Mudou no mês', crmSinal(saldo)]])
        : el('p', { class: 'mudo', text: 'Nada entrou nem saiu neste mês.' })))),
    fora.length ? cartao('Cliente que não entra na conta de hoje', null, corpo(dados(fora.map(x => [x.situacao, fmtNum(x.n) + (Number(x.valor) ? ', de ' + fmtReal(x.valor) : '')])))) : null,
    pares.length > 1 ? el('div', { class: 'grade-2 iguais' }, pares) : pares,
    g.indicacoes ? cartaoIndicacoes(g.indicacoes) : null,
    (g.receita_12_meses || []).some(x => Number(x.receita_mensal)) ? cartao('Receita no fim de cada mês', null, corpo(grafBarras(g.receita_12_meses.map(x => ({ r: fmtData(x.dia).slice(3), v: Number(x.receita_mensal) || 0 })), 'Receita mensal'))) : null,
    rd && !rd.ok ? el('div', { class: 'aviso atencao', role: 'status' }, icone('alerta'), el('div', { text: 'Não consegui carregar os atrasos, os cancelamentos e as indicações. Toque em Atualizar.' })) : null));
}
