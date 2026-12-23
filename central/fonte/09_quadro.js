// ---------------------------------------------------------------- O quadro (Kanban) de Leads e de Clientes, com a chave tela_leads_crm
// O contrato: crm_quadro (as colunas), crm_marca (só a marca de versão), crm_mover, crm_resolvi. Os códigos são do servidor; os nomes, daqui.
// Ordem segura: se o servidor ainda não conhece o crm_quadro, telaQuadro e telaFora devolvem false, e valem as telas de antes (08 e 05).
// Em Clientes nada se arrasta: as colunas são fatos (conectou, contratou, pagou, venceu).
const COLS = {
  leads: [['chegou', 'Novo'], ['contatado', 'Contatado'], ['conversa', 'Em conversa', 'Conversa'], ['proposta', 'Proposta enviada', 'Proposta'], ['conta', 'Criou a conta', 'Conta']],
  clientes: [['teste', 'Em teste'], ['implantacao', 'Implantação'], ['ativo', 'Ativos'], ['atraso', 'Em atraso']]
};
const QUADROS = { leads: { titulo: 'Leads', fora: 'Perdidos', rota: 'perdidos', codigo: 'perdido' }, clientes: { titulo: 'Clientes', fora: 'Saíram', rota: 'sairam', codigo: 'saiu' } };
const Q_VAZIA = { conta: 'Quem criar a conta e ainda não conectou o WhatsApp aparece aqui.', teste: 'Quando a clínica conecta o WhatsApp, os 7 dias começam e ela aparece aqui.', implantacao: 'Quem contratar aparece aqui até entrar no ar.', ativo: 'Quem paga e está no ar aparece aqui.', atraso: 'Nenhuma mensalidade atrasada.' };
// O motivo do "Precisa de você": o curto, no cartão, e a frase, na ficha.
const Q_PRECISA = { desconto_ou_pagamento: ['Pediu desconto', 'Pediu desconto ou outra forma de pagar.'], preco: ['Pergunta de preço', 'Perguntou um preço que a Maria não pode dar.'], quer_fechar: ['Quer fechar', 'Quer fechar.'], interessado_quente: ['Muito interesse', 'Está com muito interesse.'],
  pergunta: ['Fez uma pergunta', 'Fez uma pergunta que a Maria não sabe responder.'], pediu_pessoa: ['Pediu uma pessoa', 'Pediu para falar com uma pessoa.'], retornos_acabaram: ['Acabaram os retornos', 'A Maria já escreveu todas as vezes e a conversa parou.'],
  so_jean: ['Só você escreve', 'Pediu para a Maria não escrever e voltou pelo site. Só você pode falar.'], eu_quis: ['Você responde', 'Você pediu para responder esta.'], lgpd: ['Pedido sobre dados', 'Fez um pedido sobre os dados pessoais.'],
  risco_de_bloqueio: ['Risco de bloqueio', 'A conversa pode bloquear o número da Maria.'], hostil: ['Conversa difícil', 'A conversa ficou difícil.'], excecao: ['Pediu uma exceção', 'Pediu uma exceção.'], retida: ['Mensagem retida', 'Uma mensagem da Maria espera você.'], outro: ['Espera você', 'A Maria pediu para você ver esta conversa.'] };
const qPrecisa = (k, i) => (Q_PRECISA[k] || Q_PRECISA.outro)[i];   // o motivo que a página não conhece
const Q_ACAO = { mandar_link: 'Mandar o link', ajudar_a_configurar: 'Ajudar a conectar', voltar_a_falar: 'Voltar a falar' };
const qMotivo = k => k === 'nao_e_o_publico' ? 'Não é o público' : crmNome(CRM_MOTIVO, k);   // curto: cabe numa linha no celular
const Q_SELO = { teste_acabou: ['Teste acabou', 'atencao'], falta_pagar: ['Falta pagar', 'atencao'], falta_conectar: ['Falta conectar', 'atencao'], pausada: ['Pausada', 'atencao'], congelada: ['Congelada', 'info'], suspensa: ['Suspensa', 'perigo'], voltou: ['Voltou a escrever', 'atencao'] };
function qSelo(s) {
  const c = typeof s === 'string' ? s : s.codigo, em = crmDia(s.em);
  if (c === 'teste_fim' && em) { const n = Math.round((new Date(em + 'T12:00:00') - new Date(hojeISO() + 'T12:00:00')) / 86400000); return n < 0 ? Q_SELO.teste_acabou : n < 2 ? ['Acaba ' + (n ? 'amanhã' : 'hoje'), 'atencao'] : ['Faltam ' + n + ' dias', 'info']; }
  if (/^sai/.test(c)) return ['Sai' + (em ? ' em ' + diaCurto(em) : 'ndo'), 'atencao'];
  return Q_SELO[c] || [crmNome({}, c), ''];
}
Object.assign(ICONES, { quadro: 'M4 5h4.5v14H4zM9.75 5h4.5v9h-4.5zM15.5 5H20v11.5h-4.5z', lista: 'M8.5 6.5H20M8.5 12H20M8.5 17.5H20M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01' });

