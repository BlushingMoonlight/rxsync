// ---------------------------------------------------------------- estado do painel
// VAL: os 74 campos como o servidor guardou. REC: o que vale para a clínica (recursos do "abrir", DEC-063). PAPEL: dono
// ou equipe (DEC-115). Plano, papel e permissão vêm do servidor; a tela nunca decide sozinha (quem recusa é o banco).
const VAL = {}, RO = {};
let REC = null, PAPEL = 'dono', CONTA = {}, PAUSA = null, TERMOS = null, LIMITE_CATALOGO = 500;
// rxsync-sistema DEC-352: o WhatsApp da clínica em Hoje. fase: '' (o que o servidor diz), 'reconectando' (entre o
// "Reconectar" e o status conectado; só da tela) ou 'voltou' (conectou; a vigia religa a assistente em até 5 minutos).
const ZAPH = { fase: '', msg: '' };
const sem = k => !!REC && REC[k] !== true;
const ehDono = () => PAPEL !== 'equipe';
const ligado = k => String(VAL[k] || '').trim().toUpperCase() === 'SIM';

// ---------------------------------------------------------------- telas e rotas (o endereço fica no #, para o voltar do celular)
// Cada tela é montada uma vez (montar) e atualizada a cada visita (entrar). Rota com parâmetro: pacientes/ficha/PAC-1.
const TELAS = {};
const tela = (rota, def) => { TELAS[rota] = { area: rota.split('/')[0], ...def }; };
const AREAS = [['hoje', 'Hoje', 'hoje'], ['agenda', 'Agenda', 'agenda'], ['pacientes', 'Pacientes', 'pacientes'], ['assistente', 'Assistente', 'assistente']];
const areasVisiveis = () => AREAS.filter(a => a[0] !== 'pacientes' || !sem('pacientes'));
function ir(rota) { if (location.hash === '#' + rota) rotear(); else location.hash = rota; }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-ir]');
  if (!b) return;
  e.preventDefault();
  if (b.closest('#painelChat')) chatFechar();
  if (b.closest('.veu')) while (JANELAS.length) JANELAS[JANELAS.length - 1]();
  ir(b.getAttribute('data-ir'));
});
function rotaAtual() {
  const partes = (location.hash || '#hoje').slice(1).split('/');
  for (let n = partes.length; n > 0; n--) { const k = partes.slice(0, n).join('/'); if (TELAS[k]) return { rota: k, param: partes.slice(n).join('/') }; }
  return { rota: 'hoje', param: '' };
}
// Molde D no iPad deitado e no computador: Conta e Assistente viram menu de assuntos à esquerda (a própria tela de
// entrada da área) e a página aberta à direita; na entrada da área, abre o primeiro assunto.
const MOLDE_D = { conta: () => ehDono() ? 'conta/assinatura' : 'conta/whatsapp', assistente: () => 'assistente/clinica' };
const LARGO = window.matchMedia('(min-width: 1024px)');
function montarTela(rota) {
  const t = TELAS[rota];
  if (!t.sec) { t.sec = el('section', { 'data-tela': rota }); if (t.montar) anexar(t.sec, t.montar(t.sec)); $('telas').append(t.sec); }
  return t;
}
function rotear() {
  if ($('app').hidden) return;
  const { rota, param } = rotaAtual(), t = TELAS[rota];
  document.body.dataset.area = t.area;
  document.querySelectorAll('[data-area]').forEach(b => { if (b.dataset.area === t.area) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  const d = LARGO.matches && MOLDE_D[t.area] && TELAS[t.area] ? t.area : null;
  const rotaAberta = d && rota === d ? MOLDE_D[d]() : rota, aberta = montarTela(rotaAberta), raiz = d ? montarTela(d) : null;
  if (raiz) raiz.sec.classList.add('assuntos');
  document.body.classList.toggle('com-assuntos', !!d);
  document.querySelectorAll('#telas > section').forEach(s => { s.hidden = s !== aberta.sec && !(raiz && s === raiz.sec); });
  if (raiz) {
    if (raiz.entrar) entrarSeguro(raiz, '', raiz.sec);
    raiz.sec.querySelectorAll('[data-ir]').forEach(b => { const sim = b.getAttribute('data-ir') === rotaAberta; b.classList.toggle('selecionada', sim); if (sim) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  }
  if (aberta.entrar) entrarSeguro(aberta, rotaAberta === rota ? param : '', aberta.sec);
  if (typeof faixasAtualizar === 'function') faixasAtualizar();   // rxsync-sistema DEC-317: a faixa da pausa depende da tela
  window.scrollTo(0, 0);
}
// Rede de segurança: se o entrar() de uma tela falhar (erro na hora ou promessa recusada), a tela nunca fica vazia sem
// aviso. Mostra "Não consegui abrir esta tela.", "Tentar de novo" e, pequeno, o nome do erro e a função (sem dado nenhum
// da clínica ou de paciente), para o print.
function entrarSeguro(t, param, sec) {
  const falhou = e => {
    const nome = String((e && e.name) || 'Erro').slice(0, 40), onde = String(((e && e.stack) || '').split('\n').map(l => (l.match(/^\s*(?:at\s+)?([\w$.]+)[\s@(]/) || [])[1]).find(f => f && !/^(entrarSeguro|rotear|Promise|async)$/.test(f)) || '').slice(0, 40);
    let caixa = sec.querySelector(':scope > .tela-falhou');
    if (!caixa) { caixa = el('div', { class: 'tela-falhou bloco' }); sec.append(caixa); }
    trocar(caixa, aviso('perigo', 'Não consegui abrir esta tela.'), el('div', { class: 'pilha' }, btn('Tentar de novo', () => { caixa.remove(); entrarSeguro(t, param, sec); }, 'sec')),
      el('p', { class: 'mudo peq', text: nome + (onde ? ' · ' + onde : '') }));
  };
  const velha = sec.querySelector(':scope > .tela-falhou'); if (velha) velha.remove();
  try { const r = t.entrar(param, sec); if (r && typeof r.then === 'function') r.catch(falhou); } catch (e) { falhou(e); }
}
window.addEventListener('hashchange', rotear);
LARGO.addEventListener('change', () => rotear());
// Cabeçalho de tela: onde estou, a ação principal (fixa embaixo no celular, no alto no iPad) e o ⋯ do que é raro.
function cabTela(titulo, op) {
  op = op || {};
  return [op.voltar ? el('button', { class: 'voltar', type: 'button', 'data-ir': op.voltar[0] }, icone('voltar'), op.voltar[1]) : null,
    el('div', { class: 'cab-tela' }, el('h1', { text: titulo }), op.acao ? op.acao : null, op.extra || null, op.mais ? maisMenu(op.mais) : null),
    op.sub ? el('p', { class: 'subtitulo', text: op.sub }) : null];
}
// ⋯ Mais: o que é raro, perto do que ele afeta, sempre com o mesmo ícone.
function maisMenu(itens) {
  return el('button', { class: 'btn-ic', type: 'button', 'aria-label': 'Mais', 'aria-haspopup': 'dialog', id: itens.id || null, onclick: () => {
    const f = folha('Mais', el('div', { class: 'lista' }, itens.lista.filter(Boolean).map(([t, ic, fn]) => el('button', { class: 'linha', type: 'button', onclick: () => { f.fechar(); fn(); } },
      el('span', { class: 'ic' }, icone(ic)), el('span', { class: 'tx' }, el('span', { class: 't1', text: t })))))); } }, icone('mais'));
}
// Ação principal da tela: botão no cabeçalho (iPad e computador) e fixo embaixo (celular).
function acaoPrincipal(texto, fn, ic, id) {
  return [el('button', { class: 'btn pri acao-tela', type: 'button', onclick: fn, id: id ? id + 'Topo' : null }, icone(ic || 'soma', 'p'), texto),
    el('button', { class: 'btn pri acao-fixa so-celular', type: 'button', onclick: fn, id: id || null }, icone(ic || 'soma', 'p'), texto)];
}

// ---------------------------------------------------------------- navegação: barra de baixo (celular), trilho (iPad em pé) e lateral
function montarNav() {
  const item = (a, comNome) => el('button', { type: 'button', 'data-area': a[0], onclick: () => ir(a[0]) }, icone(a[2]), el('span', { text: a[1] }),
    a[0] === 'agenda' ? el('span', { class: 'selo-cont', 'data-selo-agenda': '', hidden: true }) : null);
  trocar($('navBarra'), areasVisiveis().map(a => item(a)));
  trocar($('navTrilho'), areasVisiveis().map(a => item(a)), item(['conta', 'Conta', 'conta']));
  trocar($('navLateral'), areasVisiveis().map(a => item(a)));
  trocar($('navLateralPe'), item(['conta', 'Conta', 'conta']));
  trocar($('btnBusca'), icone('busca')); trocar($('btnConta'), icone('conta'));
  trocar($('btnBalao'), icone('chat'), el('span', { class: 'balao-rotulo', text: 'Assistente de gestão' }), el('span', { class: 'selo-cont', id: 'balaoSelo', hidden: true }));
  $('btnConta').setAttribute('data-area', 'conta');
  $('btnBalao').hidden = sem('assistente_painel');   // rxsync-sistema DEC-326: o balão em todos os planos
}
$('btnConta').addEventListener('click', () => ir('conta'));
$('btnBusca').addEventListener('click', () => buscaAbrir());
$('btnBalao').addEventListener('click', () => chatAbrir());
document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && !$('app').hidden) { e.preventDefault(); buscaAbrir(); } });
// Teclado aberto no celular: esconde a barra de baixo e o botão fixo.
document.addEventListener('focusin', e => { if (e.target.matches('input, select, textarea')) document.body.classList.add('teclado'); });
document.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement || !document.activeElement.matches('input, select, textarea')) document.body.classList.remove('teclado'); }, 50));

