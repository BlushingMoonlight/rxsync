// Painel: o primeiro acesso, o D3 "Sobre a clínica" e o D4 "Conectar o WhatsApp" do cadastro progressivo
// (rxsync-sistema DEC-285, docs/front/cadastro-progressivo.md). Desde a DEC-301 (o CP-5), também de quem estava no meio do
// cadastro antigo (o onboarding.html e o conectar.html saíram): cada um entra no passo em que parou, e o D3 oferece a
// aprovação do responsável técnico (opcional desde a DEC-335 do rxsync-sistema: a assistente começa sem ela) e, só ao
// cadastro antigo sem ele, pede o WhatsApp da clínica.
// Arquivo à parte (como o plano.js: o painel fica abaixo de 400 KB), carregado só quando o termos_estado do 29 diz que a
// conta nova ainda não tem a assistente no ar (primeiro_acesso "clinica" ou "whatsapp", sql/138). Usa só o que o painel
// expõe em window.rxPainel. Molde F, uma coisa por tela, os passos Conta, Clínica e WhatsApp no alto.
// O que a pessoa responde aqui vive depois onde já mora no painel (Assistente e Agenda › Ajustes da agenda); quem confere
// tudo de novo é o servidor (rx_conta_minimo no 29; o 23 gera o código, confere a conexão e põe a assistente no ar).
(function () {
  'use strict';
  const P = window.rxPainel; if (!P || !P.primeiro) return;
  const { el, btn, c24, c29, aviso, trocar, icone, rapida } = P;
  const Q = P.primeiro;
  const $ = id => document.getElementById(id);
  const NOMES = ['Conta', 'Clínica', 'Agenda', 'WhatsApp'];
  const ONLINE = 'Atendimento só online';
  const DIAS = [['seg', 'Seg', 'segunda'], ['ter', 'Ter', 'terça'], ['qua', 'Qua', 'quarta'], ['qui', 'Qui', 'quinta'], ['sex', 'Sex', 'sexta'], ['sab', 'Sáb', 'sábado'], ['dom', 'Dom', 'domingo']];
  const HORAS = []; for (let m = 6 * 60; m <= 22 * 60; m += 30) HORAS.push(String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'));
  const AJUDA = 'mailto:contato@rxsync.com.br?subject=' + encodeURIComponent('Ajuda para conectar o WhatsApp');
  let DADOS = Q.ler();
  // O que o servidor diz além do passo (termos_estado, sql/151): voltar (o D4 mostra "‹ Sobre a clínica" só quando o D3
  // pode gravar de novo) e numero (o D3 pede o WhatsApp da clínica).
  let EXTRA = { voltar: true, numero: false };
  const teste = () => (DADOS.conta || {}).situacao === 'teste_aguardando';
  // A grade já salva (agenda_grade_listar do 24: { dia 0 = domingo … 6 = sábado, inicio, fim }); undefined = ainda não lida.
  let GRADE;
  const DIA_NUM = { dom: 0, seg: 1, ter: 2, qua: 3, qui: 4, sex: 5, sab: 6 };

  function estado(ponto, texto) { $('primPonto').className = 'ponto ' + ponto; $('primEstado').textContent = texto; }
  function mostrar(...filhos) {
    const t = $('primTela'); trocar(t, filhos);
    try { window.scrollTo(0, 0); t.focus({ preventScroll: true }); } catch (e) {}
  }
  const cab = titulo => el('div', { class: 'cab-tela' }, el('h1', { text: titulo }));
  const voltar = (texto, fn) => el('button', { class: 'voltar', type: 'button', onclick: fn }, icone('voltar', 'p'), texto);
  // O número da clínica como a pessoa escreve: (41) 99999-0000.
  const fone = v => { let d = String(v || '').replace(/\D/g, ''); if ((d.length === 12 || d.length === 13) && d.slice(0, 2) === '55') d = d.slice(2);
    return d.length === 10 || d.length === 11 ? '(' + d.slice(0, 2) + ') ' + d.slice(2, -4) + '-' + d.slice(-4) : ''; };
  const juntar = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1];
  const sair = r => { if (r && r.sair) { location.reload(); return true; } return false; };

  // ---------------------------------------------------------------- D3. Sobre a clínica: 3 perguntas
  function clinica() {
    pararZap();
    estado('alerta', teste() ? 'Teste grátis' : 'Falta configurar');
    // Ao voltar a "Sobre a clínica", os dias e os horários vêm do que já foi salvo; o padrão (seg a sex, 08:00 às 18:00) é só
    // para a primeira vez, sem grade nenhuma. Sem resposta do servidor, fica o padrão.
    if (GRADE === undefined) {
      mostrar(Q.passosF('primPassos', NOMES, 2), cab('Sobre a clínica'), el('p', { class: 'mudo', text: 'Carregando…' }));
      P.d24('agenda_grade_listar').then(r => { GRADE = Array.isArray(r) ? r : []; }).catch(() => { GRADE = []; }).then(clinica);
      return;
    }
    const salva = GRADE.filter(g => g && DIAS.some(([k]) => DIA_NUM[k] === Number(g.dia)) && /^\d\d:\d\d/.test(g.inicio || '') && /^\d\d:\d\d/.test(g.fim || ''));
    const v = DADOS.val || {};
    const online = String(v.endereco_atendimento || '') === ONLINE;
    const erroDe = id => el('p', { class: 'erro-txt', id: id + 'Erro', hidden: true });
    const nome = el('input', { class: 'entrada', id: 'primNome', type: 'text', maxlength: '80', autocomplete: 'organization', value: v.nome_exibicao || '' });
    const oque = el('textarea', { class: 'entrada', id: 'primOque', rows: '3', maxlength: '3000', placeholder: 'Ex.: clínica geral, pediatria, limpeza de pele' });
    oque.value = v.servicos || '';
    // rxsync-sistema DEC-395: quem atende e a duração da consulta, o mínimo para a assistente oferecer horário e dizer com
    // quem é. Vão ao 24 ("salvar"), nos mesmos campos que o painel mostra depois em Assistente e em Agenda › Ajustes da agenda.
    const quem = el('textarea', { class: 'entrada', id: 'primQuem', rows: '2', maxlength: '1200', placeholder: 'Ex.: Dra. Ana, pediatra' });
    quem.value = v.profissionais || '';
    const DUR = ['15', '20', '30', '40', '45', '50', '60', '90'], durSalva = String(parseInt(v.duracao_padrao_min, 10) || 30);
    const dur = el('select', { class: 'entrada', id: 'primDur' }, DUR.concat(DUR.includes(durSalva) ? [] : [durSalva]).sort((a, b) => a - b)
      .map(m => el('option', { value: m, text: m + ' minutos', selected: m === durSalva })));
    const end = el('input', { class: 'entrada', id: 'primEnd', type: 'text', maxlength: '300', autocomplete: 'street-address', value: online ? '' : (v.endereco_atendimento || '') });
    const soOnline = el('input', { type: 'checkbox', id: 'primOnline', checked: online });
    end.disabled = online;
    soOnline.addEventListener('change', () => { end.disabled = soOnline.checked; if (soOnline.checked) marcar(end, ''); });
    // O WhatsApp da clínica: só o cadastro antigo que não tem (o contratar antigo pedia o celular pessoal).
    const zap = EXTRA.numero ? el('input', { class: 'entrada', id: 'primZap', type: 'tel', inputmode: 'tel', maxlength: '20', autocomplete: 'tel', placeholder: '(00) 00000-0000' }) : null;
    // A aprovação do responsável técnico: o nome, o registro no conselho e a declaração, todos opcionais (rxsync-sistema
    // DEC-335: a assistente começa sem a aprovação; o que for dado fica registrado).
    const rt = el('input', { class: 'entrada', id: 'primRt', type: 'text', maxlength: '120', autocomplete: 'name', value: v.resp_tecnico_nome || '' });
    const rtc = el('input', { class: 'entrada', id: 'primRtc', type: 'text', maxlength: '60', placeholder: 'CRM/UF 00000', value: v.resp_tecnico_conselho || '' });
    const decl = el('input', { type: 'checkbox', id: 'primDecl' });
    const esc = { seg: true, ter: true, qua: true, qui: true, sex: true, sab: false, dom: false };
    let ini = '08:00', fim = '18:00';
    if (salva.length) {
      DIAS.forEach(([k]) => { esc[k] = salva.some(g => Number(g.dia) === DIA_NUM[k]); });
      ini = salva.map(g => g.inicio.slice(0, 5)).sort()[0]; fim = salva.map(g => g.fim.slice(0, 5)).sort().pop();
    }
    // O horário salvo que não está na lista de meia em meia hora entra nela, para não sumir.
    const horas = HORAS.concat([ini, fim].filter(h => !HORAS.includes(h))).sort();
    const dias = el('div', { class: 'dias', role: 'group', 'aria-labelledby': 'primDiasRot', id: 'primDias' }, DIAS.map(([k, t, longo]) => el('button', {
      type: 'button', 'data-dia': k, 'aria-label': longo, 'aria-pressed': String(esc[k]), text: t,
      onclick: e => { esc[k] = !esc[k]; e.currentTarget.setAttribute('aria-pressed', String(esc[k])); } })));
    const sel = (id, rotulo, valor) => el('select', { class: 'entrada', id, 'aria-label': rotulo }, horas.map(h => el('option', { value: h, text: h, selected: h === valor })));
    const das = sel('primDas', 'Das', ini), ate = sel('primAte', 'Até', fim);
    const msg = el('div', { id: 'primMsg' });
    const continuar = btn('Continuar', enviar, 'pri plena', null, { id: 'primContinuar' });
    function marcar(campo, texto) {
      const e = $(campo.id + 'Erro'); if (e) { e.textContent = texto; e.hidden = !texto; }
      campo.classList.toggle('com-erro', !!texto);
      if (texto) { campo.setAttribute('aria-invalid', 'true'); campo.setAttribute('aria-describedby', campo.id + 'Erro'); }
      else { campo.removeAttribute('aria-invalid'); campo.removeAttribute('aria-describedby'); }
    }
    function avisar(texto) { trocar(msg, texto ? aviso('perigo', texto) : null); }
    function enviar() {
      const falta = [];
      const hor = {}; DIAS.forEach(([k]) => { if (esc[k]) hor[k] = [{ abre: das.value, fecha: ate.value }]; });
      if (zap) { const d = zap.value.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, ''); if (!/^\d{10,11}$/.test(d)) { falta.push('o WhatsApp da clínica'); marcar(zap, 'Escreva o WhatsApp da clínica com o DDD.'); } else marcar(zap, ''); }
      if (nome.value.trim().length < 2) { falta.push('o nome da clínica'); marcar(nome, 'Escreva o nome da clínica, como a assistente vai apresentá-la.'); } else marcar(nome, '');
      if (oque.value.trim().length < 3) { falta.push('o que a clínica atende'); marcar(oque, 'Escreva pelo menos uma especialidade ou serviço. Sem isso, a assistente não sabe o que oferecer.'); } else marcar(oque, '');
      if (quem.value.trim().length < 3) { falta.push('quem atende'); marcar(quem, 'Escreva o nome de quem atende. A assistente diz ao paciente com quem é a consulta.'); } else marcar(quem, '');
      if (!soOnline.checked && end.value.trim().length < 3) { falta.push('o endereço'); marcar(end, 'Escreva o endereço ou marque "Atendo só online".'); } else marcar(end, '');
      const semHora = !Object.keys(hor).length || das.value >= ate.value;
      const he = $('primDiasErro');
      if (semHora) { falta.push('os horários'); he.textContent = !Object.keys(hor).length ? 'Marque pelo menos um dia de atendimento.' : 'O horário de fim vem depois do de início.'; he.hidden = false; } else he.hidden = true;
      // rxsync-sistema DEC-335: o responsável técnico e a declaração são opcionais; nada aqui impede o continuar.
      // Com a declaração marcada, o nome e o registro são pedidos (sem eles, a aprovação não seria registrada, cláusula 9.2).
      if (decl.checked && rt.value.trim().length < 3) { falta.push('o nome do responsável técnico'); marcar(rt, 'Para registrar a aprovação, escreva o nome do responsável técnico.'); } else marcar(rt, '');
      if (decl.checked && rtc.value.trim().length < 3) { falta.push('o registro no conselho'); marcar(rtc, 'Para registrar a aprovação, escreva o registro no conselho (o conselho, a UF e o número).'); } else marcar(rtc, '');
      $('primDeclErro').hidden = true;
      if (falta.length) {
        avisar((falta.length === 1 ? 'Falta 1 resposta: ' : 'Faltam ' + falta.length + ' respostas: ') + juntar(falta) + '.');
        const prim = document.querySelector('#primTela .com-erro'); if (prim) try { prim.focus(); } catch (e) {}
        return;
      }
      avisar(''); continuar.disabled = true; continuar.textContent = 'Salvando…';
      c29('conta_minimo', { nome: nome.value.trim(), o_que_atende: oque.value.trim(), endereco: soOnline.checked ? ONLINE : end.value.trim(), horarios: hor,
        resp_tecnico_nome: rt.value.trim(), resp_tecnico_conselho: rtc.value.trim(), declaracao_rt: decl.checked, whatsapp: zap ? zap.value.trim() : undefined }).then(r => {
        if (sair(r)) return;
        continuar.disabled = false; continuar.textContent = 'Continuar';
        if (!r || !r.ok) {
          const campo = { nome, o_que_atende: oque, resp_tecnico_nome: rt, resp_tecnico_conselho: rtc, whatsapp: zap }[r && r.campo];
          if (campo) marcar(campo, r.mensagem);
          avisar((r && r.mensagem) || 'Não deu para salvar agora. Confira a internet e toque em Continuar de novo.');
          return;
        }
        EXTRA.numero = false;
        // DEC-395: quem atende e a duração, pelo "salvar" do 24 (o conta_minimo do 29 não mudou).
        return c24('salvar', { profissionais: quem.value.trim(), duracao_padrao_min: dur.value }).then(s => {
          if (sair(s)) return;
          if (!s || !s.ok) { avisar((s && s.mensagem) || 'Não deu para salvar quem atende e a duração. Toque em Continuar de novo.'); return; }
          GRADE = []; DIAS.forEach(([k]) => { if (hor[k]) GRADE.push({ dia: DIA_NUM[k], inicio: hor[k][0].abre, fim: hor[k][0].fecha }); });
          return c24('abrir').then(a => { if (a && a.ok) DADOS = { val: a.editaveis || {}, ro: a.somenteLeitura || {}, conta: a.conta || {} }; }).catch(() => {}).then(() => whatsapp());
        });
      }).catch(() => { continuar.disabled = false; continuar.textContent = 'Continuar'; avisar('Sem conexão. Confira a internet e toque em Continuar de novo.'); });
    }
    mostrar(Q.passosF('primPassos', NOMES, 2), cab('Sobre a clínica'),
      el('p', { class: 'subtitulo', text: 'O que a assistente precisa para responder o primeiro paciente. O resto você ajusta depois, aos poucos.' }),
      el('form', { class: 'form', novalidate: true, onsubmit: e => { e.preventDefault(); enviar(); } },
        zap ? el('div', { class: 'campo' }, el('label', { for: 'primZap', text: 'WhatsApp da clínica' }), zap, erroDe('primZap'), el('p', { class: 'dica', text: 'O número que a assistente vai atender. Os pacientes continuam escrevendo para ele.' })) : null,
        el('div', { class: 'campo' }, el('label', { for: 'primNome', text: 'Nome da clínica' }), nome, erroDe('primNome'), el('p', { class: 'dica', text: 'É como a assistente apresenta a clínica.' })),
        el('div', { class: 'campo' }, el('label', { for: 'primOque', text: 'O que a clínica atende' }), oque, erroDe('primOque'), el('p', { class: 'dica', text: 'As especialidades ou os serviços, do jeito que você diria ao paciente.' })),
        el('div', { class: 'campo' }, el('label', { for: 'primQuem', text: 'Quem atende' }), quem, erroDe('primQuem'), el('p', { class: 'dica', text: 'O nome e a especialidade de cada profissional. A assistente diz ao paciente com quem é a consulta.' })),
        el('div', { class: 'campo' }, el('label', { for: 'primDur', text: 'Duração da consulta' }), dur, el('p', { class: 'dica', text: 'A assistente usa para oferecer os horários livres. Tipos com duração diferente, depois, em Agenda › Ajustes da agenda.' })),
        el('div', { class: 'campo' }, el('label', { for: 'primEnd', text: 'Endereço' }), end, erroDe('primEnd'), el('label', { class: 'marcar' }, soOnline, el('span', { text: 'Atendo só online' }))),
        el('div', { class: 'campo' }, el('span', { class: 'rot', id: 'primDiasRot', text: 'Horários de atendimento' }), dias,
          el('div', { class: 'horas' }, das, el('span', { class: 'mudo', text: 'às' }), ate), erroDe('primDias'),
          el('p', { class: 'dica', text: 'Horário diferente em algum dia? Ajuste depois em Agenda › Ajustes da agenda.' })),
        el('div', { class: 'campo' }, el('label', { for: 'primRt', text: 'Responsável técnico (opcional)' }), rt, erroDe('primRt'), el('p', { class: 'dica', text: 'O profissional de saúde que aprova o que a assistente diz.' })),
        el('div', { class: 'campo' }, el('label', { for: 'primRtc', text: 'Registro no conselho (opcional)' }), rtc, erroDe('primRtc'), el('p', { class: 'dica', text: 'O conselho, a UF e o número de inscrição.' })),
        el('div', { class: 'campo' }, el('label', { class: 'marcar' }, decl, el('span', { text: 'Declaro, como responsável técnico (ou em nome dele, com a autorização dele), que revisei e aprovo o conteúdo acima para uso pela assistente virtual, conforme a cláusula 9 dos Termos de Uso. A aprovação fica registrada com o nome, o registro no conselho, a data e a hora. Opcional: a assistente começa sem ela.' })),
          el('p', { class: 'erro-txt', id: 'primDeclErro', hidden: true })),
        msg, continuar,
        el('p', { class: 'legenda', text: 'Já vem ligado: a assistente não dá orientação de saúde, indica o atendimento de emergência em urgência e diz que é uma assistente virtual quando perguntam.' })));
  }

  // ---------------------------------------------------------------- D4. Conectar o WhatsApp (a mesma conversa com o 23 de Conta › WhatsApp da clínica)
  // No celular da clínica, o código de 8 letras e números (o WhatsApp do próprio celular não lê o QR da tela dele); no
  // computador e no iPad, o QR. A página pergunta a situação a cada 4 segundos, por até 3 minutos (rxsync-sistema DEC-251).
  // numero: o número que vai atender, escolhido antes do código (rxsync-sistema DEC-310); vai ao 23 no pedido do código,
  // que confere e grava como o WhatsApp da clínica (sql/157). O WhatsApp do cadastro fica como o contato de quem criou a conta.
  const Z = { espera: null, vez: 0, modo: null, tela: '', codigo: '', qr: '', final: '', semNumero: false, copiou: false, conectando: 0, numero: '', sugestao: null };
  function pararZap() { clearInterval(Z.espera); Z.espera = null; Z.vez++; }
  const pedirZap = acao => Q.c23(acao, Object.assign(Z.modo === 'numeros' ? { numeros: true } : {}, acao === 'qr' && Z.numero ? { numero: Z.numero } : {}));
  const numeroTxt = () => fone(Z.numero || (DADOS.ro && DADOS.ro.numero_whatsapp));   // o número pedido (DEC-310) ou o da clínica
  function pe() {
    const link = (texto, fn, id) => el('button', { class: 'link', type: 'button', id: id || 'primModo', onclick: fn, text: texto });
    const trocaModo = Z.modo === 'numeros' ? link('Mostrar o código QR', () => { Z.modo = 'qr'; conectar(); })
      : Z.semNumero ? null : link('Conectar com o código de números', () => { Z.modo = 'numeros'; conectar(); });
    return el('div', { class: 'pe-f' }, trocaModo, link('Trocar o número', () => escolher(), 'primTrocarNum'), el('a', { class: 'link', href: AJUDA, id: 'primAjuda', text: 'Preciso de ajuda' }));
  }
  function topoZap() {
    const n = numeroTxt();
    return [Q.passosF('primPassos', NOMES, 4), voltar('As consultas já marcadas', agenda), cab('Conectar o WhatsApp'),
      el('p', { class: 'subtitulo', text: (n ? 'O número ' + n + '. ' : '') + 'Os pacientes continuam escrevendo para o mesmo número; a assistente passa a responder.' })];
  }
  function telaZap(qual) {
    Z.tela = qual;
    if (qual === 'gerando') {
      estado('alerta', 'Falta conectar o WhatsApp');
      mostrar(topoZap(), el('div', { class: 'cartao pad bloco' }, el('p', { class: 'mudo', role: 'status', id: 'primZapMsg', text: 'Gerando o código… pode levar até 1 minuto.' })), pe());
    } else if (qual === 'numeros') {
      estado('alerta', 'Falta conectar o WhatsApp');
      const cod = Z.codigo;
      mostrar(topoZap(), el('div', { class: 'cartao pad bloco' },
        el('p', { class: 'mudo', text: 'Digite este código no WhatsApp da clínica:' }),
        el('p', { class: 'codigo-numeros num', id: 'primCodigo', 'aria-label': 'Código: ' + cod.split('').join(' '), text: cod }),
        el('ol', { class: 'passos-lista' }, el('li', { text: 'Abra o WhatsApp da clínica neste celular.' }), el('li', { text: 'Toque em Aparelhos conectados e em Conectar um aparelho.' }),
          el('li', { text: 'Toque em Conectar com número de telefone e digite o código.' })),
        el('div', { class: 'pilha' }, btn('Copiar o código', copiar, 'pri plena', null, { id: 'primCopiar' })),
        el('p', { class: 'dica', role: 'status', text: 'O código muda a cada poucos segundos e vale por poucos minutos.' + (Z.final ? ' Vale para o número terminado em ' + Z.final + '.' : '') + ' Se o WhatsApp recusar, volte aqui e use o código que estiver na tela.' })),
        pe(), el('p', { class: 'legenda bloco', text: 'Ninguém da RXSync pede este código. Use só no WhatsApp da clínica.' }));
    } else if (qual === 'qr') {
      estado('alerta', 'Falta conectar o WhatsApp');
      mostrar(topoZap(), el('div', { class: 'cartao pad bloco' },
        el('img', { class: 'qr', id: 'primQr', alt: 'Código QR para conectar o WhatsApp da clínica', src: Z.qr }),
        el('ol', { class: 'passos-lista' }, el('li', { text: 'No celular da clínica, abra o WhatsApp.' }), el('li', { text: 'Toque em Aparelhos conectados e em Conectar um aparelho.' }),
          el('li', { text: 'Aponte a câmera para este código.' })),
        el('p', { class: 'dica', role: 'status', text: Z.semNumero ? 'O número da clínica não está no cadastro, então o código de números não sai: use a câmera de outro aparelho.' : 'O código muda sozinho a cada poucos segundos; deixe esta página aberta.' })),
        pe(), el('p', { class: 'legenda bloco', text: 'Ninguém da RXSync pede este código. Use só no WhatsApp da clínica.' }));
    } else if (qual === 'conectando') {
      estado('alerta', 'Conectando');
      const n = numeroTxt();
      mostrar(Q.passosF('primPassos', NOMES, 4), cab('Conectar o WhatsApp'), n ? el('p', { class: 'subtitulo', text: 'O número ' + n + '.' }) : null,
        el('div', { class: 'espera bloco', role: 'status' }, icone('relogio', 'g'), el('div', null, el('strong', { text: 'Conectando…' }),
          el('p', { class: 'mudo', text: 'Se você já digitou o código no WhatsApp, a conexão leva até um minuto. Deixe o WhatsApp aberto no celular.' }))));
    }
  }
  // Só troca o que mudou: o código novo entra no lugar do antigo, sem refazer a tela (o foco e a rolagem ficam).
  function codigoNovo() {
    if (Z.tela === 'conectando') return;
    if (Z.tela === 'numeros' && Z.modo === 'numeros' && $('primCodigo')) { $('primCodigo').textContent = Z.codigo; $('primCodigo').setAttribute('aria-label', 'Código: ' + Z.codigo.split('').join(' ')); return; }
    if (Z.tela === 'qr' && Z.modo === 'qr' && $('primQr')) { $('primQr').src = Z.qr; return; }
    telaZap(Z.modo === 'numeros' && Z.codigo ? 'numeros' : Z.qr ? 'qr' : 'gerando');
  }
  function copiar() {
    const ok = () => { Z.copiou = true; rapida('Código copiado. Agora abra o WhatsApp da clínica.', { ms: 5000 }); };
    const falhou = () => { Z.copiou = true; rapida('Não deu para copiar. Toque e segure o código para copiar, ou digite no WhatsApp.', { ms: 7000 }); };
    try { navigator.clipboard.writeText(Z.codigo.replace(/-/g, '')).then(ok, falhou); } catch (e) { falhou(); }
  }
  // De volta do WhatsApp depois de copiar o código: "Conectando…" por até uns 30 segundos; sem conexão, o código de novo.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Z.copiou && Z.espera && Z.tela === 'numeros') { Z.copiou = false; Z.conectando = 0; telaZap('conectando'); }
  });
  function erroZap(motivo) {
    pararZap();
    estado('alerta', 'Falta conectar o WhatsApp');
    const n = numeroTxt();
    Z.tela = 'erro';
    mostrar(Q.passosF('primPassos', NOMES, 4), voltar('As consultas já marcadas', agenda), cab('Conectar o WhatsApp'),
      el('div', { class: 'aviso perigo', role: 'alert', id: 'primErro' }, icone('alerta'), el('div', { class: 'tx' }, el('strong', { text: 'Não conectou.' }), ' ' + motivo)),
      el('div', { class: 'cartao pad bloco' }, el('p', { class: 'mudo', text: 'O que costuma resolver:' }),
        el('ul', { class: 'passos-lista' }, el('li', { text: n ? 'Use o WhatsApp do número ' + n + ', não outro.' : 'Use o WhatsApp do número da clínica, não outro.' }),
          el('li', { text: 'Atualize o WhatsApp do celular, se ele pedir.' }), el('li', { text: 'Veja se o celular tem internet.' }))),
      btn('Pedir um código novo', conectar, 'pri plena', null, { id: 'primDeNovo' }), pe(),
      el('p', { class: 'legenda', text: 'Preciso de ajuda abre um e-mail para a RXSync. Alguém responde no horário comercial e conecta junto com você.' }));
  }
  function semCodigo() {
    pararZap();
    const fim = avisado => erroZap(avisado ? 'O código não veio. A RXSync já recebeu um aviso e fala com você pelo e-mail da clínica. Se quiser, peça um código novo daqui a alguns minutos.'
      : 'O código não veio. Peça um código novo daqui a alguns minutos ou toque em Preciso de ajuda.');
    Q.c23('qr_nao_veio').then(r => fim(!!(r && r.ok && r.avisado))).catch(() => fim(false));
  }
  function noAr() {
    pararZap();
    estado('on', 'Conectado');
    Z.tela = 'ok';
    const pronto = conta => {
      // O contratado do cadastro antigo não tem teste: sem a frase dos 7 dias.
      const ate = conta && conta.trial_fim_br ? ' Os 7 dias grátis começam hoje e vão até ' + conta.trial_fim_br + '.' : teste() ? ' Os 7 dias grátis começam hoje.' : '';
      mostrar(Q.passosF('primPassos', NOMES, 5), cab('A assistente está no ar'),
        el('div', { class: 'aviso ok', role: 'status', id: 'primNoAr' }, icone('ok'), el('div', { class: 'tx' }, el('strong', { text: 'WhatsApp conectado.' }), ate)),
        el('p', { class: 'bloco', text: 'Para testar, use outro celular, que não seja o que recebe os avisos, e mande "oi" para o WhatsApp da clínica. Se alguém responder por lá, a assistente fica 12 horas quieta naquela conversa. Daqui para frente, ela pede no painel o que faltar, um assunto por vez.' }),
        btn('Ir para o painel', () => { location.hash = 'hoje'; location.reload(); }, 'pri plena', null, { id: 'primPainel' }));
    };
    c24('abrir').then(a => pronto(a && a.ok ? a.conta : null)).catch(() => pronto(null));
  }
  // rxsync-sistema DEC-315: o WhatsApp conectou, mas a assistente só vai ao ar no go-live do 23 (de 5 em 5 minutos). Até
  // lá, "Pondo a assistente no ar", perguntando de 15 em 15 segundos; passados 10 minutos sem o go-live, diz em palavras
  // que ela ainda não está no ar e o que falta (a RXSync recebe um aviso). Nunca diz "no ar" antes da hora.
  function ligando() {
    pararZap();
    const vez = Z.vez;
    let voltas = 0, perguntando = false;
    const tela = parado => {
      estado('alerta', 'Ainda não está no ar');
      Z.tela = parado ? 'parado' : 'ligando';
      mostrar(Q.passosF('primPassos', NOMES, 5), cab('A assistente ainda não está no ar'),
        parado
          ? el('div', { class: 'aviso atencao', role: 'status', id: 'primLigando' }, icone('alerta'), el('div', { class: 'tx' }, el('strong', { text: 'WhatsApp conectado.' }),
              ' Falta a RXSync terminar de ligar a assistente ao WhatsApp da clínica. A RXSync é avisada e fala com você pelo e-mail da clínica. Até lá, a assistente não responde os pacientes. Esta página avisa quando ela começar a responder.'))
          : el('div', { class: 'espera bloco', role: 'status', id: 'primLigando' }, icone('relogio', 'g'), el('div', null, el('strong', { text: 'WhatsApp conectado. Pondo a assistente no ar…' }),
              el('p', { class: 'mudo', text: 'Leva até 5 minutos. Pode deixar esta página aberta: ela avisa quando a assistente começar a responder.' }))),
        // Sem "Ir para o painel": antes do go-live, o painel da conta nova abre de novo neste passo (rx_painel_primeiro).
        // A página continua perguntando, de minuto em minuto, e passa sozinha a "no ar" com o go-live.
        null);
    };
    tela(false);
    const perguntar = () => {
      if (perguntando) return;
      perguntando = true;
      pedirZap('status').then(r => { if (vez === Z.vez && r && r.ok && r.status === 'conectado' && r.no_ar === true) noAr(); })
        .catch(() => {}).finally(() => { perguntando = false; });
    };
    Z.espera = setInterval(() => {
      // Passados 10 minutos, diz o que falta e continua perguntando, de minuto em minuto.
      if (++voltas > 40) { clearInterval(Z.espera); tela(true); Z.espera = setInterval(perguntar, 60000); return; }
      perguntar();
    }, 15000);
  }
  function conectar() {
    pararZap();
    const vez = Z.vez;
    let voltas = 0, viu = false, perguntando = false;
    if (!Z.modo) Z.modo = Q.zapNoCelular() ? 'numeros' : 'qr';
    Z.codigo = ''; Z.qr = ''; Z.copiou = false;
    telaZap('gerando');
    const tratar = r => {
      if (vez !== Z.vez) return;   // uma resposta de antes de trocar o modo ou de sair da tela
      // rxsync-sistema DEC-315: conectado ainda não é no ar (o 23 põe no ar no ciclo dele); no_ar ausente = resposta antiga.
      if (r && r.ok && r.status === 'conectado') { if (r.no_ar === false) ligando(); else noAr(); return; }
      if (r && r.ok && r.codigo_numeros && Z.modo === 'numeros') {
        viu = true; Z.final = r.final_numero || ''; const c = Q.zapCodigoBonito(r.codigo_numeros); if (c !== Z.codigo) { Z.codigo = c; codigoNovo(); } return;
      }
      // No modo de números, um QR sem o código de números (o guardado de antes) não serve no próprio celular: continua esperando.
      if (r && r.ok && r.qr && Z.modo === 'numeros' && !r.sem_numero) return;
      if (r && r.ok && r.qr) {
        viu = true; Z.semNumero = !!r.sem_numero; if (Z.semNumero) Z.modo = 'qr';
        const q = r.qr.indexOf('data:image') === 0 ? r.qr : 'data:image/png;base64,' + r.qr; if (q !== Z.qr) { Z.qr = q; codigoNovo(); } return;
      }
      if (r && r.ok && r.status === 'gerando') return;   // a Evolution leva alguns segundos para gerar
      if (r && r.campo === 'numero') { escolher(r.mensagem); return; }   // o número recusado (DEC-310): de volta à pergunta
      erroZap((r && r.mensagem) || 'O código não veio. Peça um código novo ou toque em Preciso de ajuda.');
    };
    pedirZap('qr').then(r => {
      // O servidor aceitou o número escolhido (gravou como o WhatsApp da clínica): só então ele vale aqui também.
      if (vez === Z.vez && r && r.ok && Z.numero) DADOS.ro = Object.assign({}, DADOS.ro, { numero_whatsapp: '55' + Z.numero });
      tratar(r);
      if (vez !== Z.vez || !(r && r.ok && (r.qr || r.codigo_numeros || r.status === 'gerando'))) return;
      Z.espera = setInterval(() => {
        ++voltas;
        if (Z.tela === 'conectando' && ++Z.conectando > 8) telaZap(Z.modo === 'numeros' && Z.codigo ? 'numeros' : Z.qr ? 'qr' : 'gerando');
        if (!viu && voltas > 11) { semCodigo(); return; }
        if (voltas > 45) { erroZap('O código venceu antes de ser digitado. Peça um novo e digite logo em seguida.'); return; }
        if (perguntando) return;   // uma pergunta de cada vez (o servidor pode levar até 20 segundos)
        perguntando = true;
        pedirZap('status').then(tratar).catch(() => {}).finally(() => { perguntando = false; });
      }, 4000);
    }).catch(() => { if (vez === Z.vez) erroZap('Este aparelho está sem internet agora. Confira a conexão e peça um código novo.'); });
  }
  // Antes do código, a pergunta (rxsync-sistema DEC-310): o WhatsApp do cadastro pode ser o celular pessoal de quem criou a
  // conta, não o da clínica. Ele vem como sugestão, com o campo para outro número; o código sai para o número escolhido.
  function escolher(erro) {
    pararZap();
    estado('alerta', 'Falta conectar o WhatsApp');
    Z.tela = 'numero';
    const dig = v => { let d = String(v || '').replace(/\D/g, ''); if ((d.length === 12 || d.length === 13) && d.slice(0, 2) === '55') d = d.slice(2); return d; };
    // A sugestão é o número do cadastro de quando a pergunta abriu (não o escolhido depois, que vai para "Outro número").
    if (Z.sugestao == null) Z.sugestao = dig((DADOS.ro && DADOS.ro.numero_whatsapp) || (DADOS.val && DADOS.val.telefone));
    const sug = Z.sugestao;
    const tem = /^[1-9][1-9](9\d{8}|\d{8})$/.test(sug);
    const atual = dig(Z.numero);
    const outroJa = !tem || (atual && atual !== sug);
    const radio = (valor, marcado) => el('input', { type: 'radio', name: 'primNum', value: valor, id: valor === 'sug' ? 'primNumSug' : 'primNumOutro', checked: marcado });
    const rSug = tem ? radio('sug', !outroJa) : null, rOutro = tem ? radio('outro', outroJa) : null;
    const outro = el('input', { class: 'entrada', id: 'primNumero', type: 'tel', inputmode: 'tel', maxlength: '20', autocomplete: 'tel', placeholder: '(00) 00000-0000',
      'aria-label': 'Outro número', value: outroJa && atual ? fone(atual) : '' });
    const erroTxt = el('p', { class: 'erro-txt', id: 'primNumeroErro', hidden: true });
    const msg = el('div', { id: 'primNumMsg' });
    const usarOutro = () => !rSug || rOutro.checked;
    const mostrarOutro = () => { outro.hidden = !usarOutro(); };
    if (rSug) { rSug.addEventListener('change', mostrarOutro); rOutro.addEventListener('change', () => { mostrarOutro(); try { outro.focus(); } catch (e) {} }); }
    outro.addEventListener('focus', () => { if (rOutro && !rOutro.checked) { rOutro.checked = true; mostrarOutro(); } });
    function marcar(texto) {
      erroTxt.textContent = texto || ''; erroTxt.hidden = !texto; outro.classList.toggle('com-erro', !!texto);
      if (texto) { outro.setAttribute('aria-invalid', 'true'); outro.setAttribute('aria-describedby', 'primNumeroErro'); }
      else { outro.removeAttribute('aria-invalid'); outro.removeAttribute('aria-describedby'); }
    }
    function pedir() {
      const d = usarOutro() ? dig(outro.value) : sug;
      if (!/^[1-9][1-9](9\d{8}|\d{8})$/.test(d)) { marcar('Escreva o WhatsApp da clínica com o DDD, como (41) 99999-0000.'); trocar(msg, null); try { outro.focus(); } catch (e) {} return; }
      marcar('');
      Z.numero = d;   // o pedido; o WhatsApp da clínica (DADOS.ro) só muda quando o servidor aceita, no conectar
      conectar();
    }
    mostrar(Q.passosF('primPassos', NOMES, 4), voltar('As consultas já marcadas', agenda), cab('Conectar o WhatsApp'),
      el('p', { class: 'subtitulo', text: 'Os pacientes continuam escrevendo para o mesmo número; a assistente passa a responder nele.' }),
      el('form', { class: 'form', novalidate: true, onsubmit: e => { e.preventDefault(); pedir(); } },
        el('div', { class: 'campo', role: tem ? 'radiogroup' : null, 'aria-labelledby': 'primNumRot' },
          el(tem ? 'span' : 'label', tem ? { class: 'rot', id: 'primNumRot', text: 'Qual número vai atender os pacientes?' } : { class: 'rot', id: 'primNumRot', for: 'primNumero', text: 'Qual número vai atender os pacientes?' }),
          tem ? el('label', { class: 'marcar' }, rSug, el('span', null, el('strong', { class: 'num', text: fone(sug) }), el('br'), el('span', { class: 'mudo peq', text: 'O WhatsApp do cadastro' }))) : null,
          tem ? el('label', { class: 'marcar' }, rOutro, el('span', { text: 'Outro número' })) : null,
          outro, erroTxt,
          el('p', { class: 'dica', text: 'O WhatsApp que os pacientes já usam para falar com a clínica. O código para conectar sai para este número.' })),
        msg, btn('Pedir o código', pedir, 'pri plena', null, { id: 'primPedir' }),
        el('p', { class: 'legenda', text: 'O WhatsApp do cadastro continua guardado como o seu contato, em Conta › Contato e responsável técnico.' })),
      pe0());
    mostrarOutro();
    if (erro) { if (usarOutro()) marcar(erro); else trocar(msg, aviso('perigo', erro)); }
  }
  // O pé da pergunta: só a ajuda (a troca de modo e a do número são do código).
  const pe0 = () => el('div', { class: 'pe-f' }, el('a', { class: 'link', href: AJUDA, id: 'primAjuda', text: 'Preciso de ajuda' }));
  // ---------------------------------------------------------------- A agenda, antes de conectar (rxsync-sistema DEC-395)
  // A assistente oferece só o que está livre no painel. Antes do número, a pergunta das consultas já marcadas: quem tem
  // consultas para lançar vai à Agenda (o painel de sempre, sem conectar; o "Conectar o WhatsApp" de lá volta aqui);
  // quem diz que a agenda está vazia, ou que já lançou, segue para o número. Não há importação de agenda de papel: é
  // Agenda › Nova consulta ou, se forem muitas, fotos para a equipe da RXSync lançar.
  const FOTOS = 'mailto:contato@rxsync.com.br?subject=' + encodeURIComponent('Fotos da agenda para lançar');
  let AGENDA_OK = false, MARCADAS;
  const futuras = rows => (Array.isArray(rows) ? rows : []).filter(a => a && a.servico !== 'BLOQUEIO'
    && !/cancel/i.test(String(a.status || '')) && new Date(a.inicio).getTime() > Date.now()).length;
  function agenda() {
    pararZap();
    estado('alerta', teste() ? 'Teste grátis' : 'Falta configurar');
    const topo = () => [Q.passosF('primPassos', NOMES, 3), EXTRA.voltar ? voltar('Sobre a clínica', clinica) : null, cab('As consultas já marcadas')];
    if (MARCADAS === undefined) {
      mostrar(topo(), el('p', { class: 'mudo', text: 'Carregando…' }));
      P.d24('agenda_listar').then(r => { MARCADAS = futuras(r); }).catch(() => { MARCADAS = 0; }).then(agenda);
      return;
    }
    const n = MARCADAS;
    const op = (valor, texto, dica) => el('label', { class: 'marcar' }, el('input', { type: 'radio', name: 'primAgenda', value: valor }),
      el('span', null, el('strong', { text: texto }), dica ? el('br') : null, dica ? el('span', { class: 'mudo peq', text: dica }) : null));
    const msg = el('div', { id: 'primAgendaMsg' });
    const seguir = () => {
      const x = document.querySelector('input[name="primAgenda"]:checked');
      if (!x) { trocar(msg, aviso('perigo', 'Escolha uma das respostas.')); return; }
      if (x.value === 'lancar') { lancar(); return; }
      AGENDA_OK = true; escolher();
    };
    mostrar(topo(),
      el('p', { class: 'subtitulo', text: 'A assistente oferece aos pacientes só os horários livres no painel. Consulta que está só no papel, num caderno ou em outro sistema fica de fora, e ela pode oferecer esse horário.' }),
      n ? aviso('', n === 1 ? 'Já há 1 consulta marcada no painel.' : 'Já há ' + n + ' consultas marcadas no painel.') : null,
      el('form', { class: 'form', novalidate: true, onsubmit: e => { e.preventDefault(); seguir(); } },
        el('fieldset', { class: 'campo', id: 'primAgenda' }, el('legend', { class: 'rot', text: 'A clínica já tem consultas marcadas de hoje em diante?' }),
          op('lancar', n ? 'Ainda falta lançar consultas' : 'Sim, preciso lançar as consultas', 'Você lança no painel antes de conectar o WhatsApp.'),
          n ? op('lancadas', 'Já lancei todas as consultas marcadas', null) : null,
          op('vazia', 'Não, a agenda está vazia', 'Nenhuma consulta marcada de hoje em diante, em lugar nenhum.')),
        msg, btn('Continuar', seguir, 'pri plena', null, { id: 'primAgendaContinuar' })),
      pe0());
  }
  // Quem tem consultas para lançar: o painel de sempre, na Agenda, sem conectar (a marca vai no endereço, /painel/?lancar; o
  // "Conectar o WhatsApp" do painel apaga a marca e volta à pergunta acima).
  function lancar() {
    mostrar(Q.passosF('primPassos', NOMES, 3), voltar('As consultas já marcadas', agenda), cab('Lance as consultas já marcadas'),
      el('p', { class: 'subtitulo', text: 'Em Agenda › Nova consulta, uma por vez, com o nome e o WhatsApp do paciente. Quando terminar, toque em "Conectar o WhatsApp", em Hoje.' }),
      el('div', { class: 'pilha' }, btn('Lançar as consultas', () => {
        location.href = location.pathname + '?lancar#agenda';
      }, 'pri plena', null, { id: 'primLancar' })),
      el('p', { class: 'dica bloco', text: 'São muitas? Mande fotos das páginas da agenda, a partir de hoje, e a equipe da RXSync lança para vocês. Até lá, deixe o WhatsApp sem conectar.' }),
      el('div', { class: 'pe-f' }, el('a', { class: 'link', href: FOTOS, id: 'primFotos', text: 'Mandar as fotos por e-mail' })));
  }
  function whatsapp() { if (AGENDA_OK) escolher(); else agenda(); }

  window.rxPrimeiro = Object.freeze({ abrir: (passo, extra) => {
    if (extra) EXTRA = { voltar: extra.primeiro_voltar !== false, numero: extra.primeiro_numero === true };
    if (passo === 'whatsapp') whatsapp(); else clinica();
  } });
})();
