// Painel: as importações por planilha (CSV) e pelo arquivo .ics (só a agenda, rxsync-sistema DEC-328), a da agenda (Agenda › Ajustes da agenda › Integração e planilhas › "Importar
// a agenda de outro sistema", DEC-093) e a dos pacientes (Pacientes › Organizar › "Importar pacientes"). Arquivo à parte
// (como o faq.js e o plano.js: o painel fica abaixo de 400 KB), carregado na primeira vez que uma delas abre; o código é
// o que estava em painel/fonte/08_horarios.js e 09_pacientes.js, sem mudar o que a pessoa vê. O histórico (Importações),
// o "Desfazer" e a moldura de cada página (o título e o "‹ Voltar") ficam no painel. Usa só o que o painel expõe em
// window.rxPainel.importar. A planilha é lida no aparelho; só as colunas da lista fechada vão ao servidor, em lotes.
(function () {
  'use strict';
  const P = window.rxPainel && window.rxPainel.importar; if (!P) return;
  const { $, el, anexar, trocar, icone, btn, aviso, vazio, pl, largura, baixarArquivo, d24, p24, c12, rapida, confirmar, sem, ligado, ir,
    contar, indicador, MED, agCarregar, PAC, PAC_ERROS, pacErro, pacTel, passosF, impDesfazer, fuso } = P;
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
  function impLerArquivo(inp, msg, max, aoLer, aoIcs) {   // aoIcs: o arquivo .ics (só na agenda, DEC-328)
    const f = inp.files && inp.files[0]; trocar(msg); if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      const b = new Uint8Array(r.result), ext = (f.name.split('.').pop() || '').toLowerCase();
      if (aoIcs) {
        if (ext === 'zip' || (b[0] === 0x50 && b[1] === 0x4B && /\.ics/i.test(new TextDecoder('latin1').decode(b.subarray(0, 65536)) + new TextDecoder('latin1').decode(b.subarray(Math.max(0, b.length - 65536)))))) {   // o Google Agenda baixa um .zip
          trocar(msg, aviso('atencao', 'Abra o .zip (no iPad, toque nele no app Arquivos) e escolha o arquivo .ics de dentro.')); inp.value = ''; return;
        }
        const tx = impDecodificar(r.result); if (ext === 'ics' || /^\s*BEGIN:VCALENDAR/i.test(tx)) { inp.value = ''; aoIcs(f, tx); return; }
      }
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
    const q = x => { x = String(x == null ? '' : x); if (/^[=+\-@\t\r]/.test(x)) x = "'" + x; return /[";\n\r]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
    const linhas = [['linha', 'motivo'].concat(cab).map(q).join(';')];
    erros.forEach(e => linhas.push([e.linha, e.motivo].concat(dados[e.linha - 2] || []).map(q).join(';')));
    baixarArquivo('﻿' + linhas.join('\r\n'), 'text/csv;charset=utf-8', nome);
  }
  const numeroGrande = (rot, n) => indicador(rot, Number(n || 0).toLocaleString('pt-BR'));

  // ---------------------------------------------------------------- o arquivo .ics (iCalendar, RFC 5545; rxsync-sistema DEC-328)
  // O Google Agenda (num .zip), o Outlook e o Calendário do Mac exportam a agenda neste formato. Lido AQUI, sem biblioteca e sem
  // nenhuma chamada de rede: de cada evento saem só o início, o fim, o título (o nome do paciente), o telefone achado no
  // texto do evento e o código (do UID). A descrição e o local nunca saem do aparelho: só servem para achar o telefone.
  const ICS_JANELA = 12;   // eventos repetidos: só as ocorrências de 12 meses atrás até 12 meses à frente
  const ICS_WIN = { 'e. south america standard time': 'America/Sao_Paulo', 'sa eastern standard time': 'America/Fortaleza', 'bahia standard time': 'America/Bahia',
    'tocantins standard time': 'America/Araguaina', 'central brazilian standard time': 'America/Cuiaba', 'sa western standard time': 'America/Manaus',
    'sa pacific standard time': 'America/Rio_Branco', 'utc-02': 'America/Noronha', 'mid-atlantic standard time': 'America/Noronha', 'utc': 'UTC', 'coordinated universal time': 'UTC',
    'gmt standard time': 'Europe/London', 'w. europe standard time': 'Europe/Berlin', 'romance standard time': 'Europe/Paris', 'eastern standard time': 'America/New_York',
    'central standard time': 'America/Chicago', 'mountain standard time': 'America/Denver', 'pacific standard time': 'America/Los_Angeles', 'argentina standard time': 'America/Buenos_Aires' };
  const ICS_IANA = {}, ICS_FMT = {};   // guardados por fuso: criar um Intl.DateTimeFormat por data deixa o arquivo grande lento
  const icsEhIana = z => { if (!(z in ICS_IANA)) { try { new Intl.DateTimeFormat('en', { timeZone: z }); ICS_IANA[z] = true; } catch (e) { ICS_IANA[z] = false; } } return ICS_IANA[z]; };
  function icsPartes(ms, z) {
    const f = ICS_FMT[z] || (ICS_FMT[z] = new Intl.DateTimeFormat('en-CA', { timeZone: z, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    const o = {}; f.formatToParts(new Date(ms)).forEach(p => { o[p.type] = p.value; });
    return [+o.year, +o.month, +o.day, o.hour === '24' ? 0 : +o.hour, +o.minute, +o.second];
  }
  const icsUtc = c => Date.UTC(c[0], c[1] - 1, c[2], c[3], c[4], c[5]);
  const icsDesloc = (ms, z) => Math.round((icsUtc(icsPartes(ms, z)) - Math.floor(ms / 1000) * 1000) / 60000);
  function icsParaMs(c, zona) {   // hora de parede numa zona → instante
    const g = icsUtc(c);
    if (zona.t === 'utc') return g;
    if (zona.t === 'off') return g - zona.v * 60000;
    const o1 = icsDesloc(g, zona.v), t1 = g - o1 * 60000, o2 = icsDesloc(t1, zona.v);
    return o2 === o1 ? t1 : g - o2 * 60000;
  }
  function icsLocal(ms, z) { const c = icsPartes(ms, z), p = n => String(n).padStart(2, '0'); return c[0] + '-' + p(c[1]) + '-' + p(c[2]) + ' ' + p(c[3]) + ':' + p(c[4]); }
  // As linhas: desdobra (a linha que começa com espaço continua a anterior) e separa nome, parâmetros e valor.
  function icsLinhas(texto) {
    return texto.replace(/\r\n|\r/g, '\n').replace(/\n[ \t]/g, '').split('\n').map(l => {
      let i = 0, aspas = false; for (; i < l.length; i++) { const c = l[i]; if (c === '"') aspas = !aspas; else if (c === ':' && !aspas) break; }
      if (i >= l.length) return null;
      const cab = l.slice(0, i), par = {}; let nome = '', k = 0, partes = [], at = ''; aspas = false;
      for (const c of cab) { if (c === '"') aspas = !aspas; else if (c === ';' && !aspas) { partes.push(at); at = ''; } else at += c; }
      partes.push(at); nome = partes.shift().toUpperCase();
      for (const p of partes) { k = p.indexOf('='); if (k > 0) par[p.slice(0, k).toUpperCase()] = p.slice(k + 1).replace(/^"|"$/g, ''); }
      return { nome, par, v: l.slice(i + 1) };
    }).filter(Boolean);
  }
  const icsTexto = v => String(v || '').replace(/\\([nN,;\\])/g, (_, c) => c === 'n' || c === 'N' ? '\n' : c);
  // Lê os eventos e os fusos que o próprio arquivo descreve (VTIMEZONE: só o deslocamento fixo, quando não muda no ano).
  function icsLer(texto) {
    const evs = [], fusos = {}; let pilha = [], ev = null, tz = null;
    for (const l of icsLinhas(texto)) {
      if (l.nome === 'BEGIN') {
        const comp = l.v.trim().toUpperCase(); pilha.push(comp);
        if (comp === 'VEVENT' && pilha.length === 2) ev = { exdate: [] };
        else if (comp === 'VTIMEZONE') tz = { offs: [] };
        continue;
      }
      if (l.nome === 'END') {
        const comp = pilha.pop();
        if (comp === 'VEVENT' && ev && pilha.length === 1) { evs.push(ev); ev = null; }
        else if (comp === 'VTIMEZONE' && tz) { if (tz.id) fusos[tz.id] = tz; tz = null; }
        continue;
      }
      const onde = pilha[pilha.length - 1];
      if (ev && onde === 'VEVENT') {
        if (l.nome === 'EXDATE') ev.exdate.push(l); else if (['UID', 'SUMMARY', 'DESCRIPTION', 'LOCATION', 'STATUS', 'DTSTART', 'DTEND', 'DURATION', 'RRULE', 'RECURRENCE-ID'].includes(l.nome) && !ev[l.nome]) ev[l.nome] = l;
      } else if (tz) {
        if (onde === 'VTIMEZONE' && l.nome === 'TZID') tz.id = l.v.trim();
        else if (l.nome === 'TZOFFSETTO' && /^[+-]\d{4}/.test(l.v.trim())) { const s = l.v.trim(); tz.offs.push((s[0] === '-' ? -1 : 1) * (+s.slice(1, 3) * 60 + +s.slice(3, 5))); }
      }
    }
    return { evs, fusos };
  }
  function icsZona(tzid, fusos, tzClinica) {
    if (!tzid) return { t: 'iana', v: tzClinica };   // hora "flutuante": a da clínica
    const id = tzid.trim(), fim = (id.match(/[A-Za-z]+\/[A-Za-z_+\-]+(?:\/[A-Za-z_+\-]+)?$/) || [])[0];
    if (icsEhIana(id)) return { t: 'iana', v: id };
    if (fim && icsEhIana(fim)) return { t: 'iana', v: fim };
    const w = ICS_WIN[id.toLowerCase()]; if (w && icsEhIana(w)) return { t: 'iana', v: w };
    const f = fusos[id]; if (f && f.offs.length && f.offs.every(o => o === f.offs[0])) return { t: 'off', v: f.offs[0] };
    return null;
  }
  const icsDiaExiste = (a, m, d) => { const x = new Date(Date.UTC(a, m - 1, d)); return x.getUTCFullYear() === a && x.getUTCMonth() === m - 1 && x.getUTCDate() === d; };   // 30/02 e 31/04 não existem
  // Uma data do evento: {dia: true} (o dia inteiro, sem hora), {c: campos, zona} ou null (não deu para ler).
  function icsData(l, fusos, tzClinica) {
    const v = String(l && l.v || '').trim().split(',')[0]; let m;
    if ((l.par.VALUE || '').toUpperCase() === 'DATE' || /^\d{8}$/.test(v)) return { dia: true };
    if (!(m = v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/))) return null;
    const c = m.slice(1, 7).map(Number);
    if (!icsDiaExiste(c[0], c[1], c[2]) || c[3] > 23 || c[4] > 59 || c[5] > 60) return null;
    const zona = m[7] ? { t: 'utc' } : icsZona(l.par.TZID, fusos, tzClinica);
    return zona ? { c, zona } : { fuso: true };
  }
  function icsDuracao(v) {   // P1DT2H30M, PT45M, P1W: em minutos
    const m = String(v || '').trim().match(/^\+?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/);
    return m ? ((+m[1] || 0) * 7 * 1440 + (+m[2] || 0) * 1440 + (+m[3] || 0) * 60 + (+m[4] || 0) + Math.floor((+m[5] || 0) / 60)) : null;
  }
  // O telefone com DDD no texto (só os dígitos). Do título, qualquer um; da descrição e do local, só o celular (o fixo ali
  // é o da clínica). Ignorados: o texto depois do link da videochamada e o número logo depois de "(BR)" ou "PIN" (a sala).
  // Sem lookbehind (Safari antes do 16.4).
  const ICS_TEL = /(^|[^\d+])((?:\+?55[\s.\-]?)?\(?0?([1-9]\d)\)?[\s.\-]?(9?\d{4})[\s.\-]?(\d{4}))(?!\d)/g;
  const ICS_CORTE = /meet\.google\.com|teams\.microsoft|zoom\.us/i, ICS_SALA = /(?:\(BR\)|\bPIN:?)\s*$/i;
  function icsTelefone(txt, soCelular) {
    let t = String(txt || ''), m; const k = t.search(ICS_CORTE); if (k >= 0) t = t.slice(0, k);
    ICS_TEL.lastIndex = 0;
    while ((m = ICS_TEL.exec(t))) {
      if (ICS_SALA.test(t.slice(Math.max(0, m.index - 12), m.index + m[1].length))) continue;
      const tel = m[3] + m[4] + m[5]; if (!soCelular || (tel.length === 11 && tel[2] === '9')) return { tel, achado: m[2] };
    }
    return null;
  }
  function icsNome(titulo, achado) {
    let n = String(titulo || ''); if (achado) n = n.replace(achado, ' ');
    n = n.replace(/\(\s*\)/g, ' ').replace(/\b(tel|telefone|fone|cel|celular|whats(?:app)?|wpp|zap)\b\.?:?\s*$/i, '').replace(/^[\s\-–—|,;:\/]+|[\s\-–—|,;:\/]+$/g, '');
    return n.replace(/\s+/g, ' ').trim().slice(0, 120);
  }
  function icsHash(s) {   // código curto e estável para o UID longo (o servidor guarda até 80 caracteres)
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (b >>> 0).toString(16).padStart(8, '0') + (a >>> 0).toString(16).padStart(8, '0');
  }
  const icsCodigo = (uid, occ) => { const s = uid + (occ ? '|' + occ : ''); return s.length <= 80 ? s : 'ics-' + icsHash(s) + icsHash(s + '#'); };
  const ICS_DIAS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  // As ocorrências de uma regra de repetição (só as formas simples; o resto devolve null e o evento fica fora).
  // Devolve {occs, cortado}: o laço conta as voltas (não só as datas produzidas), e a série que passa do limite é cortada.
  const ICS_VOLTAS = 20000;
  function icsRepetir(rr, c0, zona, de, ate) {
    const r = {}; String(rr || '').split(';').forEach(p => { const k = p.indexOf('='); if (k > 0) r[p.slice(0, k).toUpperCase()] = p.slice(k + 1).toUpperCase(); });
    const freq = r.FREQ, iv = Math.max(1, +r.INTERVAL || 1), cnt = r.COUNT ? +r.COUNT : null;
    let ate2 = ate;
    if (r.UNTIL) { const u = r.UNTIL.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z?))?$/); if (!u || !icsDiaExiste(+u[1], +u[2], +u[3])) return null;
      const cu = [+u[1], +u[2], +u[3], u[4] ? +u[4] : 23, u[4] ? +u[5] : 59, u[4] ? +u[6] : 59]; ate2 = Math.min(ate, u[7] ? icsUtc(cu) : icsParaMs(cu, zona)); }
    const outras = Object.keys(r).filter(k => !['FREQ', 'INTERVAL', 'COUNT', 'UNTIL', 'WKST', 'BYDAY', 'BYMONTHDAY', 'BYMONTH'].includes(k));
    if (outras.length || !['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(freq)) return null;
    const dia0 = new Date(Date.UTC(c0[0], c0[1] - 1, c0[2])), hora = c0.slice(3);
    const em = d => icsParaMs([d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()].concat(hora), zona);
    const somaDias = (d, n) => new Date(d.getTime() + n * 86400000), DIA = 86400000;
    let gerador, voltas = 0, cortado = false;
    const volta = () => { if (++voltas > ICS_VOLTAS) { cortado = true; return false; } return true; };
    // DAILY e WEEKLY sem COUNT começam perto da janela (a série de 1990 não percorre 35 anos até chegar a hoje).
    const pulo = (passoMs, base) => cnt ? 0 : Math.max(0, Math.floor((de - base.getTime()) / passoMs) - 1);
    if (freq === 'DAILY') { if (r.BYDAY || r.BYMONTHDAY || r.BYMONTH) return null; const k0 = pulo(iv * DIA, dia0); gerador = function* () { for (let k = k0; volta(); k++) yield somaDias(dia0, k * iv); }; }
    else if (freq === 'WEEKLY') {
      if (r.BYMONTHDAY || r.BYMONTH) return null;
      const dias = r.BYDAY ? r.BYDAY.split(',') : [ICS_DIAS[dia0.getUTCDay()]]; if (dias.some(d => !ICS_DIAS.includes(d))) return null;
      const wk = ICS_DIAS.indexOf(r.WKST || 'MO'), ini = somaDias(dia0, -((dia0.getUTCDay() - wk + 7) % 7));
      const ordem = dias.map(d => (ICS_DIAS.indexOf(d) - wk + 7) % 7).sort((a, b) => a - b);
      const k0 = pulo(7 * iv * DIA, ini);
      gerador = function* () { for (let k = k0; volta(); k++) for (const o of ordem) { const d = somaDias(ini, k * 7 * iv + o); if (d >= dia0) yield d; } };
    } else if (freq === 'MONTHLY') {
      if (r.BYMONTH || (r.BYMONTHDAY && +r.BYMONTHDAY !== c0[2])) return null;
      let nth = null;
      if (r.BYDAY) { const b = r.BYDAY.match(/^([+-]?[1-5])(SU|MO|TU|WE|TH|FR|SA)$/); if (!b || r.BYMONTHDAY) return null; nth = { n: +b[1], d: ICS_DIAS.indexOf(b[2]) }; }
      gerador = function* () {
        for (let k = 0; volta(); k++) {
          const a = c0[0] + Math.floor((c0[1] - 1 + k * iv) / 12), me = (c0[1] - 1 + k * iv) % 12;
          let d;
          if (nth) { const um = new Date(Date.UTC(a, me, 1)), ult = new Date(Date.UTC(a, me + 1, 0));
            d = nth.n > 0 ? somaDias(um, (nth.d - um.getUTCDay() + 7) % 7 + (nth.n - 1) * 7) : somaDias(ult, -((ult.getUTCDay() - nth.d + 7) % 7) + (nth.n + 1) * 7);
            if (d.getUTCMonth() !== me) continue; }
          else { d = new Date(Date.UTC(a, me, c0[2])); if (d.getUTCMonth() !== me) continue; }
          if (d >= dia0) yield d;
        }
      };
    } else {
      if (r.BYDAY || (r.BYMONTH && +r.BYMONTH !== c0[1]) || (r.BYMONTHDAY && +r.BYMONTHDAY !== c0[2])) return null;
      gerador = function* () { for (let k = 0; volta(); k++) { const d = new Date(Date.UTC(c0[0] + k * iv, c0[1] - 1, c0[2])); if (d.getUTCMonth() === c0[1] - 1) yield d; } };
    }
    const out = []; let n = 0;
    for (const d of gerador()) {
      const ms = em(d); if (ms > ate2) break;
      n++; if (cnt && n > cnt) break;
      if (ms >= de) out.push(ms);
    }
    return { occs: out, cortado };
  }
  // O arquivo inteiro → as linhas da importação ({linha, inicio, fim, nome, telefone, codigo, cancelada}), o que fica fora
  // (com o motivo) e as colunas do relatório (geradas aqui: início, fim, título e código; nunca a descrição).
  function icsPreparar(texto, tzClinica, agora) {
    const { evs, fusos } = icsLer(texto), linhas = [], dados = [], erros = [], vistos = {}, doTexto = new Set(); let rep = 0, cortes = 0;
    const de = agora - ICS_JANELA * 30.44 * 86400000, ate = agora + ICS_JANELA * 30.44 * 86400000;
    const fora = (ev, motivo, ini) => { dados.push([ini || '', '', icsTexto(ev.SUMMARY && ev.SUMMARY.v), ev.UID ? ev.UID.v : '']); erros.push({ linha: dados.length + 1, motivo }); };
    const porUid = {}; evs.forEach(ev => { const u = ev.UID ? ev.UID.v.trim() : ''; if (u && ev['RECURRENCE-ID']) (porUid[u] = porUid[u] || []).push(ev); });
    const instante = l => { const d = icsData(l, fusos, tzClinica); return d && d.c ? icsParaMs(d.c, d.zona) : null; };
    const um = (ev, ms, durMin, occ) => {
      const titulo = icsTexto(ev.SUMMARY && ev.SUMMARY.v), doTitulo = icsTelefone(titulo);
      const achou = doTitulo || icsTelefone(icsTexto(ev.DESCRIPTION && ev.DESCRIPTION.v), true) || icsTelefone(icsTexto(ev.LOCATION && ev.LOCATION.v), true);
      const nome = icsNome(titulo, achou && titulo.includes(achou.achado) ? achou.achado : ''), ini = icsLocal(ms, tzClinica), fim = durMin > 0 ? icsLocal(ms + durMin * 60000, tzClinica) : '';
      const codigo = ev.UID ? icsCodigo(ev.UID.v.trim(), occ) : '';
      dados.push([ini, fim, titulo, codigo]); const linha = dados.length + 1;
      if (!nome) { erros.push({ linha, motivo: 'evento sem título (sem nome)' }); return; }
      if (durMin !== null && durMin > 720) { erros.push({ linha, motivo: 'evento de mais de 12 horas' }); return; }
      const k = codigo || ini + '|' + nome.toLowerCase(); if (vistos[k]) { rep++; return; } vistos[k] = true;
      linhas.push({ linha: String(linha), inicio: ini, fim, duracao_min: '', nome, telefone: achou ? achou.tel : '', servico: '', medico_id: '', tipo_id: '', codigo,
        cancelada: ev.STATUS ? /^CANCELLED$/i.test(ev.STATUS.v.trim()) : false, paga: false });
      if (achou && !doTitulo) doTexto.add(linhas[linhas.length - 1]);   // a origem não vai ao servidor
    };
    evs.forEach(ev => {
      if (!ev.DTSTART) return fora(ev, 'evento sem data');
      const d0 = icsData(ev.DTSTART, fusos, tzClinica);
      if (!d0) return fora(ev, 'data do evento inválida');
      if (d0.dia) return fora(ev, 'evento de dia inteiro (sem horário)', ev.DTSTART.v.trim().slice(0, 8).replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3'));
      if (d0.fuso) return fora(ev, 'fuso horário que o aparelho não reconhece (' + String(ev.DTSTART.par.TZID || '').slice(0, 40) + ')');
      const ms0 = icsParaMs(d0.c, d0.zona);
      let dur = null;
      if (ev.DTEND) { const f = instante(ev.DTEND); dur = f === null ? null : Math.round((f - ms0) / 60000); }
      else if (ev.DURATION) dur = icsDuracao(ev.DURATION.v);
      if (dur !== null && dur <= 0) dur = null;
      if (ev['RECURRENCE-ID']) {   // a ocorrência mudada de um evento repetido: entra no lugar da original
        const orig = instante(ev['RECURRENCE-ID']); if (orig === null) return fora(ev, 'data do evento inválida');
        return um(ev, ms0, dur, new Date(orig).toISOString());
      }
      if (!ev.RRULE) return um(ev, ms0, dur, '');
      const rp = icsRepetir(ev.RRULE.v, d0.c, d0.zona, de, ate), occs = rp && rp.occs;
      if (rp && rp.cortado) { cortes++; fora(ev, 'repetição longa demais: o aparelho parou no limite e pode faltar ocorrência desta série (confira na agenda)', icsLocal(ms0, tzClinica)); }
      if (!occs) return fora(ev, 'repetição que o aparelho não sabe ler (importe as consultas uma a uma)', icsLocal(ms0, tzClinica));
      const tirar = new Set(); ev.exdate.forEach(l => l.v.split(',').forEach(v => { const x = instante({ v, par: l.par }); if (x !== null) tirar.add(x); }));
      const uid = ev.UID ? ev.UID.v.trim() : '', mudadas = new Set((porUid[uid] || []).map(x => instante(x['RECURRENCE-ID'])));
      occs.forEach(ms => { if (!tirar.has(ms) && !mudadas.has(ms)) um(ev, ms, dur, new Date(ms).toISOString()); });
    });
    // O número da descrição ou do local em nomes diferentes não é do paciente: sai. O do título fica (a família no
    // mesmo celular): o servidor separa pelo nome e pelo telefone.
    const nomesDoTel = {}; linhas.forEach(l => { if (l.telefone) (nomesDoTel[l.telefone] = nomesDoTel[l.telefone] || new Set()).add(impSem(l.nome)); });
    const descartados = new Set();
    linhas.forEach(l => { if (doTexto.has(l) && nomesDoTel[l.telefone].size > 1) { descartados.add(l.telefone); l.telefone = ''; } });
    return { linhas, dados, erros, repetidas: rep, eventos: evs.length, descartados: descartados.size, cortes };
  }

  // ---------------------------------------------------------------- importar a agenda (molde F, DEC-093): só as colunas da lista fechada vão ao servidor, em lotes de 500
  const AI_LOTE = 500, AI_MAX = 20000;
  let AI = null, AI_VEZ = 0;   // AI_VEZ: o arquivo antigo não sobrescreve o novo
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
    AI = null; AI_VEZ++; const t = aiTela(1), msg = el('div', { 'aria-live': 'polite' });
    const inp = el('input', { type: 'file', accept: '.csv,.txt,.xlsx,.xls,.numbers,.ics,text/csv,text/plain,text/calendar' });
    inp.addEventListener('change', () => impLerArquivo(inp, msg, AI_MAX, (fl, linhas) => {
      const cab = linhas[0].map(h => String(h).trim());
      AI = { arquivo: fl.name, cab, dados: linhas.slice(1), mapa: aiMapaAuto(cab), sistema: /reservio/i.test(fl.name) ? 'reservio' : 'outro', medMapa: {}, tipoMapa: {}, lembretes: false };
      aiColunas();
    }, (fl, texto) => aiIcs(fl, texto, msg)));
    anexar(t, el('label', { class: 'arquivo cartao' }, icone('importar', 'g'), el('strong', { text: 'Escolher o arquivo da agenda (CSV ou .ics)' }), el('span', { class: 'mudo peq', text: 'No iPad e no iPhone, abre o app Arquivos.' }), inp, el('span', { class: 'btn pri', text: 'Escolher arquivo' })),
      el('div', { class: 'pilha' }, aviso('', 'Como exportar: no Reservio (ou no seu sistema), exporte as reservas ou a agenda. Se vier em Excel (.xlsx), abra no app Numbers e use ⋯ › Exportar › CSV.'),
        aviso('', 'Do Google Agenda, do Outlook ou do Calendário do Mac: exporte a agenda como arquivo .ics. O Google Agenda (em Configurações, "Importar e exportar") baixa um .zip: abra o .zip e escolha o .ics de dentro. No Mac, abra o Calendário e use o menu Arquivo, Exportar. O Calendário do iPhone e do iPad não exporta a agenda. A RXSync não se conecta à sua conta: o arquivo é lido aqui.')), msg);
  }
  // O .ics (DEC-328): as colunas já são conhecidas. Sem a agenda por médico, vai direto à prévia; com ela, escolhe antes o
  // médico (e o tipo) de todas as consultas do arquivo.
  function aiIcs(fl, texto, msg) {   // "Lendo o arquivo…" aparece antes; o trabalho pesado começa depois que a tela respira
    trocar(msg, el('p', { class: 'mudo', text: 'Lendo o arquivo…' }));
    const vez = ++AI_VEZ; setTimeout(() => aiIcsLer(fl, texto, msg, vez), 50);
  }
  function aiIcsLer(fl, texto, msg, vez) {
    if (!$('aiTela') || vez !== AI_VEZ) return;
    let r; try { r = icsPreparar(texto, fuso() || 'America/Sao_Paulo', Date.now()); } catch (e) { r = null; }
    if (!r || !r.eventos) { trocar(msg, aviso('perigo', 'Não encontrei eventos nesse arquivo .ics.')); return; }
    trocar(msg);
    if (r.dados.length > AI_MAX) { trocar(msg, aviso('perigo', 'O arquivo tem mais de ' + AI_MAX.toLocaleString('pt-BR') + ' consultas. Exporte só a agenda das consultas.')); return; }
    if (vez !== AI_VEZ) return;
    AI = { arquivo: fl.name, ics: r, cab: ['Início', 'Fim', 'Título do evento', 'Código do evento'], dados: r.dados, mapa: { codigo: 0 }, sistema: 'ics', medMapa: {}, tipoMapa: {}, lembretes: false, med: '', tipo: '' };
    if (MED.modo && MED.dados.length) aiIcsColunas(); else aiPrevia();
  }
  function aiIcsColunas() {
    const t = aiTela(2), sM = el('select', { class: 'entrada', id: 'aiIcsMed' }, el('option', { value: '', text: 'Sem médico' }), MED.dados.filter(m => m.ativo).map(m => el('option', { value: String(m.id), text: m.nome })));
    const sT = el('select', { class: 'entrada', id: 'aiIcsTipo' }), tipos = () => { trocar(sT, el('option', { value: '', text: 'Sem tipo' }), ((MED.dados.find(m => String(m.id) === sM.value) || {}).tipos || []).map(tp => el('option', { value: String(tp.id), text: tp.nome }))); sT.value = AI.tipo; if (sT.value !== AI.tipo) AI.tipo = ''; };
    sM.value = AI.med; sM.addEventListener('change', () => { AI.med = sM.value; AI.tipo = ''; tipos(); }); sT.addEventListener('change', () => { AI.tipo = sT.value; }); tipos();
    anexar(t, el('p', { class: 'mudo bloco', text: 'Arquivo ' + AI.arquivo + ': ' + pl(AI.ics.linhas.length, 'consulta', 'consultas') + '. As colunas do .ics já são conhecidas: o título do evento vira o nome do paciente.' }),
      el('div', { class: 'cartao pad mapa-colunas' }, el('label', { for: 'aiIcsMed' }, 'Médico destas consultas', sM), el('label', { for: 'aiIcsTipo' }, 'Tipo de consulta', sT)),
      el('div', { class: 'pilha' }, btn('Ver a prévia', aiPrevia, 'pri plena'), btn('Escolher outro arquivo', aiInicio, 'sec plena')));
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
    if (AI.ics) { AI.validas = AI.ics.linhas.map(l => Object.assign({}, l, { medico_id: AI.med, tipo_id: AI.med ? AI.tipo : '' })); AI.erros = AI.ics.erros; AI.repetidas = AI.ics.repetidas; return; }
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
    let tot = { novas: 0, existentes: 0, repetidas: 0, conflitos: 0, erros: 0, canceladas: 0, futuras: 0, sem_telefone: 0, pacientes_lembrete: 0, lista_erros: [], lembretes_clinica: true };
    let k = gravar ? (AI.proximo || 0) : 0; if (gravar && AI.totGravacao) tot = AI.totGravacao;
    const um = () => {
      if (k >= lotes.length) return Promise.resolve(tot);
      aoAvancar(k, lotes.length);
      const d = { gravar, linhas: lotes[k], lembretes: AI.lembretes, sistema: AI.sistema }; if (gravar && AI.importacao_id) d.importacao_id = String(AI.importacao_id);
      return d24('agenda_importar', d).then(r => {
        if (!r || !r.ok) { const e = new Error('servidor'); e.r = r; throw e; }
        ['novas', 'existentes', 'repetidas', 'conflitos', 'erros', 'canceladas', 'futuras', 'sem_telefone', 'pacientes_lembrete'].forEach(x => { tot[x] += r[x] || 0; });
        tot.lembretes_clinica = r.lembretes_clinica !== false; (r.lista_erros || []).forEach(x => tot.lista_erros.push(x));
        if (gravar) { AI.importacao_id = AI.importacao_id || r.importacao_id; AI.proximo = k + 1; AI.totGravacao = tot; }
        k++; return um();
      });
    };
    return lotes.length ? um() : Promise.resolve(tot);
  }
  const aiErrosTodos = tot => AI.erros.concat((tot.lista_erros || []).map(e => ({ linha: +e.linha, motivo: e.motivo }))).sort((a, b) => a.linha - b.linha);
  function aiPrevia() {
    aiPreparar(); const vez = ++AI_VEZ, t = aiTela(3), prog = el('p', { class: 'mudo', text: 'Conferindo…', 'aria-live': 'polite' }); anexar(t, prog);
    Promise.all([aiLotes(false, (k, n) => { prog.textContent = 'Conferindo o lote ' + (k + 1) + ' de ' + n + '…'; }), c12('status').catch(() => ({}))]).then(([tot, st]) => {
      if (vez !== AI_VEZ || !$('aiTela')) return;
      const reservio = !!(st && st.conectado), t2 = aiTela(3); AI.prev = tot;
      const cb = el('input', { type: 'checkbox', checked: AI.lembretes }); cb.addEventListener('change', () => { AI.lembretes = cb.checked; });
      const erros = aiErrosTodos(tot);
      const gr = btn('Importar ' + pl(tot.novas, 'consulta', 'consultas'), async () => {
        if (!(await confirmar({ titulo: 'Importar ' + pl(tot.novas, 'consulta', 'consultas') + '?', texto: ['As consultas entram na agenda da RXSync.' + (AI.lembretes ? ' As futuras recebem lembrete' + (tot.sem_telefone ? ', menos as sem telefone.' : '.') : ' Sem lembrete das futuras.'), 'Dá para desfazer em até 7 dias, em Importações da agenda.'], botao: 'Importar ' + tot.novas }))) return;
        gr.disabled = true; aiGravar();
      }, 'pri plena', null, { disabled: !tot.novas });
      const voltar = AI.ics ? (MED.modo && MED.dados.length ? btn('Voltar ao médico', aiIcsColunas, 'sec plena') : btn('Escolher outro arquivo', aiInicio, 'sec plena')) : btn('Voltar às colunas', aiColunas, 'sec plena');
      anexar(t2, AI.ics ? el('p', { class: 'mudo bloco', text: 'Arquivo ' + AI.arquivo + ' (.ics): o título de cada evento vira o nome do paciente, e o telefone vem do título (ou o celular da descrição e do local). A descrição e o local ficam só no aparelho.' }) : null,
        AI.ics && AI.ics.linhas.length ? el('p', { class: 'dica', text: 'Exemplos de nomes que vão entrar: ' + [...new Set(AI.ics.linhas.map(l => l.nome))].slice(0, 5).join('; ') + '. Se não forem nomes de pacientes, escolha outro arquivo.' }) : null,
        el('div', { class: 'numeros bloco' }, [['vão entrar', tot.novas], ['já existiam', tot.existentes], ['repetidas', tot.repetidas + AI.repetidas], ['conflitos', tot.conflitos], ['com erro', tot.erros + AI.erros.length], ['canceladas (histórico)', tot.canceladas], ['futuras', tot.futuras]].concat(AI.ics ? [['sem telefone', tot.sem_telefone]] : []).map(([a, b]) => numeroGrande(a, b))),
        tot.sem_telefone ? aviso('atencao', pl(tot.sem_telefone, 'consulta entra', 'consultas entram') + ' sem telefone: não ' + (tot.sem_telefone === 1 ? 'recebe' : 'recebem') + ' lembrete, mesmo marcando a opção abaixo. Para lembrar, ponha o telefone no título do evento antes de exportar.') : null,
        AI.ics && AI.ics.descartados ? aviso('atencao', pl(AI.ics.descartados, 'telefone descartado', 'telefones descartados') + ': o mesmo número aparece em eventos com nomes diferentes (pode ser o da clínica), e essas consultas entram sem telefone.') : null,
        reservio && AI.mapa.codigo < 0 && tot.futuras ? aviso('atencao', 'O Reservio está conectado e o arquivo não tem a coluna do código da reserva. As consultas futuras entram assim mesmo, mas a mesma consulta pode aparecer duas vezes se for alterada lá depois.') : null,
        el('label', { class: 'marcar' }, cb, el('span', { text: 'Mandar lembrete das consultas futuras importadas (' + pl(tot.pacientes_lembrete, 'paciente receberia', 'pacientes receberiam') + ').' })),
        !tot.lembretes_clinica ? el('p', { class: 'dica', text: 'Os lembretes da clínica estão desligados agora: mesmo marcando, nenhum lembrete sai até você ligar em Assistente › Mensagens automáticas.' }) : null,
        el('div', { class: 'pilha' }, erros.length ? btn('Baixar o relatório de conflitos e erros (CSV)', () => impBaixarCsv(AI.cab, AI.dados, erros, 'agenda-conflitos-e-erros.csv'), 'sec plena') : null, gr, voltar));
    }).catch(() => { const t2 = aiTela(3); anexar(t2, aviso('perigo', 'Não consegui conferir o arquivo agora. Tente de novo.'), AI.ics ? btn('Escolher outro arquivo', aiInicio, 'sec plena') : btn('Voltar às colunas', aiColunas, 'sec plena')); });
  }
  function aiGravar() {
    const t = aiTela(3), prog = el('p', { class: 'mudo', text: 'Importando…', 'aria-live': 'polite' }); anexar(t, prog);
    aiLotes(true, (k, n) => { prog.textContent = 'Importando o lote ' + (k + 1) + ' de ' + n + '…'; }).then(tot => {
      const t2 = aiTela(4), erros = aiErrosTodos(tot);
      anexar(t2, aviso('ok', pl(tot.novas, 'consulta importada', 'consultas importadas') + (tot.sem_telefone ? ' (' + tot.sem_telefone + ' sem telefone, sem lembrete)' : '') + '. Dá para desfazer em até 7 dias, em Importações da agenda.'), el('div', { class: 'pilha' },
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
