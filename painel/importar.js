// Painel: as importações por planilha (CSV), a da agenda (Agenda › Ajustes da agenda › Integração e planilhas › "Importar
// a agenda de outro sistema", DEC-093) e a dos pacientes (Pacientes › Organizar › "Importar pacientes"). Arquivo à parte
// (como o faq.js e o plano.js: o painel fica abaixo de 400 KB), carregado na primeira vez que uma delas abre; o código é
// o que estava em painel/fonte/08_horarios.js e 09_pacientes.js, sem mudar o que a pessoa vê. O histórico (Importações),
// o "Desfazer" e a moldura de cada página (o título e o "‹ Voltar") ficam no painel. Usa só o que o painel expõe em
// window.rxPainel.importar. A planilha é lida no aparelho; só as colunas da lista fechada vão ao servidor, em lotes.
(function () {
  'use strict';
  const P = window.rxPainel && window.rxPainel.importar; if (!P) return;
  const { $, el, anexar, trocar, icone, btn, aviso, vazio, pl, largura, baixarArquivo, cab, d24, p24, c12, rapida, confirmar, sem, ligado, ir,
    contar, indicador, MED, agCarregar, PAC, PAC_ERROS, pacErro, pacTel, passosF, impDesfazer } = P;
  // ---------------------------------------------------------------- planilhas (CSV) lidas no aparelho: as mesmas regras da importação de pacientes
  function impSem(t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[_.]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  function impDecodificar(buf) {
    const b = new Uint8Array(buf);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(b).replace(/^﻿/, ''); }
    catch (e) { return new TextDecoder('windows-1252').decode(b); }   // o Excel no Windows salva assim
  }
  function impSeparador(texto) {
    const linha = texto.split(/\r\n|\n|\r/)[0] || '', conta = { ';': 0, ',': 0, '\t': 0 }; let dentro = false;
    for (const c of linha) { if (c === '"') dentro = !dentro; else if (!dentro && conta[c] !== undefined) conta[c]++; }
    return conta[';'] >= conta[','] && conta[';'] >= conta['\t'] && conta[';'] > 0 ? ';' : (conta['\t'] > conta[','] ? '\t' : ',');
  }
  function impCsv(texto, sep) {   // campo com separador ou quebra de linha dentro de aspas; "" = aspas
    const linhas = []; let campo = '', linha = [], dentro = false;
    for (let i = 0; i < texto.length; i++) {
      const c = texto[i];
      if (dentro) { if (c === '"') { if (texto[i + 1] === '"') { campo += '"'; i++; } else dentro = false; } else campo += c; }
      else if (c === '"') dentro = true;
      else if (c === sep) { linha.push(campo); campo = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && texto[i + 1] === '\n') i++; linha.push(campo); linhas.push(linha); linha = []; campo = ''; }
      else campo += c;
    }
    if (campo !== '' || linha.length) { linha.push(campo); linhas.push(linha); }
    return linhas;
  }
  const impTel = t => String(t || '').replace(/\D/g, '');
  function impTelOk(d) { const x = d.length >= 12 && d.slice(0, 2) === '55' ? d.slice(2) : d; return d.length <= 13 && x.length >= 10; }
  function impLerArquivo(inp, msg, max, aoLer) {
    const f = inp.files && inp.files[0]; trocar(msg); if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      const b = new Uint8Array(r.result), ext = (f.name.split('.').pop() || '').toLowerCase();
      if ((b[0] === 0x50 && b[1] === 0x4B) || ['xlsx', 'xls', 'numbers'].includes(ext)) { trocar(msg, aviso('atencao', 'Este arquivo é do Excel ou do Numbers, não um CSV. Abra no app Numbers e use ⋯ › Exportar › CSV.')); inp.value = ''; return; }
      const texto = impDecodificar(r.result), sep = impSeparador(texto), linhas = impCsv(texto, sep).filter((l, i) => i === 0 || l.some(x => String(x).trim()));
      if (linhas.length < 2) { trocar(msg, aviso('perigo', 'Não encontrei linhas nesse arquivo. A primeira linha precisa ter os títulos das colunas.')); inp.value = ''; return; }
      if (linhas.length - 1 > max) { trocar(msg, aviso('perigo', 'O arquivo tem mais de ' + max.toLocaleString('pt-BR') + ' linhas. Divida em arquivos menores.')); inp.value = ''; return; }
      aoLer(f, linhas.map(l => l), sep);
    };
    r.onerror = () => trocar(msg, aviso('perigo', 'Não consegui abrir esse arquivo. Tente de novo.'));
    r.readAsArrayBuffer(f);
  }
  function impBaixarCsv(cab, dados, erros, nome) {   // CSV gerado aqui, com as colunas originais e o motivo; fórmula de planilha vira texto
    const q = x => { x = String(x == null ? '' : x); if (/^[=+\-@]/.test(x)) x = "'" + x; return /[";\n\r]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
    const linhas = [['linha', 'motivo'].concat(cab).map(q).join(';')];
    erros.forEach(e => linhas.push([e.linha, e.motivo].concat(dados[e.linha - 2] || []).map(q).join(';')));
    baixarArquivo('﻿' + linhas.join('\r\n'), 'text/csv;charset=utf-8', nome);
  }
  const numeroGrande = (rot, n) => indicador(rot, Number(n || 0).toLocaleString('pt-BR'));

  // ---------------------------------------------------------------- importar a agenda (molde F, DEC-093): só as colunas da lista fechada vão ao servidor, em lotes de 500
  const AI_LOTE = 500, AI_MAX = 20000;
  let AI = null;
  const AI_CAMPOS = [{ k: 'data', rot: 'Data (ou data e hora)', obrig: true }, { k: 'hora', rot: 'Hora de início (se vier separada)' }, { k: 'fim', rot: 'Hora de término' }, { k: 'duracao', rot: 'Duração em minutos' },
    { k: 'nome', rot: 'Nome', obrig: true }, { k: 'sobrenome', rot: 'Sobrenome (se vier separado)' }, { k: 'telefone', rot: 'Telefone', obrig: true }, { k: 'servico', rot: 'Serviço' },
    { k: 'medico', rot: 'Profissional (médico)', med: true }, { k: 'tipo', rot: 'Tipo de consulta', med: true }, { k: 'codigo', rot: 'Código da reserva no outro sistema' },
    { k: 'situacao', rot: 'Situação (para achar as canceladas)' }, { k: 'pago', rot: 'Pago (sim/não)' }];
  const AI_NOMES = { data: ['data', 'dia', 'date', 'data da consulta', 'data do agendamento', 'inicio', 'start', 'start date', 'data hora', 'data/hora', 'data e hora', 'date time'],
    hora: ['hora', 'horario', 'hora inicio', 'hora de inicio', 'time', 'start time'], fim: ['fim', 'termino', 'hora fim', 'hora de termino', 'end', 'end time'], duracao: ['duracao', 'duration', 'minutos', 'duracao min'],
    nome: ['nome', 'nome completo', 'paciente', 'cliente', 'nome do paciente', 'nome do cliente', 'name', 'client', 'client name', 'customer', 'first name'], sobrenome: ['sobrenome', 'last name', 'surname'],
    telefone: ['telefone', 'celular', 'whatsapp', 'fone', 'phone', 'phone number', 'mobile'], servico: ['servico', 'service', 'procedimento', 'evento', 'event'],
    medico: ['profissional', 'medico', 'medica', 'recurso', 'resource', 'staff', 'doctor'], tipo: ['tipo', 'tipo de consulta'], codigo: ['id', 'codigo', 'booking id', 'reserva', 'id da reserva', 'booking'],
    situacao: ['status', 'situacao', 'estado', 'state'], pago: ['pago', 'paga', 'pagamento', 'paid', 'payment status'] };
  function aiTela(passo) { const t = $('aiTela'); trocar(t, passosF('aiPassos', ['Arquivo', 'Colunas', 'Prévia', 'Pronto'], passo)); return t; }
  function aiInicio() {
    AI = null; const t = aiTela(1), msg = el('div', { 'aria-live': 'polite' });
    const inp = el('input', { type: 'file', accept: '.csv,.txt,.xlsx,.xls,.numbers,text/csv,text/plain' });
    inp.addEventListener('change', () => impLerArquivo(inp, msg, AI_MAX, (fl, linhas) => {
      const cab = linhas[0].map(h => String(h).trim());
      AI = { arquivo: fl.name, cab, dados: linhas.slice(1), mapa: aiMapaAuto(cab), sistema: /reservio/i.test(fl.name) ? 'reservio' : 'outro', medMapa: {}, tipoMapa: {}, lembretes: false };
      aiColunas();
    }));
    anexar(t, el('label', { class: 'arquivo cartao' }, icone('importar', 'g'), el('strong', { text: 'Escolher o arquivo da agenda (CSV)' }), el('span', { class: 'mudo peq', text: 'No iPad e no iPhone, abre o app Arquivos.' }), inp, el('span', { class: 'btn pri', text: 'Escolher arquivo' })),
      el('div', { class: 'pilha' }, aviso('', 'Como exportar: no Reservio (ou no seu sistema), exporte as reservas ou a agenda. Se vier em Excel (.xlsx), abra no app Numbers e use ⋯ › Exportar › CSV.')), msg);
  }
  function aiMapaAuto(cab) {
    const mapa = {}, usados = {};
    AI_CAMPOS.forEach(f => {
      if (f.med && !MED.modo) { mapa[f.k] = -1; return; }
      const nomes = AI_NOMES[f.k] || [], i = cab.findIndex((h, j) => !usados[j] && nomes.includes(impSem(h)));
      mapa[f.k] = i; if (i >= 0) usados[i] = true;
    });
    return mapa;
  }
  // "AAAA-MM-DD", "DD/MM/AAAA" (com ou sem hora) e a hora em outra coluna ("9:00", "09h30"). Devolve "AAAA-MM-DD HH:MM" ou null.
  function aiDataHora(dt, hr) {
    const v = String(dt || '').trim(); let a, me, d, h = null, mi = null, m;
    if ((m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2})[:h](\d{2}))?/))) { a = +m[1]; me = +m[2]; d = +m[3]; if (m[4]) { h = +m[4]; mi = +m[5]; } }
    else if ((m = v.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4}|\d{2})(?:[ T,]+(\d{1,2})[:h](\d{2}))?/))) { d = +m[1]; me = +m[2]; a = +m[3]; if (m[3].length === 2) a += 2000; if (m[4]) { h = +m[4]; mi = +m[5]; } }
    else return null;
    const hv = String(hr || '').trim();
    if (hv) { const mh = hv.match(/^(\d{1,2})[:h](\d{2})/); if (!mh) return null; h = +mh[1]; mi = +mh[2]; }
    if (h === null) return null;
    const x = new Date(Date.UTC(a, me - 1, d));
    if (x.getUTCFullYear() !== a || x.getUTCMonth() !== me - 1 || x.getUTCDate() !== d || h > 23 || mi > 59) return null;
    const p = n => String(n).padStart(2, '0');
    return a + '-' + p(me) + '-' + p(d) + ' ' + p(h) + ':' + p(mi);
  }
  const aiCol = (r, k) => { const i = AI.mapa[k]; return i >= 0 ? String(r[i] == null ? '' : r[i]).trim() : ''; };
  function aiColunas() {
    const t = aiTela(2), fora = el('p', { class: 'dica' }), extras = el('div'), erro = el('div', { 'aria-live': 'polite' });
    const sS = el('select', { class: 'entrada', id: 'aiSistema' }, el('option', { value: 'reservio', text: 'Reservio' }), el('option', { value: 'outro', text: 'Outro sistema ou planilha' }));
    sS.value = AI.sistema; sS.addEventListener('change', () => { AI.sistema = sS.value; });
    const aiExtras = () => {
      const usadas = AI_CAMPOS.map(f => AI.mapa[f.k]), nao = AI.cab.filter((h, i) => !usadas.includes(i));
      fora.textContent = nao.length ? 'Ficam só no aparelho (não são enviadas): ' + nao.join(', ') + '.' : '';
      const blocos = [];
      if (MED.modo && AI.mapa.medico >= 0) {   // cada nome do arquivo é ligado a um médico e a um tipo cadastrado aqui
        const nomes = [...new Set(AI.dados.map(r => aiCol(r, 'medico')).filter(Boolean))].slice(0, 50);
        blocos.push(el('h2', { class: 'tit-bloco pilha', text: 'Profissionais do arquivo' }), el('div', { class: 'cartao pad mapa-colunas' }, nomes.map(n => {
          const s = el('select', { class: 'entrada' }, el('option', { value: '', text: 'Sem médico' }), MED.dados.map(m => el('option', { value: String(m.id), text: m.nome + (m.ativo ? '' : ' (removido)') })));
          if (AI.medMapa[n] === undefined) { const achou = MED.dados.find(m => impSem(m.nome) === impSem(n)); AI.medMapa[n] = achou ? String(achou.id) : ''; }
          s.value = AI.medMapa[n]; s.addEventListener('change', () => { AI.medMapa[n] = s.value; });
          return el('label', {}, n, s);
        })));
      }
      if (MED.modo && AI.mapa.tipo >= 0) {
        const tipos = [...new Set(AI.dados.map(r => aiCol(r, 'tipo')).filter(Boolean))].slice(0, 50);
        blocos.push(el('h2', { class: 'tit-bloco pilha', text: 'Tipos de consulta do arquivo' }), el('div', { class: 'cartao pad mapa-colunas' }, tipos.map(n => {
          const s = el('select', { class: 'entrada' }, el('option', { value: '', text: 'Sem tipo' }), MED.dados.map(m => (m.tipos || []).map(tp => el('option', { value: String(tp.id), text: m.nome + ' · ' + tp.nome }))));
          if (AI.tipoMapa[n] === undefined) { let achou = null; MED.dados.forEach(m => (m.tipos || []).forEach(tp => { if (!achou && impSem(tp.nome) === impSem(n)) achou = tp; })); AI.tipoMapa[n] = achou ? String(achou.id) : ''; }
          s.value = AI.tipoMapa[n]; s.addEventListener('change', () => { AI.tipoMapa[n] = s.value; });
          return el('label', {}, n, s);
        })));
      }
      trocar(extras, blocos);
    };
    anexar(t, el('p', { class: 'mudo bloco', text: 'Arquivo ' + AI.arquivo + ': ' + pl(AI.dados.length, 'linha', 'linhas') + '. Confira de qual coluna vem cada informação.' }),
      el('div', { class: 'cartao pad mapa-colunas' }, AI_CAMPOS.filter(f => !f.med || MED.modo).map(f => {
        const s = el('select', { class: 'entrada', id: 'aiCol_' + f.k }, el('option', { value: '-1', text: f.obrig ? 'Escolha a coluna' : 'Não usar' }), AI.cab.map((h, i) => el('option', { value: String(i), text: h || 'Coluna ' + (i + 1) })));
        s.value = String(AI.mapa[f.k]); s.addEventListener('change', () => { AI.mapa[f.k] = +s.value; aiExtras(); });
        return el('label', { for: 'aiCol_' + f.k }, f.rot + (f.obrig ? ' *' : ''), s);
      })), fora,
      el('div', { class: 'campo form' }, el('label', { for: 'aiSistema', text: 'De qual sistema veio o arquivo?' }), sS), extras, erro,
      el('div', { class: 'pilha' }, btn('Ver a prévia', () => { trocar(erro); if (AI.mapa.data < 0 || AI.mapa.nome < 0 || AI.mapa.telefone < 0) { trocar(erro, aviso('perigo', 'Escolha as colunas da data, do nome e do telefone.')); return; } aiPrevia(); }, 'pri plena'),
        btn('Escolher outro arquivo', aiInicio, 'sec plena')));
    aiExtras();
  }
  function aiPreparar() {
    const validas = [], erros = [], vistos = {}; let rep = 0;
    const CANC = /cancel|desmarc|recusad|rejeit|declin/, PAGO = /^(sim|s|pago|paga|paid|yes|true|1|quitado)$/;
    AI.dados.forEach((r, i) => {
      const linha = i + 2;
      if (!r.some(x => String(x).trim())) return;
      const ini = aiDataHora(aiCol(r, 'data'), aiCol(r, 'hora'));
      const nome = (aiCol(r, 'nome') + ' ' + aiCol(r, 'sobrenome')).replace(/\s+/g, ' ').trim().slice(0, 120);
      const tel = impTel(aiCol(r, 'telefone')), fimTxt = aiCol(r, 'fim');
      let fim = '';
      if (fimTxt && ini) fim = /^\d{1,2}[:h]\d{2}/.test(fimTxt) ? aiDataHora(ini.slice(0, 10), fimTxt) : aiDataHora(fimTxt, '');
      const motivo = !ini ? 'data ou hora inválida' : !nome ? 'sem nome' : !impTelOk(tel) ? 'telefone sem DDD' : (fimTxt && !fim) ? 'hora de término inválida' : '';
      if (motivo) { erros.push({ linha, motivo }); return; }
      const k = ini + '|' + tel.slice(-8);
      if (vistos[k]) { rep++; return; } vistos[k] = true;
      const med = AI.mapa.medico >= 0 ? (AI.medMapa[aiCol(r, 'medico')] || '') : '', tipo = AI.mapa.tipo >= 0 ? (AI.tipoMapa[aiCol(r, 'tipo')] || '') : '';
      validas.push({ linha: String(linha), inicio: ini, fim: fim || '', duracao_min: aiCol(r, 'duracao').replace(/\D/g, '').slice(0, 3), nome, telefone: tel, servico: aiCol(r, 'servico').slice(0, 80),
        medico_id: med, tipo_id: tipo, codigo: aiCol(r, 'codigo').slice(0, 80), cancelada: CANC.test(impSem(aiCol(r, 'situacao'))), paga: PAGO.test(impSem(aiCol(r, 'pago'))) });
    });
    AI.validas = validas; AI.erros = erros; AI.repetidas = rep;
  }
  function aiLotes(gravar, aoAvancar) {
    const lotes = []; for (let i = 0; i < AI.validas.length; i += AI_LOTE) lotes.push(AI.validas.slice(i, i + AI_LOTE));
    let tot = { novas: 0, existentes: 0, repetidas: 0, conflitos: 0, erros: 0, canceladas: 0, futuras: 0, pacientes_lembrete: 0, lista_erros: [], lembretes_clinica: true };
    let k = gravar ? (AI.proximo || 0) : 0; if (gravar && AI.totGravacao) tot = AI.totGravacao;
    const um = () => {
      if (k >= lotes.length) return Promise.resolve(tot);
      aoAvancar(k, lotes.length);
      const d = { gravar, linhas: lotes[k], lembretes: AI.lembretes, sistema: AI.sistema }; if (gravar && AI.importacao_id) d.importacao_id = String(AI.importacao_id);
      return d24('agenda_importar', d).then(r => {
        if (!r || !r.ok) { const e = new Error('servidor'); e.r = r; throw e; }
        ['novas', 'existentes', 'repetidas', 'conflitos', 'erros', 'canceladas', 'futuras', 'pacientes_lembrete'].forEach(x => { tot[x] += r[x] || 0; });
        tot.lembretes_clinica = r.lembretes_clinica !== false; (r.lista_erros || []).forEach(x => tot.lista_erros.push(x));
        if (gravar) { AI.importacao_id = AI.importacao_id || r.importacao_id; AI.proximo = k + 1; AI.totGravacao = tot; }
        k++; return um();
      });
    };
    return lotes.length ? um() : Promise.resolve(tot);
  }
  const aiErrosTodos = tot => AI.erros.concat((tot.lista_erros || []).map(e => ({ linha: +e.linha, motivo: e.motivo }))).sort((a, b) => a.linha - b.linha);
  function aiPrevia() {
    aiPreparar(); const t = aiTela(3), prog = el('p', { class: 'mudo', text: 'Conferindo…', 'aria-live': 'polite' }); anexar(t, prog);
    Promise.all([aiLotes(false, (k, n) => { prog.textContent = 'Conferindo o lote ' + (k + 1) + ' de ' + n + '…'; }), c12('status').catch(() => ({}))]).then(([tot, st]) => {
      const reservio = !!(st && st.conectado), t2 = aiTela(3); AI.prev = tot;
      const cb = el('input', { type: 'checkbox', checked: AI.lembretes }); cb.addEventListener('change', () => { AI.lembretes = cb.checked; });
      const erros = aiErrosTodos(tot);
      const gr = btn('Importar ' + pl(tot.novas, 'consulta', 'consultas'), async () => {
        if (!(await confirmar({ titulo: 'Importar ' + pl(tot.novas, 'consulta', 'consultas') + '?', texto: ['As consultas entram na agenda da RXSync.' + (AI.lembretes ? ' As futuras recebem lembrete.' : ' Sem lembrete das futuras.'), 'Dá para desfazer em até 7 dias, em Importações da agenda.'], botao: 'Importar ' + tot.novas }))) return;
        gr.disabled = true; aiGravar();
      }, 'pri plena', null, { disabled: !tot.novas });
      anexar(t2, el('div', { class: 'numeros bloco' }, [['vão entrar', tot.novas], ['já existiam', tot.existentes], ['repetidas', tot.repetidas + AI.repetidas], ['conflitos', tot.conflitos], ['com erro', tot.erros + AI.erros.length], ['canceladas (histórico)', tot.canceladas], ['futuras', tot.futuras]].map(([a, b]) => numeroGrande(a, b))),
        reservio && AI.mapa.codigo < 0 && tot.futuras ? aviso('atencao', 'O Reservio está conectado e o arquivo não tem a coluna do código da reserva. As consultas futuras entram assim mesmo, mas a mesma consulta pode aparecer duas vezes se for alterada lá depois.') : null,
        el('label', { class: 'marcar' }, cb, el('span', { text: 'Mandar lembrete das consultas futuras importadas (' + pl(tot.pacientes_lembrete, 'paciente receberia', 'pacientes receberiam') + ').' })),
        !tot.lembretes_clinica ? el('p', { class: 'dica', text: 'Os lembretes da clínica estão desligados agora: mesmo marcando, nenhum lembrete sai até você ligar em Assistente › Mensagens automáticas.' }) : null,
        el('div', { class: 'pilha' }, erros.length ? btn('Baixar o relatório de conflitos e erros (CSV)', () => impBaixarCsv(AI.cab, AI.dados, erros, 'agenda-conflitos-e-erros.csv'), 'sec plena') : null, gr, btn('Voltar às colunas', aiColunas, 'sec plena')));
    }).catch(() => { const t2 = aiTela(3); anexar(t2, aviso('perigo', 'Não consegui conferir o arquivo agora. Tente de novo.'), btn('Voltar às colunas', aiColunas, 'sec plena')); });
  }
  function aiGravar() {
    const t = aiTela(3), prog = el('p', { class: 'mudo', text: 'Importando…', 'aria-live': 'polite' }); anexar(t, prog);
    aiLotes(true, (k, n) => { prog.textContent = 'Importando o lote ' + (k + 1) + ' de ' + n + '…'; }).then(tot => {
      const t2 = aiTela(4), erros = aiErrosTodos(tot);
      anexar(t2, aviso('ok', pl(tot.novas, 'consulta importada', 'consultas importadas') + '. Dá para desfazer em até 7 dias, em Importações da agenda.'), el('div', { class: 'pilha' },
        erros.length ? btn('Baixar o relatório de conflitos e erros (CSV)', () => impBaixarCsv(AI.cab, AI.dados, erros, 'agenda-conflitos-e-erros.csv'), 'sec plena') : null,
        btn('Ver as importações', () => ir('agenda/horarios/integracao/importacoes'), 'pri plena'), btn('Importar outro arquivo', aiInicio, 'sec plena')));
      agCarregar();
    }).catch(() => { const t2 = aiTela(3); anexar(t2, aviso('perigo', 'A importação parou no meio. O que já entrou fica; toque para continuar de onde parou.'), el('div', { class: 'pilha' }, btn('Continuar', aiGravar, 'pri plena'))); });
  }

  // ---------------------------------------------------------------- importar pacientes (molde F): lido e limpo AQUI; só nome, telefone, e-mail, nascimento e observação vão ao servidor
  const IMP_LOTE = 500, IMP_MAX = 20000;
  const IMP_CAMPOS = [{ k: 'nome', rot: 'Nome', obrig: true }, { k: 'sobrenome', rot: 'Sobrenome (se vier separado)' }, { k: 'telefone', rot: 'Telefone', obrig: true }, { k: 'email', rot: 'E-mail' }, { k: 'nascimento', rot: 'Nascimento' }, { k: 'observacao', rot: 'Observação' }];
  const IMP_NOMES = { nome: ['nome', 'nome completo', 'nome do paciente', 'paciente', 'cliente', 'nome do cliente', 'name', 'full name', 'client', 'client name', 'customer', 'customer name', 'first name', 'primeiro nome'],
    sobrenome: ['sobrenome', 'ultimo nome', 'last name', 'surname'], telefone: ['telefone', 'celular', 'whatsapp', 'fone', 'telefone celular', 'telefone 1', 'tel', 'phone', 'phone number', 'mobile', 'mobile phone', 'cell', 'telephone'],
    email: ['email', 'e-mail', 'e mail', 'mail', 'endereco de email', 'email address'], nascimento: ['nascimento', 'data de nascimento', 'data nascimento', 'dt nascimento', 'aniversario', 'birth date', 'birthdate', 'date of birth', 'birthday', 'dob'],
    observacao: ['observacao', 'observacoes', 'obs', 'nota', 'notas', 'anotacao', 'anotacoes', 'comentario', 'comentarios', 'note', 'notes', 'comment', 'comments'] };
  let IMP = null;
  function impTela(passo) { const t = $('impTela'); trocar(t, passosF('impPassos', ['Arquivo', 'Colunas', 'Prévia', 'Importar'], passo)); return t; }
  function impMapaAuto(cab) {
    const mapa = {}, usados = {};
    IMP_CAMPOS.forEach(f => {
      // A observação NUNCA é escolhida sozinha: pode ter conteúdo clínico. Só entra se a clínica escolher a coluna.
      if (f.k === 'observacao') { mapa[f.k] = -1; return; }
      const nomes = IMP_NOMES[f.k] || [];
      let i = cab.findIndex((h, j) => !usados[j] && nomes.includes(impSem(h)));
      if (i < 0) i = cab.findIndex((h, j) => { const x = impSem(h); return !usados[j] && x && nomes.some(n => n.length > 3 && x.includes(n)); });
      mapa[f.k] = i; if (i >= 0) usados[i] = true;
    });
    if (mapa.sobrenome >= 0 && mapa.nome < 0) { mapa.nome = mapa.sobrenome; mapa.sobrenome = -1; }
    return mapa;
  }
  function impChaveTel(d) { const x = d.length >= 12 && d.slice(0, 2) === '55' ? d.slice(2) : d; return x.slice(0, 2) + x.slice(-8); }
  // Datas: dd/mm/aaaa, dd-mm-aaaa, dd.mm.aaaa, dd/mm/aa, aaaa-mm-dd. "" = vazio; null = inválida.
  function impData(t) {
    const v = String(t || '').trim(); if (!v) return '';
    let m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/), a, me, d;
    if (m) { a = +m[1]; me = +m[2]; d = +m[3]; }
    else if ((m = v.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2}|\d{4})(\s|$|T)/))) { d = +m[1]; me = +m[2]; a = +m[3]; if (m[3].length === 2) { const aa = new Date().getFullYear() % 100; a += a > aa ? 1900 : 2000; } }
    else return null;
    const dt = new Date(Date.UTC(a, me - 1, d));
    if (dt.getUTCFullYear() !== a || dt.getUTCMonth() !== me - 1 || dt.getUTCDate() !== d || a < 1900 || dt.getTime() > Date.now()) return null;
    return a + '-' + String(me).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  }
  const impCol = (r, k) => IMP.mapa[k] >= 0 ? String(r[IMP.mapa[k]] == null ? '' : r[IMP.mapa[k]]).trim() : '';
  function impPreparar() {
    const validas = [], erros = [], vistos = {}; let repetidas = 0;
    IMP.dados.forEach((r, i) => {
      const linha = i + 2; if (!r.some(x => String(x).trim())) return;
      const nome = (impCol(r, 'nome') + ' ' + impCol(r, 'sobrenome')).replace(/\s+/g, ' ').trim().slice(0, 120), tel = impTel(impCol(r, 'telefone')), email = impCol(r, 'email').toLowerCase(), nasc = impData(impCol(r, 'nascimento'));
      const motivo = !nome ? 'sem nome' : !impTelOk(tel) ? 'telefone sem DDD' : (email && (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) ? 'e-mail inválido' : nasc === null ? 'data de nascimento inválida' : '';
      if (motivo) { erros.push({ linha, motivo }); return; }
      const k = impChaveTel(tel) + '|' + impSem(nome); if (vistos[k]) { repetidas++; return; } vistos[k] = true;
      validas.push({ linha: String(linha), nome, telefone: tel, email, nascimento: nasc, observacao: impCol(r, 'observacao').slice(0, 300) });
    });
    IMP.validas = validas; IMP.erros = erros; IMP.repetidas = repetidas;
  }
  function impInicio() {
    IMP = null; const t = impTela(1), msg = el('div', { 'aria-live': 'polite' });
    const inp = el('input', { type: 'file', id: 'impArquivo', accept: '.csv,.txt,.xlsx,.xls,.numbers,text/csv,text/plain,text/comma-separated-values,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    inp.addEventListener('change', () => impLerArquivo(inp, msg, IMP_MAX, (f, linhas, sep) => { const cab = linhas[0].map(h => String(h).trim()); IMP = { arquivo: f.name, sep, cab, dados: linhas.slice(1), mapa: impMapaAuto(cab) }; impColunas(); }));
    anexar(t, el('label', { class: 'arquivo cartao' }, icone('importar', 'g'), el('strong', { text: 'Escolher a planilha (CSV)' }), el('span', { class: 'mudo peq', text: 'No iPad e no iPhone, abre o app Arquivos.' }), inp, el('span', { class: 'btn pri', text: 'Escolher arquivo' })),
      el('div', { class: 'pilha' }, aviso('', 'Como exportar: no Reservio (ou no seu sistema), exporte a lista de clientes. Se vier em Excel (.xlsx), abra no app Numbers, toque em ⋯ › Exportar › CSV e escolha o arquivo exportado aqui. A planilha precisa ter o nome e o telefone com DDD de cada paciente; a primeira linha deve ser a dos títulos das colunas.')),
      el('p', { class: 'dica', text: 'O arquivo é lido aqui no seu aparelho. Só o nome, o telefone, o e-mail, o nascimento e a observação de cada paciente vão para a RXSync; as outras colunas (CPF, endereço etc.) ficam só no aparelho. Até ' + IMP_MAX.toLocaleString('pt-BR') + ' linhas por arquivo.' }), msg);
  }
  function impColunas() {
    const t = impTela(2), nao = el('p', { class: 'dica' }), am = el('div', { class: 'cartao rolar-x' }), erro = el('div', { 'aria-live': 'polite' }), avObs = aviso('atencao', 'Só importe se essa coluna tiver informação administrativa (ex.: "prefere manhã", "convênio X"). Nada clínico: diagnóstico, alergia, medicamento ou queixa.');
    avObs.id = 'impAvisoObs'; avObs.hidden = IMP.mapa.observacao < 0;
    const amostra = () => {
      const usadas = IMP_CAMPOS.map(f => IMP.mapa[f.k]), fora = IMP.cab.filter((h, i) => !usadas.includes(i));
      nao.textContent = fora.length ? 'Ficam só no aparelho (não são enviadas): ' + fora.map(h => h || 'coluna sem título').join(', ') + '.' : '';
      trocar(am, el('table', { class: 'tabela-amostra' }, el('tr', {}, ['Linha', 'Nome', 'Telefone', 'E-mail', 'Nascimento', 'Observação'].map(x => el('th', { text: x }))),
        IMP.dados.slice(0, 5).map((r, i) => { const n = impData(impCol(r, 'nascimento'));
          return el('tr', {}, [String(i + 2), (impCol(r, 'nome') + ' ' + impCol(r, 'sobrenome')).trim(), pacTel(impTel(impCol(r, 'telefone'))) || impTel(impCol(r, 'telefone')), impCol(r, 'email').toLowerCase(), n ? n.split('-').reverse().join('/') : (n === null ? 'inválida' : ''), impCol(r, 'observacao')].map(x => el('td', { text: x || '—' }))); })));
    };
    anexar(t, el('p', { class: 'mudo bloco', text: 'Arquivo ' + IMP.arquivo + ': ' + IMP.dados.length.toLocaleString('pt-BR') + (IMP.dados.length === 1 ? ' linha' : ' linhas') + '. Confira de qual coluna vem cada informação.' }),
      el('div', { class: 'cartao pad mapa-colunas' }, IMP_CAMPOS.map(f => {
        const s = el('select', { class: 'entrada', id: 'impCol_' + f.k }, el('option', { value: '-1', text: f.obrig ? 'Escolha a coluna' : f.k === 'observacao' ? 'Não importar' : 'Não usar' }), IMP.cab.map((h, i) => el('option', { value: String(i), text: h || 'Coluna ' + (i + 1) })));
        s.value = String(IMP.mapa[f.k]); s.addEventListener('change', () => { IMP.mapa[f.k] = +s.value; if (f.k === 'observacao') avObs.hidden = IMP.mapa.observacao < 0; amostra(); });
        return [el('label', { for: 'impCol_' + f.k }, f.rot + (f.obrig ? ' *' : ''), s), f.k === 'observacao' ? avObs : null];
      })), nao, el('h2', { class: 'tit-bloco pilha', text: 'Como vai ficar (5 primeiras linhas)' }), am, erro,
      el('div', { class: 'pilha' }, btn('Ver a prévia', () => { trocar(erro); if (IMP.mapa.nome < 0 || IMP.mapa.telefone < 0) { trocar(erro, aviso('perigo', 'Escolha as colunas do nome e do telefone.')); return; } impPrevia(); }, 'pri plena'), btn('Escolher outro arquivo', impInicio, 'sec plena')));
    amostra();
  }
  function impLotes(gravar, aoAvancar) {
    const lotes = []; for (let i = 0; i < IMP.validas.length; i += IMP_LOTE) lotes.push(IMP.validas.slice(i, i + IMP_LOTE));
    let tot = { novos: 0, existentes: 0, completados: 0, parecidos: 0, repetidas: 0, erros: 0, lista_erros: [] }, k = gravar ? (IMP.proximo || 0) : 0;
    if (gravar && IMP.totGravacao) tot = IMP.totGravacao;
    const um = () => {
      if (k >= lotes.length) return Promise.resolve(tot);
      aoAvancar(k, lotes.length);
      const dados = { origem: 'planilha', gravar, linhas: lotes[k] }; if (gravar && IMP.importacao_id) dados.importacao_id = String(IMP.importacao_id);
      return p24('paciente_importar', dados).then(r => {
        if (!r.ok) { const e = new Error('servidor'); e.r = r; throw e; }
        ['novos', 'existentes', 'completados', 'parecidos', 'repetidas', 'erros'].forEach(x => { tot[x] += r[x] || 0; }); (r.lista_erros || []).forEach(x => tot.lista_erros.push(x));
        if (gravar) { IMP.importacao_id = IMP.importacao_id || r.importacao_id; IMP.proximo = k + 1; IMP.totGravacao = tot; }
        k++; return um();
      });
    };
    return lotes.length ? um() : Promise.resolve(tot);
  }
  const impErrosTodos = tot => IMP.erros.map(e => ({ linha: e.linha, motivo: e.motivo })).concat((tot.lista_erros || []).map(e => ({ linha: +e.linha, motivo: e.motivo }))).sort((a, b) => a.linha - b.linha);
  function impPrevia() {
    impPreparar(); delete IMP.importacao_id; delete IMP.proximo; delete IMP.totGravacao;   // prévia nova = importação nova
    const t = impTela(3), barra = el('div', { class: 'barra-prog' }, el('i')), st = el('p', { class: 'dica', 'aria-live': 'polite' });
    anexar(t, el('p', { class: 'mudo', text: 'Conferindo ' + IMP.validas.length.toLocaleString('pt-BR') + ' pacientes com o cadastro da clínica. Nada é gravado nesta etapa.' }), barra, st);
    impLotes(false, (k, n) => { largura(barra.firstChild, k / n * 100); st.textContent = 'Lote ' + (k + 1) + ' de ' + n + '…'; }).then(tot => { IMP.previa = tot; impConfirmar(); })
      .catch(e => anexar(t, aviso('perigo', (e && e.r && pacErro(e.r)) || PAC_ERROS.interno), btn('Tentar de novo', impPrevia, 'pri plena')));
  }
  function impListaErros(erros) {
    if (!erros.length) return null;
    return [el('h2', { class: 'tit-bloco pilha' }, 'Linhas com erro', el('span', { class: 'extra', text: erros.length > 100 ? 'as 100 primeiras de ' + erros.length.toLocaleString('pt-BR') : '' })),
      el('div', { class: 'lista' }, erros.slice(0, 100).map(e => el('div', { class: 'linha' }, el('span', { class: 'tx' }, el('span', { class: 't1', text: 'Linha ' + e.linha }), el('span', { class: 't2', text: e.motivo }))))),
      el('div', { class: 'pilha' }, btn('Baixar as linhas com erro (CSV)', () => impBaixarCsv(IMP.cab, IMP.dados, erros, 'linhas-com-erro-' + String(IMP.arquivo || 'planilha').replace(/\.[^.]+$/, '') + '.csv'), 'sec plena')),
      el('p', { class: 'dica', text: 'Essas linhas não são importadas. Corrija na planilha e importe só elas depois, se quiser.' })];
  }
  function impConfirmar() {
    const p = IMP.previa, t = impTela(3), erros = impErrosTodos(p), det = [];
    if (p.existentes) det.push('Os já cadastrados (mesmo nome, sem contar acento, e mesmo telefone) não são duplicados: só completamos o e-mail, o nascimento e a observação que estiverem vazios.');
    if (p.parecidos) det.push('Os que têm o telefone de outro paciente com outro nome (por exemplo, mãe e filho) entram como pacientes novos; confira depois em Possíveis duplicados.');
    if (IMP.mapa.observacao >= 0) { const n = IMP.validas.filter(v => v.observacao).length; det.push(n === 1 ? '1 linha tem observação preenchida (vai ser importada). Confira se é só informação administrativa.' : n + ' linhas têm observação preenchida (vão ser importadas). Confira se é só informação administrativa.'); }
    if (IMP.repetidas + p.repetidas) det.push(pl(IMP.repetidas + p.repetidas, 'linha repetida', 'linhas repetidas') + ' no próprio arquivo ' + (IMP.repetidas + p.repetidas === 1 ? 'ficou' : 'ficaram') + ' de fora.');
    anexar(t, el('div', { class: 'numeros bloco' }, numeroGrande('pacientes novos', p.novos), numeroGrande('já cadastrados', p.existentes), numeroGrande('com o telefone de outro paciente', p.parecidos), numeroGrande('com erro', erros.length)),
      det.map(x => el('p', { class: 'dica', text: x })), impListaErros(erros));
    if (!p.novos && !p.existentes) { anexar(t, el('div', { class: 'pilha' }, aviso('atencao', 'Não há nenhum paciente para importar neste arquivo.'), btn('Escolher outro arquivo', impInicio, 'sec plena'))); return; }
    const cb = el('input', { type: 'checkbox' });
    const texto = p.novos ? 'Importar ' + p.novos.toLocaleString('pt-BR') + (p.novos === 1 ? ' paciente' : ' pacientes') : 'Completar ' + pl(p.existentes, 'cadastro', 'cadastros');
    const ir1 = btn(texto, async () => {
      if (!cb.checked) return;
      if (!(await confirmar({ titulo: texto + '?', texto: ['Os pacientes importados não recebem nenhuma mensagem automática até escreverem para a clínica no WhatsApp.', 'Dá para desfazer em até 7 dias, em Pacientes › Organizar › Importações.'], botao: texto }))) return;
      impGravar();
    }, 'pri plena', null, { disabled: true });
    cb.addEventListener('change', () => { ir1.disabled = !cb.checked; });
    anexar(t, el('div', { class: 'pilha' }, aviso('atencao', 'Os pacientes importados não recebem nenhuma mensagem automática (aviso de retorno, convite para voltar, convite do Google, lembretes) até escreverem para a clínica no WhatsApp.'),
      IMP.mapa.observacao >= 0 ? aviso('', 'A observação é só administrativa. Se a planilha tiver sintomas, diagnóstico ou tratamento nessa coluna, volte e marque Observação como "Não importar".') : null,
      el('label', { class: 'marcar' }, cb, el('span', { text: 'Confirmo que a clínica tem autorização para guardar esses dados dos pacientes (LGPD).' })), ir1, btn('Voltar às colunas', impColunas, 'sec plena')));
  }
  function impGravar() {
    const t = impTela(4), barra = el('div', { class: 'barra-prog' }, el('i')), st = el('p', { class: 'dica', 'aria-live': 'polite' });
    anexar(t, el('p', { class: 'mudo', text: 'Importando. Deixe esta tela aberta até terminar.' }), barra, st);
    impLotes(true, (k, n) => { largura(barra.firstChild, k / n * 100); st.textContent = 'Lote ' + (k + 1) + ' de ' + n + '…'; }).then(tot => {
      PAC.sujo = true;
      const t2 = impTela(5);
      anexar(t2, aviso('ok', 'Importação concluída.'), el('div', { class: 'numeros bloco' }, numeroGrande('pacientes novos', tot.novos), numeroGrande('já cadastrados', tot.existentes), numeroGrande('cadastros completados', tot.completados), numeroGrande('com erro (não importados)', impErrosTodos(tot).length)),
        el('div', { class: 'pilha' }, btn('Ver pacientes importados', () => { PAC.filtro = 'importados_sem_conversa'; PAC.busca = ''; PAC.sujo = true; const fl = $('pacFiltro'); if (fl) fl.value = PAC.filtro; const b = $('pacBusca'); if (b) b.value = ''; ir('pacientes'); }, 'pri plena'),
          btn('Desfazer importação', () => impDesfazer({ id: IMP.importacao_id, completados: tot.completados }, () => impInicio()), 'perigo-sec plena'), btn('Importar outro arquivo', impInicio, 'sec plena')));
    }).catch(e => {
      const r = e && e.r;
      if (r && r.erro === 'limite') { anexar(t, aviso('perigo', 'A clínica chegou ao limite de 50.000 pacientes. Fale com a RXSync.')); return; }
      anexar(t, aviso('perigo', 'A importação parou no lote ' + ((IMP.proximo || 0) + 1) + '. ' + ((r && pacErro(r)) || 'Verifique a internet.') + ' O que já foi gravado está salvo; tentar de novo continua de onde parou, sem duplicar.'), btn('Tentar de novo', impGravar, 'pri plena'));
    });
  }

  window.rxImportar = Object.freeze({ agenda: () => { if (!AI) aiInicio(); }, pacientes: () => { if (!IMP) impInicio(); } });
})();
