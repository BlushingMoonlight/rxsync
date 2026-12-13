// ---------------------------------------------------------------- arrastar para remarcar (rxsync-sistema DEC-363, DEC-366; docs/front/arrastar-remarcar.md)
// Computador: clicar e arrastar; iPad: segurar meio segundo e arrastar. A consulta anda de 15 em 15 minutos; os livres
// (agenda_livres do 24, ou os do Reservio pelo 12) ficam marcados. Soltar nunca grava: abre a janela de remarcar.
const ARR = { s: null, fim: 0, n: 0 };
const foraTxt = r => r && r.feriado ? 'É feriado (' + r.feriado + ').' : 'Fora dos horários de atendimento.';
const durMs = a => new Date(a.fim) - new Date(a.inicio);
const rsvServ = a => rsvConectado() && a.externo_servico_id;
// O 12 (horarios) devolve os livres de um dia do serviço da consulta no Reservio.
const rsvDia = (a, dia) => c12('horarios', { servico_id: a.externo_servico_id, dia }).then(r => r.horarios_livres || []).catch(() => []);
// A dica, só nas primeiras vezes (some depois de 3 remarcações nesta aba: o painel não guarda nada no navegador).
function arrDica() {
  return estreito() || ARR.n >= 3 ? null : el('p', { class: 'dica', id: 'arrDica', text: 'Arraste a consulta para outro horário. No iPad, segure meio segundo antes de arrastar.' });
}
function arrPegar(e, a, b) {
  if (estreito() || e.button > 0 || new Date(a.inicio) <= Date.now()) return;
  const toque = e.pointerType !== 'mouse', x0 = e.clientX, y0 = e.clientY, dy = y0 - b.getBoundingClientRect().top;
  const s = { a, b, dy, cols: [...b.closest('.cal-corpo').querySelectorAll('.cal-col')], marcas: [] };
  const comecar = () => {
    ARR.s = s; s.f = b.cloneNode(true); s.f.className = 'cal-ev fantasma'; s.f.setAttribute('aria-hidden', 'true'); b.classList.add('origem');
    const dias = s.cols.map(c => c._d), mostrar = l => { s.livres = l; if (ARR.s !== s) return; l.forEach(x => { const c = s.cols.find(k => k._d === chaveIso(x.inicio)); if (!c) return;
      const m = el('div', { class: 'alvo-livre' }), i = minDia(x.inicio); m.style.top = ((i - c._ini) / 60 * PX) + 'px'; m.style.height = (durMs(x) / 3600000 * PX) + 'px'; c.insertBefore(m, c.querySelector('.cal-ev')); s.marcas.push(m); }); };
    d24('agenda_livres', { id: a.id, de: dias[0], ate: dias[dias.length - 1] })
      .then(r => r.reservio ? (rsvServ(a) ? Promise.all(dias.map(d => rsvDia(a, d))).then(l => { s.rsv = true; mostrar(l.flat()); }) : null) : mostrar(r.livres || [])).catch(() => {});
  };
  const t = toque ? setTimeout(comecar, 500) : 0;
  const mover = ev => {
    if (!ARR.s) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 6) { if (toque) return parar(); comecar(); } else return; }
    ev.preventDefault();
    const c = s.cols.find(k => { const r = k.getBoundingClientRect(); return ev.clientX >= r.left && ev.clientX < r.right; }) || s.c;
    if (!c) return;
    const r = c.getBoundingClientRect(), dur = durMs(a) / 60000;
    s.c = c; s.min = Math.max(c._ini, Math.min(c._fim - dur, Math.round(((ev.clientY - s.dy - r.top) / PX * 60 + c._ini) / 15) * 15));
    if (s.f.parentNode !== c) c.append(s.f);
    s.f.style.top = ((s.min - c._ini) / 60 * PX) + 'px'; s.f.style.left = '0'; s.f.style.width = '99%'; s.f.firstChild.textContent = hhmm(s.min) + ' ' + a.nome_paciente;
  };
  const parar = () => {
    clearTimeout(t); removeEventListener('pointermove', mover); removeEventListener('pointerup', soltar); removeEventListener('pointercancel', parar);
    if (ARR.s !== s) return; ARR.s = null; ARR.fim = Date.now(); b.classList.remove('origem'); s.f.remove(); s.marcas.forEach(m => m.remove());
  };
  const soltar = () => { const ia = ARR.s === s; parar(); if (ia && s.c) arrSoltou(s); };
  addEventListener('pointermove', mover); addEventListener('pointerup', soltar); addEventListener('pointercancel', parar);
}
async function arrSoltou(s) {
  const a = s.a, novo = isoLocal(s.c._d + 'T' + hhmm(s.min)), t = +new Date(novo);
  if (t === +new Date(a.inicio)) return;
  if (t <= Date.now()) return rapida('Esse horário já passou. A consulta continua onde estava.');
  if (rsvConectado()) {
    if (!rsvServ(a)) return consultaForm(a);
    const l = await rsvDia(a, s.c._d), h = l.find(x => +new Date(x.inicio) === t);
    if (h) return remJanela(a, novo, { rsv: h });
    const perto = l.sort((x, y) => Math.abs(new Date(x.inicio) - t) - Math.abs(new Date(y.inicio) - t)).slice(0, 3);
    let fechar; const j = el('div', { class: 'janela', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Esse horário não está livre no Reservio' },
      el('div', { class: 'cab' }, el('h2', { text: 'Esse horário não está livre no Reservio' })),
      el('div', { class: 'corpo' }, el('p', { class: 'mudo', text: fmt(novo) + ' já está ocupado no Reservio.' + (perto.length ? ' Horários livres perto dele, para “' + a.servico + '”:' : ' Escolha outro dia.') }),
        el('div', { class: 'linha-botoes' }, perto.map(h => btn(fmt(h.inicio), () => { fechar(); remJanela(a, isoLocal(h.inicio.slice(0, 16)), { rsv: h }); })))),
      el('div', { class: 'pe' }, btn('Deixar como estava', () => fechar(), 'sec', null, { 'data-foco': '' })));
    fechar = janela(j); return;
  }
  // Sem o Reservio: fora dos livres, a janela diz o motivo e oferece "Permitir encaixe".
  let motivo = null;
  if (s.livres && !s.livres.some(x => +new Date(x.inicio) === t)) {
    const o = AG.cal.find(x => x.id !== a.id && !ehBloqueio(x) && (!a.medico_id || x.medico_id === a.medico_id) && +new Date(x.inicio) < t + durMs(a) && +new Date(x.fim) > t);
    motivo = o ? ['Esse horário já tem consulta', fmt(novo) + ' já tem ' + o.nome_paciente + (o.medico_id ? ' com ' + medNome(o.medico_id) : '') + '. A consulta de ' + a.nome_paciente + ' continua em ' + fmt(a.inicio) + '.']
      : ['Esse horário não está livre', foraTxt() + ' A consulta de ' + a.nome_paciente + ' continua em ' + fmt(a.inicio) + '.', ' A consulta de ' + a.nome_paciente + ' continua em ' + fmt(a.inicio) + '.'];
  }
  remJanela(a, novo, { motivo });
}
// A janela de remarcar (nível 2): o "de" e o "para", a caixa do aviso com o texto (agenda_aviso_previa) e "Remarcar".
function remJanela(a, novo, op) {
  const rsv = !!op.rsv, fim = rsv && op.rsv.fim ? new Date(op.rsv.fim).toISOString() : new Date(+new Date(novo) + durMs(a)).toISOString(), dur = (new Date(fim) - new Date(novo)) / 60000;
  let pode = false, fechar;
  const cx = el('input', { type: 'checkbox', id: 'remAvisar', checked: true }), forca = el('input', { type: 'checkbox', id: 'remEncaixe' });
  const forcaLbl = el('label', { class: 'marcar', hidden: rsv || !op.motivo }, forca, el('span', {}, el('b', { text: 'Permitir encaixe' }), el('br'), el('span', { class: 'dica', text: 'As duas consultas ficam no mesmo horário.' })));
  const avisoBox = el('div', { id: 'remAviso', 'aria-live': 'polite' }, el('p', { class: 'dica', text: 'Preparando o texto do aviso ao paciente…' }));
  const motivoP = op.motivo ? el('p', { class: 'mudo', text: op.motivo[1] }) : null, erro = el('div', { 'aria-live': 'polite' }), ok = btn('Remarcar', () => gravar(), 'pri', null, { id: 'remOk' });
  d24('agenda_aviso_previa', { id: a.id, inicio: novo }).then(p => { pode = !!p.pode_avisar; trocar(avisoBox, pode ? el('label', { class: 'marcar' }, cx, el('span', {}, el('b', { text: 'Avisar o paciente no WhatsApp' }), el('br'), el('span', { class: 'dica', text: 'Sai em 1 minuto: “' + p.texto + '”' })))
    : el('p', { class: 'dica', text: 'O paciente não é avisado: ' + (p.motivo || 'não dá para mandar o aviso agora.') })); }).catch(() => trocar(avisoBox, el('p', { class: 'dica', text: 'Sem o texto do aviso agora: o paciente não é avisado desta vez.' })));
  const j = el('div', { class: 'janela', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'remTit', id: 'remJanela' },
    el('div', { class: 'cab' }, el('h2', { id: 'remTit', text: op.motivo ? op.motivo[0] : 'Remarcar a consulta de ' + a.nome_paciente + '?' })),
    el('div', { class: 'corpo' }, motivoP,
      el('dl', { class: 'dados' }, el('dt', { text: 'De' }), el('dd', { text: fmt(a.inicio) }), el('dt', { text: 'Para' }),
        el('dd', { text: fmt(novo) + ' · ' + (dur % 60 ? dur + ' min' : pl(dur / 60, 'hora', 'horas')) + (a.medico_id ? ' · ' + medNome(a.medico_id) : '') })),
      rsv ? aviso('', 'Livre no Reservio. A reserva nova é feita lá ao remarcar. A antiga você cancela no Reservio: ela entra em “Para fazer no Reservio”. Depois não há “Desfazer”: voltar seria outra reserva lá.') : null,
      forcaLbl, avisoBox, el('p', { class: 'mudo', text: 'O pagamento fica como estava. Os lembretes passam a valer para o horário novo.' }), erro),
    el('div', { class: 'pe' }, btn(op.voltar || (op.motivo ? 'Deixar como estava' : 'Voltar ao horário antigo'), () => fechar(), 'sec', null, { 'data-foco': '' }), ok));
  fechar = janela(j);
  async function gravar() {
    const d = remDados(a, novo, fim, forca.checked);
    if (rsv) Object.assign(d, { reservio_servico_id: a.externo_servico_id, reservio_recurso_id: op.rsv.recurso_id || '', forcar: true });
    if (pode && cx.checked) d.avisar_paciente = true;
    trocar(erro); ok.disabled = true; ok.textContent = 'Remarcando…';
    try {
      const res = await d24('agenda_editar', d); ok.disabled = false; ok.textContent = 'Remarcar';
      if (res.ok) {
        fechar(); if (op.depois) op.depois(); consultaFechar(); agCarregar();
        ARR.n++;
        const av = res.aviso_paciente || {};
        rapida('Remarcada para ' + fmt(novo) + '.' + (av.agendado ? ' O paciente recebe o aviso em 1 minuto.' : '') + (res.aviso_reservio ? ' ' + res.aviso_reservio : ''),
          { ms: 15000, desfazer: rsv || av.desfazer === false ? null : () => remDesfazer(a, av) });
        return;
      }
      if (res.erro === 'reservio') return trocar(erro, aviso('perigo', res.mensagem || 'O Reservio não aceitou esse horário.'));
      if (res.erro === 'conflito' || res.erro === 'fora_da_grade') forcaLbl.hidden = rsv;
      if (res.feriado && motivoP && op.motivo[2]) motivoP.textContent = foraTxt(res) + op.motivo[2];
      trocar(erro, aviso('perigo', res.erro === 'conflito' ? 'Esse horário já tem consulta. Para remarcar mesmo assim, marque "Permitir encaixe".'
        : res.erro === 'fora_da_grade' ? foraTxt(res) + ' Para remarcar mesmo assim, marque "Permitir encaixe".' : res.mensagem || 'Não deu para remarcar. Confira o horário e tente de novo.'));
    } catch (e) { ok.disabled = false; ok.textContent = 'Remarcar'; trocar(erro, aviso('perigo', 'Não foi remarcada: sem conexão. Tente de novo.')); }
  }
}
const remDados = (a, inicio, fim, forcar) => Object.assign({ id: a.id, nome_paciente: a.nome_paciente, telefone_paciente: a.telefone_paciente, servico: a.servico, inicio, fim, observacoes: a.observacoes || '', forcar },
  a.medico_id ? { medico_id: a.medico_id } : {}, a.tipo_consulta_id ? { tipo_consulta_id: a.tipo_consulta_id } : {});
// "Desfazer" (sem o Reservio): o agenda_editar de volta ao horário antigo, sem forçar, com o número do aviso (que então
// não sai). Se alguém ocupou o horário antigo nesses segundos, não desfaz (nada de encaixe sem aviso) e diz o motivo.
function remDesfazer(a, av) {
  d24('agenda_editar', Object.assign(remDados(a, a.inicio, a.fim, false), av.id ? { desfazer_aviso: av.id } : {})).then(r => {
    const ocupado = r.erro === 'conflito' || r.erro === 'fora_da_grade';
    rapida(r.ok ? 'Voltou para ' + fmt(a.inicio) + '.' + (av.agendado ? (r.aviso_paciente && r.aviso_paciente.desfeito === false ? ' O aviso ao paciente já tinha saído.' : ' Nenhuma mensagem sai.') : '')
      : ocupado ? 'Não deu para desfazer: ' + fmt(a.inicio) + ' não está mais livre. A consulta fica no horário novo.' : 'Não deu para desfazer: ' + (r.mensagem || 'remarque pela consulta.'));
    agCarregar();
  }).catch(() => rapida('Não deu para desfazer: sem conexão. Remarque pela consulta.'));
}
// A folha "Remarcar" (celular e qualquer tela): os horários livres a um toque; "Outro dia ou hora à mão" abre o formulário.
function remFolha(a) {
  if (rsvConectado() && !rsvServ(a)) return consultaForm(a);
  const dias = [0, 1, 2, 3, 4, 5, 6].map(i => chave(somaDias(hojeLocal(), i))), lista = el('div', { id: 'remLivres', 'aria-live': 'polite' });
  let livres = null, rsv = rsvConectado(), dia = dias[0], f;
  const diasEl = el('div', { class: 'filtros', role: 'group', 'aria-label': 'Dia' });
  const mostrar = async () => {
    [...diasEl.children].forEach(b => b.setAttribute('aria-pressed', String(b._d === dia)));
    trocar(lista, el('p', { class: 'dica', text: 'Procurando os horários livres…' }));
    const k = dia, l = rsv ? await rsvDia(a, k) : (livres || []).filter(x => chaveIso(x.inicio) === k);
    if (k !== dia) return;
    trocar(lista, el('p', { class: 'rot', text: 'Horários livres ' + fmtD(new Date(k + 'T12:00Z'), { weekday: 'long', day: '2-digit', month: '2-digit' }) }),
      l.length ? el('div', { class: 'linha-botoes' }, l.map(h => btn(String(h.inicio).slice(11, 16), () => remJanela(a, isoLocal(h.inicio.slice(0, 16)), { rsv: rsv ? h : null, voltar: 'Escolher outro horário', depois: () => f.fechar() }))))
        : el('p', { class: 'dica', text: 'Nenhum horário livre neste dia. Escolha outro dia.' }));
  };
  dias.forEach(k => { const b = el('button', { type: 'button', text: fmtD(new Date(k + 'T12:00Z'), { weekday: 'short', day: '2-digit' }), onclick: () => { dia = k; mostrar(); } }); b._d = k; diasEl.append(b); });
  f = folha('Remarcar ' + a.nome_paciente, [el('p', { class: 'mudo', text: 'Marcada para: ' + fmt(a.inicio) + (a.servico ? ' · ' + a.servico : '') }), diasEl, lista,
    el('div', { class: 'pilha' }, btn('Outro dia ou hora à mão', () => { f.fechar(); consultaForm(a); }, 'fant', null, { id: 'remMao' }))], { id: 'remFolha' });
  if (rsv) return mostrar();
  d24('agenda_livres', { id: a.id, de: dias[0], ate: dias[6] }).then(r => { if (r.reservio) rsv = true; else livres = r.livres || []; mostrar(); })
    .catch(() => trocar(lista, aviso('perigo', 'Os horários livres não carregaram agora.'), btn('Outro dia ou hora à mão', () => { f.fechar(); consultaForm(a); }, 'sec')));
}