// ---------------------------------------------------------------- estado da assistente (no alto de todas as telas, tocável)
// Nunca conectou o WhatsApp (#225, item 22; rxsync-sistema DEC-352: o whatsapp_estado do 24).
const semWhats = () => { const c = CONTA || {}; return c.whatsapp_estado === 'nunca_conectou' || ((c.no_ar === false || c.situacao === 'teste_aguardando') && !c.golive_parado && c.whatsapp_estado !== 'conectado'); };
// rxsync-sistema DEC-334: a pausa da Central (a pedido, cobrança) vale também no teste grátis ("Em teste"): nunca "atendendo".
// O "Em teste" só conta com a assistente já no ar: a conta nova ("Em teste", sem go-live) mostra o que falta, nunca a pausa.
function pausada() { const c = CONTA || {}; return !!(PAUSA && PAUSA.ativo === false && PAUSA.pausa_motivo !== 'desconectado' && (PAUSA.status === 'Ativo' || (PAUSA.status === 'Em teste' && c.no_ar !== false && c.situacao !== 'teste_aguardando'))); }
// rxsync-sistema DEC-331: conectou, responde. A parada pela desconexão do WhatsApp volta sozinha ao reconectar, sem botão.
// A suspensa e a do teste encerrado não voltam com a reconexão: com elas, o texto é o da situação, nunca "volta sozinha".
function desconectada() { const c = CONTA || {}; return ZAPH.fase !== 'voltou' && !!((PAUSA && PAUSA.ativo === false && PAUSA.pausa_motivo === 'desconectado') || ((c.whatsapp_desconectado || ['desconectado', 'precisa_ler'].includes(c.whatsapp_estado)) && !['suspenso', 'teste_encerrado'].includes(c.situacao))); }
function pausaQuando(t) { const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}:\d{2})/.exec(t || ''); return m ? m[3] + '/' + m[2] + ' às ' + m[4] : ''; }
// rxsync-sistema DEC-317 e DEC-334: quem pausou, quando e o que fazer. O painel não pausa nem retoma: toda pausa é da
// RXSync (a pedido da clínica ou pela RXSync), e a volta é falando com a RXSync.
function pausaTexto() {
  const desde = pausaQuando(PAUSA && PAUSA.pausada_em), m = PAUSA && PAUSA.pausa_motivo, efeito = ' Ela não responde os pacientes no WhatsApp: as mensagens chegam para a equipe responder, e os lembretes e avisos automáticos também param.';
  // A pausa antiga feita pelo painel, antes da DEC-334: o painel não retoma mais.
  if (m === 'painel') return 'Pausada pelo painel' + (desde ? ' em ' + desde : '') + ', antes de o painel deixar de pausar.' + efeito + ' Para ela voltar, fale com a RXSync respondendo um e-mail nosso.';
  if (m === 'pedido') return 'Pausada pela RXSync a pedido da clínica' + (desde ? ' em ' + desde : '') + '.' + efeito + ' Para ela voltar, fale com a RXSync respondendo um e-mail nosso.';
  return 'Pausada pela RXSync.' + efeito + ' Para ela voltar, fale com a RXSync respondendo um e-mail nosso.';
}
// rxsync-sistema DEC-451: o teste combinado para contar da volta da clínica (o primeiro dia aberto na agenda).
const voltaTexto = () => CONTA.teste_volta === 'sem_data' ? 'da volta do atendimento' : 'de ' + CONTA.teste_volta + ', a volta do atendimento';
function estadoAssistente() {
  const c = CONTA || {}, s = c.situacao;
  // DEC-166 (rxsync-sistema sql/068): o teste novo libera tudo do Gestão; o servidor diz em recursos.teste_gestao.
  const gestaoNoTeste = REC && REC.teste_gestao === true ? ' Durante o teste, tudo do plano Gestão está liberado.' : '';
  // rxsync-sistema DEC-317 e DEC-334: a pausa em palavra, com quem pausou e quando, sem botão (Hoje e Conta › WhatsApp da clínica).
  if (pausada()) return { ponto: 'off', curto: 'Assistente pausada', t1: 'A assistente está pausada', t2: pausaTexto(), cartao: true };
  // rxsync-sistema DEC-352: entre o "Reconectar" e a assistente de volta, o estado do alto diz em palavra onde está.
  if (ZAPH.fase === 'reconectando') return { ponto: 'alerta', curto: 'Reconectando', t1: 'Reconectando', t2: 'Esperando o WhatsApp ler o código…', zap: true };
  if (ZAPH.fase === 'voltou') return { ponto: 'alerta', curto: 'Voltando', t1: 'Conectado', t2: 'A assistente volta a responder sozinha em até 5 minutos.', zap: true };
  // rxsync-sistema DEC-331: desconectou, parou; conectou de novo, volta sozinha.
  if (desconectada() && !semWhats()) return { ponto: 'off', curto: 'Desconectado', t1: 'Desconectado, a assistente parou', t2: 'Ela volta a responder sozinha quando o WhatsApp da clínica conectar de novo.', zap: true };
  if (s === 'em_teste') { const d = c.dias_restantes; return { ponto: 'on', curto: 'Em teste grátis', t1: 'Teste grátis: ' + (d === 0 ? 'termina hoje' : d === 1 ? 'termina amanhã' : d == null ? 'em andamento' : 'faltam ' + d + ' dias'), t2: 'A assistente está atendendo no WhatsApp da clínica.' + gestaoNoTeste, cartao: true, acao: ['Pagar', 'conta/assinatura'] }; }
  // rxsync-sistema DEC-315: o WhatsApp conectou, mas o go-live não aconteceu (o 23 não achou a caixa); a RXSync foi avisada.
  if (c.golive_parado === true) return { ponto: 'alerta', curto: 'Ainda não está no ar', t1: 'A assistente ainda não está no ar', t2: 'O WhatsApp da clínica está conectado, mas falta a RXSync terminar de ligar a assistente. Se não ligar em alguns minutos, a RXSync é avisada e fala com você pelo e-mail da clínica. Até lá, ela não responde os pacientes.', cartao: true };
  if (s === 'teste_aguardando') return { ponto: 'alerta', curto: 'Falta conectar', t1: 'Falta conectar o WhatsApp', t2: 'A assistente começa a responder os pacientes assim que o WhatsApp da clínica conectar. ' + (c.teste_volta ? 'Os 7 dias de teste contam a partir ' + voltaTexto() + '.' : 'Os 7 dias de teste só começam a contar quando a assistente entrar no ar.') + gestaoNoTeste, zap: true };
  if (s === 'teste_encerrado') return { ponto: 'off', curto: 'Assistente parada', t1: 'O teste terminou e a assistente está parada', t2: 'As mensagens chegam para a sua equipe. Seus dados ficam guardados por 15 dias.', cartao: true, acao: ['Pagar o teste agora', 'conta/assinatura'] };
  if (s === 'suspenso') return { ponto: 'off', curto: 'Assistente suspensa', t1: 'Assistente suspensa por falta de pagamento', t2: 'As mensagens chegam para a sua equipe. Para ela voltar, pague a mensalidade em aberto ou fale com a RXSync respondendo um e-mail nosso.', acao: ['Pagar', 'conta/assinatura'] };
  if (c.no_ar === false) return { ponto: 'alerta', curto: 'Falta conectar', t1: 'Falta conectar o WhatsApp', t2: 'A assistente começa a responder os pacientes assim que o WhatsApp da clínica conectar. Enquanto isso, dá para conversar com ela no teste.', zap: true };
  return { ponto: 'on', curto: 'Conectado', t1: 'Conectado, a assistente está respondendo', t2: 'Respondendo pacientes no WhatsApp da clínica, 24 horas por dia.' };
}
function estadoMostrar() {
  const e = estadoAssistente();
  document.querySelectorAll('[data-ponto]').forEach(p => { p.className = 'ponto ' + e.ponto; });
  document.querySelectorAll('[data-estado-curto]').forEach(p => { p.textContent = e.curto; });
  if (TELAS.hoje && TELAS.hoje.sec && !TELAS.hoje.sec.hidden) hojeRender();
  if (TELAS.assistente && TELAS.assistente.sec) assistenteEstadoRender();
  if (TELAS['conta/whatsapp'] && TELAS['conta/whatsapp'].sec) zapPausaRender();
  if (typeof zapBlocoRender === 'function') zapBlocoRender();
  faixasAtualizar();   // depois das telas: a faixa da pausa some onde a tela já diz (DEC-317)
}
// Tocar no estado: o que está acontecendo e Testar (rxsync-sistema DEC-334: sem Pausar nem Retomar; DEC-352: sem "Voltar").
$('btnEstadoIa').addEventListener('click', () => {
  const e = estadoAssistente();
  const corpo = el('div', {}, el('p', { class: 'tit-bloco', text: e.t1 }), el('p', { class: 'mudo', text: e.t2 }), el('div', { class: 'pilha' }, assistenteAcoes(() => f.fechar())));
  const f = folha('A assistente', corpo);
});
// O botão de Testar (o mesmo no estado do alto e no topo de Assistente); caído, também o Reconectar (rxsync-sistema DEC-352).
function assistenteAcoes(depois) {
  const l = [];
  if (desconectada() && !semWhats() && ZAPH.fase !== 'reconectando') l.push(btn('Reconectar', () => { if (depois) depois(); zapIniciar(); }, 'pri plena', 'zap'));
  l.push(btn('Testar a assistente', () => { if (depois) depois(); testar(); }, 'sec plena', 'frasco'));
  if (location.hash.indexOf('#assistente') !== 0) l.push(btn('Abrir Assistente', () => { if (depois) depois(); ir('assistente'); }, 'fant plena'));
  return l;
}

