// ---------------------------------------------------------------- Financeiro, Saúde do sistema e Análise (só leitura)
const linhaCli = (x, direita, aba) => el('li', {}, el('button', { class: 'linha', type: 'button', onclick: () => irCliente(x.cliente_id, aba) },
  el('div', { class: 'cresce t1', text: nomeCli(x) }), el('div', { class: 'direita' }, el('span', { class: 'mudo num', text: direita })), icone('seta')));
const listaCli = (arr, fn, aba, txtVazio) => arr && arr.length ? el('ul', { class: 'lista' }, arr.map(x => linhaCli(x, fn(x), aba))) : vazio(txtVazio || 'Nada por aqui.', 'clientes');

TELAS.financeiro = async c => {
  topo('Financeiro', [['Operação'], ['Financeiro']]);
  const r = await chamar('dinheiro'); if (falhou(c, r, 'Financeiro')) return;
  const d = r.dados;
  trocar(c, cabecalho('Financeiro', 'receita, pagantes e atrasos', d.asaas_ambiente === 'sandbox' ? etq('Asaas no sandbox', 'atencao') : null),
    el('div', { class: 'pilha' },
      d.asaas_ambiente === 'sandbox' ? el('div', { class: 'aviso atencao' }, icone('alerta'), el('div', { text: 'O Asaas está no ambiente de testes: os valores não são dinheiro real.' })) : null,
      el('div', { class: 'kpis' }, kpi('Receita do mês', fmtReal(d.receita_mensal), 'anual à vista conta 1/12'), kpi('Pagantes no ar', fmtNum(d.pagantes_no_ar)), kpi('Em teste', fmtNum(d.em_teste)), kpi('Em implantação', fmtNum(d.em_implantacao))),
      d.receita_12_meses && d.receita_12_meses.length ? cartao('Receita no fim de cada mês', null, corpo(grafBarras(d.receita_12_meses.map(x => ({ r: fmtData(x.dia).slice(3), v: Number(x.receita_mensal) || 0 })), 'Receita mensal'))) : null,
      el('div', { class: 'grade-2 iguais' },
        cartao('Pagantes', null, listaCli(d.pagantes, x => `${fmtReal(x.valor_no_mes)} · ${x.plano}`, 'cobranca')),
        cartao('Em teste', null, listaCli(d.testes, x => 'até ' + fmtData(x.fim_teste), 'cobranca', 'Nenhuma clínica em teste.'))),
      el('div', { class: 'grade-2 iguais' },
        cartao('Aviso de atraso enviado', null, listaCli(d.aviso_atraso, x => 'desde ' + fmtData(x.desde), 'cobranca', 'Nenhum atraso.'), corpo(el('p', { class: 'mudo peq', text: 'Dias e valor do atraso vêm do Asaas e aparecem no resumo diário, em Avisos.' }))),
        cartao('Suspensas', null, listaCli(d.suspensos, x => 'desde ' + fmtData(x.desde), 'geral', 'Nenhuma clínica suspensa.'))),
      cartao('Cancelamentos agendados', null, listaCli(d.cancelamentos, x => fmtData(x.em), 'geral', 'Nenhum cancelamento agendado.'))));
};