const q = { quadro: '', modo: 'quadro', dados: null, filtro: {}, ate: {}, col: { leads: 'chegou', clientes: 'teste' }, aberta: null, det: null, arrasta: null, gravando: 0, fila: Promise.resolve(), versoes: {}, pendente: false, vez: 0, espera: 15000, toque: Date.now() };
const qSemMov = () => matchMedia('(prefers-reduced-motion: reduce)').matches, qCelular = () => matchMedia('(max-width: 767px)').matches;
const qReal = v => v == null ? 'sem preço' : crmReal(v), qPorMes = v => v == null ? 'Sem preço' : Number(v) ? '' : 'Sem cobrança', qNomeCol = (quadro, c) => (COLS[quadro].find(x => x[0] === c) || [])[1] || (c === QUADROS[quadro].codigo ? (quadro === 'leads' ? 'Perdido' : 'Saiu') : crmNome({}, c));
const qQuem = l => l.pessoa || l.especialidade || '';
const qPassoNome = l => l.precisa_jean ? qPrecisa(l.precisa_jean, 0) : l.acao === 'outra' ? l.acao_nota || (l.coluna === 'contatado' ? 'Esperar a resposta' : 'Outra coisa') : crmNome(Q_ACAO[l.acao] ? Q_ACAO : CRM_ACAO, l.acao);
// Sem o ano (não cabe no cartão); só o que está a mais de 10 meses leva o ano, com 2 dígitos.
const qDia = v => { const t = crmDiaTxt(v), d = crmDia(v); return !/^\d/.test(t) ? t : diaCurto(d) + (Math.abs(new Date(d) - new Date(hojeISO())) > 300 * 86400000 ? '/' + d.slice(2, 4) : ''); };
const qPasso = l => !l.acao && !l.precisa_jean ? (l.acao_parada_por ? 'Em pausa' : 'Sem próximo passo') : [qPassoNome(l), l.acao_parada_por && !l.precisa_jean ? 'em pausa' : qDia(l.acao_em)].filter(Boolean).join(' · ');
// Quem já paga e quem só foi contatado podem não ter próximo passo: a linha só aparece quando há o que dizer.
const qTemPasso = l => !!(l.acao || l.precisa_jean || l.acao_parada_por || (l.quadro === 'leads' && l.coluna !== 'contatado') || l.coluna === 'teste');
const qFiltrando = () => !!(q.filtro.busca || q.filtro.precisa || q.filtro.esfriando);
const qId = l => l.lead || l.cliente_id;
const qCartoes = () => q.dados ? q.dados.colunas.flatMap(c => c.cartoes) : [];
const qNo = id => document.querySelector(`.quadro [data-id="${CSS.escape(id)}"] .q-cartao`);
const noQuadro = () => !!document.querySelector('#conteudo .quadro, #conteudo .q-tab');
const qPedir = mais => chamar('crm_quadro', { quadro: q.quadro, busca: q.filtro.busca || '', precisa: !!q.filtro.precisa, esfriando: !!q.filtro.esfriando, ...(Object.keys(q.ate).length ? { ate: q.ate } : {}), ...mais }, mais && mais.sozinha ? { sozinha: true } : null);
// A resposta sem as colunas é a do servidor de antes. Sem internet, sessão vencida, chave desligada e erro interno não são: esses aparecem como erro.
const qServidorAntigo = r => r.ok ? !(r.dados && r.dados.colunas) : !r.sair && !r.desligada && /inválida|não existe mais/i.test(r.mensagem || '');
const qLer = d => ({ ...d, contagem: d.contagem || {}, colunas: COLS[q.quadro].map(([codigo]) => { const c = d.colunas.find(x => x.codigo === codigo) || {}; return { total: 0, valor: 0, mais: false, ...c, codigo, cartoes: (c.cartoes || []).map(l => ({ quadro: q.quadro, coluna: codigo, selos: [], ...l })) }; }) });
// Redesenha depois de uma ação: no quadro, só o que mudou, sem perder o lugar; nas outras telas, a tela.
const redesenhar = () => noQuadro() ? qAtualizar({ forca: true }) : rotear();

// ---------- o cartão e as colunas
const qParado = l => { const n = l.parado_dias; return n == null ? '' : n ? [el('span', { class: 'largo', text: 'parado ' }), 'há ' + pl(n, 'dia', 'dias')] : l.coluna === 'chegou' ? 'chegou hoje' : l.quadro === 'leads' ? 'falou hoje' : ''; };
function qCartao(l) {
  const id = qId(l), selos = l.selos.map(qSelo).slice(0, l.precisa_jean ? 1 : 2);
  const li = el('li', { 'data-id': id }, el('article', { class: 'q-cartao' + (q.aberta === id ? ' aberto' : '') },
    el('button', { type: 'button', class: 'q-abre', onclick: () => { if (!q.soltou) qAbrir(id); } },
      el('span', { class: 'c1', text: l.clinica || crmPessoa({ ...l, nome: l.pessoa }) }), qQuem(l) ? el('span', { class: 'c2', text: qQuem(l) }) : null,
      qTemPasso(l) ? el('span', { class: 'c3' }, icone('relogio', 'p'), el('span', { text: qPasso(l) })) : null,
      l.precisa_jean || selos.length ? el('span', { class: 'etqs' }, l.precisa_jean ? etq('Precisa de você', 'atencao') : null, selos.map(([t, tom]) => etq(t, tom))) : null,
      el('span', { class: 'c4' }, el('span', { class: 'v num' }, qPorMes(l.valor) || [qReal(l.valor), el('span', { class: 'largo', text: ' por mês' })]), el('span', { class: l.esfriando ? 'frio' : '' }, qParado(l)))),
    el('button', { type: 'button', class: 'q-menu', 'aria-label': (l.quadro === 'leads' ? 'Mover ' : 'Ações de ') + (l.clinica || qQuem(l)), onclick: () => qMenu(l) }, icone('mais'))));
  if (l.quadro === 'leads') qLigarArrasto(li.firstChild, l);
  return li;
}
const qLista = c => el('ul', { class: 'q-lista', 'aria-label': qNomeCol(q.quadro, c.codigo) }, c.cartoes.map(qCartao),
  c.mais ? el('li', {}, btn('Ver mais ' + Math.max(1, Math.min(20, c.total - c.cartoes.length)), e => { e.currentTarget.disabled = true; q.ate[c.codigo] = c.cartoes.length + 20; qAtualizar({ forca: true }); }, 'sec plena')) : null,
  c.total ? null : el('li', { class: 'q-vazia', text: qFiltrando() ? 'Ninguém com esse filtro.' : Q_VAZIA[c.codigo] || 'Ninguém aqui agora.' }));
const qCabCol = c => [el('h2', { class: 'nome-col', text: qNomeCol(q.quadro, c.codigo) }), el('span', { class: 'n-col num', text: fmtNum(c.total) }),
  el('span', { class: 'soma-col num', text: !c.total ? 'ninguém agora' : Number(c.valor) ? qReal(c.valor) + ' por mês' + (c.codigo === 'teste' ? ', se ficarem' : '') : 'sem valor por mês' })];

// ---------- a tela
const qModo = (modo, quadro) => el('div', { class: 'q-modo', role: 'group', 'aria-label': 'Jeito de ver' }, [['quadro', 'Quadro', quadro], ['lista', 'Lista', quadro + '/lista']].map(([k, nome, rota]) =>
  el('button', { type: 'button', 'aria-pressed': String(modo === k), 'aria-label': nome, onclick: () => ir(rota) }, icone(k, 'p'), el('span', { class: 'rot', text: nome }))));