// ---------------------------------------------------------------- faixas no alto (uma por vez)
// rxsync-sistema DEC-251 e DEC-352: o "Reconectar" da faixa leva a Hoje, que já começa a reconectar no bloco do WhatsApp.
let ZAP_COMECAR = false;
// Ordem: sem conexão › WhatsApp desconectado (fora de Hoje) › suspensa › pausada › Termos. O "Atendendo só no teste" saiu (DEC-352).
function faixaEl(id, tom, ic) { let f = $(id); if (!f) { f = el('div', { id, class: 'faixa ' + (tom || ''), role: 'status', hidden: true }); $('faixas').append(f); } return f; }
function hojeAberta() { return !!(TELAS.hoje && TELAS.hoje.sec && !TELAS.hoje.sec.hidden); }
function pausaNaTela() { return [...document.querySelectorAll('#hojePausa, #zapPausa')].some(x => !x.hidden && !x.closest('section[hidden]')); }
function faixasAtualizar() {
  if (!$('faixas')) return;
  const fx = {
    faixaConexao: () => CONEXAO.caiu,
    // rxsync-sistema DEC-223: a vigia do 23 confirmou a queda do WhatsApp da clínica; some quando a conexão volta.
    // rxsync-sistema DEC-352: em Hoje, o bloco "WhatsApp da clínica" já é o aviso (um aviso por vez); a faixa, nas outras telas.
    faixaWhatsapp: () => desconectada() && !semWhats() && !hojeAberta(),
    faixaConta: () => (CONTA || {}).situacao === 'suspenso',
    // rxsync-sistema DEC-317: em Hoje e em Conta › WhatsApp da clínica, a própria tela diz a pausa (um aviso por vez).
    faixaPausa: () => pausada() && !pausaNaTela(),
    faixaTermos: () => !!(TERMOS && TERMOS.mostrar)
  };
  let mostrou = false;
  for (const [id, cond] of Object.entries(fx)) {
    const f = faixaEl(id, id === 'faixaConexao' || id === 'faixaWhatsapp' || id === 'faixaConta' ? 'erro' : '');
    const vale = !mostrou && cond();
    if (vale) { mostrou = true; faixaMontar(id, f); }
    f.hidden = !vale;
  }
}
function faixaMontar(id, f) {
  if (id === 'faixaConexao') trocar(f, icone('alerta'), el('div', { class: 'txt' }, el('strong', { text: 'Sem conexão. ' }), 'O que você mudar agora não é salvo até a internet voltar.'),
    el('div', { class: 'acoes' }, btn('Tentar de novo', () => location.reload(), 'sec')));
  // rxsync-sistema DEC-352: o dono e a equipe reconectam o mesmo número; o "Reconectar" leva ao bloco de Hoje já pedindo o código (1 toque).
  if (id === 'faixaWhatsapp') trocar(f, icone('alerta'), el('div', { class: 'txt' }, el('strong', { text: 'WhatsApp desconectado: ' }), 'a assistente parou.'),
    el('div', { class: 'acoes' }, btn('Reconectar', () => zapIniciar(), 'sec')));
  if (id === 'faixaConta') trocar(f, icone('alerta'), el('div', { class: 'txt' }, el('strong', { text: 'Assistente suspensa. ' }), 'As mensagens chegam para a equipe. Para ela voltar, pague a mensalidade em aberto ou fale com a RXSync respondendo um e-mail nosso.'),
    ehDono() ? el('div', { class: 'acoes' }, btn('Pagar', () => ir('conta/assinatura'), 'sec')) : null);
  if (id === 'faixaPausa') {
    const desde = pausaQuando(PAUSA && PAUSA.pausada_em);
    trocar(f, icone('pausa'), el('div', { class: 'txt', id: 'faixaPausaTxt' }, el('strong', { text: 'Assistente pausada. ' }),
      'Pausada pela RXSync' + (desde ? ' em ' + desde : '') + ': as mensagens chegam para a equipe. Para ela voltar, fale com a RXSync respondendo um e-mail nosso.'));
  }
  if (id === 'faixaTermos') {
    const ok = el('input', { type: 'checkbox', id: 'termosOk' });
    trocar(f, icone('documento'), el('div', { class: 'txt', role: 'region', 'aria-label': 'Termos de Uso atualizados' }, el('strong', { text: 'Os Termos de Uso mudaram (versão ' + VERSAO_TERMOS + '). ' }),
      // rxsync-sistema DEC-290: com o aviso por e-mail, a data dele (a versão vale depois dela); sem aviso ainda, sem data.
      'O que mudou está no começo do documento. ',
      ...(TERMOS.desde ? ['Valem para a sua clínica depois de ', el('span', { id: 'termosData', text: TERMOS.desde }), ', ou antes, se você aceitar agora. ']
        : ['A versão nova está disponível para aceite. ']), el('a', { href: '/termos/' + VERSAO_TERMOS + '.html', target: '_blank', rel: 'noopener', text: 'Ler os Termos' })),
      el('label', {}, ok, el('span', { text: 'Li e aceito os Termos de Uso, versão ' + VERSAO_TERMOS + '.' })),
      el('div', { class: 'acoes' }, el('button', { class: 'btn pri', type: 'button', id: 'btnTermosAceitar', text: 'Aceitar', onclick: e => termosAceitar(e.currentTarget) }),
        el('button', { class: 'btn sec', type: 'button', id: 'btnTermosDepois', text: 'Ver depois', onclick: () => { TERMOS.mostrar = false; faixasAtualizar(); } })));
  }
}
// Termos atualizados (DEC-113): "Ver depois" só esconde nesta abertura; depois da vigência, o servidor grava o aceite tácito.
function termosConferir(ja) {
  (ja ? Promise.resolve(ja) : c29('termos_estado')).then(r => {
    if (!r || !r.ok || !r.pendente || r.versao !== VERSAO_TERMOS) return;
    TERMOS = { mostrar: true, desde: r.clientes_desde_texto || '' }; faixasAtualizar();
  });
}
function termosAceitar(b) {
  if (!$('termosOk').checked) { rapida('Marque que leu e aceita os Termos de Uso.'); $('termosOk').focus(); return; }
  b.disabled = true;
  c29('termos_aceitar', { aceite_termos: true, versao_termos: VERSAO_TERMOS }).then(r => {
    b.disabled = false;
    if (r && r.ok) { TERMOS = null; faixasAtualizar(); rapida('Pronto: aceite dos Termos registrado.'); }
    else rapida((r && r.mensagem) || 'Não consegui registrar agora. Tente de novo.');
  });
}