TELAS.sistema = async c => {
  topo('Saúde do sistema', [['Sistema'], ['Saúde do sistema']]);
  const r = await chamar('sistema'); if (falhou(c, r, 'Saúde do sistema')) return;
  const d = r.dados, gh = d.github && d.github.dados;
  const fora = (d.whatsapp || []).filter(w => w.estado !== 'open'), falhas7 = (d.falhas_por_workflow_7d || []).reduce((s, x) => s + Number(x.falhas), 0);
  const integErro = (d.integracoes || []).filter(i => i.ultimo_erro).length;
  const problemas = fora.length + (falhas7 ? 1 : 0) + integErro;
  trocar(c, cabecalho('Saúde do sistema', 'workflows, WhatsApp e integrações'),
    el('div', { class: 'pilha' },
      el('div', { class: 'aviso ' + (problemas ? 'atencao' : 'ok'), role: 'status' }, icone(problemas ? 'alerta' : 'ok'), el('div', {}, el('b', { text: problemas ? pl(problemas, 'ponto', 'pontos') + ' para olhar. ' : 'Tudo funcionando. ' }),
        `WhatsApp fora: ${fora.length} · falhas em 7 dias: ${falhas7} · agendas com erro: ${integErro}`)),
      el('div', { class: 'kpis' }, kpi('Último aviso recebido', d.ultimo_aviso_recebido ? fmtHora(d.ultimo_aviso_recebido) : '—'), kpi('Última foto do dia', d.ultima_foto_indicadores ? fmtHora(d.ultima_foto_indicadores) : '—')),
      el('div', { class: 'grade-2 iguais' },
        cartao('Falhas por workflow (7 dias)', null, (d.falhas_por_workflow_7d || []).length ? el('ul', { class: 'lista' }, d.falhas_por_workflow_7d.map(x => el('li', {}, el('div', { class: 'linha' },
          el('div', { class: 'cresce' }, el('div', { class: 't1', text: x.workflow }), el('div', { class: 't2', text: 'última ' + fmtHora(x.ultima) })), el('div', { class: 'direita' }, etq(fmtNum(x.falhas), 'perigo', true)))))) : vazio('Nenhuma falha em 7 dias.', 'ok')),
        cartao('Últimas falhas', null, (d.ultimas_falhas || []).length ? el('ul', { class: 'lista' }, d.ultimas_falhas.map(x => el('li', {}, el('div', { class: 'linha' }, el('div', { class: 'cresce' },
          el('div', { class: 't1', text: x.workflow }), el('div', { class: 't2', text: `${fmtHora(x.quando)} · nó: ${x.no || '(gatilho)'}${x.execucao_id ? ' · execução ' + x.execucao_id : ''}` })))))) : vazio('Nenhuma.', 'ok'))),
      cartao('WhatsApp das clínicas no ar', null, (d.whatsapp || []).length ? el('ul', { class: 'lista' }, d.whatsapp.map(w => el('li', {}, el('button', { class: 'linha', type: 'button', onclick: () => irCliente(w.cliente_id) },
        el('div', { class: 'cresce' }, el('div', { class: 't1', text: nomeCli(w) }), el('div', { class: 't2', text: `desde ${fmtHora(w.desde)} · conferido ${fmtHora(w.verificado_em)}` })),
        el('div', { class: 'direita' }, etq(w.estado === 'open' ? 'conectado' : 'desconectado', w.estado === 'open' ? 'ok' : 'perigo')))))) : vazio('O workflow 05 ainda não conferiu nenhum WhatsApp.', 'sistema')),
      el('div', { class: 'grade-2 iguais' },
        cartao('Agendas externas', null, (d.integracoes || []).length ? el('ul', { class: 'lista' }, d.integracoes.map(i => el('li', {}, el('div', { class: 'linha' }, el('div', { class: 'cresce' },
          el('div', { class: 't1', text: `${nomeCli(i)} · ${i.plataforma}` }), el('div', { class: 't2', text: `${i.ativo ? 'ligada' : 'desligada'} · última sincronização ${fmtHora(i.ultima_sync)}${i.ultimo_erro ? ' · erro: ' + i.ultimo_erro : ''}` })),
          el('div', { class: 'direita' }, etq(i.ultimo_erro ? 'erro' : 'ok', i.ultimo_erro ? 'perigo' : 'ok')))))) : vazio('Nenhuma agenda externa.', 'sistema')),
        cartao('Avisos de eventos (Enterprise)', null, (d.avisos_eventos || []).length ? el('ul', { class: 'lista' }, d.avisos_eventos.map(a => el('li', {}, el('div', { class: 'linha' }, el('div', { class: 'cresce' },
          el('div', { class: 't1', text: a.cliente_id }), el('div', { class: 't2', text: `${a.pendentes} pendentes · ${a.enviados_7d} enviados e ${a.desistidos_7d} desistidos em 7 dias` })))))) : vazio('Nenhum destino ligado.', 'api'))),
      el('div', { class: 'grade-2 iguais' },
        cartao('SQL aplicados', null, (d.sql_aplicados || []).length ? el('ul', { class: 'lista' }, d.sql_aplicados.map(s => el('li', {}, el('div', { class: 'linha' }, el('div', { class: 'cresce t1', text: s.arquivo }), el('div', { class: 'direita' }, el('span', { class: 'mudo peq', text: fmtHora(s.aplicado_em) })))))) : vazio()),
        gh ? cartao('GitHub', el('span', { class: 'mudo peq', text: 'recebido ' + fmtHora(d.github.recebido_em) }),
          el('ul', { class: 'lista' }, (gh.actions || []).map(a => el('li', {}, el('div', { class: 'linha' }, el('div', { class: 'cresce' }, el('div', { class: 't1', text: a.nome }), el('div', { class: 't2', text: fmtHora(a.quando) + ' · ' + a.evento })),
            el('div', { class: 'direita' }, etq(a.resultado === 'success' ? 'verde' : a.resultado || a.status, a.resultado === 'success' ? 'ok' : a.resultado ? 'perigo' : 'atencao')))))),
          corpo(dados([['Issues abertas', fmtNum((gh.issues || {}).abertas)], ...Object.entries((gh.issues || {}).por_prioridade || {}).sort().map(([k, v]) => [k, fmtNum(v)]), ['PRs abertos', fmtNum(gh.prs_abertos)]]),
            ((gh.issues || {}).p1 || []).length ? el('ul', { class: 'lista mt' }, gh.issues.p1.map(i => el('li', {}, el('div', { class: 'linha' }, etq('#' + i.numero, 'perigo', true), el('div', { class: 'cresce', text: i.titulo }))))) : null))
          : cartao('GitHub', null, vazio(ligada('tela_sistema_github') ? 'A Action "Central: dados do GitHub" ainda não mandou nada.' : 'Desligado em Ajustes (tela_sistema_github).', 'sistema')))));
};

