// ---------------------------------------------------------------- casca: seções, menu, caminho, busca e rotas (DEC-068)
ICONES.atualizar = 'M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v5h-5';
// Pedidos do Jean de 01/11/2026 (DEC-191): o menu lateral em 4 grupos, na ordem do trabalho. A barra do iPad
// em pé (trilho, 768 a 1023 px) e a do celular (< 768 px) têm cada uma a sua lista (TRILHO e BARRA); o resto fica em "Mais".
const SECOES = [
  { id: 'hoje', nome: 'Hoje', ic: 'hoje', grupo: 'Operação' },
  { id: 'clientes', nome: 'Clientes', ic: 'clientes', grupo: 'Operação' },
  // Os leads (sql/124, DEC-264): ação do dia, entre Clientes e Financeiro, e na barra e no trilho (Q-LD-5).
  { id: 'leads', nome: 'Leads', ic: 'leads', grupo: 'Operação', chave: 'tela_leads', escondeDesligada: true, desc: 'O funil do lead ao teste e à contratação, uma pessoa por etapa' },
  { id: 'financeiro', nome: 'Financeiro', ic: 'financeiro', grupo: 'Operação', chave: 'tela_dinheiro', desc: 'Receita, pagantes e cobranças' },
  { id: 'avisos', nome: 'Avisos', ic: 'avisos', grupo: 'Operação', chave: 'tela_avisos', desc: 'A central de avisos: o que aconteceu, com o texto' },
  { id: 'crescimento', nome: 'Crescimento', ic: 'crescimento', grupo: 'Análise', chave: 'tela_funil', desc: 'Os números do funil e dos leads' },
  { id: 'metricas', nome: 'Métricas', ic: 'metricas', grupo: 'Análise', chave: 'tela_metricas', desc: 'Receita do mês, ticket médio, conversão e custo de IA' },
  { id: 'uso', nome: 'Uso e limites', ic: 'uso', grupo: 'Análise', chave: 'tela_uso', desc: 'Mensagens × franquia por clínica' },
  { id: 'agregados', nome: 'Agregados de pacientes', ic: 'agregados', grupo: 'Análise', chave: 'tela_agregados_pacientes', escondeDesligada: true, desc: 'Contagens e médias por clínica' },
  { id: 'sistema', nome: 'Saúde do sistema', curto: 'Sistema', ic: 'sistema', grupo: 'Sistema', chave: 'tela_sistema', desc: 'Falhas, SQL aplicados, WhatsApp e integrações' },
  { id: 'seguranca', nome: 'Segurança', ic: 'seguranca', grupo: 'Sistema', chave: 'tela_sessoes', desc: 'Aparelhos conectados e registro de 12 meses' },
  { id: 'api', nome: 'API (Enterprise)', ic: 'api', grupo: 'Sistema', chave: 'tela_chaves_api', desc: 'Chaves e limites por clínica' },
  { id: 'ajustes', nome: 'Ajustes da Central', ic: 'ajustes', grupo: 'Sistema', desc: 'Liga e desliga telas e edições, aparência' }
];
const TRILHO = ['hoje', 'clientes', 'leads', 'avisos', 'financeiro'];   // iPad em pé
const BARRA = ['hoje', 'clientes', 'leads', 'avisos'];         // celular
const naLista = l => l.map(id => SECOES.find(s => s.id === id)).filter(s => s && visivel(s));
// Com o CRM dos leads ligado (tela_leads_crm, rxsync-sistema DEC-458), Leads aparece mesmo com a chave antiga desligada.
const visivel = s => !(s.escondeDesligada && !ligada(s.chave)) || (s.id === 'leads' && crmLigado());
const TELAS = {};
est.contadores = {};
function ir(rota) { if (location.hash === '#' + rota) rotear(); else location.hash = rota; }
function secaoAtiva() { const [a, id] = (location.hash || '#hoje').slice(1).split('/');
  // A ficha é uma só; a de quem ainda não paga pertence a Leads (rxsync-sistema DEC-458).
  if (a === 'clientes' && id && ehLead(decodeURIComponent(id))) return 'leads';
  return a === 'mais' ? 'mais' : (SECOES.find(s => s.id === a) || { id: 'hoje' }).id; }
