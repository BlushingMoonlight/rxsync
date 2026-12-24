// ---------------------------------------------------------------- assistente de gestão (workflow 13): o balão do canto de baixo (rxsync-sistema DEC-326)
// Em todos os planos, pelo painel (rx_recursos.assistente_painel); pelo WhatsApp dos números autorizados, só com o
// assistente_dono. Mexer na agenda ou num ajuste: ele mostra o que vai fazer e pede a confirmação na conversa.
const CHAT = { hist: [], ocupado: false, pronto: false, apres: null, novas: 0 };
const ZAP = () => !sem('assistente_dono');
// As sugestões e os exemplos da apresentação, do simples ao mais completo, pelo plano (sem documentos nem WhatsApp no Essencial).
const CHAT_SUGESTOES = () => ZAP() ? ['Quem vem amanhã?', 'A consulta particular passou para R$\u00a0280.', 'Quero os lembretes 2 dias antes e 3 horas antes.', 'Coloca nas perguntas frequentes que aceitamos Pix e cartão em até 3 vezes.', 'Convida para voltar quem não aparece há 6 meses, no máximo 10 por dia.']
  : ['Quem vem amanhã?', 'Sábado agora atendemos das 8h às 12h.', 'Quero os lembretes 2 dias antes e 3 horas antes.', 'Coloca nas perguntas frequentes que aceitamos Pix e cartão em até 3 vezes.', 'Deixa 15 minutos entre as consultas e só marca com 4 horas de antecedência.'];
const CHAT_EXEMPLOS = () => ZAP() ? [['Simples', 'A consulta particular passou para R$\u00a0280.', 'Assistente › Valores, convênios e regras'],
  ['Médio', 'Deixa 15 minutos entre as consultas e só marca com 4 horas de antecedência.', 'Agenda › Ajustes da agenda › Regras da agenda'],
  ['Mais completo', 'A Dra. Clara agora atende terça e quinta, das 14h às 18h, só retorno de 30 minutos.', 'Agenda › Ajustes da agenda › Médicos e tipos']]
  : [['Simples', 'Sábado agora atendemos das 8h às 12h.', 'Assistente › Jeito de conversar'], ['Médio', 'Quero os lembretes 2 dias antes e 3 horas antes.', 'Assistente › Mensagens automáticas'],
    ['Mais completo', 'Se alguém falar em sangramento ou dor forte, trate como urgência e avise a equipe na hora.', 'Assistente › Urgência e equipe']];
