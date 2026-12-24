// Aviso de cookies e chat sob demanda (rxsync-sistema DEC-112; Consent Mode básico, DEC-191; sem o Google Ads desde 15/12/2026).
// - Google Analytics: só carrega depois de "Aceitar". Sem escolha, ou com "Só os necessários", o gtag() da página não faz
//   nada (os eventos são descartados) e nenhum cookie do Google é gravado. A escolha fica no aparelho (localStorage
//   'rx_cookies': 'sim' ou 'nao'); window.rxCookies.reabrir() mostra o aviso de novo ("Preferências de cookies").
// - O chat do site (rxsync-sistema DEC-266 e DEC-291): o botão do canto abre a janela na própria página
//   (assets/chat-maria.js, do próprio site, sem script de terceiro), sem nome nem "assistente virtual";
//   window.rxChat.abrir() faz o mesmo ("Pergunte no chat."). A conversa segue no WhatsApp; nada fica no navegador.
//   O link de suporte (?suporte=1, o "Fale com o suporte" da teste.html) abre a mesma janela. O chat da equipe
//   (Chatwoot) saiu do site no passo 16 do plano da Maria (rxsync-sistema DEC-288): nenhum script de chat de fora carrega.
// Na tag <script>: data-ga-sem-query manda ao Google o endereço sem a query (o onboarding tem o token no ?t=);
// data-sem-ga é para página sem Google Analytics (só o chat); data-chat-fora é lido pelo assets/chat-maria.js (com o
// chat fora do ar, o formulário de contato abre numa aba nova, para a pessoa não perder o que preencheu). Em todas as páginas, o
// token do onboarding (?t=) nunca vai ao Google, nem no endereço da página nem no da página
// anterior; o resto da query (plano, ciclo) continua.
(function () {
  var GA_ID = 'G-G5ZS8DRHNM';
  var tag = document.currentScript || {};
  var temGA = !(tag.hasAttribute && tag.hasAttribute('data-sem-ga'));
  var semQuery = !!(tag.hasAttribute && tag.hasAttribute('data-ga-sem-query'));

  // ---------- chegada pela campanha (rxsync-sistema DEC-190) ----------
  // Ao abrir a página com as utm_*, guarda na aba (sessionStorage) o endereço de chegada, para o Google Analytics ler na
  // primeira página vista depois do "Aceitar" (quem aceita na página seguinte não perde a campanha). Nada disso vai a
  // lugar nenhum sem o "Aceitar". O Google Ads saiu (15/12/2026): o gclid não conta mais como chegada e, como os outros
  // códigos de clique de anúncio, é tirado do endereço (semToken) antes de ir ao Google.
  function lerAba(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function gravarAba(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* aba privada */ } }
  (function guardarChegada() {
    var q; try { q = new URL(location.href).searchParams; } catch (e) { return; }
    if (!q.get('utm_source') && !q.get('utm_medium') && !q.get('utm_campaign')) return;
    gravarAba('rx_chegada', semToken(location.href));
  })();
  // A campanha que trouxe a pessoa (rxsync-sistema DEC-259): as utm_* da chegada ficam na aba (sessionStorage 'rx_utm') e
  // vão junto do cadastro, do teste ao vivo e do pedido de demonstração, que a pessoa envia (Política, a origem do lead).
  // Não depende do "Aceitar" dos cookies: não vai ao Google, só ao formulário que a própria pessoa manda.
  (function guardarCampanha() {
    var q; try { q = new URL(location.href).searchParams; } catch (e) { return; }
    var o = {}, tem = false;
    ['utm_source', 'utm_medium', 'utm_campaign'].forEach(function (k) {
      var v = (q.get(k) || '').replace(/[^\w.+-]/g, '').slice(0, 80);
      if (v) { o[k] = v; tem = true; }
    });
    if (tem) gravarAba('rx_utm', JSON.stringify(o));
  })();
  // De onde a pessoa veio (rxsync-sistema DEC-325): na primeira página da visita, se o endereço de referência é de outro
  // site, só o domínio dele fica na aba ('rx_ref'), em minúsculas e sem "www.", nunca o caminho nem a query. Vai só com o
  // que a pessoa manda (o teste, o pedido de demonstração e o chat), como a campanha; não vai ao Google.
  (function guardarReferencia() {
    if (lerAba('rx_ref') !== null) return;
    var d = '';
    try { var r = new URL(document.referrer); if (/^https?:$/.test(r.protocol) && r.hostname !== location.hostname) d = r.hostname.toLowerCase().replace(/^www\./, ''); } catch (e) { d = ''; }
    gravarAba('rx_ref', /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]([a-z0-9-]*[a-z0-9])?$/.test(d) && d.length <= 80 ? d : '');
  })();
  window.rxReferencia = function () {
    var d = lerAba('rx_ref') || '';
    return /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]([a-z0-9-]*[a-z0-9])?$/.test(d) && d.length <= 80 ? d : '';
  };
  // Só as três chaves da campanha, mesmo que a aba tenha outra coisa guardada.
  window.rxOrigem = function () {
    var o = {}, g;
    try { g = JSON.parse(lerAba('rx_utm') || '{}') || {}; } catch (e) { g = {}; }
    ['utm_source', 'utm_medium', 'utm_campaign'].forEach(function (k) {
      var v = typeof g[k] === 'string' ? g[k].replace(/[^\w.+-]/g, '').slice(0, 80) : '';
      if (v) o[k] = v;
    });
    return o;
  };
  // A página para os formulários: o endereço sem a query, mais só a campanha e o domínio de onde a pessoa veio (nunca um
  // código de clique de anúncio).
  window.rxPagina = function () {
    var o = window.rxOrigem(), q = [];
    try { var u = new URL(location.href); ['utm_source', 'utm_medium', 'utm_campaign'].forEach(function (k) { var v = (u.searchParams.get(k) || '').replace(/[^\w.+-]/g, '').slice(0, 80); if (v) o[k] = v; }); } catch (e) { /* segue com a da aba */ }
    Object.keys(o).forEach(function (k) { q.push(k + '=' + encodeURIComponent(o[k])); });
    var ref = window.rxReferencia(); if (ref) q.push('ref=' + ref);
    return location.origin + location.pathname + (q.length ? '?' + q.join('&') : '');
  };

  // ---------- Google Analytics ----------
  var gaLigado = false;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { if (gaLigado) window.dataLayer.push(arguments); };

  function ler() { try { return localStorage.getItem('rx_cookies'); } catch (e) { return null; } }
  function gravar(v) { try { localStorage.setItem('rx_cookies', v); } catch (e) { /* aba privada: vale só nesta página */ } }

  // Endereço sem o ?t=, sem o ?ref= de links antigos, sem os códigos de clique de anúncio (gclid, gbraid, wbraid, dclid:
  // o Google Ads saiu) e sem o #: o que sobra da query fica na mesma ordem.
  function semToken(u) {
    if (!u) return '';
    try {
      var url = new URL(u);
      ['t', 'ref', 'gclid', 'gbraid', 'wbraid', 'dclid'].forEach(function (k) { url.searchParams.delete(k); }); url.hash = '';
      return url.toString();
    } catch (e) { return ''; }
  }

  function ligarGA() {
    if (gaLigado || !temGA) return;
    gaLigado = true;
    // Consent Mode básico (rxsync-sistema DEC-191): o Google só carrega depois do "Aceitar" (como antes) e recebe o
    // consentimento junto: negado por padrão; o "Aceitar" libera só a medição das visitas (analytics_storage). Sem o
    // Google Ads (15/12/2026), as permissões de anúncio (ad_storage, ad_user_data e ad_personalization) ficam SEMPRE
    // negadas (Política, seção 9). Sem "Aceitar", nada vai ao Google.
    window.gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' });
    window.gtag('consent', 'update', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
    window.gtag('js', new Date());
    // A primeira página vista depois do "Aceitar" leva o endereço de chegada (com as UTMs, sem o gclid), uma vez por aba.
    var chegada = semToken(lerAba('rx_chegada'));
    if (chegada && !semQuery) gravarAba('rx_chegada', '');
    window.gtag('config', GA_ID, semQuery ? { page_location: location.origin + location.pathname, page_path: location.pathname, page_referrer: semToken(document.referrer) }
      : { page_location: chegada || semToken(location.href), page_referrer: semToken(document.referrer) });
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    document.head.appendChild(s);
  }

  // ---------- estilos (os dois componentes): um arquivo do próprio site, que a regra de segurança das páginas deixa ----------
  var css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = '/assets/css/consentimento.css';
  document.head.appendChild(css);

  // ---------- aviso de cookies ----------
  var aviso = null;
  function fecharAviso() { if (aviso) { aviso.remove(); aviso = null; } }
  function mostrarAviso() {
    if (!temGA || aviso) return;
    aviso = document.createElement('div');
    aviso.className = 'rxc-aviso';
    aviso.setAttribute('role', 'region');
    aviso.setAttribute('aria-label', 'Aviso de cookies');
    var p = document.createElement('p');
    p.appendChild(document.createTextNode('Medir as visitas com o Google Analytics? '));
    var a = document.createElement('a'); a.href = '/privacidade.html'; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Política'; a.setAttribute('aria-label', 'Política de Privacidade');
    p.appendChild(a);
    var acoes = document.createElement('div'); acoes.className = 'rxc-acoes';
    var sim = document.createElement('button'); sim.type = 'button'; sim.className = 'rxc-sim'; sim.textContent = 'Aceitar';
    var nao = document.createElement('button'); nao.type = 'button'; nao.className = 'rxc-nao'; nao.textContent = 'Só os necessários';
    sim.addEventListener('click', function () { gravar('sim'); fecharAviso(); ligarGA(); });
    nao.addEventListener('click', function () { gravar('nao'); fecharAviso(); if (gaLigado) location.reload(); });
    acoes.appendChild(nao); acoes.appendChild(sim);
    aviso.appendChild(p); aviso.appendChild(acoes);
    document.body.appendChild(aviso);
  }

  // No celular, nas páginas com a abertura ([data-abertura]), o aviso espera a pessoa descer um pouco, para não cobrir o
  // produto na primeira tela. Até ela escolher, nada é medido, com o aviso à vista ou não.
  function avisoNaHora() {
    if (!document.querySelector('[data-abertura]') || window.innerWidth >= 700) { mostrarAviso(); return; }
    var ver = function () {
      if (window.scrollY < 200) return;
      window.removeEventListener('scroll', ver);
      if (!ler()) mostrarAviso();
    };
    window.addEventListener('scroll', ver, { passive: true });
    ver();
  }

  // ---------- o chat da Maria (rxsync-sistema DEC-266) ----------
  var botao = null, dica = null, mariaCarregada = false;
  function fecharDica() { if (dica) { dica.remove(); dica = null; } }
  // A janela da Maria: o estilo e o script do próprio site, uma vez; com abrir, abre (ou guarda o pedido até o script chegar).
  function carregarMaria(abrir, quem) {
    if (!mariaCarregada) {
      mariaCarregada = true;
      // A janela usa só as cores e os tamanhos do Âncora; a página inicial não carrega o tokens.css (tem o estilo dela), e
      // então ele vem aqui (só variáveis e as fontes do próprio site; nenhum nome dele coincide com os da página).
      // O script da janela só entra depois dos estilos, para a janela nunca abrir sem as cores e os tamanhos.
      var falta = 0;
      var estilo = function (href) {
        falta++;
        var e = document.createElement('link'); e.rel = 'stylesheet'; e.href = href;
        e.onload = e.onerror = function () { if (--falta === 0) { var m = document.createElement('script'); m.src = '/assets/chat-maria.js'; m.async = true; document.head.appendChild(m); } };
        document.head.appendChild(e);
      };
      if (!getComputedStyle(document.documentElement).getPropertyValue('--primaria')) estilo('/assets/ancora/tokens.css');
      estilo('/assets/css/chat-maria.css');
    }
    if (!abrir) return;
    if (window.rxChatMaria) window.rxChatMaria.abrir(quem || null); else window.rxChatMariaPedido = quem || true;
  }
  // Mais rápido sem gravar nada no aparelho: com a página parada, o script da janela (do próprio site) já vem; nada é
  // pedido ao servidor antes de a pessoa abrir a janela.
  function adiantar() {
    if (navigator.connection && navigator.connection.saveData) return;
    carregarMaria(false);
  }
  function criarBotao() {
    botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'rxc-chat';
    botao.setAttribute('aria-label', 'Tirar uma dúvida com a RXSync');
    botao.setAttribute('aria-haspopup', 'dialog');
    botao.setAttribute('aria-expanded', 'false');
    botao.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3C6.48 3 2 6.94 2 11.8c0 2.6 1.29 4.93 3.33 6.54L4.5 21.5l3.73-1.86c1.17.38 2.44.58 3.77.58 5.52 0 10-3.94 10-8.8S17.52 3 12 3Z"/></svg><i class="rxc-ponto" aria-hidden="true"></i>';
    botao.addEventListener('pointerdown', function () { carregarMaria(false); });
    botao.addEventListener('click', function () { if (typeof window.gtag === 'function') window.gtag('event', 'abrir_chat'); fecharDica(); carregarMaria(true, botao); });
    // Com a abertura da página na tela (a seção [data-abertura]: o título e o produto), o botão e o balão ficam escondidos
    // (consentimento.css), para não cobrir o produto; aparecem quando a pessoa passa dela (rxsync-sistema DEC-497).
    var abertura = document.querySelector('[data-abertura]');
    if (abertura && 'IntersectionObserver' in window) {
      var avista = function (sim) { document.documentElement.classList.toggle('abertura-avista', sim); };
      avista(abertura.getBoundingClientRect().bottom > 0);
      new IntersectionObserver(function (e) { avista(e[e.length - 1].isIntersecting); }).observe(abertura);
    }
    document.body.appendChild(botao);
    // Uma vez por visita, depois de 12 s, um balão curto ao lado do botão; some sozinho em 6 s ou ao tocar.
    var jaViu = false; try { jaViu = sessionStorage.getItem('rx_chat_dica') === '1'; } catch (e) { /* aba privada */ }
    if (!jaViu) setTimeout(function mostrar() {
      if (!botao || document.querySelector('.rxc-aviso') || (window.rxChatMaria && window.rxChatMaria.aberta())) return;
      if (!botao.getClientRects().length) return;   // no celular, sem o botão, sem o balão
      if (getComputedStyle(botao).visibility === 'hidden') { setTimeout(mostrar, 3000); return; }   // o botão está escondido: o balão espera por ele
      dica = document.createElement('button'); dica.type = 'button'; dica.className = 'rxc-dica'; dica.textContent = 'Dúvidas? Fale com a gente';
      dica.addEventListener('click', function () { fecharDica(); carregarMaria(true, botao); });
      document.body.appendChild(dica);
      try { sessionStorage.setItem('rx_chat_dica', '1'); } catch (e) { /* aba privada */ }
      setTimeout(fecharDica, 6000);
    }, 12000);
  }

  window.rxCookies = { reabrir: function () { fecharAviso(); mostrarAviso(); } };
  // "Preferências de cookies" (data-cookies) em qualquer página com este script: o rodapé da página do painel e o da página do
  // anúncio usam só isto (rxsync-sistema DEC-200). Chamar duas vezes dá no mesmo (fecha e mostra o aviso de novo).
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-cookies]')) window.rxCookies.reabrir(); });
  // "Falar no chat" (data-chat-menu), no menu do celular e no fim do contratar: o mesmo que o botão do canto. O menu fecha, e o
  // foco volta para ele quando a janela fecha.
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-chat-menu]');
    if (!b) return;
    var d = b.closest('details'), volta = d ? d.querySelector('summary') : b.closest('#mobile-menu') ? document.getElementById('mobile-menu-btn') : b;
    if (d) d.open = false;
    if (typeof window.gtag === 'function') window.gtag('event', 'abrir_chat');
    carregarMaria(true, volta);
  });
  window.rxChat = { abrir: function () { carregarMaria(true); } };

  function iniciar() {
    var escolha = ler();
    if (escolha === 'sim') ligarGA();
    else if (escolha !== 'nao') avisoNaHora();
    criarBotao();
    if ('requestIdleCallback' in window) window.requestIdleCallback(adiantar, { timeout: 8000 }); else setTimeout(adiantar, 4000);
    // O link de suporte (?suporte=1) abre a janela da Maria (rxsync-sistema DEC-266, Q-CM-6; DEC-288).
    if (/[?&]suporte=1\b/.test(location.search)) carregarMaria(true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