est.quadros = {};   // cliente_id → 'leads' ou 'clientes': o quadro em que a clínica está; sem ele (o servidor de antes), vale a relação
est.relacao = {};   // cliente_id → 'lead' ou 'cliente', dito pelo servidor na lista e na ficha
const ehLead = id => crmLigado() && (est.quadros[id] ? est.quadros[id] === 'leads' : est.relacao[id] === 'lead');
function montarNav() {
  // IA da Central (DEC-145): o balão do canto de baixo (rxsync-sistema DEC-326, no lugar do ícone do alto), só com a chave
  // tela_assistente ligada; some com a conversa aberta.
  const bal = $('btn-assistente');
  if (!ligada('tela_assistente')) { if (bal) bal.remove(); }
  else if (!bal) $('app').append(el('button', { class: 'balao-ia', id: 'btn-assistente', type: 'button', 'aria-label': 'Assistente', 'aria-expanded': String(ia.aberto), 'aria-controls': 'assistente', onclick: alternarAssistente },
    icone('assistente'), el('span', { class: 'balao-rotulo', text: 'Assistente' })));
  $('app').classList.toggle('com-balao', ligada('tela_assistente'));   // o fim da tela rola acima do balão
  const ativa = secaoAtiva(); const trilho = naLista(TRILHO), barra = naLista(BARRA);
  // AF-24 (DEC-275): o "Mais" soma o número das seções que ficam nele (hoje, a Saúde do sistema), como o menu do computador.
  const contMais = fora => { const n = SECOES.filter(s => visivel(s) && !fora.some(f => f.id === s.id)).reduce((t, s) => t + (Number(est.contadores[s.id]) || 0), 0);
    return n ? el('span', { class: 'contador', text: n, 'aria-label': n + ' pendências' }) : null; };
  // só o contador do Hoje é vermelho (um aviso por vez, rxsync-sistema DEC-367); os outros ficam em cinza
  const cont = id => est.contadores[id] ? el('span', { class: id === 'hoje' ? 'contador alarme' : 'contador', text: est.contadores[id], 'aria-label': est.contadores[id] + (id === 'avisos' ? (est.contadores[id] === 1 ? ' aviso pede ação' : ' avisos pedem ação') : ' pendências') }) : null;
  const lat = $('lateral');
  trocar(lat, el('div', { class: 'cab' }, el('img', { class: 'marca', src: '/assets/icones/rxsync-192.png', alt: '', width: '32', height: '32' }), el('div', { class: 'nome' }, 'Central RXSync', el('small', { text: 'Administração' })),
    el('button', { class: 'btn-ic', type: 'button', 'aria-label': est.recolhida ? 'Abrir o menu' : 'Recolher o menu', 'aria-expanded': String(!est.recolhida), onclick: () => { est.recolhida = !est.recolhida; q.abriu = !est.recolhida; q.recolhi = false; $('app').classList.toggle('recolhida', est.recolhida); montarNav(); } }, icone(est.recolhida ? 'expandir' : 'recolher'))));
  let grupo = '';
  for (const s of SECOES.filter(visivel)) {
    if (s.grupo !== grupo) { grupo = s.grupo; lat.append(el('div', { class: 'grupo-nav', text: grupo })); }
    lat.append(el('button', { class: 'item-nav', type: 'button', 'aria-current': ativa === s.id ? 'page' : null, title: est.recolhida ? s.nome : null, 'aria-label': est.recolhida ? s.nome : null, onclick: () => ir(s.id) },
      icone(s.ic), el('span', { class: 'rotulo', text: s.nome }), cont(s.id)));
  }
  lat.append(el('div', { class: 'rodape' }, el('button', { class: 'item-nav', type: 'button', 'aria-label': est.recolhida ? 'Sair' : null, onclick: sair }, icone('sair'), el('span', { class: 'rotulo', text: 'Sair' }))));
  trocar($('trilho'), el('img', { class: 'marca', src: '/assets/icones/rxsync-192.png', alt: '', width: '32', height: '32', 'aria-hidden': 'true' }),
    ...trilho.map(s => el('button', { type: 'button', 'aria-current': ativa === s.id ? 'page' : null, onclick: () => ir(s.id) }, icone(s.ic, 'g'), s.curto || s.nome, cont(s.id))),
    el('button', { type: 'button', 'aria-current': !trilho.some(s => s.id === ativa) ? 'page' : null, onclick: () => ir('mais') }, icone('mais', 'g'), 'Mais', contMais(trilho)), el('div', { class: 'espaco' }),
    el('button', { type: 'button', onclick: sair }, icone('sair', 'g'), 'Sair'));
  trocar($('barra'), ...barra.map(s => el('button', { type: 'button', 'aria-current': ativa === s.id ? 'page' : null, onclick: () => ir(s.id) },
    el('span', { class: 'pilula' }, icone(s.ic)), s.curto || s.nome, cont(s.id))),
    el('button', { type: 'button', 'aria-current': !barra.some(s => s.id === ativa) ? 'page' : null, onclick: () => ir('mais') }, el('span', { class: 'pilula' }, icone('mais')), 'Mais', contMais(barra)));
}
// Barra de cima: no celular, voltar + título; no iPad e no computador, o caminho e a busca. AF-5: a seção que no celular
// se abre pelo Mais (fora da BARRA) tem o "‹ Voltar" para o Mais, só no celular (o "Mais" da barra continua valendo).
function topo(titulo, caminho, voltar) {
  document.title = titulo + ' · Central RXSync';
  const secao = secaoAtiva(), doMais = !voltar && secao !== 'mais' && !BARRA.includes(secao);
  trocar($('topo'), 
    voltar ? el('button', { class: 'btn-ic', type: 'button', 'aria-label': 'Voltar', onclick: () => ir(voltar) }, icone('voltar'))
      : doMais ? el('button', { class: 'btn-ic so-celular', type: 'button', 'aria-label': 'Voltar', title: 'Voltar para Mais', onclick: () => ir('mais') }, icone('voltar'))
      : el('img', { class: 'marca marca-topo', src: '/assets/icones/rxsync-192.png', alt: '', width: '32', height: '32', 'aria-hidden': 'true' }),
    el('div', { class: 'titulo', text: titulo }),
    el('nav', { class: 'migalhas', 'aria-label': 'Onde estou' }, el('ol', {}, caminho.map(([nome, rota], i) => el('li', {}, i ? icone('seta', 'p') : null,
      rota ? el('a', { href: '#' + rota, text: nome }) : el('span', { 'aria-current': 'page', text: nome }))))),
    el('button', { class: 'busca-campo', type: 'button', onclick: abrirBusca }, icone('busca', 'p'), crmLigado() ? 'Buscar pessoa, clínica ou tela' : 'Buscar clínica, código ou tela', el('kbd', { text: '⌘K' })),
    el('button', { class: 'btn-ic btn-busca', type: 'button', 'aria-label': 'Buscar clínica ou tela', onclick: abrirBusca }, icone('busca')),
    el('button', { class: 'btn-ic', type: 'button', 'aria-label': 'Atualizar', title: 'Atualizar', onclick: () => { est.clientes = null; rotear(); } }, icone('atualizar')));
}
async function rotear() {
  if (!est.sessao) return;
  const [nome, ...resto] = (location.hash || '#hoje').slice(1).split('/').map(x => { try { return decodeURIComponent(x); } catch (e) { return x; } });
  const t = TELAS[nome] ? nome : 'hoje';
  montarNav();
  trocar($('camada')); sairDoQuadro(t === 'leads' || (t === 'clientes' && (!resto[0] || ['sairam', 'precisa'].includes(resto[0]))));
  const c = $('conteudo'); trocar(c, esqueleto());
  try { await TELAS[t](c, resto); } catch (e) { trocar(c, el('div', { class: 'aviso perigo', role: 'alert' }, icone('alerta'), el('div', {}, el('b', { text: 'Algo deu errado nesta tela. ' }), 'Toque em Atualizar para tentar de novo.'))); }
  c.focus({ preventScroll: true });
}
// Tela desligada ou com erro: mostra o motivo e o caminho para resolver (a chave pelo nome de Ajustes, e o botão leva até
// ela, AF-16).
function falhou(c, r, titulo) {
  if (r.desligada) { trocar(c, cabecalho(titulo || 'Tela desligada'), cartao(null, null, vazio(NOME_CHAVE[r.chave] ? 'Esta tela está desligada. Para ver, ligue "' + NOME_CHAVE[r.chave] + '" em Ajustes da Central.' : 'Esta tela está desligada em Ajustes da Central.', 'ajustes'), el('div', { class: 'corpo acoes' }, btn('Abrir Ajustes da Central', () => ir(r.chave ? 'ajustes/' + r.chave : 'ajustes'), 'pri')))); return true; }
  if (!r.ok) { trocar(c, cabecalho(titulo || 'Não consegui carregar'), el('div', { class: 'aviso perigo', role: 'alert' }, icone('alerta'), el('div', { text: r.mensagem || 'Não consegui carregar.' })), el('div', { class: 'acoes mt' }, btn('Tentar de novo', () => rotear(), 'pri'))); return true; }
  return false;
}
const cabecalho = (titulo, sobre, ...acoes) => el('div', { class: 'cabecalho' }, el('div', { class: 'texto' }, sobre ? el('p', { class: 'sobretitulo', text: sobre }) : null, el('h1', { text: titulo })), acoes.length ? el('div', { class: 'acoes' }, acoes) : null);
window.addEventListener('hashchange', rotear);
document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && est.sessao && !$('app').hidden) { e.preventDefault(); abrirBusca(); } });
// Ao voltar para a Central (iPad acordou), confere se a sessão ainda vale e atualiza as chaves.
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && est.sessao && !$('app').hidden) carregarConfig(); });