let chatFecharJanela = null;
function chatBalao(de, texto) {
  const b = el('div', { class: 'balao' + (de === 'dono' ? ' eu' : '') });
  // *texto* e **texto** viram negrito; listas com "• "; asterisco sem par some (#225, item 24). O resto é texto puro.
  String(texto).replace(/\*\*([^*\n]+?)\*\*/g, '*$1*').replace(/^[ \t]*#{1,6}[ \t]+/gm, '').replace(/^[ \t]*[*-][ \t]+/gm, '• ').split('\n')
    .map(l => ((l.match(/\*/g) || []).length % 2 ? l.replace(/\*/g, '') : l)).join('\n')
    .split(/(\*[^*\n]+\*)/).forEach(p => { if (/^\*[^*\n]+\*$/.test(p)) b.append(el('strong', { text: p.slice(1, -1) })); else if (p) b.append(document.createTextNode(p)); });
  const m = $('chatMsgs'); m.append(b); m.scrollTop = m.scrollHeight;
  if ($('painelChat').hidden && de !== 'dono' && texto !== 'digitando…') { CHAT.novas++; const s = $('balaoSelo'); s.textContent = CHAT.novas; s.hidden = false; }
  return b;
}
const chatCab = extra => el('div', { class: 'cab-chat' }, el('h2', { id: 'chatTitulo', text: 'Assistente de gestão' }),
  el('div', { class: 'cab-acoes' }, extra, el('button', { class: 'btn-ic', type: 'button', 'aria-label': 'Fechar', onclick: chatFechar }, icone('fechar'))));
// A apresentação (3 passos, só no primeiro toque no balão; "Como funciona" revê). A marca é a do tour (painel_usuarios.tour,
// chave assistente_gestao, sql/081), por pessoa e em todos os aparelhos. "Pular", "Esc" e "Fechar" marcam como vista.
function chatApres(i) {
  const p = $('painelChat'), fim = () => { if (CHAT.apres !== 'visto') { CHAT.apres = 'visto'; c29('tour_marcar', { tela: 'assistente_gestao', estado: 'visto' }); } };
  const passo = n => chatApres(n), conversa = t => { fim(); chatConversa(); if (t) { const c = $('chatTexto'); c.value = t; cresce(c); c.focus(); } };
  const lista = l => el('ul', { class: 'apres-lista' }, l.map(([a, b]) => el('li', {}, icone('ok', 'p'), el('span', {}, el('b', { text: a }), ' ' + b))));
  const corpo = [[el('h3', { class: 'apres-tit', text: 'Peça, em vez de procurar nos ajustes' }),
    el('p', { text: 'O assistente de gestão responde sobre a agenda e os resultados e muda os ajustes do painel por você. É só escrever do jeito que você falaria com a recepção.' }),
    lista([['Pergunte:', '“Quem vem amanhã?”'], ['Peça na agenda:', '“Bloqueia sexta à tarde.”'], ['Mude um ajuste:', '“Sábado agora atendemos das 8h às 12h.”']])],
  [el('h3', { class: 'apres-tit', text: 'Do simples ao mais completo' }), el('p', { class: 'mudo', text: 'Toque num exemplo para começar com ele.' }),
    el('div', { class: 'apres-exemplos' }, CHAT_EXEMPLOS().map(([n, f, l]) => el('button', { type: 'button', class: 'apres-exemplo', onclick: () => conversa(f) },
      el('span', { class: 'legenda', text: n }), el('span', { class: 'frase', text: '“' + f + '”' }), el('span', { class: 'dica', text: 'Em vez de ' + l }))))],
  [el('h3', { class: 'apres-tit', text: 'Nada muda sem o seu “sim”' }),
    el('ol', { class: 'apres-passos' }, [['Ele mostra a mudança:', 'onde fica, como está e como vai ficar.'], ['Você confirma', 'com “Confirmar” ou escrevendo “sim”. Sem isso, nada é gravado.'],
      ['Não gostou?', 'Toque em “Desfazer”, logo abaixo do que mudou. Vale por 24 horas.']].map(([a, b]) => el('li', {}, el('b', { text: a }), ' ' + b))),
    el('p', { class: 'dica', text: 'Para rever esta apresentação, toque em “Como funciona”, no alto da conversa.' })]][i];
  trocar(p, chatCab([el('span', { class: 'legenda num', text: (i + 1) + ' de 3' }), btn('Pular', () => conversa(), 'fant')]),
    el('div', { class: 'apres' }, el('div', { class: 'apres-pontos', 'aria-hidden': 'true' }, [0, 1, 2].map(n => el('span', { class: n === i ? 'atual' : '' }))), corpo),
    el('div', { class: 'apres-pe' }, btn(i < 2 ? 'Continuar' : 'Começar', () => i < 2 ? passo(i + 1) : conversa(), 'pri plena')));
  CHAT.emApres = true;
  const f = p.querySelector('.apres-pe button'); if (f) f.focus();
}
// A conversa: montada uma vez; fechar e abrir de novo não perde nada (nem o "Desfazer" das últimas 24 horas).
function chatConversa() {
  const p = $('painelChat'); CHAT.emApres = false;
  const cab = chatCab(btn('', () => chatApres(0), 'fant como', 'info', { 'aria-label': 'Como funciona' }));
  cab.querySelector('.como').append(el('span', { class: 'como-txt', text: 'Como funciona' }));
  if (!CHAT.pronto) {
    CHAT.pronto = true; CHAT.hist = [];
    const txt = el('textarea', { class: 'entrada', id: 'chatTexto', rows: '1', 'aria-label': 'Sua pergunta', placeholder: 'Pergunte ou peça algo', enterkeyhint: 'send' });
    txt.addEventListener('input', () => cresce(txt));
    txt.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); chatEnviar(); } });
    CHAT.corpo = [ZAP() ? el('p', { class: 'dica pad-x', text: 'Também no WhatsApp da clínica, pelos números autorizados: comece a mensagem com “' + (nomeAssistente() || 'Assistente') + '”.' }) : null,
      el('div', { class: 'chat-msgs', id: 'chatMsgs', role: 'log', 'aria-live': 'polite', 'aria-label': 'Conversa com o assistente de gestão' }),
      el('div', { id: 'chatSugestoes' }, el('p', { class: 'legenda pad-x', text: 'Experimente pedir' }),
        el('div', { class: 'chat-sug' }, CHAT_SUGESTOES().map(t => el('button', { type: 'button', text: t, onclick: () => { txt.value = t; chatEnviar(); } })))),
      el('div', { class: 'chat-in' }, txt, el('button', { class: 'btn pri', type: 'button', id: 'chatEnviar', text: 'Enviar', onclick: chatEnviar }))];
    trocar(p, cab, CHAT.corpo);
    chatBalao('assistente', 'Oi! Pergunte sobre a agenda' + (ZAP() ? ', os resultados ou os documentos dos pacientes' : ' e os resultados') + (ligado('dono_pode_editar')
      ? ', ou peça uma mudança nos ajustes. Sempre mostro o que vou mudar e só gravo depois do seu “sim”.' : '. Para eu mudar a agenda e os ajustes, o dono liga “Pode fazer alterações” em Conta › Assistente de gestão.'));
    // As mudanças do assistente nesta clínica que ainda dá para desfazer (das últimas 24 horas, de qualquer pessoa da
    // equipe ou do WhatsApp): voltam no "O que mudou" depois de recarregar a página ou em outro aparelho (DEC-326).
    if (ligado('dono_pode_editar')) c13('', null, 'listar').then(r => {
      const l = (r && Array.isArray(r.desfazer_lista) ? r.desfazer_lista : []).filter(x => x && x.proposta);
      if (l.length) chatMudou(l.map(x => String(x.o_que || '').replace(/\s*\([^()]*\)\s*$/, '') + (x.quando ? ', ' + x.quando : '')), l);
    }).catch(() => {});
  } else trocar(p, cab, CHAT.corpo);
  const m = $('chatMsgs'); m.scrollTop = m.scrollHeight;
  const c = $('chatTexto'); if (c && !c.value) c.focus();
}
function chatAbrir() {
  const p = $('painelChat');
  CHAT.novas = 0; $('balaoSelo').hidden = true;
  if (sem('assistente_painel')) return;
  if (!ligado('assistente_dono_ativa')) {
    trocar(p, chatCab(), el('div', { class: 'corpo-chat' }, el('p', { class: 'mudo', text: 'O assistente de gestão está desligado.' }),
      ehDono() ? btn('Ligar em Conta › Assistente de gestão', null, 'pri', null, { 'data-ir': 'conta/gestao' }) : el('p', { class: 'dica', text: 'Só o dono da conta liga o assistente, em Conta › Assistente de gestão.' })));
    CHAT.pronto = false;
  } else if (CHAT.apres === 'visto') chatConversa();
  else {
    // A primeira vez: pergunta ao servidor se esta pessoa já viu a apresentação (sem resposta, mostra; nada no navegador).
    trocar(p, chatCab(), el('div', { class: 'corpo-chat' }, esqueleto()));
    c29('tour_ler', {}).then(r => { const t = r && r.ok && r.tour || {}; CHAT.apres = t.assistente_gestao === 'visto' ? 'visto' : 'nao';
      if (!p.hidden) { if (CHAT.apres === 'visto') chatConversa(); else chatApres(0); } });
  }
  p.hidden = false;
  const origem = $('btnBalao');
  const tecla = e => { if (e.key === 'Escape' && !JANELAS.length) { e.preventDefault(); chatFechar(); } };
  document.addEventListener('keydown', tecla);
  chatFecharJanela = () => { document.removeEventListener('keydown', tecla); if (origem && !origem.hidden) origem.focus(); };
  if (!p.contains(document.activeElement)) { const f = $('chatTexto') || p.querySelector('button'); if (f) f.focus(); }
}
function chatFechar() {
  // Fechar no meio da apresentação vale como "Pular": marca como vista e não volta sozinha (DEC-326).
  if (CHAT.emApres) { CHAT.emApres = false; if (CHAT.apres !== 'visto') { CHAT.apres = 'visto'; c29('tour_marcar', { tela: 'assistente_gestao', estado: 'visto' }); } }
  $('painelChat').hidden = true; document.body.classList.remove('teclado');   // o balão volta já, para receber o foco
  if (chatFecharJanela) { const f = chatFecharJanela; chatFecharJanela = null; f(); }
}
// S11 (rxsync-sistema#203): quando o assistente pergunta "Confirma?", um cartão com "Confirmar" e "Não" manda a resposta
// por você (a confirmação continua sendo a próxima mensagem, como no WhatsApp). Depois de mudar algo, o workflow 13 diz o
// que mudou (só o que deu certo), num cartão, e o painel recarrega só a parte que mudou.
function chatConfirmacao() {
  const botoes = [];
  const responder = t => { botoes.forEach(b => { b.disabled = true; }); const c = $('chatTexto'); if (c) { c.value = t; chatEnviar(); } };
  botoes.push(btn('Confirmar', () => responder('Sim, confirmo.'), 'pri', 'ok'), btn('Não', () => responder('Não, deixa como está.'), 'sec', 'fechar'));
  const cartao = el('div', { class: 'chat-cartao', role: 'group', 'aria-label': 'Confirmar a mudança' }, el('div', { class: 'linha-botoes' }, botoes));
  const m = $('chatMsgs'); m.append(cartao); m.scrollTop = m.scrollHeight;
}
// rxsync-sistema DEC-209: o assistente mudou um ajuste do painel (depois da sua confirmação). Os campos são lidos de novo
// do servidor, para a tela aberta mostrar o valor novo; o que você estava digitando e ainda não salvou fica como está.
function chatAjustesRecarregar() {
  c24('abrir').then(resp => {
    if (!resp || !resp.ok) return;
    let mudou = false;
    CAMPOS.forEach(c => {
      if (Object.prototype.hasOwnProperty.call(sujos, c.key)) return;
      let v = (resp.editaveis || {})[c.key]; if (v == null) v = ''; if (c.key === 'fuso_horario' && !v) v = 'America/Sao_Paulo';
      if (VAL[c.key] === String(v)) return;
      VAL[c.key] = String(v); mudou = true; sincronizarCampo(c.key);
      AO_SALVAR.forEach(f => { try { f(c.key, String(v)); } catch (e) {} });
    });
    if (!mudou) return;
    dependenciasAplicar(); aplicarFuso(VAL.fuso_horario);
    document.querySelectorAll('[data-nome-clinica]').forEach(x => { x.textContent = VAL.nome_exibicao || 'Sua clínica'; });
  }).catch(() => {});
  if (!sem('medicos')) medCarregar();
}
// O "Desfazer" (DEC-326): volta o que aquela confirmação mudou, por 24 horas, se ninguém mudou o ajuste depois. Quem
// confere é o servidor (rx_assistente_ajuste_desfazer, sql/173); aqui, um toque, sem nova pergunta (nível 0).
function chatMudou(lista, desfazer) {
  const d = (desfazer || []).filter(x => x && x.proposta);
  const cartao = el('div', { class: 'chat-cartao' }, el('p', { class: 'legenda', text: 'O que mudou' }), el('ul', {}, lista.map(t => el('li', {}, icone('ok', 'p'), ' ' + t))),
    d.map(x => btn(d.length > 1 ? 'Desfazer: ' + String(x.o_que || '').replace(/\s*\([^()]*\)\s*$/, '') : 'Desfazer', e => chatDesfazer(x, e.currentTarget), 'sec desfazer', 'desfazer')),
    d.length ? el('p', { class: 'dica', text: 'Dá para desfazer por 24 horas.' }) : null);
  const m = $('chatMsgs'); m.append(cartao); m.scrollTop = m.scrollHeight;
}
// A recusa que não muda com o tempo (o prazo passou, já desfeita, o ajuste mudou depois, item novo, não achou) deixa o
// botão desligado; as outras (sem conexão, o painel não gravou, outro pedido em andamento) deixam tentar de novo.
const DESFAZER_FIM = ['vencida', 'ja_desfeita', 'mudou_depois', 'criou', 'sem_mudanca', 'nao_gravada'];
function chatDesfazer(x, b) {
  if (CHAT.ocupado) return;
  CHAT.ocupado = true; b.disabled = true;
  // O toque entra no histórico, para o assistente saber, na próxima pergunta, o que foi desfeito.
  const pedido = 'Desfazer: ' + (String(x.o_que || '').replace(/\s*\([^()]*\)\s*$/, '') || 'a mudança');
  c13('', null, String(x.proposta)).then(r => {
    const resp = (r && r.resposta) || 'Não consegui desfazer agora. Tente de novo em instantes.';
    chatBalao('assistente', resp); CHAT.hist.push({ de: 'dono', texto: pedido }, { de: 'assistente', texto: resp });
    if (r && r.desfeito === true) { chatMudou(r.mudou || []); chatAjustesRecarregar(); rapida('Desfeito.'); } else b.disabled = DESFAZER_FIM.includes(String(r && r.erro || ''));
  }).catch(() => { b.disabled = false; chatBalao('assistente', 'Sem conexão agora. Nada foi desfeito; tente de novo.'); }).then(() => { CHAT.ocupado = false; });
}
function chatEnviar() {
  const caixa = $('chatTexto'), txt = caixa.value.trim();
  if (!txt || CHAT.ocupado) return;
  CHAT.ocupado = true; $('chatEnviar').disabled = true; caixa.value = ''; cresce(caixa);
  trocar($('chatSugestoes'));
  chatBalao('dono', txt);
  const espera = chatBalao('assistente', 'digitando…');
  const historico = CHAT.hist.slice(-12);
  CHAT.hist.push({ de: 'dono', texto: txt });
  c13(txt, historico).then(r => {
    espera.remove();
    const resp = (r && r.resposta) || 'Não consegui responder agora. Tente de novo em instantes.';
    chatBalao('assistente', resp); CHAT.hist.push({ de: 'assistente', texto: resp });
    document.querySelectorAll('#chatMsgs .chat-cartao button:not(.desfazer)').forEach(b => { b.disabled = true; });
    const mudou = r && Array.isArray(r.mudou) ? r.mudou : null, areas = r && Array.isArray(r.areas) ? r.areas : [];
    if (mudou && mudou.length) chatMudou(mudou, r.desfazer);
    if (r && r.confirmar === true) chatConfirmacao();
    // recarrega o que mudou (o servidor antigo não manda "mudou": aí recarrega a agenda e a grade, como antes)
    if (!mudou || areas.includes('agenda')) {
      const antes = JSON.stringify((AG.dados || []).map(a => [a.id, a.inicio, a.status]));
      Promise.resolve(agCarregar()).then(() => { if (JSON.stringify((AG.dados || []).map(a => [a.id, a.inicio, a.status])) !== antes) rapida('A agenda foi atualizada.'); }).catch(() => {});
    }
    if (!mudou || areas.includes('grade')) gradeCarregar();
    if (areas.includes('ajustes')) chatAjustesRecarregar();
    if (TELAS.resultados && TELAS.resultados.sec && !TELAS.resultados.sec.hidden) resultadosCarregar();
  }).catch(() => {
    // Sem conexão: a mensagem volta para o campo e sai do histórico (pente fino da camada 3, I-05).
    espera.remove(); chatBalao('assistente', 'Sem conexão agora. Sua mensagem não foi enviada; tente de novo.');
    if (CHAT.hist[CHAT.hist.length - 1] && CHAT.hist[CHAT.hist.length - 1].texto === txt) CHAT.hist.pop();
    if (!caixa.value.trim()) { caixa.value = txt; cresce(caixa); }
  })
    .then(() => { CHAT.ocupado = false; $('chatEnviar').disabled = false; caixa.focus(); });
}