function qCab() {
  const N = QUADROS[q.quadro], n = q.dados.contagem;
  const busca = el('input', { class: 'entrada', type: 'search', placeholder: 'Buscar', 'aria-label': 'Buscar clínica, pessoa ou telefone', autocomplete: 'off', enterkeyhint: 'search', value: q.filtro.busca || null });
  let t; const mudou = () => { clearTimeout(t); const v = busca.value.trim(); if (v !== (q.filtro.busca || '')) { q.filtro.busca = v; qAtualizar({ forca: true }); } };
  busca.addEventListener('input', () => { clearTimeout(t); t = setTimeout(mudou, 300); }); busca.addEventListener('change', mudou);
  const chip = (k, nome) => el('button', { type: 'button', 'data-chip': k, 'aria-pressed': String(!!q.filtro[k]), hidden: !n[k] && !q.filtro[k], onclick: e => { q.filtro[k] = !q.filtro[k]; e.currentTarget.setAttribute('aria-pressed', String(q.filtro[k])); qAtualizar({ forca: true }); } }, nome, el('span', { class: 'n num', text: fmtNum(n[k]) }));
  const chips = el('div', { class: 'q-chips' }, chip('precisa', 'Precisa de você'), q.quadro === 'leads' ? chip('esfriando', 'Esfriando') : null,
    el('button', { type: 'button', 'data-chip': 'fora', onclick: () => ir(q.quadro + '/' + N.rota) }, N.fora, el('span', { class: 'n num', text: fmtNum(n.fora) })));
  return el('div', { class: 'q-cab' }, el('div', { class: 'q-ferr' }, el('div', { class: 'q-tit' }, el('h1', { class: 'titulo-q', text: N.titulo }), el('span', { class: 'mudo num', id: 'q-resumo' })),
    el('div', { class: 'q-busca' }, icone('busca', 'p'), busca), qCelular() ? null : chips, qModo(q.modo, q.quadro)), qCelular() ? chips : null, el('p', { class: 'sr', id: 'q-dizer', role: 'status' }));
}
function qResumo() {
  const d = q.dados, n = d.contagem, r = $('q-resumo'), v = q.quadro === 'leads' ? d.valor : d.valor_hoje;
  if (r) r.textContent = pl(n.abertos, 'clínica', 'clínicas') + ' · ' + crmReal(v) + ' por mês' + (q.quadro === 'leads' ? '' : ' hoje');
  document.querySelectorAll('#conteudo [data-chip]').forEach(b => { const k = b.dataset.chip; b.querySelector('.n').textContent = fmtNum(n[k]); if (k !== 'fora') b.hidden = !n[k] && !q.filtro[k]; });
  if (est.contadores[q.quadro] !== (Number(n.precisa) || 0)) { est.contadores[q.quadro] = Number(n.precisa) || 0; montarNav(); }
}
const qAbas = () => el('div', { class: 'q-abas n' + q.dados.colunas.length, role: 'tablist', 'aria-label': 'Etapas' }, q.dados.colunas.map(c => el('button', { type: 'button', role: 'tab', 'data-col': c.codigo, 'aria-selected': String(q.col[q.quadro] === c.codigo), onclick: () => qIrCol(c.codigo) },
  el('span', { class: 'n num', text: fmtNum(c.total) }), COLS[q.quadro].find(x => x[0] === c.codigo)[2] || qNomeCol(q.quadro, c.codigo))));