TELAS.crescimento = async (c, [periodo]) => {
  const noventa = periodo === '90';
  topo('Crescimento', [['Análise'], ['Crescimento']]);
  const abas = el('div', { class: 'filtros', role: 'tablist', 'aria-label': 'Período' }, el('button', { type: 'button', role: 'tab', 'aria-pressed': String(!noventa), 'aria-selected': String(!noventa), onclick: () => ir('crescimento') }, '30 dias'),
    ligada('tela_funil_completo') ? el('button', { type: 'button', role: 'tab', 'aria-pressed': String(noventa), 'aria-selected': String(noventa), onclick: () => ir('crescimento/90') }, '90 dias') : null);
  if (noventa) {
    const r = await chamar('funil_completo'); if (falhou(c, r, 'Crescimento')) return;
    const d = r.dados, t = d.funil_90d.totais;
    const lst = (arr, fn) => arr && arr.length ? el('ul', { class: 'lista' }, arr.map(fn)) : vazio();
    trocar(c, cabecalho('Crescimento', 'funil de 90 dias'), el('div', { class: 'pilha' }, abas,
      el('div', { class: 'kpis' }, kpi('Pedidos', fmtNum(t.pedidos_demonstracao)), kpi('Mini testes', fmtNum(t.mini_testes), fmtNum(t.mini_testes_com_consulta) + ' marcaram consulta'),
        kpi('Testes que viraram contrato', fmtNum(d.testes_que_viraram_contrato), 'desde o começo'), kpi('Dias até ir ao ar', d.dias_ate_go_live_media == null ? '—' : String(d.dias_ate_go_live_media), 'média')),
      cartao('Por dia', null, corpo(grafBarras(d.funil_90d.por_dia.map(x => ({ r: diaCurto(x.dia), v: x.pedidos + x.mini_testes + x.cadastros })), 'Pedidos, mini testes e cadastros por dia'))),
      el('div', { class: 'grade-2 iguais' },
        cartao('Mini teste por origem', null, lst(d.mini_teste_por_origem_90d, x => el('li', {}, el('div', { class: 'linha' }, el('div', { class: 'cresce t1', text: x.origem }), el('div', { class: 'direita' }, el('span', { class: 'mudo num', text: `${x.testes} testes · ${x.com_consulta} com consulta` })))))),
        cartao('Mini teste por especialidade', null, corpo(dados(Object.entries(d.mini_teste_por_especialidade_90d || {}).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, fmtNum(v)]))))),
      el('div', { class: 'grade-2 iguais' },
        cartao('Cadastros por origem', null, lst(d.cadastros_por_origem, x => el('li', {}, el('div', { class: 'linha' }, el('div', { class: 'cresce t1', text: x.origem }), el('div', { class: 'direita' }, el('span', { class: 'mudo num', text: fmtNum(x.cadastros) })))))),
        cartao('Implantação parada (mais de 14 dias)', null, listaCli(d.cadastros_parados, x => `${x.status} · ${x.dias} dias`, 'geral', 'Nenhum cadastro parado.'))),
      cartao('Onboarding vencido', null, listaCli(d.onboarding_vencido, x => 'venceu ' + fmtData(x.venceu), 'cadastro', 'Nenhum onboarding vencido.')),
      el('p', { class: 'mudo peq', text: `Testes encerrados sem contrato: ${fmtNum(d.testes_encerrados_sem_contrato)}.` })));
    return;
  }
  const r = await chamar('funil'); if (falhou(c, r, 'Crescimento')) return;
  const d = r.dados, t = d.totais;
  const ld = d.leads;
  // Os leads saíram daqui (DEC-264, Q-LD-1): as listas ficam em Leads; aqui, só a medição (o tempo até a resposta e os respondidos em 24 horas).
  trocar(c, cabecalho('Crescimento', 'funil de 30 dias'), el('div', { class: 'pilha' }, abas,
    el('div', { class: 'kpis' }, kpi('Pedidos de demonstração', fmtNum(t.pedidos_demonstracao)), kpi('Mini testes', fmtNum(t.mini_testes), fmtNum(t.mini_testes_com_consulta) + ' marcaram consulta'),
      kpi('Cadastros (teste / contrato)', `${fmtNum(t.cadastros_teste)} / ${fmtNum(t.cadastros_contratacao)}`), kpi('Foram ao ar', fmtNum(t.go_lives))),
    cartao('Por dia', null, corpo(grafBarras(d.por_dia.map(x => ({ r: diaCurto(x.dia), v: x.pedidos + x.mini_testes + x.cadastros })), 'Pedidos, mini testes e cadastros por dia'))),
    ld ? el('div', { class: 'kpis' }, kpi('Leads', fmtNum(ld.total), `${pl(ld.pedidos, 'pedido', 'pedidos')}, ${pl(ld.testes, 'teste', 'testes')}, ${pl(ld.cadastros, 'cadastro', 'cadastros')}`),
      kpi('Respondidos em 24 horas', `${fmtNum(ld.respondidos_24h)} de ${fmtNum(ld.total)}`),
      kpi('Tempo até a resposta', ld.mediana_min == null ? '—' : ld.mediana_min < 60 ? ld.mediana_min + ' min' : Math.floor(ld.mediana_min / 60) + ' h ' + (ld.mediana_min % 60) + ' min', 'mediana'),
      kpi('Viraram cliente', fmtNum(ld.clientes))) : null,
    ld && (ld.por_origem || []).length ? cartao('Leads por origem', btn('Ver os leads', () => ir('leads'), 'fant'), el('ul', { class: 'lista' }, ld.por_origem.map(x => el('li', {}, el('div', { class: 'linha' },
      el('div', { class: 'cresce t1', text: x.origem }), el('div', { class: 'direita' }, el('span', { class: 'mudo num', text: fmtNum(x.leads) }))))))) : null));
};

