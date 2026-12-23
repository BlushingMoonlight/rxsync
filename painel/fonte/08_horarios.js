// ---------------------------------------------------------------- Agenda › Ajustes da agenda (molde D): uma página por assunto
// Antes "Agenda › Horários" (rxsync-sistema DEC-197; caminhos-antigos): o servidor cita o caminho (workflows 12, 13 e 32, sql/092); o
// endereço continua #agenda/horarios, para os endereços já guardados abrirem.
const VOLTA_HOR = ['agenda/horarios', 'Ajustes da agenda'];
tela('agenda/horarios', {
  montar: () => [cabTela('Ajustes da agenda', { voltar: ['agenda', 'Agenda'], sub: 'Como a assistente marca as consultas: os dias e horários, as regras, os médicos, os feriados e como os pacientes pagam.' }),
    el('div', { id: 'horIndice' }),
    el('div', { class: 'bloco pilha' }, el('p', { class: 'mudo peq', text: 'Ficou alguma dúvida? A equipe da RXSync ajuda a deixar a agenda do jeito da clínica.' }),
      el('button', { class: 'btn sec plena', type: 'button', id: 'btnPedirAjudaAgendamento', text: 'Pedir ajuda para configurar', onclick: e => pedirAjuda(e.currentTarget) }),
      el('p', { class: 'mudo peq', id: 'msgPedirAjuda', 'aria-live': 'polite' }))],
  // Mostra na hora o que já tem e atualiza quando cada resposta chega; o erro volta para a rede de segurança do rotear().
  entrar: () => { horIndice(); return Promise.all([gradeCarregar().then(horIndice), intStatus().then(horIndice)]); }
});
const INT = { status: null };
function horIndice() {
  const box = $('horIndice'); if (!box) return;
  const dias = new Set(comoLista(GRADE.dados).map(g => g.dia)).size, med = MED.dados.filter(m => m.ativo).length;
  const st = INT.status || {};
  trocar(box, el('div', { class: 'lista bloco' },
    linhaLink('Horários de atendimento', MED.modo ? 'Cada médico tem os próprios horários' : (st.conectado && st.importar_horarios !== false && (st.horarios || []).length ? 'Vêm do ' + (st.plataforma_nome || 'Reservio') : GRADE.erro ? 'Não deu para carregar agora' : dias ? pl(dias, 'dia', 'dias') + ' com atendimento' : 'Nenhum dia com atendimento'), 'agenda/horarios/grade', 'relogio'),
    linhaLink('Regras da agenda', 'Consulta de ' + duracaoPadrao() + ' min' + (VAL.buffer_min && VAL.buffer_min !== '0' ? ', intervalo de ' + VAL.buffer_min + ' min' : ''), 'agenda/horarios/regras', 'ajustes'),
    linhaLink('Médicos e tipos', sem('medicos') ? 'Plano Gestão' : (ligado('func_medicos') ? 'Agenda por médico ligada' : 'Agenda por médico desligada') + (med ? ' · ' + pl(med, 'médico', 'médicos') : ''), 'agenda/horarios/medicos', 'medico'),
    linhaLink('Perguntas antes de agendar', sem('preconsulta') ? 'Plano Gestão' : preEstado(), 'agenda/horarios/perguntas', 'pergunta'),
    linhaLink('Feriados', feriadosLigados() ? 'Não atende em feriados' + (FER.cfg && FER.cfg.cidade ? ' · ' + FER.cfg.cidade + '/' + FER.cfg.uf : '') : 'Atende em feriados', 'agenda/horarios/feriados', 'agenda'),
    linhaLink('Receber dos pacientes', ligado('func_pagamento_link') ? 'Link de pagamento ligado' : 'Link de pagamento desligado', 'agenda/horarios/pagamento', 'dinheiro')),
    // AF-25 (DEC-277): as 4 linhas da integração num grupo com título, aqui mesmo (antes, uma tela a mais no meio).
    el('div', { class: 'bloco' }, el('h2', { text: 'Integração e planilhas' }), el('div', { class: 'lista' },
      linhaLink('Reservio', st.conectado ? (st.status === 'erro' || st.token_recusado ? 'Com problema' : (st.pendencias || []).length ? (st.pendencias.length + ' para fazer no Reservio') : 'Conectado') + (st.business_nome ? ' · ' + st.business_nome : '') : 'Não conectado', 'agenda/horarios/integracao/reservio', 'link'),
      linhaLink('Link de agendamento do seu sistema', ligado('link_agendamento_ativo') ? 'Ligado: a assistente manda o link em vez de marcar' : 'Desligado', 'agenda/horarios/integracao/link', 'link'),
      linhaLink('Importar a agenda de outro sistema', 'Planilha CSV ou arquivo .ics, em 4 passos', 'agenda/horarios/integracao/importar', 'importar'),
      linhaLink('Importações da agenda', 'Ver e desfazer em até 7 dias', 'agenda/horarios/integracao/importacoes', 'notas'))));
}
function pedirAjuda(b) {
  b.disabled = true;
  c24('salvar', { pedir_ajuda_agendamento: true }).then(r => { b.disabled = false; $('msgPedirAjuda').textContent = r.ok ? 'Pedido enviado! A equipe vai te procurar.' : (r.mensagem || 'Não consegui enviar.'); })
    .catch(() => { b.disabled = false; $('msgPedirAjuda').textContent = 'Erro ao enviar. Tente de novo.'; });
}

// ---------------------------------------------------------------- Horários de atendimento (E): a grade, um dia por linha, "Salvar" fixo embaixo
const DIAS_SEM = [[1, 'Segunda'], [2, 'Terça'], [3, 'Quarta'], [4, 'Quinta'], [5, 'Sexta'], [6, 'Sábado'], [0, 'Domingo']];
let gradeEdit = null;
function gradeCarregar() {
  return d24('agenda_grade_listar').then(rows => { GRADE.dados = comoLista(rows); GRADE.erro = false; if (AG.visao !== 'lista') calRender(); })
    .catch(() => { GRADE.erro = true; });
}
tela('agenda/horarios/grade', {
  montar: () => [cabTela('Horários de atendimento', { voltar: VOLTA_HOR, sub: 'A assistente só oferece horários dentro destas faixas. Dia sem faixa é dia sem atendimento. Para folgas e imprevistos, use "Bloquear horário" na Agenda.' }),
    el('div', { id: 'gradeAvisos' }), el('div', { id: 'gradeBox' }), el('button', { class: 'btn pri acao-fixa plena', type: 'button', id: 'gradeSalvar', text: 'Salvar horários', onclick: gradeSalvar })],
  entrar: gradeAbrir
});
function gradeAbrir() {
  gradeEdit = null; $('gradeSalvar').hidden = true; trocar($('gradeAvisos'));
  trocar($('gradeBox'), el('div', { class: 'cartao' }, esqueleto()));
  return Promise.all([gradeCarregar(), intStatus(), medCarregar()]).then(gradeDesenharTela);
}
function gradeDesenharTela() {
  // rxsync-sistema DEC-480: a tela não salva o que não leu. Sem a grade, nada de semana vazia nem de "Salvar horários".
  if (GRADE.erro && !gradeEdit) {
    $('gradeSalvar').hidden = true; trocar($('gradeAvisos'));
    trocar($('gradeBox'), el('div', { class: 'cartao' }, vazio('Não deu para carregar', 'Os horários não carregaram agora. O que estava salvo continua valendo.', btn('Tentar de novo', gradeAbrir, 'sec'))));
    return;
  }
  const st = INT.status || {}, vem = st.conectado && st.importar_horarios !== false && (st.horarios || []).length;
  const av = [];
  if (MED.modo) av.push(aviso('', 'Sua clínica usa agenda por médico: cada médico tem os próprios horários, em ', el('button', { class: 'link', type: 'button', 'data-ir': 'agenda/horarios/medicos', text: 'Médicos e tipos' }), '. Os horários gerais da clínica ficam guardados aqui.'));
  if (vem) av.push(aviso('', 'Estes horários vêm do ' + (st.plataforma_nome || 'Reservio') + ' e se atualizam sozinhos. Para mudar, altere lá ou desligue essa opção em Integração e planilhas.'));
  trocar($('gradeAvisos'), av);
  if (!gradeEdit) gradeEdit = (GRADE.dados || []).map(g => ({ dia: g.dia, inicio: g.inicio, fim: g.fim }));
  const travar = !!vem;
  trocar($('gradeBox'), el('div', { class: 'cartao bloco', 'aria-disabled': travar ? 'true' : null }, gradeEditor(gradeEdit, () => gradeDesenharTela(), travar)));
  $('gradeSalvar').hidden = travar;
}
function gradeEditor(lista, redesenhar, travar) {
  return DIAS_SEM.map(([d, nome]) => {
    const faixas = lista.map((g, i) => [g, i]).filter(([g]) => g.dia === d);
    return el('div', { class: 'dia-grade' }, el('div', { class: 'topo-dia' }, el('strong', { text: nome }),
      travar ? null : el('button', { class: 'btn fant', type: 'button', 'aria-label': 'Adicionar faixa de ' + nome, onclick: () => { lista.push({ dia: d, inicio: '09:00', fim: '12:00' }); redesenhar(); } }, icone('soma', 'p'), 'Faixa')),
      faixas.length ? faixas.map(([g, i]) => el('div', { class: 'faixa-hora' },
        el('input', { class: 'entrada', type: 'time', value: g.inicio, disabled: travar, 'aria-label': nome + ': começo', onchange: e => { g.inicio = e.target.value; } }), el('span', { class: 'mudo', text: 'até' }),
        el('input', { class: 'entrada', type: 'time', value: g.fim, disabled: travar, 'aria-label': nome + ': fim', onchange: e => { g.fim = e.target.value; } }),
        travar ? null : el('button', { class: 'btn-ic', type: 'button', 'aria-label': 'Remover esta faixa de ' + nome, onclick: () => { lista.splice(i, 1); redesenhar(); } }, icone('fechar'))))
        : el('p', { class: 'mudo peq', text: 'Sem atendimento' }));
  });
}
async function gradeSalvar() {
  if (!gradeEdit) return;
  // A semana inteira sem horário só com a confirmação (o servidor recusa sem ela, rxsync-sistema DEC-480).
  const vazia = !gradeEdit.length;
  if (vazia && !(await confirmar({ titulo: 'Salvar sem nenhum horário?', texto: MED.modo ? 'Os horários gerais da clínica ficam vazios. Os de cada médico não mudam.'
    : 'Nenhum dia tem horário de atendimento: a assistente para de oferecer horários aos pacientes.', botao: 'Salvar assim', perigo: true }))) return;
  const b = $('gradeSalvar'); b.disabled = true; b.textContent = 'Salvando…';
  d24('agenda_grade_salvar', vazia ? { grade: [], confirmar_vazia: true } : { grade: gradeEdit }).then(res => {
    b.disabled = false; b.textContent = 'Salvar horários';
    if (res && res.ok) { rapida('Horários salvos.'); gradeEdit = null; gradeCarregar().then(gradeDesenharTela); }
    else rapida((res && res.mensagem) || 'Confira os horários: o fim precisa ser depois do começo, e as faixas de um mesmo dia não podem se sobrepor.', { ms: 8000 });
  }).catch(() => { b.disabled = false; b.textContent = 'Salvar horários'; rapida('Não foi salvo: sem conexão. Tente de novo.'); });
}