// ---------------------------------------------------------------- busca (lupa ou ⌘K): telas pelo nome e por sinônimos, pacientes e consultas carregadas
// Tocar num resultado abre a tela; a busca nunca executa uma ação.
const BUSCA_TELAS = [
  ['Hoje', 'hoje', 'início'], ['Resultados', 'resultados', 'números indicadores relatório avaliações nota'], ['Agenda', 'agenda', 'consultas calendário marcar remarcar cancelar'],
  ['Lista de espera', 'agenda/espera', 'espera fila'], ['Documentos recebidos', 'agenda/documentos', 'documentos fotos pdf exame receita carteirinha'],
  ['Ajustes da agenda', 'agenda/horarios', 'horários configurar agenda'], ['Horários de atendimento', 'agenda/horarios/grade', 'grade dias horário atendimento'],
  ['Regras da agenda', 'agenda/horarios/regras', 'duração intervalo antecedência janela fuso agrupar empilhamento'], ['Médicos e tipos', 'agenda/horarios/medicos', 'médicos profissionais tipos de consulta agenda por médico'],
  ['Perguntas antes de agendar', 'agenda/horarios/perguntas', 'pré-consulta perguntas'], ['Feriados', 'agenda/horarios/feriados', 'feriado cidade facultativo'],
  ['Receber dos pacientes', 'agenda/horarios/pagamento', 'pagamento link de pagamento asaas cobrar valor da consulta'], ['Integração e planilhas', 'agenda/horarios', 'integração reservio importar agenda planilha link de agendamento'],
  ['Pacientes', 'pacientes', 'cadastro ficha'], ['Possíveis duplicados', 'pacientes/duplicados', 'juntar repetidos'], ['Importar pacientes', 'pacientes/importar', 'planilha csv'],
  ['Assistente', 'assistente', 'pausa testar ia'], ['Sua clínica', 'assistente/clinica', 'nome endereço serviços profissionais apresentação'], ['Jeito de conversar', 'assistente/conversa', 'saudação tom horário de funcionamento'],
  ['Valores, convênios e regras', 'assistente/valores', 'preço preços valores convênio pagamento formas de pagamento'], ['Urgência e equipe', 'assistente/urgencia', 'urgência emergência chamar equipe whatsapp de avisos'],
  ['Mensagens automáticas', 'assistente/automaticas', 'lembretes lembrete pesquisa retorno convidar quem sumiu avaliação google'], ['Limites', 'assistente/limites', 'palavras proibidas assuntos números sem ia'],
  ['Informações extras', 'assistente/extras', 'catálogo avisos campanhas'], ['O que ela faz', 'assistente/funcoes', 'funções da assistente recursos ligar desligar'],
  ['Conta', 'conta', 'perfil'], ['Plano e pagamento', 'conta/assinatura', 'assinatura plano mensalidade cobrança cancelar excluir conta'], ['WhatsApp da clínica', 'conta/whatsapp', 'reconectar número qr'],
  ['Assistente de gestão', 'conta/gestao', 'resumo do dia números autorizados'], ['Contato e responsável técnico', 'conta/contato', 'e-mail telefone responsável'],
  ['Equipe', 'conta/equipe', 'convidar secretária pessoas'], ['Acessos recentes', 'conta/acessos', 'histórico do painel'], ['Baixar meus dados', 'conta/dados', 'exportar csv planilha'],
  ['Dados do contrato', 'conta/contrato', 'cnpj razão social'], ['O que mudou no painel', 'conta/mudou', 'novidades visual novo onde ficou mudança painel de antes']];