// ---------------------------------------------------------------- busca global (clínicas e telas)
async function listaClientes() {
  if (est.clientes) return est.clientes;
  if (!ligada('tela_clientes')) return [];
  const r = await chamar('clientes');
  est.clientes = r.ok ? r.dados.clientes : [];
  for (const x of est.clientes) { if (x.relacao) est.relacao[x.cliente_id] = x.relacao; if (x.quadro) est.quadros[x.cliente_id] = x.quadro; }
  return est.clientes;
}
function abrirBusca() {
  const inp = el('input', { type: 'search', placeholder: crmLigado() ? 'Pessoa, clínica ou tela' : 'Clínica, código (CLI-…) ou tela', 'aria-label': 'Buscar', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'go', 'aria-controls': 'busca-res' });
  const res = el('div', { class: 'resultados', id: 'busca-res', role: 'listbox', 'aria-label': 'Resultados' });
  let itens = [], sel = 0, fechar, leads = [], espera, vez = 0;
  const telas = [...SECOES.filter(visivel).map(s => ({ nome: s.nome, desc: s.desc || '', rota: s.id, ic: s.ic })),
    { nome: 'Registro', desc: 'Entradas e edições (12 meses)', rota: 'seguranca/registro', ic: 'seguranca' }];
  const desenhar = clientes => {
    const q = semAcento(inp.value);
    const cl = (clientes || []).filter(x => !q || semAcento(x.nome + ' ' + x.cliente_id).includes(q)).slice(0, 8);
    const tl = telas.filter(t => q && semAcento(t.nome + ' ' + t.desc).includes(q)).slice(0, 5);
    // Com o CRM (rxsync-sistema DEC-458), quem ainda não tem conta também é achado aqui, pelo nome ou pelo telefone.
    const ld = q ? leads.filter(l => !l.cliente_id).slice(0, 8) : [];
    itens = [...ld.map(l => ({ rota: 'leads/' + encodeURIComponent(l.lead), no: el('button', { class: 'linha', type: 'button', role: 'option', tabindex: '-1' }, el('span', { class: 'icone-caixa' }, icone('leads')),
        el('div', { class: 'cresce' }, el('div', { class: 't1', text: crmPessoa(l) }), el('div', { class: 't2', text: l.coluna ? qNomeCol(l.quadro || 'leads', l.coluna) : crmEtapa(l.etapa_codigo) }))) })),
      ...cl.map(x => ({ rota: 'clientes/' + encodeURIComponent(x.cliente_id), no: el('button', { class: 'linha cli', type: 'button', role: 'option', tabindex: '-1' },
      el('span', { class: 'avatar ' + tomDe(x), text: iniciais(x.nome), 'aria-hidden': 'true' }), el('div', { class: 'cresce' }, el('div', { class: 't1', text: x.nome }), el('div', { class: 't2', text: x.cliente_id + ' · ' + planoMostrado(x) })), etq(rotuloStatus(x), tomDe(x))) })),
      ...tl.map(t => ({ rota: t.rota, no: el('button', { class: 'linha', type: 'button', role: 'option', tabindex: '-1' }, el('span', { class: 'icone-caixa' }, icone(t.ic)), el('div', { class: 'cresce' }, el('div', { class: 't1', text: t.nome }), el('div', { class: 't2', text: t.desc }))) }))];
    sel = 0;
    const a = ld.length, b = a + cl.length;
    trocar(res, a ? el('p', { class: 'menu-grupo', text: 'Leads' }) : null, ...itens.slice(0, a).map(i => i.no), cl.length ? el('p', { class: 'menu-grupo', text: 'Clínicas' }) : null, ...itens.slice(a, b).map(i => i.no),
      tl.length ? el('p', { class: 'menu-grupo', text: 'Telas' }) : null, ...itens.slice(b).map(i => i.no),
      itens.length ? null : vazio(q ? 'Nada encontrado para "' + inp.value.trim() + '".' : 'Digite o nome ou o código da clínica.', 'busca'));
    itens.forEach((it, k) => { it.no.onclick = () => { fechar(); ir(it.rota); }; it.no.setAttribute('aria-selected', String(k === sel)); });
  };
  inp.addEventListener('keydown', e => {
    if (!itens.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : itens.length - 1)) % itens.length; itens.forEach((it, k) => it.no.setAttribute('aria-selected', String(k === sel))); itens[sel].no.scrollIntoView({ block: 'nearest' }); }
    if (e.key === 'Enter') { e.preventDefault(); fechar(); ir(itens[sel].rota); }
  });
  fechar = janela(el('div', { class: 'paleta', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Buscar' },
    el('div', { class: 'busca' }, icone('busca'), inp, el('button', { class: 'btn-ic', type: 'button', 'aria-label': 'Fechar', onclick: () => fechar() }, icone('fechar'))), res), { cheia: true });
  inp.dataset.foco = '1';
  desenhar(est.clientes);
  const buscarLeads = clientes => {
    clearTimeout(espera); const minha = ++vez, q = inp.value.trim(); if (q.length < 2) { leads = []; return; }
    espera = setTimeout(async () => { const r = await chamar('crm_leads', { visao: 'funil', busca: q }); if (minha !== vez || !inp.isConnected) return; leads = (r.ok && r.dados && r.dados.leads) || []; desenhar(clientes); }, 350);
  };
  listaClientes().then(l => { inp.oninput = () => { if (crmLigado()) buscarLeads(l); desenhar(l); }; inp.oninput(); });
}
// Situação da clínica: tom da etiqueta (cor + ponto + palavra, nunca só cor).
const tomStatus = s => { const t = String(s || ''); return /^(Ativo|Pago)$/.test(t) ? 'ok' : /Em teste/.test(t) ? 'info' : /Suspenso|Cancelado|apagados|encerrado/i.test(t) ? 'perigo' : 'atencao'; };
