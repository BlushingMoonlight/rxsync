// ---------------------------------------------------------------- abertura
// Sem link e sem sessão: a entrada. Com a sessão, pergunta antes ao 29 (termos_estado): no fim do contrato, só a tela de baixar.
function mostrarErro(msg) {
  $('carregando').hidden = true; $('app').hidden = true;
  trocar($('erro'), el('div', { class: 'cartao', role: 'main' }, el('h1', { text: 'Não foi possível abrir o painel' }), el('p', { class: 'mudo', text: msg }),
    el('div', { class: 'pilha' }, el('a', { class: 'btn sec plena', href: location.pathname, text: 'Entrar com e-mail e senha' }))));
  $('erro').hidden = false;
}
function abrirPainel(termos) {
  c24('abrir').then(resp => {
    $('carregando').hidden = true;
    if (!resp.ok) { if (!resp.entrar) mostrarErro(resp.mensagem || 'O painel não abriu. Entre de novo com o e-mail e a senha.'); return; }
    // Papel, plano e recursos vêm do servidor (DEC-063, DEC-115); quem recusa de verdade é o banco.
    PAPEL = resp.papel === 'equipe' ? 'equipe' : 'dono';
    document.body.classList.toggle('papel-equipe', PAPEL === 'equipe');
    Object.assign(RO, resp.somenteLeitura || {});
    CAMPOS.forEach(c => { let v = (resp.editaveis || {})[c.key]; if (v == null) v = ''; if (c.key === 'fuso_horario' && !v) v = 'America/Sao_Paulo'; VAL[c.key] = String(v); });
    REC = resp.recursos && typeof resp.recursos === 'object' ? resp.recursos : null;
    if (!REC) { // servidor antigo, sem "recursos": a regra de antes, pelo nome do plano
      const g = !/^essencial/i.test(String(RO.plano || '')) && !!RO.plano;
      REC = { assistente_painel: true }; GESTAO.forEach(k => { REC[k] = g; });
    }
    if (resp.limite_catalogo) LIMITE_CATALOGO = resp.limite_catalogo;
    CONTA = resp.conta || {};
    aplicarFuso(VAL.fuso_horario);
    document.querySelectorAll('[data-nome-clinica]').forEach(x => { x.textContent = VAL.nome_exibicao || 'Sua clínica'; });
    // Arquivos à parte (rxsync-sistema DEC-178): instalar e notificações (app.js), o tour (tour.js) e as perguntas frequentes
    // (faq.js, carregado ao abrir a página). Eles só veem estas funções do painel; o objeto existe antes do rotear(), porque
    // a página das perguntas pode ser a primeira a abrir.
    const novo = !window.rxPainel;
    if (novo) window.rxPainel = Object.freeze({ el, btn, c29, d24, rapida, ir, folha, confirmar, aviso, vazio, esqueleto, trocar, cresce, icone,
      faqContar: n => { FAQ.n = n; assistenteResumos(); }, comSessao: () => !!sessao, papel: () => PAPEL,
      c24, precos: ASSIN_PRECOS, assin: assinCarregar, esperar: ms => { ASSIN_ESPERA = Date.now() + ms; },
      // O primeiro acesso da conta nova (painel/primeiro.js, rxsync-sistema DEC-285): o mínimo e o conectar.
      primeiro: Object.freeze({ c23, foneBonito, passosF, sairPainel, zapNoCelular, zapCodigoBonito, ler: () => ({ val: { ...VAL }, ro: { ...RO }, conta: { ...CONTA } }) }),
      // As importações por planilha (painel/importar.js): o que o código delas usa do painel, sem mudar nada.
      importar: Object.freeze({ $, el, anexar, trocar, icone, btn, aviso, vazio, pl, largura, baixarArquivo, d24, p24, c12, rapida, confirmar, sem, ligado, ir,
        contar, indicador, MED, agCarregar, PAC, PAC_ERROS, pacErro, pacTel, passosF, impDesfazer, fuso: () => TZ }) });
    // A conta que ainda não tem a assistente no ar (rxsync-sistema DEC-285, o primeiro_acesso do termos_estado; desde a
    // DEC-301, também quem estava no meio do cadastro antigo): só o dono vê "Sobre a clínica" e "Conectar o WhatsApp", sem
    // o resto do painel; feito o conectar, o painel de sempre.
    let passo = PAPEL === 'dono' && termos && ['clinica', 'whatsapp'].includes(termos.primeiro_acesso) ? termos.primeiro_acesso : '';
    // rxsync-sistema DEC-395: quem respondeu "preciso lançar as consultas" (no passo Agenda do primeiro acesso) usa o painel
    // de sempre, sem conectar, até tocar em "Conectar o WhatsApp", que volta à pergunta das consultas já marcadas.
    // A marca vai no endereço (/painel/?lancar#agenda): nada no aparelho, e some ao conectar ou ao abrir o painel de novo.
    if (passo === 'whatsapp' && /(^|[?&])lancar(=|&|$)/.test(location.search.slice(1))) { PRIM_LANCAR = true; passo = ''; }
    if (passo) { primeiroAbrir(passo, termos); return; }
    montarNav();
    $('app').hidden = false;
    if (sessao) termosConferir(termos);
    pausaCarregar(); agCarregar(); gradeCarregar();
    if (!sem('medicos')) medCarregar();
    faixasAtualizar(); estadoMostrar();
    rotear();
    if (novo) ['/painel/app.js', '/painel/tour.js'].forEach(src => { const s = el('script', { src, defer: true }); document.head.append(s); });
  }).catch(() => { $('carregando').hidden = true; mostrarErro('Sem conexão. Confira a internet e abra o painel de novo.'); });
}
// O primeiro acesso mora num arquivo à parte (painel/primeiro.js, como o plano.js: o painel fica abaixo de 400 KB).
function primeiroAbrir(passo, termos) {
  $('app').hidden = true; $('primeiro').hidden = false;
  $('btnPrimSair').addEventListener('click', e => sairPainel(e.currentTarget));
  const falha = () => trocar($('primTela'), vazio('A página não abriu', 'Confira a internet e abra o painel de novo.', btn('Tentar de novo', () => location.reload(), 'sec')));
  const s = el('script', { src: '/painel/primeiro.js' });
  s.onload = () => { if (window.rxPrimeiro) window.rxPrimeiro.abrir(passo, termos); else falha(); }; s.onerror = falha; document.head.append(s);
}
if (!sessao) entradaAbrir();
else c29('termos_estado').then(r => { if (r && r.so_baixar === true) fimContratoMostrar(r.papel); else abrirPainel(r); });