function qIrCol(codigo, seco) { const s = document.querySelector(`.q-col[data-col="${codigo}"]`), quad = document.querySelector('.quadro'); if (s) quad.scrollTo({ left: s.offsetLeft - quad.offsetLeft, behavior: seco || qSemMov() ? 'auto' : 'smooth' }); qMarcarAba(codigo); }
function qMarcarAba(codigo) { q.col[q.quadro] = codigo; document.querySelectorAll('.q-abas button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.col === codigo))); }
// Lista de Leads: até 200 por etapa de uma vez (a de Clientes é a de sempre, no 05_clientes.js).
const qTudo = n => Object.fromEntries(COLS[q.quadro].map(([k]) => [k, n]));
// Uma resposta por vez: devolve false só quando o servidor ainda é o de antes.
async function telaQuadro(c, quadro, op = {}) {
  if (q.quadro !== quadro || op.filtro) { q.filtro = op.filtro || {}; q.ate = {}; }
  const modo = op.modo || 'quadro'; if (modo !== q.modo) q.ate = {};
  q.quadro = quadro; q.modo = modo; if (op.col) q.col[quadro] = op.col;
  if (modo === 'lista' && !Object.keys(q.ate).length) q.ate = qTudo(200);
  const N = QUADROS[quadro], minha = ++q.vez; topo(N.titulo, [['Operação'], [N.titulo]]);
  const r = await qPedir(); if (minha !== q.vez) return true;
  if (qServidorAntigo(r)) return false;
  if (falhou(c, r, N.titulo)) return true;
  if (!est.recolhida && !q.abriu && matchMedia('(min-width: 1024px) and (max-width: 1279px)').matches) { q.recolhi = true; est.recolhida = true; $('app').classList.add('recolhida'); montarNav(); }   // no iPad deitado, as colunas ganham a largura do menu
  q.dados = qLer(r.dados); q.espera = 15000; q.pendente = false; est.rotaLeads = 'leads'; qDesenhar(c);
  if (op.col && !qCelular()) qIrCol(op.col, true);
  if (op.ficha) qAbrir(op.ficha);
  qVigiar(); return true;
}
function qDesenhar(c) {
  c.classList.add('tela-quadro');
  if (q.modo === 'lista') { trocar(c, qCab(), qTabela()); qResumo(); return; }
  const quad = el('div', { class: 'quadro', role: 'region', 'aria-label': 'Quadro de ' + QUADROS[q.quadro].titulo }, q.dados.colunas.map(x => el('section', { class: 'q-col', 'data-col': x.codigo, 'aria-label': qNomeCol(q.quadro, x.codigo) }, el('div', { class: 'cab-col' }, qCabCol(x)), qLista(x))));
  trocar(c, qCab(), qAbas(), quad); qResumo();
  if (!qCelular()) return;
  qIrCol(q.col[q.quadro], true); let t;
  quad.addEventListener('scroll', () => { if (q.arrasta) return; clearTimeout(t); t = setTimeout(() => { const x = q.dados.colunas[Math.round(quad.scrollLeft / quad.clientWidth)]; if (x && quad.isConnected) qMarcarAba(x.codigo); }, 60); }, { passive: true });
}
function qTabela() {
  const ls = qCartoes(), mais = q.dados.colunas.some(c => c.mais);
  return el('div', { class: 'q-tab' }, el('div', { class: 'q-lin topo-l', 'aria-hidden': 'true' }, ['Clínica', 'Etapa', 'Próximo passo', 'Parado', 'Por mês'].map((t, i) => el('span', { class: i > 2 ? 'dir' : '', text: t }))),
    ls.map(l => el('button', { type: 'button', class: 'q-lin', 'data-id': qId(l), onclick: () => qAbrir(qId(l)) },
      el('span', {}, el('span', { class: 'c1', text: l.clinica || qQuem(l) }), l.clinica && qQuem(l) ? el('span', { class: 'mudo', text: ' · ' + qQuem(l) }) : null), el('span', { class: 'so-l', text: qNomeCol(q.quadro, l.coluna) }), el('span', { class: 'so-c dir', text: qPorMes(l.valor) || qReal(l.valor) }),
      el('span', { text: qTemPasso(l) ? qPasso(l) : '' }), el('span', { class: 'so-c dir', text: qNomeCol(q.quadro, l.coluna) }), el('span', { class: 'so-l dir', text: l.parado_dias == null ? '' : l.parado_dias ? pl(l.parado_dias, 'dia', 'dias') : 'hoje' }), el('span', { class: 'so-l dir num', text: qPorMes(l.valor) || qReal(l.valor) }))),
    mais ? el('div', { class: 'q-pe' }, btn('Ver mais', () => { q.ate = qTudo(Math.max(...Object.values(q.ate)) + 200); qAtualizar({ forca: true }); }, 'sec')) : null, ls.length ? null : el('p', { class: 'q-vazia', text: qFiltrando() ? 'Ninguém com esse filtro.' : 'Ninguém aqui agora.' }));
}
// Perdidos e Saíram: fora do quadro, com o motivo. "Ver mais" de 20 em 20, como as colunas.
async function telaFora(c, quadro) {
  const N = QUADROS[quadro], pedir = (motivo, desde) => chamar('crm_quadro', { quadro, coluna: N.codigo, ...(motivo ? { motivo } : {}), ...(desde ? { desde } : {}) });
  topo(N.fora, [[N.titulo, quadro], [N.fora]], quadro);
  const minha = ++q.vez, r = await pedir(); if (minha !== q.vez) return true; if (qServidorAntigo(r)) return false; if (falhou(c, r, N.fora)) return true;
  c.classList.add('tela-quadro'); est.rotaLeads = 'leads/perdidos'; q.dados = null; q.quadro = quadro;
  const motivos = (r.dados.motivos || []).filter(x => Number(x.n)), total = Number((r.dados.contagem || {}).fora) || 0, cx = el('div'); let mot = '', vez = 0;
  const linha = l => { const abre = () => l.lead && quadro === 'leads' ? qAbrir(l.lead) : irCliente(l.cliente_id);
    return el('div', { class: 'q-lin-f' }, el('div', {}, el('button', { type: 'button', class: 'q-pessoa', onclick: abre }, el('b', { text: l.clinica || qQuem(l) || crmPessoa(l) }), el('span', { class: 'mudo', text: [qMotivo(l.motivo_codigo), qDia(l.fora_em), ...(l.selos || []).map(s => qSelo(s)[0])].filter(Boolean).join(' · ') }))),
      quadro === 'leads' ? btn('Reabrir', () => crmReabrir(l), 'sec') : null); };
  const pinta = d => {
    const col = (d.colunas || [])[0] || { cartoes: [] }, itens = el('div', {}, col.cartoes.map(linha)); let n = col.cartoes.length;
    const mais = btn('Ver mais', async () => { mais.disabled = true; const x = await pedir(mot, n); mais.disabled = false; const k = x.ok && x.dados.colunas[0]; if (!k) return rapida(x.mensagem || 'Não consegui carregar mais.'); itens.append(...k.cartoes.map(linha)); n += k.cartoes.length; mais.hidden = !k.mais || !k.cartoes.length; }, 'sec');
    mais.hidden = !col.mais;
    trocar(cx, el('div', { class: 'filtros', role: 'toolbar', 'aria-label': 'Filtrar pelo motivo' }, [['', 'Todos', total], ...motivos.map(m => [m.codigo, qMotivo(m.codigo), m.n])].map(([k, nome, x]) => el('button', { type: 'button', 'aria-pressed': String(mot === k), onclick: () => filtrar(k) }, nome, el('span', { class: 'n', text: fmtNum(x) })))),
      n ? itens : el('p', { class: 'q-vazia', text: mot === 'parou' ? 'Não guardamos nenhum dado de quem pediu para não chamar.' : 'Ninguém aqui.' }), el('div', { class: 'q-pe' }, mais));
  };
  const filtrar = async k => { mot = k; const minha = ++vez, x = await pedir(k); if (minha !== vez) return; if (x.ok) pinta(x.dados); else rapida(x.mensagem || 'Não consegui filtrar.'); };
  pinta(r.dados); trocar(c, el('div', { class: 'q-cab' }, el('h1', { class: 'titulo-q', text: N.fora })), el('div', { class: 'q-fora' }, cx)); return true;
}
// Ao sair da tela (o rotear chama): a ficha fecha, a consulta para e o menu volta ao que era.
function sairDoQuadro(outro) {   // outro: vai para o outro quadro, e o menu continua recolhido
  clearTimeout(q.relogio); q.vez++; $('conteudo').classList.remove('tela-quadro'); qFechar();
  if (q.recolhi && !outro) { q.recolhi = false; est.recolhida = false; $('app').classList.remove('recolhida'); montarNav(); }
}

// Os endereços de Leads: os de hoje e os de antes (e-mails, avisos e o que ficou salvo) abrem o lugar certo. #leads/LEAD-… abre o
// quadro com a ficha dela. Com o servidor de antes, vale a telaCrm (08_leads_crm.js), com os endereços dela.
async function abrirLeads(c, [visao, etapa]) {
  if (visao === 'encerrados' || visao === 'contratou') { location.replace(visao === 'contratou' ? '#clientes' : '#leads/perdidos'); return; }
  if (visao === 'teste' || (visao === 'funil' && etapa === 'teste')) { const r = await chamar('crm_marca'); if (r.ok) { q.col.clientes = 'teste'; location.replace('#clientes'); return; } return telaCrm(c, [visao, etapa]); }
  const col = { procurado: 'contatado', chegou: 'chegou', conversa: 'conversa', fechando: 'proposta' }[visao === 'conversa' ? visao : etapa];
  const novo = visao === 'perdidos' ? await telaFora(c, 'leads')
    : await telaQuadro(c, 'leads', visao === 'lista' ? { modo: 'lista' } : visao === 'precisa' ? { filtro: { precisa: true } } : !visao || visao === 'funil' || visao === 'conversa' ? { col } : { ficha: visao });
  if (!novo) return telaCrm(c, ['lista', 'precisa'].includes(visao) ? [] : [visao, etapa]);
}

// ---------- atualizar sem perder o lugar (a mudança da Maria, a do Jean e o filtro passam por aqui)
const qOcupado = () => !!q.arrasta || q.gravando > 0 || $('camada').childElementCount > 0;
async function qAtualizar({ forca, ids } = {}) {
  if (!noQuadro()) return true;
  if (!forca && qOcupado()) { q.pendente = true; return true; }   // o dedo arrasta ou uma janela está aberta: espera
  const minha = ++q.vez, r = await qPedir(forca ? {} : { sozinha: true }); if (minha !== q.vez || !noQuadro()) return true;
  if (!r.ok || !r.dados || !r.dados.colunas) { if (forca && !r.sair) rapida(r.mensagem || 'Não consegui atualizar. Tente de novo.'); return false; }
  if (qOcupado() && !(forca && !q.arrasta)) { q.pendente = true; return true; }
  q.pendente = false; qAplicar(qLer(r.dados), ids, !forca); return true;
}
function qAplicar(novos, ids, sozinha) {
  const antes = new Map(qCartoes().map(l => [qId(l), l])), mudou = ids || (sozinha ? novos.colunas.flatMap(c => c.cartoes).filter(l => JSON.stringify(antes.get(qId(l))) !== JSON.stringify(l)).map(qId) : []);
  const foco = document.activeElement, dono = foco && foco.closest('#conteudo [data-id]'), focado = dono && dono.dataset.id, menu = foco && foco.classList.contains('q-menu');
  q.dados = novos; qResumo();
  if (q.modo === 'lista') { const v = document.querySelector('.q-tab'), y = v.scrollTop, n = qTabela(); v.replaceWith(n); n.scrollTop = y; }
  else {
    const de = new Map(mudou.map(id => { const n = qNo(id); return [id, n && { r: n.getBoundingClientRect(), col: n.closest('.q-col').dataset.col }]; }));
    for (const x of novos.colunas) {
      const s = document.querySelector(`.q-col[data-col="${x.codigo}"]`), ul = s.querySelector('.q-lista'), topoUl = ul.getBoundingClientRect().top, y = ul.scrollTop;
      // a âncora: o primeiro cartão à vista continua no mesmo lugar da tela
      const anc = y > 0 ? [...ul.children].find(li => li.dataset.id && !mudou.includes(li.dataset.id) && li.getBoundingClientRect().bottom > topoUl) : null, dy = anc ? anc.getBoundingClientRect().top - topoUl : 0;
      const n = qLista(x); ul.replaceWith(n); n.scrollTop = y; trocar(s.querySelector('.cab-col'), qCabCol(x));
      const mesmo = anc && n.querySelector(`[data-id="${CSS.escape(anc.dataset.id)}"]`); if (mesmo) n.scrollTop += mesmo.getBoundingClientRect().top - topoUl - dy;
    }
    document.querySelector('.q-abas').replaceWith(qAbas());
    for (const id of mudou) qRealcar(id, de.get(id));
  }
  if (focado) { const n = document.querySelector(`#conteudo [data-id="${CSS.escape(focado)}"]`), alvo = n && (n.matches('.q-lin') ? n : n.querySelector(menu ? '.q-menu' : '.q-abre')); if (alvo) alvo.focus({ preventScroll: true }); }
  if (sozinha) { const m = qCartoes().filter(l => mudou.includes(qId(l)) && (antes.has(qId(l)) ? antes.get(qId(l)).coluna !== l.coluna : l.coluna === 'chegou')), d = $('q-dizer'); if (m.length && d) d.textContent = m.length === 1 ? (m[0].clinica || qQuem(m[0])) + ' foi para ' + qNomeCol(q.quadro, m[0].coluna) + '.' : fmtNum(m.length) + ' cartões mudaram de etapa.'; }
  if (!q.aberta) return;
  const l = qCartoes().find(x => qId(x) === q.aberta);
  if (!l) {   // o cartão está além dos que a coluna mostra, ou saiu do quadro
    if (!sozinha) qAbrir(q.aberta, true);
    else if (antes.has(q.aberta) && !qFiltrando()) { if (!q.dados.colunas.some(c => c.mais)) qFechar(); else if (Date.now() - q.toque < 300000) qAbrir(q.aberta, true); }
    else if (!antes.has(q.aberta) && Date.now() - q.toque < 300000) qAbrir(q.aberta, true);
  } else if (!sozinha) qAbrir(q.aberta, true);
  else if (mudou.includes(q.aberta)) { if (Date.now() - q.toque < 300000) qAbrir(q.aberta, true); else qFicha(q.aberta, l, (q.det || {}).id === q.aberta ? q.det.dados : null, true); }   // buscar a ficha renova a sessão: só se houve um toque há pouco
}
function qRealcar(id, de) {
  const n = qNo(id); if (!n) return; const col = n.closest('.q-col').dataset.col;
  n.classList.add('mudou'); setTimeout(() => n.classList.remove('mudou'), 2000);
  if (!de || qSemMov() || de.col === col || de.r.left >= innerWidth || de.r.right <= 0) return;
  const ul = n.closest('.q-lista').getBoundingClientRect(), a = n.getBoundingClientRect(), aba = document.querySelector(`.q-abas [data-col="${col}"]`);
  const visivel = a.bottom > ul.top && a.top < ul.bottom && a.left < innerWidth && a.right > 0;
  const para = visivel ? a : qCelular() && aba ? aba.getBoundingClientRect() : { left: ul.left, top: Math.min(Math.max(a.top, ul.top), ul.bottom - 40) };
  const v = n.cloneNode(true); v.className = 'q-cartao q-voa'; v.setAttribute('aria-hidden', 'true'); Object.assign(v.style, { left: de.r.left + 'px', top: de.r.top + 'px', width: de.r.width + 'px' });
  document.body.append(v); if (visivel) n.classList.add('saindo');
  requestAnimationFrame(() => requestAnimationFrame(() => { v.style.transform = `translate(${para.left - de.r.left}px, ${para.top - de.r.top}px)`; if (!visivel) v.style.opacity = '0'; }));
  setTimeout(() => { v.remove(); n.classList.remove('saindo'); }, 260);
}
// A consulta leve: só com a aba à vista, a cada 15 segundos, e na hora ao voltar. Só a marca vai e volta quando nada mudou.
// Falhou: espera o dobro, até 4 minutos, sem mensagem. Nem a marca nem o quadro pedido sozinho ("sozinha") renovam a sessão: a aba
// esquecida aberta sai no prazo de sempre.
function qVigiar() { clearTimeout(q.relogio); if (noQuadro() && !document.hidden && est.sessao) q.relogio = setTimeout(() => qPerguntar(), q.espera); }
async function qPerguntar(voltou) {   // voltou: a pessoa abriu a aba de novo
  clearTimeout(q.relogio); if (!noQuadro() || document.hidden || !est.sessao || q.perguntando) return;
  q.perguntando = true; let bem = false;
  try {
    const r = await chamar('crm_marca', {}, voltou ? null : { sozinha: true }), marca = r.ok ? (r.dados || r).marca : null; bem = marca != null;
    if (bem && q.dados && String(marca) !== String(q.dados.marca)) bem = await qAtualizar();
  } finally { q.perguntando = false; }
  q.espera = bem ? 15000 : Math.min(q.espera * 2, 240000); qVigiar();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(q.relogio); return; } q.toque = Date.now(); q.espera = 15000; qPerguntar(true); });