TELAS.uso = async c => {
  topo('Uso e limites', [['Análise'], ['Uso e limites']]);
  const r = await chamar('uso'); if (falhou(c, r, 'Uso e limites')) return;
  const d = r.dados, frac = d.dia_do_mes / d.dias_no_mes;
  trocar(c, cabecalho('Uso e limites', `dia ${d.dia_do_mes} de ${d.dias_no_mes} · a projeção supõe o mesmo ritmo até o fim do mês`), el('div', { class: 'pilha' },
    cartao('Mensagens por dia (todas as clínicas, 30 dias)', null, corpo(grafBarras(d.total_30d.map(x => ({ r: diaCurto(x.dia), v: x.mensagens })), 'Mensagens por dia'))),
    cartao('Clínicas', null, d.clinicas.length ? el('ul', { class: 'lista' }, d.clinicas.map(x => {
      const proj = frac ? Math.round(x.mensagens_mes / frac) : 0;
      return el('li', {}, el('button', { class: 'linha', type: 'button', onclick: () => irCliente(x.cliente_id, 'recursos') }, el('div', { class: 'cresce' },
        el('div', { class: 't1', text: x.nome }), el('div', { class: 't2 num', text: `${fmtNum(x.mensagens_mes)} de ${fmtNum(x.franquia)}${x.franquia_padrao ? ' (padrão)' : ''} · projeção ${fmtNum(proj)}${x.limitar_franquia ? ' · limita na franquia' : ''}` }),
        barraUso(x.mensagens_mes, x.franquia)), el('div', { class: 'direita' }, etq(x.plano || '—', 'info', true))));
    })) : vazio())));
};

