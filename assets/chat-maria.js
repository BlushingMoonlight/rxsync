// O chat da Maria no site (rxsync-sistema DEC-266; o desenho em docs/front/chat-maria.md, lá). Carregado pelo
// assets/consentimento.js quando a pessoa toca no botão do canto (ou no "Pergunte no chat."), nunca sozinho.
// - Quem responde é a Maria (a IA da RXSync), mas a janela não mostra nome nem "assistente virtual" (DEC-291): o título é
//   "RXSync" e a linha discreta "Atendimento automatizado" é o aviso de IA. A conversa é no WhatsApp: a janela só pede a
//   dúvida, o nome e o WhatsApp, sem caixa (quem pede contato pede para ser respondido, LGPD art. 7º, V; no lugar da caixa,
//   a frase "Vamos continuar pelo WhatsApp."), e manda ao servidor da RXSync (o workflow 45), que entrega à Maria. O
//   navegador nunca chama a Maria.
// - Ao abrir, pergunta ao servidor se o atendimento automatizado está no ar (até 5 segundos); sem resposta ou com "não",
//   a janela mostra o formulário de contato do site ("Abrir o formulário de contato", o #contato da página inicial, que vai
//   ao workflow 41; nas páginas com data-chat-fora, numa aba nova, para não perder o cadastro). Enquanto pergunta, só
//   "Abrindo o chat…", sem campo para escrever (nada digitado se perde). Sem o "sim", pergunta de novo a cada abertura. O envio espera até 10 segundos; sem resposta, "Não consegui enviar" e "Tentar de novo". Se o servidor
//   decidir no meio do caminho que o pedido vai à equipe, ele grava assim mesmo e a janela diz que a equipe responde.
// - Nada fica no navegador: nem a dúvida, nem o nome, nem o WhatsApp (só na memória da página, até fechá-la).
// - Google Analytics (só depois do "Aceitar", pelo gtag do consentimento.js): "enviar_chat", sem dado nenhum.
(function () {
  if (window.rxChatMaria) return;
  var URL_CHAT = 'https://rxsync-n8nwithpostgres-a30144-187-127-49-110.sslip.io/webhook/chat-maria';
  // O cabeçalho só filtra robôs simples (ele está neste código público); a proteção são os limites no servidor.
  var ORIGEM = 'rxsync-site-2026';
  // No lugar da caixa (DEC-291): a mesma frase que o servidor grava como o texto que a pessoa viu (sql/143).
  var FRASE = 'Vamos continuar pelo WhatsApp.';
  // O tempo da pergunta "está no ar?": 5 segundos, para uma rede lenta não cair à toa no formulário (DEC-291).
  var ESPERA_ESTADO = 5000;
  var SUGESTOES = ['Preciso trocar de sistema?', 'Como é o teste grátis?', 'Quanto custa?'];
  var PESSOA = 'Quero falar com uma pessoa';
  var ICONE = {
    fechar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    seguir: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
    atencao: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17v.5"/></svg>',
    perigo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/></svg>'
  };

  // ---------- o estado (só na memória da página) ----------
  var s = { maria: null, passo: 'duvida', pessoa: false, duvida: '', nome: '', tel: '', enviando: false, resultado: null };
  var janela = null, log = null, pe = null, gatilho = null, aberta = false, perguntando = false;
  var celular = window.matchMedia ? window.matchMedia('(max-width: 599px)') : { matches: false };

  function el(tag, attrs, filhos) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'texto') e.textContent = attrs[k];
      else if (k === 'html') e.innerHTML = attrs[k];
      else if (k === 'aoClicar') e.addEventListener('click', attrs[k]);
      else e.setAttribute(k, attrs[k]);
    });
    (filhos || []).forEach(function (f) { if (f) e.appendChild(f); });
    return e;
  }
  function pTexto(t) { return el('p', { texto: t }); }
  function msg(quem, linhas) { return el('div', { class: 'rxm-msg rxm-' + quem }, linhas.map(pTexto)); }
  function estado(tipo, forte, resto, papel) {
    var span = el('span', {}, [el('strong', { texto: forte }), document.createTextNode(' ' + resto)]);
    return el('div', { class: 'rxm-estado rxm-' + tipo, role: papel || 'status', html: ICONE[tipo] }, [span]);
  }
  function final4(t) { return String(t || '').replace(/\D/g, '').slice(-4); }
  function telefone(t) { var d = String(t || '').replace(/\D/g, ''); if (d.length > 11 && d.indexOf('55') === 0) d = d.slice(2); return d; }
  function evento(nome) { try { if (typeof window.gtag === 'function') window.gtag('event', nome); } catch (e) { /* sem medição */ } }
  function reserva() { return s.maria !== true; }

  // ---------- o servidor ----------
  function pedir(corpo, ms) {
    var ctl = 'AbortController' in window ? new AbortController() : null;
    var t = setTimeout(function () { if (ctl) ctl.abort(); }, ms);
    return fetch(URL_CHAT, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-rxsync-origem': ORIGEM },
      body: JSON.stringify(corpo), signal: ctl ? ctl.signal : undefined, credentials: 'omit', cache: 'no-store' })
      .then(function (r) { clearTimeout(t); return r.json().catch(function () { return {}; }).then(function (j) { j._codigo = r.status; return j; }); })
      .catch(function (e) { clearTimeout(t); throw e; });
  }
  // Pergunta a cada abertura até ouvir "sim" (DEC-291): uma rede lenta ou o atendimento fora por um tempo não deixam o
  // chat fora até recarregar a página. Depois do "sim", não pergunta mais; com a conversa andando, também não.
  function perguntarEstado() {
    if (perguntando || s.maria === true || s.passo !== 'duvida') return;
    perguntando = true; s.maria = null;
    var corrida = new Promise(function (ok) { setTimeout(function () { ok({ maria: false }); }, ESPERA_ESTADO); });
    Promise.race([pedir({ acao: 'estado' }, ESPERA_ESTADO).catch(function () { return { maria: false }; }), corrida])
      .then(function (r) {
        perguntando = false; s.maria = r && r.maria === true;
        // O foco vai ao campo da dúvida (ou ao botão do formulário), menos se a pessoa já estiver noutro lugar da janela.
        var a = document.activeElement;
        desenhar(aberta && (!janela.contains(a) || a === janela.querySelector('.rxm-ic')));
      });
  }
  function enviar() {
    if (s.enviando) return;
    s.enviando = true; desenhar();
    var o = typeof window.rxOrigem === 'function' ? window.rxOrigem() : {};
    var corpo = { acao: 'enviar', nome: s.nome, telefone: s.tel, duvida: s.duvida, pagina: location.pathname,
      website: (janela.querySelector('[name="website"]') || {}).value || '' };
    ['utm_source', 'utm_medium', 'utm_campaign'].forEach(function (k) { if (o[k]) corpo[k] = o[k]; });
    var ref = typeof window.rxReferencia === 'function' ? window.rxReferencia() : ''; if (ref) corpo.referencia = ref;
    // O "Fale com o suporte" da teste.html (?suporte=1, rxsync-sistema DEC-344): a clínica cliente pedindo suporte; a Maria atende como suporte.
    if (/[?&]suporte=1\b/.test(location.search)) corpo.origem = 'suporte';
    pedir(corpo, 10000).then(function (r) {
      s.enviando = false;
      if (r && r.ok === true) { s.resultado = { rota: r.rota === 'maria' ? 'maria' : 'equipe', final: r.final || final4(s.tel) }; s.passo = 'enviado'; evento('enviar_chat'); }
      else if (r && r.motivo === 'limite') s.passo = 'limite';
      else if (r && r.motivo === 'campos') { s.passo = 'contato'; s.erroCampos = true; }
      else { s.passo = 'falhou'; s.ocupado = !!(r && r.motivo === 'ocupado'); }
      desenhar();
    }, function () { s.enviando = false; s.passo = 'falhou'; s.ocupado = false; desenhar(); });
  }

  // ---------- a janela ----------
  function montar() {
    if (janela) return;
    janela = el('div', { class: 'rxm-janela', role: 'dialog', 'aria-labelledby': 'rxm-titulo', hidden: '' });
    // DEC-291: sem nome, sem avatar e sem selo; o aviso de IA é a linha discreta embaixo do título.
    var titulo = el('h2', { id: 'rxm-titulo', texto: 'RXSync' });
    var topo = el('div', { class: 'rxm-topo' }, [
      el('div', { class: 'rxm-quem' }, [titulo, el('p', { class: 'rxm-papel', texto: 'Atendimento automatizado' })]),
      el('button', { class: 'rxm-ic', type: 'button', 'aria-label': 'Fechar o chat', html: ICONE.fechar, aoClicar: fechar })
    ]);
    log = el('div', { class: 'rxm-log', role: 'log', 'aria-live': 'polite', 'aria-label': 'Conversa com a RXSync' });
    pe = el('div', { class: 'rxm-pe' });
    janela.appendChild(topo); janela.appendChild(log); janela.appendChild(pe);
    janela.addEventListener('keydown', function (e) { if (e.key === 'Tab' && celular.matches) prender(e); });
    // "Esc" fecha de qualquer lugar da página enquanto a janela está aberta (no iPad em diante, a página segue usável).
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && aberta) { e.preventDefault(); fechar(); } });
    document.body.appendChild(janela);
  }
  // No celular a janela é modal: o foco fica nela (o resto da página fica inerte).
  function prender(e) {
    var f = Array.prototype.filter.call(janela.querySelectorAll('button, input, textarea, a[href]'), function (x) { return !x.disabled && x.offsetParent !== null && x.getAttribute('tabindex') !== '-1'; });
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  }
  function modal(ligar) {
    var m = ligar && celular.matches;
    janela.setAttribute('aria-modal', m ? 'true' : 'false');
    Array.prototype.forEach.call(document.body.children, function (c) {
      if (c === janela) return;
      if (m) { if (!c.hasAttribute('inert')) { c.setAttribute('inert', ''); c.setAttribute('data-rxm-inerte', ''); } }
      else if (c.hasAttribute('data-rxm-inerte')) { c.removeAttribute('inert'); c.removeAttribute('data-rxm-inerte'); }
    });
    document.documentElement.classList.toggle('rxm-travada', m);
  }
  if (celular.addEventListener) celular.addEventListener('change', function () { if (aberta) modal(true); });

  function campo(id, rotulo, attrs, valor, aoMudar) {
    var input = el(attrs.tag || 'input', Object.assign({ class: 'rxm-entrada', id: id }, attrs.props));
    input.value = valor;
    input.addEventListener('input', function () { aoMudar(input.value); });
    return { caixa: el('div', {}, [el('label', { class: 'rxm-rotulo', for: id, texto: rotulo }), input]), input: input };
  }
  // Fora do ar (DEC-291): o chat não recebe a dúvida; leva ao formulário de contato do site (o #contato da página
  // inicial, que vai ao workflow 41). Na página inicial, rola até ele e põe o foco no primeiro campo; nas páginas com
  // data-chat-fora (criar a conta, conectar, o começo do painel...), abre numa aba nova, como o suporte (DEC-152), para a
  // pessoa não perder o que preencheu; nas outras, navega.
  var paginaFora = !!document.querySelector('script[data-chat-fora]');
  function foraDoAr() { return s.maria === false && (s.passo === 'duvida' || s.passo === 'contato'); }
  function irFormulario() {
    var secao = document.getElementById('contato'), form = document.getElementById('formDemo');
    var naInicial = (location.pathname === '/' || location.pathname === '/index.html') && secao && form;
    fechar();
    if (!naInicial && paginaFora) { window.open('/#contato', '_blank', 'noopener'); return; }
    if (!naInicial) { location.href = '/#contato'; return; }
    var calmo = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    secao.scrollIntoView({ behavior: calmo ? 'auto' : 'smooth', block: 'start' });
    try { history.replaceState(null, '', '#contato'); } catch (e) { /* sem histórico */ }
    // O primeiro campo; se o formulário já foi enviado (só a confirmação no lugar), o próprio formulário.
    var primeiro = form.querySelector('input:not([tabindex="-1"]):not([type="hidden"])');
    if (!primeiro) { form.setAttribute('tabindex', '-1'); primeiro = form; }
    primeiro.focus({ preventScroll: true });
  }
  function abertura() {
    if (s.maria === null) return [el('p', { class: 'rxm-espera', role: 'status', texto: 'Abrindo o chat…' })];
    if (reserva()) return [];
    return [msg('dela', ['Escreva sua dúvida aqui. A resposta chega no seu WhatsApp, em poucos minutos.'])];
  }
  function irContato(duvida, pessoa) {
    s.duvida = String(duvida || '').trim().slice(0, 1000);
    if (!s.duvida) return;
    s.pessoa = !!pessoa; s.passo = 'contato'; s.erroCampos = false; s.erro = '';
    desenhar(true);
  }

  // Desenha o passo inteiro de novo (a janela é pequena); com focar, o foco vai ao primeiro campo.
  function desenhar(focar) {
    if (!janela) return;
    // Quem estava com o foco dentro da janela continua com ele depois de redesenhar (o estado chega depois de abrir).
    var comFoco = janela.contains(document.activeElement) && document.activeElement.id ? document.activeElement.id : '';
    janela.classList.toggle('rxm-reserva', reserva() && s.maria !== null);
    log.textContent = ''; pe.textContent = '';
    abertura().forEach(function (n) { log.appendChild(n); });
    var alvo = null;

    if (foraDoAr()) {
      log.appendChild(estado('atencao', 'Para falar com a RXSync agora,', 'use o formulário de contato.'));
      var irForm = el('button', { class: 'rxm-btn rxm-pri rxm-cheio rxm-ir-form', type: 'button', texto: 'Abrir o formulário de contato', aoClicar: irFormulario });
      pe.appendChild(irForm);
      if (aberta && (focar || !janela.contains(document.activeElement))) irForm.focus({ preventScroll: true });
      return;
    }

    // Enquanto o estado não chega, só o "Abrindo o chat…" e o fechar: nada para escrever que possa sumir depois.
    if (s.maria === null) { if (focar && aberta) janela.querySelector('.rxm-ic').focus({ preventScroll: true }); return; }

    if (s.passo === 'duvida') {
      var sug = el('div', { class: 'rxm-sugestoes', role: 'group', 'aria-label': 'Sugestões' });
      SUGESTOES.forEach(function (t) { sug.appendChild(el('button', { class: 'rxm-chip', type: 'button', texto: t, aoClicar: function () { irContato(t, false); } })); });
      sug.appendChild(el('button', { class: 'rxm-chip', type: 'button', texto: PESSOA, aoClicar: function () { irContato(PESSOA, true); } }));
      log.appendChild(sug);
      var c = campo('rxm-duvida', 'Sua dúvida', { tag: 'textarea', props: { maxlength: '1000', rows: '3' } }, s.duvida, function (v) { s.duvida = v; });
      var form = el('form', { class: 'rxm-linha', novalidate: '' }, [el('div', { class: 'rxm-campo' }, [c.caixa]),
        el('button', { class: 'rxm-btn rxm-pri rxm-btn-envio', type: 'submit', 'aria-label': 'Continuar', html: ICONE.seguir })]);
      form.addEventListener('submit', function (e) { e.preventDefault(); irContato(c.input.value, false); });
      c.input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); irContato(c.input.value, false); } });
      pe.appendChild(form);
      alvo = c.input;
    }

    if (s.passo !== 'duvida') {
      log.appendChild(msg('minha', [s.duvida]));
      if (!reserva()) log.appendChild(msg('dela', [s.pessoa ? 'Eu combino com você pelo WhatsApp um horário para conversar com o Jean, da RXSync. Para onde eu mando?' : 'Recebi. Para onde eu mando a resposta?']));
    }

    if (s.passo === 'contato' || s.passo === 'falhou') {
      if (s.passo === 'falhou') {
        // O teto geral do chat (rxsync-sistema DEC-268): a internet da pessoa está boa; o site recebeu muitos pedidos nesta hora.
        log.appendChild(estado('perigo', 'Não consegui enviar.', s.ocupado ? 'Chegaram muitos pedidos agora. Espere alguns minutos e toque em "Tentar de novo". Sua dúvida e o seu contato continuam aqui.' : 'Confira a internet e toque em "Tentar de novo". Sua dúvida e o seu contato continuam aqui.', 'alert'));
        var tentar = el('button', { class: 'rxm-btn rxm-pri rxm-cheio', type: 'button', texto: 'Tentar de novo', aoClicar: function () { s.passo = 'contato'; enviar(); } });
        pe.appendChild(tentar);
        alvo = tentar;
      } else {
        var form2 = el('form', { class: 'rxm-form', novalidate: '' });
        var nome = campo('rxm-nome', 'Seu nome', { props: { autocomplete: 'name', maxlength: '80' } }, s.nome, function (v) { s.nome = v; });
        var zap = campo('rxm-zap', 'Seu WhatsApp, com DDD', { props: { type: 'tel', inputmode: 'tel', autocomplete: 'tel', maxlength: '20' } }, s.tel, function (v) { s.tel = v; });
        // DEC-291: sem caixa para marcar; a frase diz o que acontece depois.
        var frase = el('p', { class: 'rxm-frase', texto: FRASE });
        // O campo-isca (rxsync-sistema Q-CM-5): fora da tela e do leitor de tela; só robô preenche.
        var isca = el('div', { class: 'rxm-isca', 'aria-hidden': 'true' }, [el('label', { for: 'rxm-website', texto: 'Deixe em branco' }),
          el('input', { id: 'rxm-website', name: 'website', type: 'text', tabindex: '-1', autocomplete: 'off' })]);
        form2.appendChild(nome.caixa); form2.appendChild(zap.caixa); form2.appendChild(frase); form2.appendChild(isca);
        if (s.erro) {
          var idErro = 'rxm-erro';
          var p = el('p', { class: 'rxm-erro', id: idErro, role: 'alert', html: ICONE.perigo });
          var sp = el('span', {});
          if (s.erro === 'zap') {
            zap.input.classList.add('rxm-com-erro'); zap.input.setAttribute('aria-invalid', 'true'); zap.input.setAttribute('aria-describedby', idErro);
            sp.textContent = 'Confira o WhatsApp: o DDD e o número, só com números.';
          } else if (s.erro === 'nome') {
            nome.input.classList.add('rxm-com-erro'); nome.input.setAttribute('aria-invalid', 'true'); nome.input.setAttribute('aria-describedby', idErro);
            sp.textContent = 'Escreva o seu nome.';
          } else sp.textContent = 'Confira o nome, o WhatsApp e a dúvida. Nada foi enviado.';
          p.appendChild(sp); form2.appendChild(p);
        }
        var rotulo = s.pessoa ? 'Pedir o contato no WhatsApp' : 'Receber a resposta no WhatsApp';
        var btn = el('button', { class: 'rxm-btn rxm-pri rxm-cheio', type: 'submit', texto: s.enviando ? 'Enviando…' : rotulo });
        if (s.enviando) { btn.disabled = true; btn.setAttribute('aria-busy', 'true'); }
        form2.appendChild(btn);
        var miuda = el('p', { class: 'rxm-miuda' }, [document.createTextNode('Para não receber mais, é só responder "pare" no WhatsApp. '),
          el('a', { href: '/privacidade.html#assistente-rxsync', target: '_blank', rel: 'noopener', texto: 'Política de Privacidade' })]);
        form2.appendChild(miuda);
        form2.addEventListener('submit', function (e) {
          e.preventDefault();
          if (s.enviando) return;
          s.nome = nome.input.value.replace(/\s+/g, ' ').trim(); s.tel = zap.input.value.trim(); s.erroCampos = false;
          var d = telefone(s.tel);
          s.erro = !s.nome ? 'nome' : (d.length !== 10 && d.length !== 11) ? 'zap' : '';
          if (s.erro) { desenhar(); var inv = janela.querySelector('[aria-invalid="true"]'); if (inv) inv.focus(); return; }
          enviar();
        });
        if (s.erroCampos) { s.erro = 'campos'; s.erroCampos = false; }
        pe.appendChild(form2);
        alvo = s.erro ? null : nome.input;
      }
    }

    if (s.passo === 'enviado') {
      log.appendChild(msg('minha', [s.nome + ' · WhatsApp terminado em ' + s.resultado.final]));
      log.appendChild(s.resultado.rota === 'maria'
        ? estado('ok', 'Enviado.', 'Vou responder no seu WhatsApp terminado em ' + s.resultado.final + ', em poucos minutos. Pode fechar esta janela.')
        : estado('ok', 'Enviado.', 'Uma pessoa da RXSync responde no seu WhatsApp terminado em ' + s.resultado.final + ', em horário comercial.'));
      var fim = el('div', { class: 'rxm-acoes-fim' }, [
        el('button', { class: 'rxm-btn rxm-pri rxm-cheio', type: 'button', texto: 'Fechar', aoClicar: fechar }),
        el('button', { class: 'rxm-link', type: 'button', texto: 'Enviar outra dúvida', aoClicar: function () {
          s.passo = 'duvida'; s.duvida = ''; s.pessoa = false; s.resultado = null; s.erro = ''; desenhar(true);
        } })]);
      pe.appendChild(fim);
      alvo = fim.firstChild;
    }

    if (s.passo === 'limite') {
      log.appendChild(estado('atencao', 'Recebemos várias mensagens deste WhatsApp agora há pouco.', 'A conversa segue por lá.'));
      var f2 = el('button', { class: 'rxm-btn rxm-pri rxm-cheio', type: 'button', texto: 'Fechar', aoClicar: fechar });
      pe.appendChild(f2);
      alvo = f2;
    }

    if (!focar && comFoco && document.getElementById(comFoco)) document.getElementById(comFoco).focus({ preventScroll: true });
    else if (!focar && aberta && !janela.contains(document.activeElement)) janela.querySelector('.rxm-ic').focus({ preventScroll: true });
    if (focar && alvo) alvo.focus({ preventScroll: true });
    else if (focar && s.passo === 'contato') { var q = janela.querySelector('#rxm-nome'); if (q) q.focus({ preventScroll: true }); }
    // A conversa não rola sozinha para o fim (a mensagem longa fica no começo); só o rodapé fica à vista.
  }

  function abrir(quem) {
    montar();
    gatilho = quem || document.activeElement;
    if (!aberta) {
      aberta = true;
      janela.hidden = false;
      document.documentElement.classList.add('rxm-aberta');
      modal(true);
      var b = document.querySelector('.rxc-chat'); if (b) b.setAttribute('aria-expanded', 'true');
    }
    perguntarEstado();
    desenhar(true);
  }
  function fechar() {
    if (!aberta) return;
    aberta = false;
    janela.hidden = true;
    modal(false);
    document.documentElement.classList.remove('rxm-aberta');
    var b = document.querySelector('.rxc-chat'); if (b) b.setAttribute('aria-expanded', 'false');
    var volta = gatilho && document.contains(gatilho) ? gatilho : b;
    if (volta && volta.focus) volta.focus({ preventScroll: true });
  }
  window.rxChatMaria = { abrir: abrir, fechar: fechar, aberta: function () { return aberta; } };
  // Quem pediu antes de o arquivo chegar (o consentimento.js guarda o pedido): abre agora.
  if (window.rxChatMariaPedido) { var g = window.rxChatMariaPedido; window.rxChatMariaPedido = null; abrir(g === true ? null : g); }
})();