for (const t of ['pointerdown', 'keydown']) document.addEventListener(t, () => { q.toque = Date.now(); }, { passive: true });
// Esc fecha a ficha mesmo quando o botão tocado saiu da tela ("Resolvi", "Desfazer") e o foco se perdeu. A janela aberta e o arraste vêm antes.
document.addEventListener('keydown', e => { if (e.key === 'Escape' && q.aberta && q.fecharFicha && !q.arrasta && !$('camada').childElementCount && !(e.target.matches && e.target.matches('input, textarea, select')) && !(e.target.closest && e.target.closest('#assistente'))) q.fecharFicha(); });
new MutationObserver(() => { if (q.pendente && !qOcupado()) qAtualizar(); }).observe($('camada'), { childList: true });
// O iPad girou (ou a janela mudou de faixa): o mesmo quadro na forma nova, sem buscar de novo.
matchMedia('(max-width: 767px)').addEventListener('change', () => { if (noQuadro() && q.dados) { const f = q.aberta; qFechar(); qDesenhar($('conteudo')); if (f) qAbrir(f, true); } });

// ---------- mover: arrastar (o mouse na hora; o dedo depois de segurar) ou "Mover"
const qOrdem = l => [l.precisa_jean ? 0 : l.esfriando ? 1 : 2, l.acao_em || '9999', qId(l)].join(' ');
async function qMover(l, coluna) {
  if (coluna === l.coluna) return;
  const nome = l.clinica || qQuem(l);
  if (coluna === 'conta') return rapida('Este passo é da clínica: ela mesma cria a conta.');   // a conta é um fato: ninguém entra nem sai dela à mão
  if (l.coluna === 'conta') return rapida(nome + ' já criou a conta. Quando conectar o WhatsApp, vai para Clientes.');
  // uma de cada vez: a segunda ação no mesmo cartão espera a primeira terminar e usa a versão nova
  const anterior = q.fila; let soltar; q.fila = new Promise(f => { soltar = f; }); await anterior;
  try {
    const id = qId(l); l = qCartoes().find(x => qId(x) === id) || l; const de = l.coluna; if (coluna === de) return;
    // o cartão anda na hora; se o servidor recusar ou a internet cair, volta ao lugar de antes
    const antes = noQuadro() ? q.dados : null, col = c => q.dados && q.dados.colunas.find(x => x.codigo === c); let andou = null, r;
    if (antes) { andou = { ...antes, colunas: antes.colunas.map(c => { const sai = c.codigo === de, entra = c.codigo === coluna, d = (entra ? 1 : 0) - (sai ? 1 : 0), cs = c.cartoes.filter(x => qId(x) !== id);
      return { ...c, total: c.total + d, valor: Number(c.valor || 0) + d * (Number(l.valor) || 0), cartoes: entra ? [...cs, { ...l, coluna, parado_dias: 0, esfriando: false }].sort((a, b) => qOrdem(a) < qOrdem(b) ? -1 : 1) : cs }; }) }; qAplicar(andou, [id]); }
    q.gravando++;
    try { r = await fazer('crm_mover', { ...crmChave(l), coluna }, crmOp({ depois: () => {}, erro: x => rapida(x.mensagem || 'Não consegui mover. Tente de novo.') })); } finally { q.gravando--; }
    while (q.arrasta) await new Promise(f => setTimeout(f, 50));   // outro cartão está no dedo: a tela só muda ao soltar
    if (!r && andou && q.dados === andou && noQuadro()) qAplicar(antes, [id]);
    // a coluna abre o bastante para o cartão não sumir atrás do "Ver mais"
    const abrir = (c, soma) => { const x = col(c); if (x && x.total + soma > 20) q.ate[c] = Math.max(q.ate[c] || 0, Math.min(500, x.total + soma)); };
    if (r) { abrir(coluna, 0); rapida(r.mensagem || nome + ' foi para ' + qNomeCol('leads', coluna) + '.', r.pode_desfazer && r.registro_id ? async () => { abrir(de, 1); await leadDesfazer(r)(); qMostrar(id); } : null); }
    await redesenhar(); if (r) qMostrar(id);
  } finally { soltar(); }
}
// Põe o cartão à vista. No celular, só dentro da coluna dele: a tela não pula de etapa.
function qMostrar(id) {
  const n = qNo(id); if (!n || q.arrasta) return; if (!qCelular()) return n.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const ul = n.closest('.q-lista'), a = n.getBoundingClientRect(), u = ul.getBoundingClientRect(); if (a.top < u.top) ul.scrollTop += a.top - u.top; else if (a.bottom > u.bottom) ul.scrollTop += a.bottom - u.bottom;
}
async function qPedirMover(l) {
  if (l.coluna === 'conta') return qMover(l, 'proposta');
  const v = await pedirAcao('crm_mover', crmChave(l), { nivel: 1, titulo: 'Mover', texto: l.clinica || qQuem(l), botao: 'Mover',
    campos: [{ k: 'coluna', rot: 'Etapa', radio: COLS.leads.filter(c => c[0] !== 'conta'), valor: l.coluna, ajuda: 'Criar a conta e pagar são passos da clínica: o cartão anda sozinho.' }] });
  if (v) return qMover(l, v.coluna);
}
async function qMenu(l) {
  if (l.quadro === 'leads') return qPedirMover(l);
  const r = await chamar('cliente', { cliente_id: l.cliente_id }); if (r.ok && r.cliente) menuAcoes(r.cliente); else if (!r.sair) rapida(r.mensagem || 'Não consegui abrir. Tente de novo.');
}
function qLigarArrasto(no, l) {
  no.addEventListener('contextmenu', e => { if (e.pointerType !== 'mouse') e.preventDefault(); });
  no.addEventListener('dragstart', e => e.preventDefault());
  no.addEventListener('touchmove', e => { if (q.arrasta) e.preventDefault(); }, { passive: false });   // depois de segurar, o dedo arrasta em vez de rolar (o Safari só aceita se já estava aqui antes do toque)
  no.addEventListener('pointerdown', e => {
    if (e.button || !e.isPrimary || e.target.closest('.q-menu')) return;
    const x0 = e.clientX, y0 = e.clientY, mouse = e.pointerType === 'mouse'; let ativo = false, fantasma, alvo, solta, raf, px = x0, py = y0, segura;
    const r0 = no.getBoundingClientRect(), r = qCelular() ? { left: Math.min(x0 - 24, innerWidth - 260), top: y0 + 14, width: 236 } : r0;   // no celular, o cartão vai abaixo do dedo, para as abas ficarem à vista
    const comecar = () => {
      if (!no.isConnected) return fim(); ativo = true; q.arrasta = qId(l); document.body.classList.add('arrastando'); no.classList.add('origem'); if (navigator.vibrate) navigator.vibrate(10);
      fantasma = no.cloneNode(true); fantasma.className = 'q-cartao q-voa dedo'; fantasma.setAttribute('aria-hidden', 'true'); Object.assign(fantasma.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px' });
      solta = el('div', { class: 'q-solta', 'data-col': 'perdido' }, icone('fechar', 'p'), 'Soltar aqui: perdido'); document.body.append(solta, fantasma); rolar(); seguir(); };
    const seguir = () => { fantasma.style.transform = `translate(${px - x0}px, ${py - y0}px)`; const n = document.elementFromPoint(px, py), a = n && n.closest('[data-col]'); if (a === alvo) return;
      if (alvo) alvo.classList.remove('alvo'); alvo = a; if (alvo) alvo.classList.add('alvo'); const c = alvo && alvo.dataset.col; fantasma.classList.toggle('nao', !!c && c !== l.coluna && c !== 'perdido' && (c === 'conta' || l.coluna === 'conta')); };
    // perto da borda, o quadro anda para o lado e a coluna para cima e para baixo
    const rolar = () => { const quad = document.querySelector('.quadro'); if (!quad) return fim(); const b = quad.getBoundingClientRect(); if (!qCelular()) { if (px > b.right - 48) quad.scrollLeft += 10; else if (px < b.left + 48) quad.scrollLeft -= 10; }
      const ul = alvo && alvo.querySelector('.q-lista'); if (ul) { const u = ul.getBoundingClientRect(); if (py > u.bottom - 40) ul.scrollTop += 8; else if (py < u.top + 24) ul.scrollTop -= 8; } raf = requestAnimationFrame(rolar); };
    const move = ev => { if (ev.pointerId !== e.pointerId) return; px = ev.clientX; py = ev.clientY; if (ativo) return seguir(); const d = Math.hypot(px - x0, py - y0); if (mouse && d > 6) comecar(); else if (!mouse && d > 10) fim(); };
    const solto = ev => { if (ev.pointerId !== e.pointerId) return; const foi = ativo && alvo ? alvo.dataset.col : null; fim(); if (foi === 'perdido') crmPerder(l); else if (foi) qMover(l, foi); };
    const esc = ev => { if (ev.key === 'Escape') fim(); };
    const escutas = [['pointermove', move], ['pointerup', solto], ['pointercancel', fim], ['keydown', esc]];
    function fim() {
      clearTimeout(segura); cancelAnimationFrame(raf); for (const [t, f] of escutas) document.removeEventListener(t, f);
      if (!ativo) return; ativo = false; q.soltou = true; setTimeout(() => { q.soltou = false; }, 50); q.arrasta = null; fantasma.remove(); solta.remove(); no.classList.remove('origem'); document.body.classList.remove('arrastando'); if (alvo) alvo.classList.remove('alvo'); if (q.pendente) qAtualizar();
    }
    if (!mouse) segura = setTimeout(comecar, 280);
    for (const [t, f] of escutas) document.addEventListener(t, f);
  });
}

// ---------- a ficha ao lado (por cima, no celular)
const qBloco = (titulo, extra, ...f) => el('section', { class: 'q-bloco' }, el('div', { class: 'cab-b' }, el('h3', { text: titulo }), extra || null), ...f);
const qMudarPasso = l => crmFim(fazer('crm_acao', { ...crmChave(l), dono: 'maria', nota: '' }, crmOp({ titulo: 'Próximo passo', texto: 'A Maria faz no dia marcado, no horário da clínica.', botao: 'Salvar',
  campos: [{ k: 'acao', rot: 'O que fazer', opcoes: ['retorno', 'mandar_link', 'ajudar_a_configurar', 'voltar_a_falar'].map(k => [k, crmNome(Q_ACAO[k] ? Q_ACAO : CRM_ACAO, k)]), valor: Q_ACAO[l.acao] ? l.acao : 'retorno' },
    { k: 'em', rot: 'Quando', tipo: 'date', min: hojeISO(), obrig: true, erro: 'Escolha o dia.', valor: crmDia(l.acao_em) >= hojeISO() ? crmDia(l.acao_em) : somaDias(hojeISO(), 1) }] })), 'Próximo passo salvo.');
const qResolvi = l => crmFim(fazer('crm_resolvi', crmChave(l), crmOp({})), 'A Maria segue daqui.');
function qFechar() {
  const f = document.querySelector('.q-ficha'); if (f) f.remove(); document.querySelectorAll('.q-cartao.aberto').forEach(n => n.classList.remove('aberto')); q.aberta = null;
  for (const n of $('app').children) n.inert = false;
}
// Primeiro o que o cartão já sabe; o resto entra quando o servidor responde. "mesma": a ficha já estava aberta e só muda por dentro.
async function qAbrir(id, mesma) {
  const l = qCartoes().find(x => qId(x) === id), guardado = q.det && q.det.id === id ? q.det.dados : null;
  if (l) qFicha(id, l, guardado, mesma);
  const minha = q.vezFicha = (q.vezFicha || 0) + 1, r = await chamar('crm_lead', l && !l.lead ? { cliente_id: l.cliente_id } : { lead: l ? l.lead : id }); if (minha !== q.vezFicha || ((l || mesma) && q.aberta !== id)) return;   // fechou, ou abriu outra, enquanto a resposta vinha; e a resposta velha nunca cobre a nova
  if (!r.ok || !r.dados) { if (r.sair) return; if (!l) return rapida(r.mensagem || 'Não consegui abrir este lead.'); const e = document.querySelector('.q-ficha .q-carrega'); if (e) trocar(e, el('p', { class: 'mudo', role: 'alert', text: r.mensagem || 'Não consegui carregar o resto.' }), btn('Tentar de novo', () => qAbrir(id, true), 'sec')); return; }
  const d = r.dados;
  if (!l && mesma && noQuadro() && d.quadro && d.quadro !== q.quadro) return qFechar();   // foi para o outro quadro
  if (!l && !mesma && d.cliente_id && (d.quadro || (d.relacao === 'cliente' ? 'clientes' : 'leads')) === 'clientes') { location.replace('#clientes/' + encodeURIComponent(d.cliente_id) + '/acompanhamento'); return; }
  if (!l && d.junto_de && qCartoes().some(x => qId(x) === d.junto_de)) return qAbrir(d.junto_de);   // a segunda pessoa está dentro da ficha da primeira
  const chave = l ? id : d.lead || id; q.det = { id: chave, dados: d };
  qFicha(chave, qCartoes().find(x => qId(x) === chave) || { pessoa: d.nome, coluna: d.etapa_codigo === 'perdido' ? 'perdido' : null, selos: [], quadro: 'leads', parado_dias: null, ...d }, d, mesma || !!l);
}
function qFicha(id, l, d, mesma) {
  const lead = l.quadro === 'leads', fora = l.coluna === 'perdido', velha = document.querySelector('.q-ficha'), y = mesma && velha ? velha.querySelector('.rolo').scrollTop : 0, tinhaFoco = !velha || !mesma || velha.contains(document.activeElement); 
  const x = { ...l, ...(d || {}), acao: l.acao, acao_em: l.acao_em, versao: Math.max(Number(l.versao) || 0, Number((d || {}).versao) || 0) || l.versao, nome: (d || {}).nome || l.pessoa };   // as ações usam a versão mais nova que a tela viu
  const nome = x.clinica || x.nome || leadTel(x.telefone) || 'Sem nome', p = x.plano && typeof x.plano === 'object' ? x.plano : {}, aFazer = !fora && (lead || x.relacao === 'lead');
  const fim = () => { qFechar(); if (/^#leads\/./.test(location.hash) && q.modo === 'quadro' && noQuadro()) history.replaceState(null, '', '#leads');   // o endereço de uma pessoa vira o do quadro
    const v = document.querySelector(`#conteudo [data-id="${CSS.escape(id)}"] .q-abre, #conteudo .q-lin[data-id="${CSS.escape(id)}"]`); if (v) v.focus({ preventScroll: true }); };
  if (!mesma || q.aberta !== id) qFechar(); else velha && velha.remove(); q.aberta = id; q.fecharFicha = fim;
  const n = qNo(id); if (n) n.classList.add('aberto');
  const pediu = d ? crmPediuCorpo(d) : null, valor = p.valor != null ? p.valor : l.valor, passo = lead ? !fora : l.acao || (l.coluna === 'ativo' && l.acao_em);
  const f = el('aside', { class: 'q-ficha' + (velha ? '' : ' entra'), role: 'dialog', 'aria-modal': qCelular() ? 'true' : null, 'aria-label': nome, tabindex: '-1' },
    el('div', { class: 'cab' }, el('div', { class: 'texto' }, el('h2', { text: nome }), el('p', { text: [x.clinica ? x.nome : null, fora ? 'Perdido' + (x.motivo_codigo ? ': ' + crmNome(CRM_MOTIVO, x.motivo_codigo).replace(/^./, s => s.toLowerCase()) : '') : l.coluna ? qNomeCol(l.quadro, l.coluna) : null].filter(Boolean).join(' · ') })),
      el('button', { class: 'btn-ic', type: 'button', 'aria-label': 'Fechar', onclick: fim }, icone('fechar'))),
    el('div', { class: 'acoes' }, d ? crmFalar(x, 'pri') : el('button', { class: 'btn pri', type: 'button', disabled: true, text: 'WhatsApp' }), fora ? btn('Reabrir', () => crmReabrir(x), 'sec') : lead ? (l.coluna === 'conta' ? null : btn('Mover', () => qPedirMover({ ...l, versao: x.versao }), 'sec')) : btn('Ações', () => qMenu(l), 'sec'),
      x.cliente_id ? btn('Ficha completa', () => irCliente(x.cliente_id, lead ? 'acompanhamento' : null), 'sec') : null),
    el('div', { class: 'rolo' },
      l.precisa_jean ? el('div', { class: 'q-bloco' }, el('div', { class: 'aviso atencao' }, icone('alerta'), el('div', { text: qPrecisa(l.precisa_jean, 1) }), btn('Resolvi', () => qResolvi(x), 'sec')))
        : passo ? qBloco(l.coluna === 'ativo' ? 'Pagamento' : 'Próximo passo', d && aFazer ? btn(l.acao ? 'Mudar' : 'Marcar', () => qMudarPasso(x), 'fant') : null, el('p', { class: 'forte', text: qPasso(l) }), l.acao_parada_por ? el('p', { class: 'mudo peq', text: crmNome(CRM_PARADA, l.acao_parada_por).replace(/^./, s => s.toUpperCase()) + '.' }) : null) : null,
      fora ? null : qBloco(lead ? 'Se fechar' : l.coluna === 'teste' ? 'Se ficar' : 'Plano', d && lead && !x.junto_de ? btn('Mudar', () => crmPlano(x), 'fant') : null, el('p', {}, el('span', { class: 'forte', text: valor == null ? 'Sem preço combinado' : qPorMes(valor) || qReal(valor) + ' por mês' }), p.nome ? el('span', { class: 'mudo', text: ' · ' + [p.nome, p.ciclo === 'anual' ? 'anual' : null].filter(Boolean).join(', ') }) : null)),
      d ? [qBloco('Quem é', null, dados([['Pessoa', x.nome || 'ainda sem nome'], x.telefone ? ['WhatsApp', leadTel(x.telefone)] : null, x.email ? ['E-mail', x.email] : null, x.especialidade ? ['Área', crmNome({}, x.especialidade)] : null, x.cidade ? ['Cidade', x.cidade] : null, x.origem ? ['Origem', crmNome(CRM_ORIGEM, x.origem)] : null,
          Number(x.tentativa) && l.coluna === 'contatado' ? ['Tentativas', Number(x.tentativas_max) ? x.tentativa + ' de ' + x.tentativas_max : String(x.tentativa)] : null, ...(x.junto || []).map(j => ['Também escreveu', j.nome || leadTel(j.telefone)]), x.apagar_em ? ['Dados saem em', fmtData(x.apagar_em)] : null])),
        pediu ? qBloco('O que pediu', null, pediu) : null,
        qBloco('O que aconteceu', x.lead ? btn('Escrever nota', () => crmNota(x), 'fant') : null, (d.atividades || []).length ? el('ul', { class: 'q-tempo' }, d.atividades.map(a => { const [t, sub] = crmFeito(a); return el('li', {}, el('span', {}, t, sub ? el('small', { text: sub }) : null), el('span', { class: 'q num', text: crmQuando(a.em) })); })) : el('p', { class: 'mudo', text: 'Nada registrado ainda.' })),
        lead && !fora ? el('div', { class: 'q-bloco' }, btn('Marcar como perdido', () => crmPerder(x), 'perigo-sec')) : null] : el('div', { class: 'q-bloco q-carrega' }, esqueleto())));
  $('app').append(f); f.querySelector('.rolo').scrollTop = y;
  if (qCelular()) for (const n of $('app').children) if (n !== f) n.inert = true;   // no celular a ficha cobre a tela: o foco fica nela
  if (tinhaFoco && !$('camada').childElementCount) f.focus({ preventScroll: true });
}