// A central de avisos (sql/082, DEC-179): o texto de cada aviso, os não lidos em destaque,
// a busca, marcar como lidos e apagar. Agrupados por dia, 50 de cada vez (auditoria de 01/11/2026, FD-24); o "Mandar alerta
// de teste" fica em Mais › Segurança, junto das notificações (FD-23).
TELAS.avisos = async (c, [cat]) => {
  topo('Avisos', [['Operação'], ['Avisos']]);
  cat = CATEGORIAS.includes(cat) ? cat : '';
  est.avisos = est.avisos || { nao_lidos: false, busca: '', ver: 50 };   // o filtro vale nesta aba, só na memória
  const filtro = { categoria: cat, nao_lidos: est.avisos.nao_lidos, busca: est.avisos.busca };
  const r = await chamar('avisos_ver', filtro); if (falhou(c, r, 'Avisos')) return;
  const nl = r.nao_lidos || {}, total = r.total_nao_lidos || 0, lista = r.avisos || [];
  est.contadores.avisos = total; montarNav();   // AF-24: o número do botão segue o que a tela acabou de ler
  const busca = el('input', { class: 'entrada', type: 'search', placeholder: 'Buscar nos avisos', 'aria-label': 'Buscar nos avisos', value: filtro.busca, enterkeyhint: 'search' });
  busca.addEventListener('change', () => { est.avisos.busca = busca.value.trim(); rotear(); });
  const soNaoLidos = el('button', { type: 'button', class: 'btn sec', 'aria-pressed': String(!!filtro.nao_lidos), onclick: () => { est.avisos.nao_lidos = !est.avisos.nao_lidos; rotear(); } }, 'Só os não lidos');
  const linha = a => el('li', { class: a.lido ? '' : 'nao-lido' }, el('div', { class: 'linha aviso-linha' },
    el('div', { class: 'cresce' },
      el('div', { class: 't1' }, a.lido ? null : el('span', { class: 'ponto-novo', 'aria-label': 'não lido' }), rotuloTipo(a.tipo)),
      el('div', { class: 't2', text: fmtHora(a.recebido_em) + ' · ' + (NOME_ASSUNTO[a.categoria] || a.categoria) + (a.cliente_id ? ' · ' + (a.nome || a.cliente_id) : '') }),
      a.texto ? el('p', { class: 'aviso-texto', text: a.texto }) : null),
    el('div', { class: 'direita pilha-peq' },
      a.cliente_id && /^CLI-/.test(a.cliente_id) ? btn('Abrir a clínica', () => irCliente(a.cliente_id), 'fant') : null,
      btn('Apagar', async () => { const x = await chamar('aviso_apagar', { id: a.id }); rapida(x.mensagem || (x.ok ? 'Aviso apagado.' : 'Não consegui.')); rotear(); }, 'fant'))));
  trocar(c, cabecalho('Avisos', total ? (total === 1 ? '1 aviso não lido' : total + ' avisos não lidos') : 'tudo lido',
      btn('Marcar todos como lidos', async () => { const x = await chamar('avisos_lidos', { categoria: cat }); rapida(x.ok ? (x.marcados === 1 ? '1 aviso marcado como lido.' : (x.marcados || 0) + ' avisos marcados como lidos.') : 'Não consegui.'); rotear(); }, 'sec')),
    el('div', { class: 'pilha' },
      el('div', { class: 'filtros', role: 'toolbar', 'aria-label': 'Assunto' }, ['', ...CATEGORIAS].map(k => el('button', { type: 'button', 'aria-pressed': String(k === cat), onclick: () => ir('avisos' + (k ? '/' + k : '')) },
        k ? (NOME_ASSUNTO[k] || k) : 'Todos', nl[k] ? el('span', { class: 'n', text: nl[k] }) : null))),
      el('div', { class: 'linha-filtros' }, busca, soNaoLidos),
      cartao(null, null, lista.length ? avisosPorDia(lista.slice(0, est.avisos.ver || 50), linha) : vazio(filtro.busca || filtro.nao_lidos || cat ? 'Nenhum aviso com este filtro.' : 'Nenhum aviso.', 'avisos')),
      lista.length > (est.avisos.ver || 50) ? el('div', { class: 'acoes' }, btn('Mostrar mais 50', () => { est.avisos.ver = (est.avisos.ver || 50) + 50; rotear(); }, 'sec')) : null,
      el('div', { class: 'acoes-fim' },
        btn('Apagar os lidos', () => fazer('avisos_apagar_lidos', {}, { nivel: 2, titulo: 'Apagar os avisos lidos', texto: 'Os avisos já lidos saem da Central de vez. Os não lidos ficam.', botao: 'Apagar os lidos', perigo: true }), 'perigo-sec')),
      el('p', { class: 'mudo peq', text: 'Os avisos ficam 90 dias. Alertas e falhas também chegam por e-mail. Para testar o e-mail e a notificação: Mais › Segurança, "Mandar alerta de teste".' })));
};
// Um título por dia (Hoje, Ontem, quarta-feira, 29/10), o mais novo no alto.
function avisosPorDia(lista, linha) {
  const chave = v => { const d = new Date(String(v).replace(' ', 'T')); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return isNaN(d) ? '' : d.toISOString().slice(0, 10); };
  const hoje = hojeISO(), ontem = somaDias(hoje, -1), grupos = [];
  for (const a of lista) { const k = chave(a.recebido_em); if (!grupos.length || grupos[grupos.length - 1][0] !== k) grupos.push([k, []]); grupos[grupos.length - 1][1].push(a); }
  const nome = k => k === hoje ? 'Hoje' : k === ontem ? 'Ontem' : k ? new Date(k + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' }) : 'Sem data';
  return grupos.map(([k, itens]) => [el('h3', { class: 'aviso-dia', text: nome(k) }), el('ul', { class: 'lista' }, itens.map(linha))]);
}

TELAS.agregados = async c => {
  topo('Agregados de pacientes', [['Análise'], ['Agregados de pacientes']]);
  const r = await chamar('agregados'); if (falhou(c, r, 'Agregados de pacientes')) return;
  const cols = [['pacientes', 'Pacientes'], ['consultas_30d_ia', 'Consultas pela IA (30 d)'], ['consultas_30d_equipe', 'Pela equipe (30 d)'], ['lista_espera_ativa', 'Lista de espera'],
    ['documentos_30d', 'Documentos (30 d)'], ['preconsulta_30d', 'Perguntas antes de agendar (30 d)'], ['pesquisa_nota_media_90d', 'Nota média (90 d)'], ['relacionamento_30d', 'Relacionamento (30 d)']];
  trocar(c, cabecalho('Agregados de pacientes', 'só contagens e médias por clínica; nenhum dado de paciente'),
    cartao(null, null, el('div', { class: 'tabela-rolagem', tabindex: '0', 'aria-label': 'Tabela de agregados (role para o lado)' }, el('table', { class: 'dados-t' },
      el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Clínica' }), cols.map(([, n]) => el('th', { scope: 'col', text: n })))),
      el('tbody', {}, r.dados.clinicas.map(x => el('tr', {}, el('th', { scope: 'row', text: x.nome }), cols.map(([k]) => el('td', { class: 'num', text: x[k] == null ? '—' : fmtNum(x[k]) })))))))));
};

// ---------------------------------------------------------------- Leads (sql/124, DEC-264): um por pessoa, com o estado e o que a Maria fez
const LEAD_FONTE = { pedido: 'Pedido de demonstração', teste: 'Teste ao vivo', cadastro: 'Cadastro parado', chat: 'Chat do site' };
const LEAD_MOTIVO = { cliente: 'virou cliente', nao_quis: 'não quis', parou: 'pediu para parar', sem_retorno: 'sem retorno' };
const leadWa = tel => { const dig = String(tel || '').replace(/\D/g, ''); return dig ? 'https://wa.me/' + (dig.length <= 11 ? '55' + dig : dig) : null; };
const leadTel = tel => { const dig = String(tel || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, ''); return dig.length >= 10 ? `(${dig.slice(0, 2)}) ${dig.slice(2, 3)}••••-${dig.slice(-4)}` : (tel || ''); };
const leadIdade = h => h < 1 ? 'há menos de 1 hora' : h < 48 ? pl(h, 'hora', 'horas').replace(/^/, 'há ') : 'há ' + pl(Math.floor(h / 24), 'dia', 'dias');
const leadNome = l => [l.clinica, l.nome].filter(Boolean).join(' · ') || l.email || leadTel(l.telefone) || 'Lead';
const leadTipo = l => (l.fontes || []).map(f => LEAD_FONTE[f] || f).join(' e ') || 'Lead';
function leadEstado(l) {
  if (l.estado === 'sem_resposta') return l.horas >= 24 ? etq('Sem resposta há mais de 24 horas', 'atencao') : etq('Sem resposta', 'info');
  if (l.estado === 'conversa') return etq('Em conversa', 'ok');
  return etq('Encerrado: ' + (LEAD_MOTIVO[l.motivo] || 'encerrado'), l.motivo === 'cliente' ? 'ok' : '');
}
// "Já respondi": nível 1 sem janela (um toque), com "Desfazer" na mensagem rápida.
// O "Desfazer" das duas marcas é o mesmo: um toque, sem janela (nível 1), porque a marca não apaga nada.
const leadDesfazer = r => () => fazer('desfazer', { registro_id: r.registro_id }, { nivel: 1, ok: 'Desfeito.' });
async function leadMarcar(l) {
  const r = await fazer('lead_marcar', { id: l.id }, { nivel: 1, silencioso: true });
  if (r) rapida(leadNome(l) + ' marcado como em conversa.', leadDesfazer(r));
}
const LEAD_VISOES = [['', 'Sem resposta', 'sem_resposta'], ['conversa', 'Em conversa', 'conversa'], ['encerrados', 'Encerrados', 'encerrados']];

TELAS.leads = async (c, [visao]) => {
  if (visao && !LEAD_VISOES.some(v => v[0] === visao)) return telaLead(c, visao);
  const v = LEAD_VISOES.find(x => x[0] === (visao || '')) || LEAD_VISOES[0];
  topo('Leads', [['Leads']]);
  const r = await chamar('leads', { visao: v[2] }); if (falhou(c, r, 'Leads')) return;
  const d = r.dados, n = d.contagem || {};
  est.contadores.leads = Number(n.sem_resposta) || 0; montarNav();
  const filtros = el('div', { class: 'filtros', role: 'toolbar', 'aria-label': 'Filtrar leads' }, LEAD_VISOES.map(([rota, nome, k]) =>
    el('button', { type: 'button', 'aria-pressed': String(k === v[2]), onclick: () => ir('leads' + (rota ? '/' + rota : '')) }, nome, el('span', { class: 'n', text: fmtNum(n[k] || 0) }))));
  const item = l => el('li', {}, el('div', { class: 'linha' },
    el('button', { class: 'cresce', type: 'button', onclick: () => ir('leads/' + l.id) },
      el('span', { class: 't1 bloco', text: leadNome(l) }),
      el('span', { class: 't2 bloco', text: [leadTipo(l), leadIdade(l.horas), l.origem || 'direto'].join(' · ') })),
    el('div', { class: 'etqs' }, leadEstado(l)),
    l.estado !== 'encerrado' ? el('div', { class: 'direita' },
      leadWa(l.telefone) ? el('a', { class: 'btn sec', href: leadWa(l.telefone), target: '_blank', rel: 'noopener noreferrer', text: 'WhatsApp' }) : null,
      l.estado === 'sem_resposta' ? btn('Já respondi', () => leadMarcar(l), 'fant') : null) : null));
  const vazios = { sem_resposta: 'Nenhum lead esperando. Os novos chegam também por e-mail.', conversa: 'Nenhum lead em conversa.', encerrados: 'Nenhum lead encerrado nos prazos da Política.' };
  trocar(c, cabecalho('Leads', v[2] === 'encerrados' ? 'virou cliente, não quis, pediu para parar ou sem retorno' : 'pedidos de demonstração, testes ao vivo e cadastros parados'),
    el('div', { class: 'pilha' }, filtros,
      v[2] === 'sem_resposta' && Number(n.sem_resposta_24h) ? el('div', { class: 'aviso atencao', role: 'status' }, icone('alerta'), el('div', { text: pl(n.sem_resposta_24h, 'lead sem resposta há mais de 24 horas', 'leads sem resposta há mais de 24 horas') + '.' })) : null,
      cartao(null, null, (d.leads || []).length ? el('ul', { class: 'lista' }, d.leads.map(item)) : vazio(vazios[v[2]], v[2] === 'sem_resposta' ? 'ok' : 'leads'))));
};

async function telaLead(c, id) {
  topo('Lead', [['Leads', 'leads'], ['Lead']], 'leads');
  const r = await chamar('lead', { id }); if (falhou(c, r, 'Lead')) return;
  const l = r.dados, f = l.fontes_detalhe || [];
  topo(leadNome(l), [['Leads', 'leads'], [leadNome(l)]], 'leads');
  const de = tipo => f.find(x => x.fonte === tipo);
  const ped = de('pedido'), tst = de('teste'), cad = de('cadastro'), cht = de('chat');
  const ROT = { pedido: 'Pedido de demonstração', teste: 'Teste ao vivo', cadastro: 'Cadastro começado', chat: 'Pedido do chat', maria_avisada: 'Maria: avisada', maria_recebeu: 'Maria: recebeu',
    maria_nao_recebeu: 'Maria: não recebeu', marca_conversa: 'Você marcou: em conversa' };
  const linhaTxt = x => x.tipo === 'marca_encerrado' ? (x.motivo === 'parou' && x.por === 'maria' ? 'Pediu para parar (pela Maria). Não escreva de novo.' : 'Encerrado: ' + (LEAD_MOTIVO[x.motivo] || '')) :
    x.tipo === 'maria_nao_recebeu' ? 'Maria: não recebeu' + (x.codigo ? ' (' + x.codigo + ')' : '') : ROT[x.tipo] || x.tipo;
  const aberto = l.estado !== 'encerrado';
  const acoes = [leadWa(l.telefone) ? el('a', { class: 'btn pri', href: leadWa(l.telefone), target: '_blank', rel: 'noopener noreferrer', text: 'WhatsApp' }) : null,
    l.email ? el('a', { class: 'btn sec', href: 'mailto:' + l.email, text: 'E-mail' }) : null,
    aberto && l.estado === 'sem_resposta' ? btn('Já respondi', () => leadMarcar(l), 'sec') : null].filter(Boolean);
  const pediu = [
    ped ? ['Plano de interesse', (ped.detalhe || {}).plano_interesse || 'indeciso'] : null,
    ped ? ['Sistema de agenda', (ped.detalhe || {}).sistema_atual || '—'] : null,
    tst ? ['Teste ao vivo', [(tst.detalhe || {}).especialidade, pl((tst.detalhe || {}).mensagens, 'mensagem', 'mensagens'), (tst.detalhe || {}).marcou_consulta ? 'marcou uma consulta de exemplo' : 'não marcou'].filter(Boolean).join(' · ')] : null,
    cad ? ['Cadastro', [(cad.detalhe || {}).plano, (cad.detalhe || {}).ciclo].filter(Boolean).join(', ') || 'parado antes do plano'] : null,
    // O pedido do chat da Maria (rxsync-sistema DEC-266, sql/125): a dúvida fica só até a Maria receber (na reserva, 30 dias).
    cht ? ['Dúvida no chat', (cht.detalhe || {}).duvida || ((cht.detalhe || {}).entregue_em ? 'a Maria recebeu (o texto saiu daqui)' : '—')] : null,
    cht ? ['Quem responde', (cht.detalhe || {}).rota === 'maria' ? 'a Maria, no WhatsApp' : 'a equipe (a Maria estava fora)'] : null];
  const conversa = tst && Array.isArray((tst.detalhe || {}).conversa) ? tst.detalhe.conversa : [];
  trocar(c, cabecalho(leadNome(l), leadTipo(l), ...acoes),
    el('div', { class: 'pilha' },
      // A caixa marcada (no cadastro, no teste ou num pedido do chat de antes) é "Aceitou o WhatsApp"; o pedido do chat sem a
      // caixa (rxsync-sistema DEC-291, sql/143) é "Pediu resposta": a base é o pedido da pessoa, não uma autorização.
      el('div', { class: 'etqs' }, leadEstado(l), l.aceite_whatsapp ? etq('Aceitou o WhatsApp', 'ok')
        : f.some(x => x.fonte === 'chat' && (x.detalhe || {}).base_legal === 'pedido_do_titular') ? etq('Pediu resposta', 'ok') : null),
      el('div', { class: 'grade-2 iguais' },
        cartao('Quem', null, corpo(dados([['Nome', l.nome], ['Clínica', l.clinica], ['WhatsApp', leadTel(l.telefone)], ['E-mail', l.email],
          ['Origem', l.origem || 'direto'], ['Chegou', fmtHora(l.primeiro)]]))),
        cartao('O que pediu', null, corpo(dados(pediu), conversa.length ? el('details', { class: 'mt' }, el('summary', { text: 'Ver a conversa do teste' }),
          el('ul', { class: 'lista' }, conversa.map(t => el('li', {}, el('div', { class: 't2', text: (t.r === 'a' ? 'Assistente: ' : 'Pessoa: ') + String(t.t || '') }))))) : null,
          cad ? el('div', { class: 'acoes mt' }, btn('Abrir a ficha', () => irCliente(cad.ref), 'sec')) : null))),
      cartao('Linha do tempo', null, (l.linha || []).length ? el('ul', { class: 'lista' }, l.linha.map(x => el('li', {}, el('div', { class: 'linha' },
        el('div', { class: 'cresce t1', text: linhaTxt(x) }), el('div', { class: 'direita' }, el('span', { class: 'mudo num', text: fmtHora(x.quando) })))))) : vazio()),
      aberto ? el('div', { class: 'acoes-fim' }, el('span'), btn('Encerrar o lead', () => fazer('lead_encerrar', { id: l.id }, { nivel: 1, titulo: 'Encerrar o lead', botao: 'Encerrar', perigo: true,
        texto: 'O lead sai de Sem resposta e de Em conversa. Se a pessoa voltar pelo site, ele volta a Sem resposta (menos quando pediu para parar).',
        campos: [{ k: 'motivo', rot: 'Motivo', opcoes: [['nao_quis', 'Não quis'], ['parou', 'Pediu para parar'], ['sem_retorno', 'Sem retorno']], valor: 'sem_retorno' }],
        silencioso: true, depois: () => ir('leads') }).then(r => { if (r) rapida('Lead encerrado.', leadDesfazer(r)); }), 'perigo-sec')) : null));
}
