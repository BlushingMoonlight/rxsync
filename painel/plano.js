// Painel: a página do "Escolher o plano", em Conta › Plano e pagamento › "Escolher o plano". É o D6 do cadastro
// progressivo (rxsync-sistema DEC-283, sql/137).
// Arquivo à parte (como o faq.js: o painel fica abaixo de 400 KB), carregado na primeira vez que a página abre. Usa só o
// que o painel expõe em window.rxPainel.
// Molde F, uma página: o plano, o ciclo, quem paga e o endereço de cobrança. A consulta pública do CNPJ e do CEP (BrasilAPI,
// a mesma do contratar; o CPF nunca vai a ela) só preenche, e a pessoa digita se ela falhar. Quem confere tudo de novo e
// decide o valor (tabela precos) é o servidor (rx_conta_pagar); a página não manda valor.
(function () {
  'use strict';
  const P = window.rxPainel; if (!P) return;
  const { el, btn, c24, rapida, ir, aviso, vazio, esqueleto, trocar } = P;
  const sufixo = f => f === 'avista' ? '/ano' : '/mês';
  const forma = f => f === 'avista' ? 'anual à vista' : f === 'parcelado' ? 'anual em 12x' : 'mensal';
  function carregar(box) {
    if (P.papel() === 'equipe') { trocar(box, aviso('', 'Plano e pagamento ficam só com o dono da conta.')); return; }
    trocar(box, el('div', { class: 'cartao' }, esqueleto()));
    c24('assinatura_ver', {}).then(r => { if (!r || !r.ok || !r.assinatura) throw new Error(); render(box, r.assinatura); })
      .catch(() => trocar(box, el('div', { class: 'cartao' }, vazio('Não deu para carregar', 'A página não carregou agora.', btn('Tentar de novo', () => carregar(box), 'sec')))));
  }
  const planoDig = v => String(v || '').replace(/\D/g, '');
  // O dígito do CPF e do CNPJ, como o servidor confere (rx_cpf_cnpj_ok): só avisa antes; quem decide é o servidor.
  function planoDocOk(v) {
    const d = planoDig(v); if (!/^(\d{11}|\d{14})$/.test(d) || /^(\d)\1+$/.test(d)) return false;
    const dv = (base, pesos) => { const s = pesos.reduce((t, p, i) => t + Number(base[i]) * p, 0) % 11; return s < 2 ? 0 : 11 - s; };
    if (d.length === 11) { const p1 = [10, 9, 8, 7, 6, 5, 4, 3, 2], p2 = [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]; return dv(d, p1) === +d[9] && dv(d, p2) === +d[10]; }
    const p1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2], p2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; return dv(d, p1) === +d[12] && dv(d, p2) === +d[13];
  }
  const planoDocBonito = v => { const d = planoDig(v); return d.length === 11 ? d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : d.length === 14 ? d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5') : v; };
  function render(box, a) {
    if (!a.sem_plano) { trocar(box, aviso('', 'O plano desta conta já está escolhido. ', el('button', { class: 'link', type: 'button', 'data-ir': 'conta/assinatura', text: 'Ver o plano e o pagamento' }))); return; }
    if (!a.trial_fim) { trocar(box, aviso('', 'O plano é escolhido depois que a assistente entrar no ar: os 7 dias grátis começam nesse dia. Conecte o WhatsApp primeiro.')); return; }
    const esc = { plano: 'gestao', forma: 'mensal' };
    const segDe = (rotulo, id, ops, k) => {
      const g = el('div', { class: 'seg seg-plena', role: 'group', 'aria-labelledby': id + 'Rot', id }, ops.map(([v, t]) => el('button', { type: 'button', 'data-v': v, text: t, 'aria-pressed': String(esc[k] === v),
        onclick: () => { esc[k] = v; g.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === v))); preco(); } })));
      return el('div', { class: 'campo' }, el('span', { class: 'rot', id: id + 'Rot', text: rotulo }), g);
    };
    const precoTxt = el('p', { class: 'num tit-bloco', 'aria-live': 'polite' }), itens = el('ul', { class: 'peq mudo' });
    // O resumo do contrato (DEC-302, J-77): os 4 pontos antes de pagar, com os números que o servidor manda (a Implantação
    // completa da tabela precos e a franquia desta clínica) e o link para os Termos. O prazo segue o ciclo escolhido.
    const prazoTxt = el('span');
    const preco = () => { const Q = P.precos[esc.plano]; precoTxt.textContent = 'R$\u00a0' + Q[esc.forma] + sufixo(esc.forma) + ' · ' + forma(esc.forma); trocar(itens, Q.itens.map(i => el('li', { text: i })));
      prazoTxt.textContent = esc.forma === 'mensal' ? 'no mensal, sem fidelidade: cancele pelo painel quando quiser, sem multa, com 30 dias de aviso.'
        : 'no anual, o contrato é de 12 meses; se sair antes, paga a diferença para o preço do mensal nos meses usados.'; };
    const ent = (id, extra) => el('input', { class: 'entrada', id, type: 'text', maxlength: '160', ...(extra || {}) });
    const F = {
      documento: ent('plnDoc', { class: 'entrada num', inputmode: 'numeric', maxlength: '18', autocomplete: 'off' }),
      nome: ent('plnNome', { autocomplete: 'name' }), cep: ent('plnCep', { class: 'entrada num', inputmode: 'numeric', maxlength: '9', autocomplete: 'postal-code' }),
      logradouro: ent('plnRua', { autocomplete: 'address-line1' }), numero: ent('plnNumero', { maxlength: '20' }), complemento: ent('plnCompl', { maxlength: '60', autocomplete: 'address-line2' }),
      bairro: ent('plnBairro'), cidade: ent('plnCidade', { autocomplete: 'address-level2' }), uf: ent('plnUf', { maxlength: '2', autocomplete: 'address-level1' })
    };
    const msg = {};
    const campo = (k, rot, dica) => { msg[k] = el('p', { class: 'erro-txt', id: F[k].id + 'Erro', hidden: true });
      return el('div', { class: 'campo' }, el('label', { for: F[k].id, text: rot }), F[k], dica ? el('p', { class: 'dica', id: F[k].id + 'Dica', text: dica }) : null, msg[k]); };
    const marcarErro = (k, texto) => { Object.keys(msg).forEach(x => { msg[x].hidden = true; F[x].classList.remove('com-erro'); F[x].removeAttribute('aria-invalid'); });
      if (!k || !msg[k]) return false; msg[k].textContent = texto; msg[k].hidden = false; F[k].classList.add('com-erro'); F[k].setAttribute('aria-invalid', 'true'); F[k].setAttribute('aria-describedby', msg[k].id); F[k].focus(); return true; };
    const docDica = el('p', { class: 'dica', 'aria-live': 'polite', text: 'Com o CNPJ, a razão social e o endereço vêm da consulta pública.' });
    const nomeDica = el('p', { class: 'dica', text: 'Com o CNPJ, a razão social. Com o CPF, o nome da pessoa.' });
    const cepDica = el('p', { class: 'dica', 'aria-live': 'polite' });
    msg.documento = el('p', { class: 'erro-txt', id: 'plnDocErro', hidden: true }); msg.nome = el('p', { class: 'erro-txt', id: 'plnNomeErro', hidden: true }); msg.cep = el('p', { class: 'erro-txt', id: 'plnCepErro', hidden: true });
    // A consulta pública (BrasilAPI), como no contratar: preenche o que achar; se falhar, a pessoa digita.
    const buscar = url => fetch('https://brasilapi.com.br/api/' + url).then(r => { if (!r.ok) throw new Error(); return r.json(); });
    let ultimoCep = '';
    const buscarCep = () => { const d = planoDig(F.cep.value); if (d.length !== 8 || d === ultimoCep) return; ultimoCep = d; cepDica.textContent = 'Buscando o endereço...';
      buscar('cep/v2/' + d).then(j => { F.logradouro.value = j.street || F.logradouro.value; F.bairro.value = j.neighborhood || F.bairro.value; F.cidade.value = j.city || F.cidade.value; F.uf.value = j.state || F.uf.value;
        cepDica.textContent = 'Endereço encontrado. Falta o número e o complemento.'; })
        .catch(() => { cepDica.textContent = 'Não achamos este CEP na consulta pública. Preencha o endereço abaixo.'; }); };
    let ultimoCnpj = '';
    const buscarCnpj = () => { const d = planoDig(F.documento.value); F.documento.value = planoDocBonito(F.documento.value);
      if (d.length !== 14 || !planoDocOk(d) || d === ultimoCnpj) return; ultimoCnpj = d; docDica.textContent = 'Buscando a empresa...';
      buscar('cnpj/v1/' + d).then(j => { if (j.razao_social) F.nome.value = j.razao_social;
        if (j.cep && !planoDig(F.cep.value)) { F.cep.value = String(j.cep).replace(/\D/g, '').replace(/(\d{5})(\d{3})/, '$1-$2');
          F.logradouro.value = [j.descricao_tipo_de_logradouro, j.logradouro].filter(Boolean).join(' ') || F.logradouro.value; F.numero.value = F.numero.value || j.numero || '';
          F.complemento.value = F.complemento.value || j.complemento || ''; F.bairro.value = j.bairro || F.bairro.value; F.cidade.value = j.municipio || F.cidade.value; F.uf.value = j.uf || F.uf.value; ultimoCep = planoDig(F.cep.value); }
        docDica.textContent = 'Achamos a razão social e o endereço na consulta pública. Confira e ajuste se precisar.'; })
        .catch(() => { docDica.textContent = ''; marcarErro('documento', 'Não achamos este CNPJ na consulta pública. Confira os números ou preencha a razão social abaixo.'); F.nome.focus(); }); };
    F.documento.addEventListener('blur', buscarCnpj);
    F.cep.addEventListener('input', () => { if (planoDig(F.cep.value).length === 8) buscarCep(); });
    F.cep.addEventListener('blur', () => { const d = planoDig(F.cep.value); if (d.length === 8) F.cep.value = d.replace(/(\d{5})(\d{3})/, '$1-$2'); buscarCep(); });
    const impl = el('input', { type: 'checkbox', id: 'plnImpl' });
    const irBtn = el('button', { class: 'btn pri plena', type: 'button', id: 'plnIr', text: 'Ir para o pagamento' });
    irBtn.addEventListener('click', () => {
      const d = planoDig(F.documento.value);
      if (d.length !== 11 && d.length !== 14) return marcarErro('documento', 'O CPF tem 11 números, e o CNPJ, 14. Confira.');
      if (!planoDocOk(d)) return marcarErro('documento', d.length === 14 ? 'Este CNPJ não existe. Confira os números.' : 'Este CPF não existe. Confira os números.');
      if (F.nome.value.trim().length < 3) return marcarErro('nome', d.length === 14 ? 'Escreva a razão social.' : 'Escreva o nome de quem paga.');
      if (planoDig(F.cep.value).length !== 8) return marcarErro('cep', 'O CEP tem 8 números. Confira.');
      if (!F.logradouro.value.trim()) return marcarErro('logradouro', 'Escreva a rua do endereço.');
      if (!F.numero.value.trim()) return marcarErro('numero', 'Escreva o número do endereço (ou "s/n").');
      marcarErro(null);
      const dados = { plano: esc.plano, forma: esc.forma, implantacao: impl.checked };
      for (const k of Object.keys(F)) dados[k] = ['documento', 'cep'].includes(k) ? planoDig(F[k].value) : F[k].value.trim();
      irBtn.disabled = true; irBtn.textContent = 'Gerando o pagamento...';
      c24('assinatura_escolher_plano', dados).then(r => {
        irBtn.disabled = false; irBtn.textContent = 'Ir para o pagamento';
        if (r && r.ok) { rapida(r.mensagem || 'Gerando o seu pagamento...', { ms: 6000 }); gerando(); return; }
        if (!(r && r.campo && marcarErro(r.campo, r.mensagem))) rapida((r && r.mensagem) || 'Não consegui concluir. Tente de novo.', { ms: 6000 });
      }).catch(() => { irBtn.disabled = false; irBtn.textContent = 'Ir para o pagamento'; rapida('Erro de conexão. Tente de novo.'); });
    });
    preco();
    const nomeVal = a.implantacao_valor ? ' (R$\u00a0' + a.implantacao_valor + ', opcional, uma vez só)' : ' (opcional, uma vez só)';
    trocar(box, el('p', { class: 'subtitulo', text: 'O teste grátis vai até ' + a.trial_fim + '. A primeira cobrança vence em ' + (a.primeira_cobranca || a.trial_fim) + ', e nada é cobrado antes de você tocar em "Ir para o pagamento".' }),
      el('div', { class: 'form' },
        segDe('Plano', 'plnPlano', [['essencial', 'Essencial'], ['gestao', 'Gestão Inteligente']], 'plano'),
        segDe('Ciclo', 'plnForma', [['mensal', 'Mensal'], ['parcelado', 'Anual em 12x'], ['avista', 'Anual à vista']], 'forma'),
        el('div', { class: 'campo' }, precoTxt, itens),
        el('div', { class: 'campo' }, el('label', { for: 'plnDoc', text: 'CPF ou CNPJ de quem paga' }), F.documento, docDica, msg.documento),
        el('div', { class: 'campo' }, el('label', { for: 'plnNome', text: 'Nome de quem paga' }), F.nome, nomeDica, msg.nome),
        el('div', { class: 'campo' }, el('label', { for: 'plnCep', text: 'CEP' }), F.cep, cepDica, msg.cep),
        campo('logradouro', 'Rua'),
        el('div', { class: 'duas-col rente' }, campo('numero', 'Número'), campo('complemento', 'Complemento')),
        campo('bairro', 'Bairro'),
        el('div', { class: 'duas-col rente' }, campo('cidade', 'Cidade'), campo('uf', 'UF')),
        el('label', { class: 'marcar' }, impl, el('span', {}, 'Quero a Implantação completa', el('span', { class: 'mudo', text: nomeVal }))),
        resumo(a, prazoTxt),
        irBtn,
        el('p', { class: 'dica', text: 'O pagamento é no Asaas, por Pix, boleto ou cartão. ' + (a.email_cobranca ? 'O link chega em ' + a.email_cobranca + '.' : 'O link chega no e-mail da conta.') })));
  }
  // O resumo do contrato: prazo e cancelamento, a Implantação completa, o limite de mensagens e o que a assistente não faz.
  function resumo(a, prazoTxt) {
    const num = n => Number(n).toLocaleString('pt-BR');
    const ponto = (tit, ...txt) => el('li', {}, el('strong', { text: tit + ': ' }), ...txt);
    return el('div', { class: 'campo', id: 'plnResumo' }, el('h2', { class: 'tit-bloco', text: 'Resumo do contrato' }),
      el('ul', { class: 'peq' },
        ponto('Prazo e cancelamento', prazoTxt, ' Em qualquer plano, a RXSync devolve o que você pagou se desistir em até 7 dias depois do primeiro pagamento.'),
        ponto('Implantação completa', 'opcional' + (a.implantacao_valor ? ', R$\u00a0' + a.implantacao_valor : '') + ', cobrada uma vez só, com a primeira mensalidade, se você marcar acima.'),
        ponto('Limite de mensagens', (Number(a.franquia) > 0 ? 'até ' + num(a.franquia) + ' por mês' : 'a franquia do mês do Anexo I dos Termos') + ', contando as que a assistente envia e recebe. Podemos avisar perto do limite; o que passar só é cobrado com o seu aceite por escrito.'),
        ponto('O que a assistente não faz', 'não dá diagnóstico, não interpreta exame nem indica tratamento ou remédio. Ela cuida do atendimento e da agenda e passa à equipe o que é de saúde ou urgente.')),
      el('p', { class: 'dica' }, 'O contrato completo está nos ', el('a', { href: '/termos/', target: '_blank', rel: 'noopener', text: 'Termos de Uso' }), '.'));
  }
  // Depois do ok: volta a Plano e pagamento com "Gerando…" e só carrega de novo quando o 30 já gerou (como o "pagar o teste").
  function gerando() {
    P.esperar(6500); ir('conta/assinatura'); setTimeout(() => { if (document.getElementById('assinConteudo')) P.assin(); }, 7000);
    setTimeout(() => { const b = document.getElementById('assinConteudo'); if (b) trocar(b, el('div', { class: 'cartao' }, vazio(null, 'Gerando o seu pagamento… isso leva alguns segundos.'))); }, 60);
  }
  window.rxPlano = Object.freeze({ entrar: carregar });
})();