function buscaAbrir() {
  const inp = el('input', { class: 'entrada', type: 'search', id: 'buscaTexto', placeholder: 'Buscar telas, pacientes e consultas', 'aria-label': 'Buscar', autocomplete: 'off', enterkeyhint: 'search' });
  const res = el('div', { class: 'busca-res', role: 'region', 'aria-live': 'polite' });
  const f = folha('Buscar', el('div', {}, inp, el('div', { class: 'pilha' }, res)), { foco: '#buscaTexto' });
  let seq = 0, tm = null;
  const linha = (t, sub, ic, fn) => el('button', { class: 'linha', type: 'button', onclick: () => { f.fechar(); fn(); } }, el('span', { class: 'ic' }, icone(ic)),
    el('span', { class: 'tx' }, el('span', { class: 't1', text: t }), sub ? el('span', { class: 't2', text: sub }) : null), el('span', { class: 'seta' }, icone('seta')));
  const desenhar = () => {
    const q = semAcento(inp.value);
    if (!q) { trocar(res, el('p', { class: 'mudo', text: 'Digite o nome de uma tela ("preço", "feriados"), de um paciente ou de quem tem consulta.' })); return; }
    const telas = BUSCA_TELAS.filter(([n, r, sin]) => (r !== 'pacientes' && !r.startsWith('pacientes/')) || !sem('pacientes')).filter(([n, r, sin]) => semAcento(n + ' ' + sin).includes(q)).slice(0, 8);
    const cons = (AG.dados || []).filter(a => a.servico !== 'BLOQUEIO' && semAcento(a.nome_paciente).includes(q)).slice(0, 5);
    const blocos = [];
    if (telas.length) blocos.push(el('p', { class: 'grupo-tit', text: 'Telas' }), el('div', { class: 'lista' }, telas.map(([n, r]) => linha(n, null, 'seta', () => ir(r)))));
    if (cons.length) blocos.push(el('p', { class: 'grupo-tit', text: 'Consultas' }), el('div', { class: 'lista' }, cons.map(a => linha(a.nome_paciente, fmt(a.inicio), 'agenda', () => { ir('agenda'); setTimeout(() => consultaAbrir(a), 50); }))));
    // O bloco dos pacientes entra sempre (pente fino da camada 3, I-01): quando a resposta do servidor chega, ele tira o "Nada encontrado".
    const pac = el('div'), nada = blocos.length ? null : vazio('Nada encontrado', 'Tente outro nome ou só um pedaço dele.');
    trocar(res, nada, ...blocos, pac);
    if (!sem('pacientes') && q.length >= 2) {
      const s = ++seq; clearTimeout(tm);
      tm = setTimeout(() => p24('paciente_listar', { busca: inp.value.trim(), filtro: 'todos', pagina: 0 }).then(d => {
        if (s !== seq || !d.ok || !(d.pacientes || []).length) return;
        if (nada) nada.remove();
        trocar(pac, el('p', { class: 'grupo-tit', text: 'Pacientes' }), el('div', { class: 'lista' }, d.pacientes.slice(0, 6).map(p => linha(p.nome, pacTel(p.telefone), 'pacientes', () => ir('pacientes/ficha/' + p.paciente_id)))));
      }).catch(() => {}), 300);
    }
  };
  inp.addEventListener('input', desenhar); desenhar();
}