// ---------------------------------------------------------------- Regras da agenda (E): duração, intervalo, antecedência, janela, fuso e agrupar pacientes
tela('agenda/horarios/regras', {
  montar: () => [cabTela('Regras da agenda', { voltar: VOLTA_HOR, sub: 'Como a assistente calcula os horários livres. Salvo ao sair de cada campo.' }),
    blocoCampos(['duracao_padrao_min', 'buffer_min', 'antecedencia_minima_h', 'janela_agendamento_dias', 'fuso_horario']),
    el('h2', { class: 'tit-bloco pilha', text: 'Agrupar pacientes' }), blocoCampos(['func_empilhamento'], { beneficio: 'A assistente oferece primeiro os horários colados às consultas já marcadas, para a agenda não ficar picada.' })]
});

// ---------------------------------------------------------------- Médicos e tipos (D + C): a chave "Agenda por médico" no topo e a lista
function medCarregar() {
  if (sem('medicos')) return Promise.resolve();
  return d24('agenda_medicos_listar').then(r => {
    MED.dados = (r && r.medicos) || []; MED.padrao = (r && r.funcoes_padrao) || MED.padrao;
    const antes = MED.modo; MED.modo = !!(r && r.modo_medicos); MED.reservio = !!(r && r.reservio_ativo);
    medAvisos(); medLista(); pagResumo(); if (MED.redesenhar) MED.redesenhar();   // a folha aberta mostra o que o servidor guardou
    if (AG.carregou) { agMostrar(); if (antes !== MED.modo) calCarregar(); }
  }).catch(() => { const l = $('medLista'); if (l) trocar(l, el('div', { class: 'cartao' }, vazio('Não deu para carregar', 'Os médicos não carregaram agora.', btn('Tentar de novo', medCarregar, 'sec')))); });
}
tela('agenda/horarios/medicos', {
  montar: () => sem('medicos') ? [cabTela('Médicos e tipos', { voltar: VOLTA_HOR }), blocoCampos(['func_medicos'], { beneficio: 'Cada médico com os próprios horários e tipos de consulta, e a assistente pergunta com qual médico o paciente quer consultar.' })]
    : [cabTela('Médicos e tipos', { voltar: VOLTA_HOR }), el('div', { id: 'medBox' }, blocoCampos(['func_medicos']),
      el('div', { class: 'pilha' }, aviso('ok', 'Sua clínica usa agenda por médico: cada médico tem os próprios horários, aqui embaixo. Os horários gerais da clínica ficam guardados. Para voltar a uma agenda só, desligue “Agenda por médico” no alto desta página.'),
        aviso('', 'A agenda por médico está desligada: a assistente usa os horários de atendimento da clínica. Para ela usar os médicos abaixo, ligue “Agenda por médico” no alto desta página.'),
        aviso('', 'A agenda por médico fica pausada enquanto a integração com o Reservio estiver ligada: os horários e os profissionais vêm do Reservio.')),
      el('h2', { class: 'tit-bloco pilha', text: 'Médicos' }), el('div', { id: 'medLista' }, el('div', { class: 'cartao' }, esqueleto())),
      el('div', { class: 'cartao pad bloco pilha' }, el('div', { class: 'campo form' }, el('label', { for: 'medNovoNome', text: 'Adicionar médico' }),
        el('input', { class: 'entrada', id: 'medNovoNome', type: 'text', maxlength: '80', placeholder: 'Nome do médico (ex.: Dra. Ana Souza)' })), btn('Adicionar', medAdicionar, 'sec plena', 'soma', { id: 'medNovoBtn' })))],
  entrar: (p, sec) => { const avs = sec.querySelectorAll('.pilha > .aviso'); if (avs.length === 3) { avs[0].id = 'medModoAviso'; avs[1].id = 'medDesligadoAviso'; avs[2].id = 'medPausaReservio'; } medAvisos(); medCarregar(); asaasCarregar(); }
});
AO_SALVAR.push(k => { if (k === 'func_medicos') medCarregar(); });
function medAvisos() {
  if (!$('medModoAviso')) return;
  const ativos = MED.dados.filter(m => m.ativo).length;
  $('medModoAviso').hidden = !MED.modo;
  $('medPausaReservio').hidden = !(MED.reservio && ativos);
  $('medDesligadoAviso').hidden = !(!MED.modo && !MED.reservio && ativos);   // médicos cadastrados com a chave desligada (DEC-103)
}
function medLista() {
  const box = $('medLista'); if (!box) return;
  if (!MED.dados.length) { trocar(box, el('div', { class: 'cartao' }, vazio('Nenhum médico cadastrado', 'Sem médicos, a agenda é uma só para a clínica.'))); return; }
  trocar(box, el('div', { class: 'lista' }, MED.dados.map(m => el('button', { class: 'linha', type: 'button', onclick: () => medAbrir(m) }, el('span', { class: 'ic' }, icone('medico')),
    el('span', { class: 'tx' }, el('span', { class: 't1', text: m.nome }), el('span', { class: 't2', text: (m.consultas_futuras ? pl(m.consultas_futuras, 'consulta marcada', 'consultas marcadas') : 'Sem consultas marcadas') + ' · ' + ((m.grade || []).length ? pl((m.grade || []).length, 'faixa', 'faixas') + ' de horário' : 'sem horários') + ' · ' + pl((m.tipos || []).filter(t => t.ativo).length, 'tipo', 'tipos') }),
      m.ativo && !(m.grade || []).length ? el('span', { class: 'etqs' }, etq('Sem horários: a assistente não marca com este médico', 'atencao', 'alerta')) : null),
    !m.ativo ? etq('Removido', '') : null, el('span', { class: 'seta' }, icone('seta'))))));
}
async function medAcao(acao, dados, ok) {
  try { const r = await d24(acao, dados); if (r && r.ok) { if (ok) ok(r); await medCarregar(); } else rapida(r && r.mensagem ? r.mensagem : r && r.erro === 'limite' ? 'Limite atingido.' : 'Não consegui salvar. Confira os dados e tente de novo.'); return r; }
  catch (e) { rapida('Não foi salvo: sem conexão. Tente de novo.'); return null; }
}
async function medAdicionar() {
  const i = $('medNovoNome'), n = i.value.trim(); if (!n) { rapida('Escreva o nome do médico.'); i.focus(); return; }
  if (!MED.dados.some(m => m.ativo) && !(await confirmar({ titulo: 'Passar a agenda para "por médico"?', texto: ['Com o primeiro médico, cada médico tem os próprios horários (' + n + ' começa com uma cópia dos horários da clínica) e a assistente pergunta com qual médico o paciente quer consultar.',
    MED.reservio ? 'Enquanto a integração com o Reservio estiver ligada, isso fica pausado.' : null, 'Os horários gerais da clínica ficam guardados.'], botao: 'Adicionar' }))) return;
  medAcao('agenda_medico_salvar', { nome: n }, () => { i.value = ''; rapida('Médico adicionado.'); });
}
// Um médico (C): as chaves, os tipos de consulta, os horários, renomear e remover (no fim).
function medAbrir(m0) {
  const id = m0.id; let f;
  const montar = () => {
    const m = MED.dados.find(x => x.id === id) || m0;
    const fun = k => Object.prototype.hasOwnProperty.call(m.funcoes || {}, k) ? m.funcoes[k] : MED.padrao[k];
    const chaveMed = (k, t, dica, ligadoTxt, desligadoTxt) => {
      const { sw } = chaveEl('med_' + k, t, { semId: true, valor: () => !!fun(k), aoMudar: lig => medAcao('agenda_medico_funcao', { medico_id: m.id, funcao: k, ligado: lig }, () => rapida(lig ? ligadoTxt : desligadoTxt, { desfazer: () => medAcao('agenda_medico_funcao', { medico_id: m.id, funcao: k, ligado: !lig }) })).then(r => !!(r && r.ok)) });
      return el('div', { class: 'chave-linha' }, el('div', { class: 'tx' }, el('div', { class: 't1', text: t }), el('p', { class: 'dica', text: dica })), sw);
    };
    if (!m.ativo) return [el('p', { class: 'mudo', text: 'Removido: não recebe consultas novas. As que já estavam marcadas continuam.' }), el('div', { class: 'pilha' }, btn('Reativar', () => medAcao('agenda_medico_ativo', { id: m.id, ativo: true }, () => { rapida('Reativado.'); f.fechar(); }), 'pri plena'))];
    const gradeLista = (m.grade || []).map(g => ({ dia: g.dia, inicio: g.inicio, fim: g.fim }));
    const gradeBox = el('div', { class: 'cartao' });
    const desenharGrade = () => trocar(gradeBox, gradeEditor(gradeLista, desenharGrade, false));
    desenharGrade();
    return [el('div', { class: 'item-cab' }, el('span', { class: 'av', text: iniciais(m.nome) }), el('div', { class: 'tx' }, el('h2', { text: m.nome }), el('p', { class: 'mudo', text: m.consultas_futuras ? pl(m.consultas_futuras, 'consulta marcada', 'consultas marcadas') + ' daqui para a frente' : 'Sem consultas marcadas' }))),
      el('div', { class: 'cartao campos bloco' }, chaveMed('agendamento', 'A assistente marca com este médico', 'Desligado, só a equipe marca.', 'A assistente marca para ' + m.nome + '.', 'A assistente não marca mais para ' + m.nome + '.'),
        chaveMed('paga_consultorio', 'Paciente paga no consultório', 'Ligado, a assistente não manda o link de pagamento das consultas com este médico.', 'A assistente não manda link de pagamento para ' + m.nome + '.', 'A assistente manda o link de pagamento para ' + m.nome + '.')),
      el('h2', { class: 'tit-bloco', text: 'Tipos de consulta' }),
      el('p', { class: 'dica bloco', text: 'A assistente confirma o tipo com o paciente e usa a duração dele para oferecer os horários. Os horários começam de ' + duracaoPadrao() + ' em ' + duracaoPadrao() + ' minutos (a duração padrão da clínica). Com tipos cadastrados, toda consulta deste médico precisa de um tipo.' }),
      (m.tipos || []).length ? el('div', { class: 'lista bloco' }, m.tipos.map(t => el('button', { class: 'linha', type: 'button', onclick: () => t.ativo ? tipoForm(m, t) : medAcao('agenda_tipo_ativo', { id: t.id, ativo: true }, () => rapida('Tipo reativado.')) },
        el('span', { class: 'tx' }, el('span', { class: 't1', text: t.nome + (t.ativo ? '' : ' (removido)') }), el('span', { class: 't2', text: [t.duracao_min + ' min', t.prazo_retorno_dias ? 'retorno em até ' + t.prazo_retorno_dias + ' dias' : null, t.link_pagamento ? 'link de pagamento próprio' : null,
          t.valor ? 'R$\u00a0' + Number(t.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : null].filter(Boolean).join(' · ') })), el('span', { class: 'valor', text: t.ativo ? 'Editar' : 'Reativar' }))))
        : el('p', { class: 'mudo bloco', text: 'Nenhum tipo cadastrado.' }),
      el('div', { class: 'bloco' }, btn('Tipo de consulta', () => tipoForm(m, null), 'sec', 'soma')),
      el('h2', { class: 'tit-bloco', text: 'Horários de ' + m.nome }), el('p', { class: 'dica bloco', text: 'Sem faixas, este médico fica sem atendimento: a assistente não marca consultas com ele.' }), gradeBox,
      el('div', { class: 'pilha' }, btn('Salvar horários de ' + m.nome, () => d24('agenda_grade_medico_salvar', { medico_id: m.id, grade: gradeLista }).then(r => {
        if (r && r.ok) { rapida('Horários salvos.'); medCarregar(); } else rapida((r && r.mensagem) || 'Confira os horários: o fim precisa ser depois do começo, e as faixas de um mesmo dia não podem se sobrepor.', { ms: 8000 });
      }).catch(() => rapida('Não foi salvo: sem conexão.')), 'pri plena')),
      el('div', { class: 'pilha' }, btn('Renomear', () => renomear(m), 'sec plena')),
      el('div', { class: 'perigo-zona' }, btn('Remover ' + m.nome, async () => {
        const ultimo = MED.dados.filter(x => x.ativo).length === 1;
        if (ultimo && !(await confirmar({ titulo: 'Remover o último médico?', texto: ['É o último médico ativo: a agenda volta a ser uma só, com os horários gerais da clínica (que estão guardados).', m.consultas_futuras ? (m.consultas_futuras === 1 ? 'A consulta marcada continua valendo.' : 'As ' + m.consultas_futuras + ' consultas marcadas continuam valendo.') : null], botao: 'Remover', perigo: true }))) return;
        medAcao('agenda_medico_ativo', { id: m.id, ativo: false }, r => { f.fechar(); rapida(r.consultas_futuras ? 'Removido. ' + pl(r.consultas_futuras, 'consulta futura continua', 'consultas futuras continuam') + ' valendo.' : 'Removido.', { desfazer: () => medAcao('agenda_medico_ativo', { id: m.id, ativo: true }) }); });
      }, 'perigo-sec plena'))];
  };
  const corpo = el('div', {}, montar());
  f = folha('Médico', corpo, { larga: true, aoFechar: () => { MED.redesenhar = null; } });
  MED.redesenhar = () => trocar(corpo, montar());
}
const iniciais = n => { const p = String(n || '').trim().split(/\s+/).filter(Boolean); return ((p[0] || '?').charAt(0) + (p.length > 1 ? p[p.length - 1].charAt(0) : '')).toUpperCase(); };
function renomear(m) {
  const i = el('input', { class: 'entrada', id: 'medNome', type: 'text', maxlength: '80', value: m.nome });
  const salvar = el('button', { class: 'btn pri', type: 'button', text: 'Salvar' });
  const f = folha('Renomear', el('div', { class: 'form' }, el('div', { class: 'campo' }, el('label', { for: 'medNome', text: 'Nome do médico' }), i)), { pe: [btn('Cancelar', () => f.fechar(), 'sec'), salvar] });
  salvar.addEventListener('click', () => { const n = i.value.trim(); if (!n) return; medAcao('agenda_medico_salvar', { id: m.id, nome: n }, () => { f.limpar(); f.fechar(); rapida('Nome salvo.'); if (MED.redesenhar) MED.redesenhar(); }); });
}
function tipoForm(m, t) {
  const campo = (rot, i) => el('div', { class: 'campo' }, el('label', { for: i.id, text: rot }), i);
  const nome = el('input', { class: 'entrada', id: 'tpNome', type: 'text', maxlength: '80', value: t ? t.nome : '' });
  const dur = el('input', { class: 'entrada', id: 'tpDur', type: 'number', min: '5', max: '480', inputmode: 'numeric', value: String(t ? t.duracao_min : duracaoPadrao()) });
  const pr = el('input', { class: 'entrada', id: 'tpRet', type: 'number', min: '1', max: '730', inputmode: 'numeric', value: t && t.prazo_retorno_dias ? String(t.prazo_retorno_dias) : '' });
  const lk = el('input', { class: 'entrada', id: 'tpLink', type: 'url', maxlength: '500', inputmode: 'url', placeholder: 'https://...', value: t && t.link_pagamento ? t.link_pagamento : '' });
  const vl = el('input', { class: 'entrada', id: 'tpValor', type: 'text', maxlength: '12', inputmode: 'decimal', placeholder: '350,00', value: t && t.valor ? String(t.valor).replace('.', ',') : '' });
  const erro = el('div', { 'aria-live': 'polite' });
  const salvar = el('button', { class: 'btn pri', type: 'button', text: 'Salvar' });
  const f = folha(t ? 'Editar tipo de consulta' : 'Novo tipo de consulta', el('div', { class: 'form' }, campo('Nome (ex.: Primeira consulta, Retorno)', nome), campo('Duração (minutos, de 5 a 480)', dur),
    campo('Prazo de retorno (dias; vazio se não tiver retorno)', pr), campo('Link de pagamento deste tipo (opcional; vazio = o link geral da clínica)', lk), asaasLigado() ? campo('Valor deste tipo, para o Asaas (opcional; vazio = o valor padrão da clínica)', vl) : null, erro,
    t ? el('div', { class: 'perigo-zona' }, btn('Remover este tipo', () => medAcao('agenda_tipo_ativo', { id: t.id, ativo: false }, () => { f.limpar(); f.fechar(); rapida('Tipo removido.', { desfazer: () => medAcao('agenda_tipo_ativo', { id: t.id, ativo: true }) }); if (MED.redesenhar) MED.redesenhar(); }), 'perigo-sec plena')) : null),
  { pe: [btn('Cancelar', () => f.fechar(), 'sec'), salvar] });
  salvar.addEventListener('click', () => {
    trocar(erro);
    const d = { nome: nome.value.trim(), duracao_min: parseInt(dur.value, 10), prazo_retorno_dias: pr.value.trim(), link_pagamento: lk.value.trim(), valor: vl.value.trim() };
    if (t) d.id = t.id; else d.medico_id = m.id;
    if (!d.nome || !(d.duracao_min >= 5 && d.duracao_min <= 480)) { trocar(erro, aviso('perigo', 'Confira o nome e a duração (de 5 a 480 minutos).')); return; }
    if (d.valor && !/^(R\$\s*)?\d{1,6}([.,]\d{1,2})?$/.test(d.valor)) { trocar(erro, aviso('perigo', 'O valor precisa ser um número, como 350 ou 350,00.')); return; }
    if (d.link_pagamento && !/^https:\/\/[^\s<>"']+\.[^\s<>"']+$/i.test(d.link_pagamento)) { trocar(erro, aviso('perigo', 'O link de pagamento precisa começar com https:// e ser um endereço completo.')); return; }
    medAcao('agenda_tipo_salvar', d, () => { f.limpar(); f.fechar(); rapida('Tipo de consulta salvo.'); if (MED.redesenhar) MED.redesenhar(); });
  });
}

// ---------------------------------------------------------------- Perguntas antes de agendar (E + C): a chave no topo e a lista
const PRE = { perguntas: [], ligado: false, limite_por_tipo: 10, limite_texto: 300 };
tela('agenda/horarios/perguntas', {
  montar: () => [cabTela('Perguntas antes de agendar', { voltar: VOLTA_HOR, sub: 'Perguntas que a assistente faz ao paciente antes de marcar a consulta. As gerais valem para toda consulta; ' + (rsvOn() ? 'as de um serviço do Reservio, só para aquele serviço' : 'as de um tipo, só para aquele tipo') + '. Até 10 perguntas ativas por grupo, com até 300 caracteres. As respostas (até 500 caracteres) aparecem na consulta e são apagadas 90 dias depois dela.' }),
    blocoCampos(['func_preconsulta', 'func_preconsulta_reservio'], { beneficio: 'Antes de marcar, a assistente faz as perguntas que a clínica cadastrar, e as respostas aparecem na consulta.' }),
    sem('preconsulta') ? null : [el('div', { id: 'preBox' }, el('div', { id: 'preLista' })), el('div', { class: 'pilha' }, btn('Pergunta', () => preForm(null), 'sec plena', 'soma', { id: 'preNovoBtn' }))]],
  entrar: () => { preRsv(); if (!sem('preconsulta')) { medCarregar(); preCarregar(); if (ligado('func_reservio')) intStatus().then(preRsv); } }
});
AO_SALVAR.push(k => { if (k === 'func_preconsulta' && !sem('preconsulta')) preCarregar(); if (/^func_preconsulta/.test(k)) preRsv(); });
// Com o Reservio (rxsync-sistema DEC-381): a chave "Também com o Reservio" só com ele conectado; as perguntas gerais ou de um serviço que
// a assistente oferece. Sem o Reservio, tudo como antes.
const rsvOn = () => ligado('func_reservio') && !!(INT.status || {}).conectado;
const preEstado = () => !ligado('func_preconsulta') ? 'Desligada' : rsvOn() && !ligado('func_preconsulta_reservio') ? 'Pausada com o Reservio' : 'Ligada';
const rsvOferece = id => ((INT.status || {}).servicos_ia || []).some(x => x.id === id);
const rsvNome = id => { const n = (((INT.status || {}).servicos || []).find(x => x.id === id) || {}).nome; return 'Serviço do Reservio' + (n ? ': ' + n : '') + (rsvOn() && !rsvOferece(id) ? ' (não oferecido)' : ''); };
function preRsv() {
  const f = $('fld_func_preconsulta_reservio'); if (!f) return;
  f.hidden = !rsvOn();
  f.querySelector('.dica').textContent = ligado('func_preconsulta_reservio') ? campoDef('func_preconsulta_reservio').hint : 'Desligada: com o Reservio conectado, a assistente não faz estas perguntas.';
  preDesenhar();
}
function preCarregar() {
  return d24('agenda_preconsulta_listar').then(r => { if (!r || !r.ok) throw new Error(); Object.assign(PRE, r); preDesenhar(); })
    .catch(() => { const l = $('preLista'); if (l) trocar(l, el('div', { class: 'cartao' }, vazio('Não deu para carregar', 'As perguntas não carregaram agora.', btn('Tentar de novo', preCarregar, 'sec')))); });
}
const preTipos = () => { const l = []; MED.dados.forEach(m => { if (m.ativo) (m.tipos || []).forEach(t => { if (t.ativo) l.push({ id: t.id, nome: m.nome + ' · ' + t.nome }); }); }); return l; };
const preGrupoNome = p => p.tipo_consulta_id ? (p.medico_nome ? p.medico_nome + ' · ' : '') + (p.tipo_nome || 'Tipo de consulta') : p.reservio_servico_id ? rsvNome(p.reservio_servico_id) : 'Gerais (todas as consultas)';
function preDesenhar() {
  const box = $('preLista'); if (!box) return;
  const ps = PRE.perguntas || [];
  const grupos = [], por = {};
  ps.forEach(p => { const k = p.tipo_consulta_id ? String(p.tipo_consulta_id) : p.reservio_servico_id ? 's:' + p.reservio_servico_id : ''; if (!por[k]) { por[k] = { nome: preGrupoNome(p), itens: [] }; grupos.push(por[k]); } por[k].itens.push(p); });
  trocar(box, !ps.length ? el('div', { class: 'cartao bloco' }, vazio('Nenhuma pergunta cadastrada', PRE.ligado ? null : 'Você já pode cadastrar; a assistente só pergunta com a chave ligada.')) : grupos.map(g => el('div', { class: 'bloco' },
    el('h2', { class: 'tit-bloco' }, g.nome, el('span', { class: 'extra', text: g.itens.filter(p => p.ativo).length + ' de ' + PRE.limite_por_tipo })),
    el('div', { class: 'lista' }, g.itens.map(p => el('button', { class: 'linha', type: 'button', onclick: () => p.ativo ? preForm(p) : preAcao('agenda_pergunta_ativo', { id: p.id, ativo: true }, () => rapida('Pergunta reativada.')) },
      el('span', { class: 'tx' }, el('span', { class: 't1', text: p.texto }), el('span', { class: 'etqs' }, etq(p.obrigatoria ? 'Obrigatória' : 'Opcional', p.obrigatoria ? 'atencao' : ''), etq('Ordem ' + p.ordem, ''), rsvOn() && p.tipo_consulta_id ? etq('Não é feita com o Reservio', '') : !rsvOn() && p.reservio_servico_id ? etq('Só com o Reservio', '') : null, !p.ativo ? etq('Removida', '') : null)),
      el('span', { class: 'valor', text: p.ativo ? 'Editar' : 'Reativar' })))))));
}
async function preAcao(acao, dados, ok) {
  try {
    const r = await d24(acao, dados);
    if (r && r.ok) { if (ok) ok(r); preCarregar(); return r; }
    const e = r && r.erro;
    rapida(r && r.mensagem ? r.mensagem : e === 'texto' ? 'Escreva a pergunta (até ' + PRE.limite_texto + ' caracteres).' : e === 'tipo' ? 'Esse tipo de consulta não está disponível. Escolha outro.' : e === 'servico' ? 'Esse serviço não está disponível. Escolha outro.'
      : e === 'limite' ? 'Esse grupo já tem ' + PRE.limite_por_tipo + ' perguntas ativas. Remova uma antes.' : e === 'nao_encontrada' ? 'Pergunta não encontrada. Recarregue a página.' : 'Não consegui salvar. Confira os dados e tente de novo.', { ms: 7000 });
    return r;
  } catch (e) { rapida('Não foi salvo: sem conexão.'); return null; }
}
function preForm(p) {
  const tx = el('textarea', { class: 'entrada', id: 'preTexto', rows: '3', maxlength: String(PRE.limite_texto) }); tx.value = p ? p.texto : '';
  const cont = el('div', { class: 'contagem' }); const conta = () => { cont.textContent = tx.value.length + ' de ' + PRE.limite_texto; }; tx.addEventListener('input', conta); conta();
  const rsv = rsvOn(), tipos = rsv ? ((INT.status || {}).servicos_ia || []).map(x => ({ id: 's:' + x.id, nome: rsvNome(x.id) })) : preTipos();
  if (p && p.tipo_consulta_id && !tipos.some(t => String(t.id) === String(p.tipo_consulta_id))) tipos.unshift({ id: p.tipo_consulta_id, nome: preGrupoNome(p) + (rsv ? '' : ' (removido)') });
  if (p && p.reservio_servico_id && !tipos.some(t => t.id === 's:' + p.reservio_servico_id)) tipos.unshift({ id: 's:' + p.reservio_servico_id, nome: preGrupoNome(p) });
  const sel = el('select', { class: 'entrada', id: 'preVale' }, el('option', { value: '', text: 'Todas as consultas (pergunta geral)' }), tipos.map(t => el('option', { value: String(t.id), text: t.nome })));
  sel.value = p && p.tipo_consulta_id ? String(p.tipo_consulta_id) : p && p.reservio_servico_id ? 's:' + p.reservio_servico_id : '';
  const ob = el('input', { type: 'checkbox', checked: !!(p && p.obrigatoria) });
  const od = el('input', { class: 'entrada', id: 'preOrdem', type: 'number', min: '0', max: '99', inputmode: 'numeric', value: p ? String(p.ordem) : '0' });
  const salvar = el('button', { class: 'btn pri', type: 'button', text: 'Salvar' });
  const f = folha(p ? 'Editar pergunta' : 'Nova pergunta', el('div', { class: 'form' },
    el('div', { class: 'campo' }, el('label', { for: 'preTexto', text: 'Pergunta' }), tx, cont),
    el('div', { class: 'campo' }, el('label', { for: 'preVale', text: 'Vale para' }), sel, rsv ? el('p', { class: 'dica', text: 'Os serviços são os que a assistente oferece no Reservio. Com o Reservio, os tipos de consulta não valem.' }) : !preTipos().length ? el('p', { class: 'dica', text: 'Para perguntas de um tipo de consulta, cadastre os tipos em cada médico, em Médicos e tipos.' }) : null),
    el('label', { class: 'marcar' }, ob, el('span', { text: 'Obrigatória: a consulta só é marcada com esta resposta.' })),
    el('div', { class: 'campo' }, el('label', { for: 'preOrdem', text: 'Ordem (de 0 a 99; a menor é perguntada primeiro)' }), od),
    p ? el('div', { class: 'perigo-zona' }, btn('Remover esta pergunta', () => preAcao('agenda_pergunta_ativo', { id: p.id, ativo: false }, () => { f.limpar(); f.fechar(); rapida('Pergunta removida. As respostas que já existem continuam na consulta.', { desfazer: () => preAcao('agenda_pergunta_ativo', { id: p.id, ativo: true }) }); }), 'perigo-sec plena')) : null),
  { pe: [btn('Cancelar', () => f.fechar(), 'sec'), salvar] });
  salvar.addEventListener('click', () => {
    const texto = tx.value.trim(), ordem = od.value.trim() === '' ? 0 : Number(od.value);
    if (!texto) { rapida('Escreva a pergunta.'); return; }
    if (!(Number.isInteger(ordem) && ordem >= 0 && ordem <= 99)) { rapida('A ordem vai de 0 a 99.'); return; }
    const sv = sel.value.startsWith('s:'), d = { texto, tipo_consulta_id: sv ? '' : sel.value, reservio_servico_id: sv ? sel.value.slice(2) : '', obrigatoria: ob.checked, ordem }; if (p) d.id = p.id;
    preAcao('agenda_pergunta_salvar', d, () => { f.limpar(); f.fechar(); rapida('Pergunta salva.'); });
  });
}

// ---------------------------------------------------------------- Feriados (E): um controle só na tela (decisão 7) e a cidade do atendimento
// Uma chave só (rxsync-sistema sql/072, S12): o func_feriados do cadastro; o "ativo" que o servidor manda em Feriados vem dela.
const UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];
const FACULTATIVOS = [['carnaval', 'Carnaval (segunda e terça)'], ['cinzas', 'Quarta-feira de Cinzas'], ['quinta_santa', 'Quinta-feira Santa'], ['corpus_christi', 'Corpus Christi'], ['vespera_natal', 'Véspera de Natal (24/12)'], ['vespera_ano_novo', 'Véspera de Ano Novo (31/12)']];
const FER = { cfg: null, prox: [], municipios: {} };
const feriadosLigados = () => ligado('func_feriados');
function ferCidades(uf) {
  if (!uf) return Promise.resolve([]);
  if (FER.municipios[uf]) return Promise.resolve(FER.municipios[uf]);
  return fetch('/assets/municipios/' + uf + '.json').then(r => r.json()).then(l => { FER.municipios[uf] = l; return l; }).catch(() => []);
}
function ferCarregar() { return d24('agenda_feriados_ver').then(d => { FER.cfg = (d && d.config) || {}; FER.prox = (d && d.proximos) || []; }).catch(() => { FER.erro = true; }); }
tela('agenda/horarios/feriados', {
  montar: () => [cabTela('Feriados', { voltar: VOLTA_HOR, sub: 'Com a chave ligada, a assistente não oferece horários em feriados nacionais, do seu estado e da sua cidade.' }), el('div', { id: 'ferBox' }, el('div', { class: 'cartao' }, esqueleto()))],
  entrar: () => ferCarregar().then(ferRender)
});
function ferRender() {
  const box = $('ferBox'); if (!box) return;
  if (FER.erro && !FER.cfg) { trocar(box, el('div', { class: 'cartao' }, vazio('Não deu para carregar', 'Os feriados não carregaram agora.', btn('Tentar de novo', () => ferCarregar().then(ferRender), 'sec')))); return; }
  const cfg = FER.cfg || {};
  const { sw } = chaveEl('feriados', 'Não atender em feriados', { semId: true, valor: feriadosLigados, aoMudar: async lig => {
    if (!(await salvarCampo('func_feriados', lig ? 'SIM' : ''))) return false;
    FER.cfg.ativo = lig;
    rapida(lig ? 'Ligado: não atende em feriados.' : 'Desligado: atende em feriados.'); ferRender(); horIndice(); return true;
  } });
  const topo = el('div', { class: 'cartao campos bloco' }, el('div', { class: 'chave-linha' }, el('div', { class: 'tx' }, el('div', { class: 't1', text: 'Não atender em feriados' }), el('p', { class: 'dica', text: 'A agenda pula sozinha os feriados da cidade da clínica.' })), sw));
  if (!feriadosLigados()) { trocar(box, topo, el('p', { class: 'desligado-linha', text: 'Desligada: a assistente oferece horários também nos feriados.' })); return; }
  const sUf = el('select', { class: 'entrada', id: 'ferUf', 'aria-label': 'Estado' }, el('option', { value: '', text: 'Estado' }), UFS.map(u => el('option', { value: u, text: u })));
  sUf.value = cfg.uf || '';
  const dl = el('datalist', { id: 'ferListaCidades' });
  const cid = el('input', { class: 'entrada', id: 'ferCidade', type: 'text', placeholder: 'Cidade', value: cfg.cidade || '', autocomplete: 'off', list: 'ferListaCidades' });
  const encher = () => ferCidades(sUf.value).then(l => trocar(dl, l.map(m => el('option', { value: m[1] }))));
  sUf.addEventListener('change', () => { cid.value = ''; encher(); }); encher();
  const facs = {};
  const salvar = el('button', { class: 'btn pri plena', type: 'button', text: 'Salvar feriados', id: 'ferSalvar' });
  trocar(box, topo,
    el('h2', { class: 'tit-bloco', text: 'Cidade do atendimento' }), el('div', { class: 'cartao pad bloco' }, el('div', { class: 'tres-col' }, sUf, el('div', {}, cid)), dl,
      !cfg.codigo_ibge ? el('p', { class: 'dica', text: 'Sem a cidade, só os feriados nacionais são considerados.' }) : null),
    el('h2', { class: 'tit-bloco', text: 'Pontos facultativos em que a clínica também não atende' }), el('div', { class: 'cartao pad bloco opcoes' }, FACULTATIVOS.map(([k, t]) => {
      const cb = el('input', { type: 'checkbox', checked: (cfg.facultativos || []).includes(k) }); facs[k] = cb; return el('label', { class: 'marcar' }, cb, el('span', { text: t }));
    })),
    el('h2', { class: 'tit-bloco', text: 'Próximos feriados' }), el('p', { class: 'dica bloco', text: 'Marque "Atendo" se a clínica vai atender mesmo assim.' }),
    FER.prox.length ? el('div', { class: 'lista bloco' }, FER.prox.map(x => { const cb = el('input', { type: 'checkbox', checked: !!x.atende, onchange: () => { x.atende = cb.checked; } });
      return el('label', { class: 'linha' }, el('span', { class: 'tx' }, el('span', { class: 't1', text: new Date(x.data + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }) }), el('span', { class: 't2', text: x.nome })),
        el('span', { class: 'marcar' }, cb, el('span', { text: 'Atendo' }))); })) : el('p', { class: 'mudo bloco', text: 'Nenhum feriado nos próximos 12 meses.' }),
    salvar);
  salvar.addEventListener('click', () => {
    const uf = sUf.value; let nome = cid.value.trim(), ibge = '';
    ferCidades(uf).then(l => {
      if (nome) { const achou = l.find(m => semAcento(m[1]) === semAcento(nome)); if (!achou) { rapida('Escolha a cidade da lista.'); cid.focus(); return; } ibge = String(achou[0]); nome = achou[1]; }
      if (nome && !uf) { rapida('Escolha o estado.'); return; }
      const dados = { ativo: true, uf, codigo_ibge: ibge, cidade: nome, facultativos: Object.keys(facs).filter(k => facs[k].checked), atende_em: FER.prox.filter(x => x.atende).map(x => x.data) };
      salvar.disabled = true; salvar.textContent = 'Salvando…';
      d24('agenda_feriados_salvar', dados).then(r => {
        salvar.disabled = false; salvar.textContent = 'Salvar feriados';
        if (r && r.ok === false) { rapida('Confira o estado e a cidade.'); return; }
        rapida('Feriados salvos.'); ferCarregar().then(ferRender);
      }).catch(() => { salvar.disabled = false; salvar.textContent = 'Salvar feriados'; rapida('Não foi salvo: sem conexão.'); });
    });
  });
}

// ---------------------------------------------------------------- Receber dos pacientes (E): a chave, como a clínica recebe
// (DEC-197: "Meus links de pagamento" ou "Asaas da clínica"; a escolha é o próprio estado do Asaas, sem nada novo no
// servidor), o link geral, a frase, o lembrete e o link (ou o valor, no Asaas) de cada tipo de consulta num lugar só.
const PAG = { asaas: null };   // a situação do Asaas (workflow 32), lida ao abrir esta tela ou Médicos e tipos
tela('agenda/horarios/pagamento', {
  montar: () => [cabTela('Receber dos pacientes', { voltar: VOLTA_HOR, sub: 'Depois de marcar a consulta, a assistente manda ao paciente o link de pagamento da clínica. Nada é cancelado sozinho.' }),
    blocoCampos(['func_pagamento_link']),
    el('h2', { class: 'tit-bloco pilha', id: 'pagEscolhaTit', text: 'Como a clínica recebe' }), el('div', { id: 'pagEscolha' }, el('div', { class: 'cartao' }, esqueleto())),
    el('div', { id: 'pagAsaas', hidden: true }, el('div', { id: 'asaasBox' }), el('div', { class: 'pilha' }, blocoCampos(['pagamento_valor_padrao']))),
    el('div', { class: 'pilha' }, blocoCampos(['pagamento_link', 'pagamento_texto', 'pagamento_no_lembrete'])),
    el('div', { id: 'pagMedResumo' })],
  entrar: () => { dependenciasAplicar(); asaasCarregar(); pagResumo(); if (!sem('medicos')) medCarregar().then(pagResumo); }
});
const asaasLigado = () => !!(PAG.asaas && PAG.asaas.conectado);
// Por tipo de consulta (só com agenda por médico: os tipos são de cada médico). Um toque abre o mesmo "Editar tipo de consulta".
function pagResumo() {
  const box = $('pagMedResumo'); if (!box) return;
  if (!MED.modo) { trocar(box); return; }
  const linhas = [];
  MED.dados.filter(m => m.ativo).forEach(m => {
    if (medPagaConsultorio(m.id)) { linhas.push(el('div', { class: 'linha' }, el('span', { class: 'ic' }, icone('medico')), el('span', { class: 'tx' }, el('span', { class: 't1', text: m.nome }), el('span', { class: 't2', text: 'Recebe no consultório: a assistente não manda link' })))); return; }
    const tipos = (m.tipos || []).filter(t => t.ativo);
    if (!tipos.length) { linhas.push(el('div', { class: 'linha' }, el('span', { class: 'ic' }, icone('medico')), el('span', { class: 'tx' }, el('span', { class: 't1', text: m.nome }), el('span', { class: 't2', text: 'Sem tipos de consulta: usa o link geral' })))); return; }
    tipos.forEach(t => {
      const dinheiro = t.valor ? 'R$\u00a0' + Number(t.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '';
      const link = t.link_pagamento ? t.link_pagamento.replace(/^https:\/\//i, '') : 'usa o link geral';
      linhas.push(el('button', { class: 'linha', type: 'button', onclick: () => tipoForm(m, t) }, el('span', { class: 'ic' }, icone('dinheiro')),
        el('span', { class: 'tx' }, el('span', { class: 't1', text: m.nome + ' · ' + t.nome }), el('span', { class: 't2 quebra', text: asaasLigado() ? (dinheiro ? dinheiro + ' pelo Asaas' : 'Sem valor: ' + link) : link })),
        el('span', { class: 'seta' }, icone('seta'))));
    });
  });
  trocar(box, el('h2', { class: 'tit-bloco pilha', text: 'Por tipo de consulta' }),
    el('p', { class: 'dica bloco', text: asaasLigado() ? 'Cada tipo pode ter o próprio valor no Asaas. Tipo sem valor recebe o link do tipo ou, sem ele, o link geral.' : 'Cada tipo pode ter o próprio link. Vazio, vale o link geral da clínica.' }),
    linhas.length ? el('div', { class: 'lista' }, linhas) : el('p', { class: 'mudo', text: 'Nenhum médico ativo.' }));
}
// A escolha: "Meus links de pagamento" ou "Asaas da clínica". Escolher o Asaas abre o "Conectar o Asaas"; voltar aos
// links com o Asaas conectado pede para desconectar. Só o dono troca (como o conectar do Asaas).
function pagEscolha() {
  const box = $('pagEscolha'); if (!box) return;
  const asa = asaasLigado();
  const bt = (v, t) => el('button', { type: 'button', 'data-v': v, text: t, 'aria-pressed': String(v === 'asaas' ? asa : !asa), disabled: !ehDono() || null,
    onclick: () => { if ((v === 'asaas') === asa) return; if (v === 'asaas') asaasConectar(); else asaasDesconectar(); } });
  trocar(box, el('div', { class: 'seg seg-plena', role: 'group', 'aria-labelledby': 'pagEscolhaTit', id: 'pagModo' }, bt('links', 'Meus links de pagamento'), bt('asaas', 'Asaas da clínica')),
    el('p', { class: 'dica pilha', text: asa ? 'O Asaas da clínica cria um link para cada consulta com valor e marca a consulta como paga sozinho, quando o paciente paga.' : 'A assistente manda o seu link. A RXSync não confere esse pagamento: a equipe marca a consulta como paga na Agenda.' }),
    !ehDono() ? el('p', { class: 'dica', text: 'Só o dono da conta troca como a clínica recebe.' }) : null);
  const a = $('pagAsaas'); if (a) a.hidden = !asa;
}
function asaasCarregar() {
  return c32('situacao').then(r => asaasRender(r)).catch(() => { const box = $('pagEscolha'); if (box) trocar(box, aviso('perigo', 'Não consegui ver se o Asaas da clínica está conectado. Tente de novo em instantes.')); });
}
function asaasRender(r) {
  const box = $('asaasBox'), sit = (r && r.situacao) || {};
  PAG.asaas = sit; pagEscolha(); pagResumo();
  if (!box) return;
  if (sit.conectado) {
    trocar(box, el('h2', { class: 'tit-bloco pilha', text: 'Asaas da clínica' }), el('div', { class: 'cartao pad' }, el('p', { class: 'etqs' }, etq('Conectado', 'ok', 'ok')), el('p', { text: (sit.conta_nome ? 'Conta ' + sit.conta_nome : 'Conta Asaas') + (sit.ambiente === 'sandbox' ? ' (conta de testes)' : '') + (sit.desde ? ', desde ' + new Date(sit.desde).toLocaleDateString('pt-BR') : '') + '.' }),
      el('p', { class: 'dica', text: pl(sit.links_abertos, 'link aberto', 'links abertos') + ' · ' + pl(sit.pagos_30_dias, 'pago', 'pagos') + ' nos últimos 30 dias.' }),
      sit.status === 'erro' && sit.ultimo_erro ? aviso('atencao', 'Último aviso do Asaas: ' + sit.ultimo_erro) : null));
    return;
  }
  trocar(box);
}
// Voltar aos links com o Asaas conectado (nível 2): a chave é apagada e os links abertos são desativados.
async function asaasDesconectar() {
  if (!(await confirmar({ titulo: 'Desconectar o Asaas?', texto: 'A chave é apagada da RXSync e os links abertos são desativados. As consultas voltam a receber o seu link de pagamento (se houver).', botao: 'Desconectar', perigo: true }))) return;
  c32('desconectar').then(x => { rapida((x && x.mensagem) || 'Pronto.'); asaasRender(x); }).catch(() => rapida('Não consegui desconectar. Tente de novo.'));
}
// Conectar o Asaas (molde F): a chave e o aceite dos Termos; a chave vai uma vez e nunca volta à tela.
function asaasConectar() {
  const ch = el('input', { class: 'entrada', type: 'password', id: 'asaasChave', autocomplete: 'off', maxlength: '300', placeholder: '$aact_prod_...' });
  const cb = el('input', { type: 'checkbox', id: 'asaasAceite' }), erro = el('div', { 'aria-live': 'polite' });
  const ok = el('button', { class: 'btn pri', type: 'button', text: 'Conectar' });
  const f = folha('Conectar o Asaas', el('div', { class: 'form' }, el('div', { class: 'campo' }, el('label', { for: 'asaasChave', text: 'Chave da API do Asaas' }),
    el('p', { class: 'dica', text: 'No Asaas: Integrações › Chaves de API. Começa com $aact_prod_ (ou $aact_hmlg_, na conta de testes). Depois de conectar, ela não aparece mais aqui.' }), ch),
    el('label', { class: 'marcar' }, cb, el('span', {}, 'Li e concordo com os ', el('a', { href: '/termos/' + VERSAO_TERMOS + '.html', target: '_blank', rel: 'noopener', text: 'Termos de Uso, versão ' + VERSAO_TERMOS }), ' (item 9.2 do Anexo II: a conta de pagamentos da clínica).')), erro),
  { pe: [btn('Cancelar', () => f.fechar(), 'sec'), ok] });
  ok.addEventListener('click', () => {
    trocar(erro); const k = ch.value.trim();
    if (!/^\$aact_(prod|hmlg)_\S{20,}$/.test(k)) { trocar(erro, aviso('perigo', 'Essa não parece uma chave da API do Asaas. Copie a chave inteira, com o $ do começo.')); return; }
    if (!cb.checked) { trocar(erro, aviso('perigo', 'Marque que leu e concorda com os Termos de Uso.')); return; }
    ok.disabled = true;
    c32('conectar', { chave: k, aceite_termos: true, versao_termos: VERSAO_TERMOS }).then(x => {
      ch.value = '';
      if (x && x.ok) { f.limpar(); f.fechar(); rapida(x.mensagem || 'Asaas conectado.'); asaasRender(x); } else { ok.disabled = false; trocar(erro, aviso('perigo', (x && x.mensagem) || 'Não consegui conectar.')); }
    }).catch(() => { ch.value = ''; ok.disabled = false; trocar(erro, aviso('perigo', 'Não consegui falar com o servidor. Tente de novo.')); });
  });
}

// ---------------------------------------------------------------- Integração e planilhas (D): Reservio, link do seu sistema, importar a agenda e as importações
// AF-25 (DEC-277): as 4 telas da integração voltam direto a Ajustes da agenda, onde fica o grupo "Integração e planilhas".
const VOLTA_INT = VOLTA_HOR;
function intStatus() { return c12('status').then(r => { INT.status = r || {}; return INT.status; }).catch(() => ({})); }
// DEC-248: as tarefas para fazer no Reservio (o que a API não deixa: cancelar, bloquear, tirar a reserva antiga, lançar)
// aparecem em Hoje ("Precisa de você") e no "Filtro" da Agenda; a página do Reservio só conta e leva para lá.
const rsvConectado = () => ligado('func_reservio') && !!(INT.status && INT.status.conectado);
const rsvTarefas = () => rsvConectado() ? (INT.status.pendencias || []) : [];
const RSV_QUEM = { paciente: 'pelo paciente', equipe: 'pela equipe', assistente_gestao: 'pelo assistente de gestão', api: 'pelo sistema da clínica', sistema: 'pela RXSync' };
// conferir (rxsync-sistema DEC-311): o lembrete da consulta não saiu porque o Reservio não respondeu à conferência; sai
// sozinha quando o Reservio responder.
const RSV_TIPO = { cancelar: 'Cancele', cancelar_antiga: 'Cancele a reserva antiga (remarcada)', lancar: 'Lance', bloquear: 'Bloqueie', conferir: 'Confira no Reservio (o lembrete não saiu)' };
const rsvRedesenhar = () => { if ($('agLista')) agRender(); if ($('hojeCorpo')) hojeRender(); if ($('intBox') && INT.status && !(document.activeElement && $('intBox').contains(document.activeElement) && /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName))) intRender(INT.status); };
// "Já fiz" sem confirmação, como o "Resolvido" dos chamados; o "Desfazer" da mensagem rápida reabre por até 10 minutos (sql/118).
function rsvTarefaLinha(p) {
  const quando = p.inicio ? fmtQuando(p.inicio) : '';
  return el('div', { class: 'linha', 'data-tarefa': p.id }, el('div', { class: 'tx' }, el('div', { class: 't1', text: (RSV_TIPO[p.tipo] || p.tipo) + (p.nome ? ': ' + p.nome : '') }),
    el('div', { class: 't2', text: [quando, p.profissional, p.servico && p.tipo === 'lancar' ? p.servico : null, 'feito ' + (RSV_QUEM[p.quem] || 'pela RXSync')].filter(Boolean).join(' · ') })),
    btn('Já fiz', ev => {
      const b = ev.currentTarget; b.disabled = true;
      c12('pendencia_resolver', { id: String(p.id) }).then(x => {
        INT.status = Object.assign({}, INT.status, { pendencias: (x && x.pendencias) || rsvTarefas().filter(q => String(q.id) !== String(p.id)) }); rsvRedesenhar();
        rapida('Feito.', { desfazer: () => c12('pendencia_reabrir', { id: String(p.id) }).then(y => { if (y && y.ok === false) rapida('Não deu para desfazer: passou do tempo, ou já há outra igual na lista.', { ms: 6000 }); return intStatus(); }).then(rsvRedesenhar).catch(() => rapida('Não consegui desfazer.')) });
      }).catch(() => { b.disabled = false; rapida('Não consegui.'); });
    }, 'sec'));
}
tela('agenda/horarios/integracao/link', {
  montar: () => [cabTela('Link de agendamento do seu sistema', { voltar: VOLTA_INT, sub: 'Para quem agenda por iClinic, Doctoralia, Feegow, Clinicorp ou outro sistema com página de agendamento. Em vez de marcar, a assistente envia o link.' }),
    blocoCampos(['link_agendamento_ativo', 'link_agendamento'])],
  entrar: () => dependenciasAplicar()
});
tela('agenda/horarios/integracao/reservio', {
  // DEC-248: o cabeçalho é montado com o estado (o ⋯ só aparece conectado; o conectar tem os 2 passos do molde F).
  montar: () => [el('div', { id: 'intBox' }, cabTela('Reservio', { voltar: VOLTA_INT }), el('div', { class: 'cartao' }, esqueleto()))],
  entrar: () => { INT.passo = null; c12('status').then(r => intRender(r, null)).catch(() => trocar($('intBox'), cabTela('Reservio', { voltar: VOLTA_INT }), aviso('perigo', 'Não consegui abrir a integração agora. Tente de novo em instantes.'))); }
});
function intHa(iso) {
  if (!iso) return 'ainda não aconteceu';
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return 'agora há pouco'; if (min < 60) return 'há ' + min + ' min';
  const hr = Math.round(min / 60); return hr < 24 ? 'há ' + hr + ' h' : fmt(iso);
}
const DIAS_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
function intHorariosResumo(faixas) { const por = {}; (faixas || []).forEach(f => { (por[f.dia] = por[f.dia] || []).push(f.inicio + '–' + f.fim); }); return [1, 2, 3, 4, 5, 6, 0].filter(d => por[d]).map(d => DIAS_CURTOS[d] + ' ' + por[d].join(', ')).join('; '); }
// Uma chave liga/desliga que não é campo do cadastro (o "De convênio" e o "Usar os dias e horários do Reservio").
function chaveSolta(rotulo, valor, aoMudar) {
  const sw = el('button', { type: 'button', class: 'chave', role: 'switch', 'aria-checked': String(!!valor), 'aria-label': rotulo });
  sw.addEventListener('click', () => { const v = sw.getAttribute('aria-checked') !== 'true'; sw.setAttribute('aria-checked', String(v)); aoMudar(v); });
  return sw;
}
// DEC-248 (#223): a página do Reservio no molde E (um assunto, cada campo salva ao sair, o raro no ⋯) e o conectar em 2
// passos (molde F adaptado: "Conectar" testa o token e faz o papel do "Continuar"; o concluído é a própria página).
function intRender(r, ultimo) {
  const box = $('intBox'); r = r || {}; INT.status = r;
  const nomePlat = r.plataforma_nome || 'Reservio';
  const sel = (id, ops, v) => { const s = el('select', { class: 'entrada', id }, ops.map(([a, b]) => el('option', { value: a, text: b }))); s.value = v || ''; return s; };
  const campo = (rot, i, dica) => el('div', { class: 'campo' }, el('label', { for: i.id, text: rot }), i, dica ? el('p', { class: 'dica', text: dica }) : null);
  // Vermelho só para erro de verdade; "o token foi aceito, falta o negócio" (token_ok, workflow 12) vem em tom neutro.
  const msg = r.mensagem ? aviso(r.ok === false ? (r.token_ok ? '' : 'perigo') : 'ok', r.mensagem) : null;
  const ocupado = (b, t) => { b.disabled = true; b.textContent = t; };
  const marcadosIa = {}; (r.servicos_ia || []).forEach(x => { marcadosIa[x.id] = x; });
  // Passo 1 de 2: o token e o negócio. Também é o "Conectar de novo" do token recusado (R-08).
  if (!r.conectado || ultimo === 'reconectar' || (ultimo && ultimo.passo === 1)) {
    INT.passo = 1;
    const tok = el('input', { class: 'entrada', id: 'intToken', type: 'password', autocomplete: 'off', spellcheck: 'false', placeholder: 'Cole aqui o token da API', value: ultimo && ultimo.token ? ultimo.token : null });
    // O ID do negócio desde o começo, opcional: vazio, o servidor procura pelo token (um negócio: conecta; mais de um: a lista).
    const neg = r.escolher_negocio && r.escolher_negocio.length ? sel('intNeg', r.escolher_negocio.map(x => [x.id, x.nome || x.id]), '')
      : el('input', { class: 'entrada', id: 'intNeg', type: 'text', autocomplete: 'off', spellcheck: 'false', placeholder: 'Ex.: b04965e6-a9bb-591f-8f8a-1adcb2c8dc39', value: ultimo && ultimo.business_id ? ultimo.business_id : null });
    // R-12: a clínica de teste só conecta uma conta do Reservio que seja só de teste, nunca a de uma clínica.
    const teste = r.pedir_confirmacao_teste ? el('input', { type: 'checkbox', id: 'intTeste' }) : null;
    const bt = el('button', { class: 'btn pri plena', type: 'button', id: 'intConectar', text: 'Conectar' });
    bt.addEventListener('click', () => {
      const dados = { plataforma: 'reservio', token: tok.value.trim(), business_id: neg.value.trim(), teste_confirmado: !!(teste && teste.checked) };
      if (!dados.token) { tok.focus(); rapida('Cole o token da API.'); return; }
      if (teste && !teste.checked) { teste.focus(); rapida('Confirme que a conta do Reservio é só de teste.'); return; }
      ocupado(bt, 'Conectando…');
      c12('conectar', dados).then(x => {
        if (x && x.ok !== false && x.conectado) { if (!INT.passo1) INT.antes = r.servicos_ia || []; INT.passo1 = dados; return intPasso2(x); }
        intRender(Object.assign({}, x, { conectado: false }), dados);
      }).catch(() => intRender({ ok: false, conectado: false, mensagem: 'Não consegui conectar agora. Tente de novo em instantes.', pedir_confirmacao_teste: r.pedir_confirmacao_teste }, dados));
    });
    trocar(box, cabTela(r.token_recusado ? 'Conectar de novo' : 'Conectar o ' + nomePlat, { voltar: VOLTA_INT, sub: 'No ' + nomePlat + ', a API é do plano Pro: peça o token ao suporte deles. Ele vem por e-mail, com o ID do negócio.' }),
      passosF('intPassos', ['Token', 'Serviços'], 1), msg,
      el('div', { class: 'campos bloco molde-f' }, campo('Token da API', tok, 'Fica guardado com criptografia e não aparece de novo.'),
        r.escolher_negocio && r.escolher_negocio.length ? campo('Negócio', neg, 'Sua conta tem mais de um negócio. Escolha o desta clínica.')
          : campo('ID do negócio (se veio no e-mail)', neg, 'Vazio: a RXSync procura o negócio pelo token.'),
        teste ? el('label', { class: 'marcar' }, teste, el('span', { text: 'Esta conta do ' + nomePlat + ' é só de teste (nunca a de uma clínica).' })) : null),
      el('div', { class: 'pilha' }, bt));
    return;
  }
  INT.passo = null; INT.passo1 = null; INT.antes = null;   // fora do conectar: o próximo começa do que está salvo
  const pend = r.pendencias || [];
  const recusado = !!r.token_recusado, erroTxt = !recusado && r.status === 'erro' && r.ultimo_erro ? r.ultimo_erro : '';
  const { sw } = chaveEl('func_reservio', 'Integração com o ' + nomePlat, { semId: false });
  const linhaPend = pend.length ? el('div', { class: 'lista bloco' }, el('button', { class: 'linha', type: 'button', id: 'intPendLinha', onclick: () => { AG.filtro = 'reservio'; AG.visao = 'lista'; ir('agenda'); } },
    el('span', { class: 'tx' }, el('span', { class: 't1', text: pend.length + ' para fazer no ' + nomePlat }), el('span', { class: 't2', text: 'Abre na Agenda' })), el('span', { class: 'seta' }, icone('seta')))) : null;
  const desconectar = el('div', { class: 'perigo-zona' }, btn('Desconectar do ' + nomePlat, async ev => {
    const b = ev.currentTarget;
    if (!(await confirmar({ titulo: 'Desconectar do ' + nomePlat + '?', texto: 'As consultas que vieram de lá saem da agenda da RXSync, e a assistente deixa de marcar pelo ' + nomePlat + '.', botao: 'Desconectar', perigo: true }))) return;
    ocupado(b, 'Desconectando…'); c12('desconectar').then(x => intRender(x)).catch(() => { rapida('Não consegui desconectar.'); intRender(r); });
  }, 'perigo-sec plena'));
  const estado = el('div', { class: 'campos bloco' }, el('div', { class: 'chave-linha' }, el('div', { class: 'tx' }, el('div', { class: 't1' }, nomePlat + (r.business_nome ? ' · ' + r.business_nome : ''),
    etq(recusado ? 'Parada' : erroTxt ? 'Com problema' : 'Conectado', recusado || erroTxt ? 'perigo' : 'ok', recusado || erroTxt ? 'alerta' : 'ok')),
    el('p', { class: 'dica', text: 'Última sincronização: ' + intHa(r.ultima_sync) + '.' })), sw));
  // R-08: token recusado. A faixa no alto diz o que houve e tem a ação; o resto da página espera o token novo.
  if (recusado) {
    trocar(box, el('div', { class: 'faixa erro', role: 'status', id: 'intFaixa' }, icone('alerta'), el('div', { class: 'txt' }, el('strong', { text: 'O ' + nomePlat + ' recusou o token.' }), ' A integração parou: nada vai ao ' + nomePlat + ' e a assistente passa as marcações para a equipe.'),
      el('div', { class: 'acoes' }, btn('Conectar de novo', () => intRender(r, 'reconectar'), 'sec'))),
      cabTela('Reservio', { voltar: VOLTA_INT }), msg, estado,
      el('p', { class: 'dica bloco', text: 'Ao conectar de novo o mesmo negócio, os serviços marcados ficam; o profissional volta a "Todos".' }), linhaPend, desconectar);
    return;
  }
  // Molde E: cada campo salva ao sair (a chave e as marcas, na hora). Um "configurar" com tudo, como hoje.
  const estadoServ = (r.servicos || []).map(x => { const m = marcadosIa[x.id]; return { x, marcado: !!m, quando: m ? m.quando_usar || '' : '', convenio: !!(m && m.convenio) }; });
  const sRec = sel('intRec', [['', 'Todos os profissionais']].concat((r.recursos || []).map(x => [x.id, x.nome])), r.recurso_id || '');
  let importar = r.importar_horarios !== false;
  // Um "configurar" de cada vez (INT.cfg): o que mudar enquanto um está a caminho vai no seguinte, com tudo o que está
  // na tela; a página só se redesenha depois do último, com o que está na tela (o texto que está sendo digitado fica).
  const salvarCfg = redesenhar => {
    const fila = INT.cfg || (INT.cfg = {});
    if (redesenhar) fila.redesenhar = true;
    if (fila.emCurso) { fila.deNovo = true; return; }
    fila.emCurso = true; fila.deNovo = false;
    const naTela = () => estadoServ.filter(e => e.marcado).map(e => ({ id: e.x.id, quando_usar: e.quando.trim(), convenio: e.convenio }));
    const dados = { servicos_ia: naTela(), recurso_id: sRec.value, importar_horarios: importar };
    c12('configurar', dados)
      .then(x => {
        if (x && x.ok === false) { fila.deNovo = false; fila.redesenhar = false; rapida(x.mensagem || 'Não consegui salvar.'); return intRender(r); }
        INT.status = Object.assign({}, x, { mensagem: '', servicos_ia: naTela() });
        // Um "Quando usar" com o foco ainda não foi salvo: sai do campo (o change salva) e o redesenho espera o próximo.
        const foco = document.activeElement;
        if (fila.redesenhar && foco && $('intBox') && $('intBox').contains(foco) && foco.tagName === 'INPUT' && foco.type === 'text') foco.blur();
        if (!fila.deNovo) { rapida('Salvo.'); if (fila.redesenhar) { fila.redesenhar = false; intRender(INT.status); } }
      })
      .catch(() => { fila.deNovo = false; fila.redesenhar = false; rapida('Não consegui salvar. Tente de novo.'); })
      .finally(() => { fila.emCurso = false; if (fila.deNovo) salvarCfg(false); });
  };
  const muitos = estadoServ.filter(e => e.marcado).length > 3;   // com mais de 3, os campos de cada serviço ficam recolhidos
  const servLinhas = estadoServ.map((e, i) => {
    const cb = el('input', { type: 'checkbox', checked: e.marcado, 'aria-label': 'A assistente oferece ' + e.x.nome });
    cb.addEventListener('change', () => { e.marcado = cb.checked; salvarCfg(true); });
    if (!e.marcado) return el('label', { class: 'marcar' }, cb, el('span', { text: e.x.nome + (e.x.duracao_min ? ' · ' + e.x.duracao_min + ' min' : '') }));
    const q = el('input', { class: 'entrada', id: 'intQuando' + i, type: 'text', maxlength: '200', value: e.quando, placeholder: 'Ex.: consulta online, particular' });
    q.addEventListener('input', () => { e.quando = q.value; });
    q.addEventListener('change', () => { e.quando = q.value; salvarCfg(false); });
    const det = el('div', { hidden: muitos }, campo('Quando usar', q),
      el('div', { class: 'chave-linha' }, el('div', { class: 'tx' }, el('div', { class: 't1', text: 'De convênio' }), el('p', { class: 'dica', text: 'Só aparece se o paciente disser o convênio.' })),
        chaveSolta(e.x.nome + ' é de convênio', e.convenio, v => { e.convenio = v; salvarCfg(false); })));
    return [el('label', { class: 'marcar' }, cb, el('span', { text: e.x.nome + (e.x.duracao_min ? ' · ' + e.x.duracao_min + ' min' : '') })),
      muitos ? btn('Quando usar e convênio', () => { det.hidden = !det.hidden; }, 'fant') : null, det];
  });
  sRec.addEventListener('change', () => salvarCfg(false));
  const comoFunciona = () => folha('Como funciona', el('div', {}, [
    'A cada 2 minutos, as consultas do ' + nomePlat + ' aparecem aqui e ocupam o horário do profissional.',
    'A assistente pergunta ao ' + nomePlat + ' os horários livres na hora, cria a reserva lá e só então confirma ao paciente.',
    'Nova consulta, Remarcar e Bloquear horário na Agenda também vão para o ' + nomePlat + '. O que a integração não consegue fazer lá (cancelar, bloquear, tirar a reserva antiga, lançar) aparece em Hoje e no "Filtro" da Agenda, e o WhatsApp de avisos lembra.',
    'Feriados seguem o que estiver em Agenda › Ajustes da agenda › Feriados.'
  ].map(t => el('p', { class: 'dica', text: t }))));
  const sincronizar = () => { rapida('Sincronizando…'); c12('sincronizar').then(() => c12('atualizar_opcoes')).then(x => { rapida('Sincronizado.'); intRender(x); }).catch(() => { rapida('Não consegui sincronizar.'); }); };
  trocar(box, cabTela('Reservio', { voltar: VOLTA_INT, sub: 'O ' + nomePlat + ' manda nos horários: a assistente pergunta lá na hora e só confirma depois da reserva feita.',
    mais: { id: 'intMais', lista: [['Sincronizar agora', 'relogio', sincronizar], ['Como funciona', 'info', comoFunciona]] } }),
    msg, erroTxt ? aviso('perigo', erroTxt) : null, estado, linhaPend,
    el('h2', { class: 'tit-bloco', text: 'Serviços que a assistente oferece' }),
    !estadoServ.some(e => e.marcado) ? aviso('atencao', 'Marque os serviços que a assistente pode oferecer. Sem nenhum, ela não marca e passa os pedidos para a equipe.') : null,
    el('p', { class: 'dica', text: 'A assistente escolhe pela conversa e confirma com o paciente. Salva ao sair de cada campo.' }),
    el('div', { class: 'campos bloco', id: 'intServicos' }, servLinhas),
    el('h2', { class: 'tit-bloco', text: 'Profissional e horários' }),
    el('div', { class: 'campos bloco' }, campo('Profissional', sRec, 'A assistente oferece o primeiro horário livre de qualquer um e diz com quem é.'),
      el('div', { class: 'chave-linha' }, el('div', { class: 'tx' }, el('div', { class: 't1', text: 'Usar os dias e horários do ' + nomePlat }),
        el('p', { class: 'dica', text: importar ? ((r.horarios || []).length ? 'Vindos do ' + nomePlat + ': ' + intHorariosResumo(r.horarios) + '. Atualizam sozinhos a cada 30 minutos.' : 'Lidos do ' + nomePlat + ' na próxima sincronização.') : 'Desligada: a grade da RXSync fica como está.' })),
        chaveSolta('Usar os dias e horários do ' + nomePlat, importar, v => { importar = v; salvarCfg(true); }))),
    desconectar);
}
// Passo 2 de 2: os serviços que a assistente oferece. Com o mesmo negócio de antes, os marcados ficam: o conectar do 12
// guarda os servicos_ia no banco, mas a resposta dele vem vazia (ou só com o serviço único); por isso o passo 2 junta os
// de antes (INT.antes, os ids só existem no mesmo negócio). Sem isso, o "Concluir" apagaria o que estava salvo.
function intPasso2(x) {
  INT.passo = 2; INT.status = x;
  const box = $('intBox'), nomePlat = x.plataforma_nome || 'Reservio';
  const ids = new Set((x.servicos || []).map(s => s.id)), ja = {};
  (INT.antes || []).concat(x.servicos_ia || []).forEach(s => { if (ids.has(s.id)) ja[s.id] = Object.assign({}, ja[s.id], s); });
  const linhas = (x.servicos || []).map(s => ({ s, cb: el('input', { type: 'checkbox', checked: !!ja[s.id] || (x.servicos || []).length === 1, 'aria-label': 'A assistente oferece ' + s.nome }) }));
  const bt = el('button', { class: 'btn pri plena', type: 'button', id: 'intConcluir', text: 'Concluir' });
  bt.addEventListener('click', () => {
    bt.disabled = true; bt.textContent = 'Salvando…';
    c12('configurar', { servicos_ia: linhas.filter(l => l.cb.checked).map(l => ({ id: l.s.id, quando_usar: ja[l.s.id] ? ja[l.s.id].quando_usar || '' : '', convenio: !!(ja[l.s.id] && ja[l.s.id].convenio) })),
      recurso_id: x.recurso_id || '', importar_horarios: x.importar_horarios !== false })
      .then(y => { INT.passo = null; intRender(y); rapida(nomePlat + ' conectado.'); }).catch(() => { bt.disabled = false; bt.textContent = 'Concluir'; rapida('Não consegui salvar. Tente de novo.'); });
  });
  trocar(box, el('button', { class: 'voltar', type: 'button', onclick: () => intRender(Object.assign({}, x, { mensagem: '' }), Object.assign({ passo: 1 }, INT.passo1 || {})) }, icone('voltar'), 'Voltar'),
    el('div', { class: 'cab-tela' }, el('h1', { text: 'Quais serviços a assistente oferece?' })),
    el('p', { class: 'subtitulo', text: 'Conectado' + (x.business_nome ? ' ao ' + x.business_nome : '') + ', com ' + pl(linhas.length, 'serviço', 'serviços') + '. Marque os que a assistente pode marcar pelo WhatsApp; dá para mudar depois.' }),
    passosF('intPassos', ['Token', 'Serviços'], 2),
    el('div', { class: 'campos bloco', id: 'intServicos' }, linhas.map(l => el('label', { class: 'marcar' }, l.cb, el('span', { text: l.s.nome + (l.s.duracao_min ? ' · ' + l.s.duracao_min + ' min' : '') })))),
    el('p', { class: 'dica bloco', text: 'O "quando usar" e o convênio de cada um ficam na página do ' + nomePlat + ', depois de conectar.' }),
    el('div', { class: 'pilha' }, bt));
}

// ---------------------------------------------------------------- importar (a agenda e os pacientes): arquivo à parte
// As duas importações por planilha moram em painel/importar.js (como o faq.js e o plano.js: o painel fica abaixo de 400
// KB), carregado na primeira vez que uma delas abre. São usadas uma vez ou outra, na chegada da clínica; o que a pessoa
// vê não muda. O histórico (Importações) e o "Desfazer" ficam aqui.
let IMPORTAR_P = null; // a mesma promessa para as duas telas: o arquivo entra uma vez só (zerada se falhar)
const importarArquivo = () => IMPORTAR_P || (IMPORTAR_P = window.rxImportar ? Promise.resolve(window.rxImportar) : new Promise((ok, falha) => {
  const s = el('script', { src: '/painel/importar.js' }); s.onload = () => window.rxImportar ? ok(window.rxImportar) : falha(); s.onerror = falha; document.head.append(s); })
  .catch(e => { IMPORTAR_P = null; throw e; }));
const importarAbrir = (id, qual) => importarArquivo().then(m => m[qual]()).catch(() => { const t = $(id); if (t) trocar(t, aviso('perigo', 'A página não carregou. Tente de novo.')); });
const passosF = (id, nomes, atual) => el('ol', { class: 'passos-f', id, 'aria-label': 'Etapas' }, nomes.map((n, i) => el('li', { class: i + 1 < atual ? 'feito' : i + 1 === atual ? 'agora' : '', 'aria-current': i + 1 === atual ? 'step' : null, text: n })));
tela('agenda/horarios/integracao/importar', {
  montar: () => [cabTela('Importar a agenda de outro sistema', { voltar: VOLTA_INT, sub: 'Traga as consultas passadas, atuais e futuras de outro sistema (Reservio, iClinic, planilha própria), por um arquivo CSV, ou do Google Agenda, do Outlook ou do Calendário do Mac, pelo arquivo .ics. O arquivo é lido aqui no seu aparelho: só a data, a hora, o nome, o telefone, o serviço e as colunas que você escolher vão para a RXSync.' }),
    el('div', { class: 'molde-f', id: 'aiTela' }, esqueleto())],
  entrar: () => importarAbrir('aiTela', 'agenda')
});
tela('agenda/horarios/integracao/importacoes', {
  montar: () => [cabTela('Importações da agenda', { voltar: VOLTA_INT, sub: 'Dá para desfazer uma importação em até 7 dias.' }), el('div', { id: 'aiLista' })],
  entrar: () => aiListar()
});
function aiListar() {
  const box = $('aiLista'); if (!box) return;
  trocar(box, el('div', { class: 'cartao' }, esqueleto()));
  d24('agenda_importacoes').then(lista => {
    if (!lista || !lista.length) { trocar(box, el('div', { class: 'cartao' }, vazio('Nenhuma importação ainda', null, btn('Importar a agenda de outro sistema', () => ir('agenda/horarios/integracao/importar'), 'sec')))); return; }
    trocar(box, el('div', { class: 'lista' }, lista.map(i => el('div', { class: 'linha' }, el('span', { class: 'tx' }, el('span', { class: 't1', text: new Date(i.criado_em).toLocaleString('pt-BR') + (i.desfeita_em ? ' · desfeita' : '') }),
      el('span', { class: 't2', text: (i.sistema === 'ics' ? 'Arquivo .ics · ' : '') + i.novas + ' entraram · ' + i.existentes + ' já existiam · ' + i.conflitos + ' conflitos · ' + i.erros + ' com erro' + (i.sem_telefone ? ' · ' + i.sem_telefone + ' sem telefone' : '') + (i.lembretes ? ' · com lembrete' : ' · sem lembrete') }),
      i.pode_desfazer ? el('span', { class: 't2', text: 'Desfazer até ' + fmtDia(new Date(new Date(i.criado_em).getTime() + 7 * 86400000).toISOString()) }) : null),
    i.pode_desfazer ? btn('Desfazer', async () => {
      if (!(await confirmar({ titulo: 'Desfazer esta importação?', texto: 'Saem as consultas dela que ninguém mexeu depois, e os pacientes criados por ela que não têm outra consulta.', botao: 'Desfazer importação', perigo: true }))) return;
      d24('agenda_importacao_desfazer', { id: i.id }).then(r => { rapida(r && r.ok ? pl(r.removidas, 'consulta removida', 'consultas removidas') + (r.mantidas ? '; ' + r.mantidas + ' ficaram (foram mexidas depois)' : '') + '.' : 'O prazo de 7 dias já passou.', { ms: 7000 }); aiListar(); agCarregar(); })
        .catch(() => rapida('Não consegui desfazer. Tente de novo.'));
    }, 'perigo-sec') : null))));
  }).catch(() => trocar(box, aviso('perigo', 'Não consegui carregar as importações.')));
}
