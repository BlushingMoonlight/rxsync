// Página inicial, o painel da clínica (#gestao): o tour de 4 telas (rxsync-sistema DEC-350). Sem JavaScript, as 4 telas
// ficam uma embaixo da outra, cada uma com a frase dela, sem o papel de aba (role, aria-labelledby e tabindex vêm daqui). Com JavaScript, as abas aparecem, abre em Hoje e só a tela
// escolhida fica à mostra (e por isso só ela carrega: as imagens têm loading="lazy"). Setas do teclado mudam de aba.
(function () {
  var tour = document.querySelector('[data-tour]');
  if (!tour) return;
  var abas = Array.prototype.slice.call(tour.querySelectorAll('[role="tab"]'));
  function escolher(aba, foco) {
    abas.forEach(function (a) {
      var sim = a === aba;
      a.setAttribute('aria-selected', sim ? 'true' : 'false');
      a.tabIndex = sim ? 0 : -1;
      document.getElementById(a.getAttribute('aria-controls')).hidden = !sim;
    });
    if (foco) aba.focus();
  }
  abas.forEach(function (a, i) {
    a.addEventListener('click', function () {
      escolher(a);
      if (typeof gtag === 'function') gtag('event', 'tour_painel', { 'event_label': a.id.replace('aba-', '') });
    });
    a.addEventListener('keydown', function (e) {
      var j = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? abas.length - 1 : null;
      if (j === null) return;
      e.preventDefault();
      escolher(abas[(j + abas.length) % abas.length], true);
    });
  });
  // Os papéis de aba só existem com o JavaScript: sem ele, as figuras são só figuras empilhadas.
  abas.forEach(function (a) {
    var tela = document.getElementById(a.getAttribute('aria-controls'));
    tela.setAttribute('role', 'tabpanel');
    tela.setAttribute('aria-labelledby', a.id);
    tela.tabIndex = 0;
  });
  tour.classList.add('tour-js');
  escolher(abas[0]);
})();
