// ---------------------------------------------------------------- Conta (molde D): Assinatura e WhatsApp · Pessoas · Dados e contrato · Ajuda · Sair · Excluir a conta
// O que a equipe não pode ver some (Plano, Equipe, Acessos, Baixar dados, Reconectar); o que ela vê mas não muda fica travado (DEC-115).
const VOLTA_CONTA = ['conta', 'Conta'];
tela('conta', {
  montar: () => [cabTela('Conta'), el('div', { id: 'listaConta' },
    el('div', { class: 'bloco' }, el('h2', { text: 'Assinatura e WhatsApp' }), el('div', { class: 'lista' }, ehDono() ? linhaLink('Plano e pagamento', 'Sua assinatura RXSync', 'conta/assinatura', 'cartao', RO.plano || null) : null,
      linhaLink('WhatsApp da clínica', 'O número que a assistente atende', 'conta/whatsapp', 'zap', foneBonito(RO.numero_whatsapp) || null),
      // rxsync-sistema DEC-299: o programa de indicação, só o dono e só com o programa aberto (o servidor manda conta.indicacao).
      ehDono() && CONTA.indicacao ? linhaLink('Indicar uma clínica', '15% para ela, 1 mês grátis para você', 'conta/indicar', 'clinica', CONTA.indicacao.a_usar ? pl(CONTA.indicacao.a_usar, 'mês a usar', 'meses a usar') : null) : null)),
    el('div', { class: 'bloco' }, el('h2', { text: 'Pessoas' }), el('div', { class: 'lista' }, ehDono() ? linhaLink('Equipe', 'Quem mais entra no painel', 'conta/equipe', 'equipe') : null,
      ehDono() ? linhaLink('Acessos recentes', 'Quem entrou no painel e o que fez', 'conta/acessos', 'relogio') : null,
      linhaLink('Assistente de gestão', sem('assistente_dono') ? 'Seu assistente pessoal, aqui no painel' : 'Seu assistente pessoal e o resumo do dia', 'conta/gestao', 'brilho', sem('assistente_painel') ? null : ligado('assistente_dono_ativa') ? 'Ligado' : 'Desligado'))),
    el('div', { class: 'bloco' }, el('h2', { text: 'Dados e contrato' }), el('div', { class: 'lista' }, linhaLink('Contato e responsável técnico', 'E-mail, telefones e quem responde pelo conteúdo', 'conta/contato', 'conta'),
      linhaLink('Dados do contrato', 'Razão social, CNPJ e representante', 'conta/contrato', 'escudo'), ehDono() ? linhaLink('Baixar meus dados', 'A agenda e os pacientes em planilha', 'conta/dados', 'baixar') : null)),
    el('div', { class: 'bloco' }, el('h2', { text: 'Ajuda' }), el('div', { class: 'lista' },
      linhaLink('O que mudou no painel', 'Onde ficou cada coisa', 'conta/mudou', 'info'),
      el('button', { class: 'linha', type: 'button', id: 'btnReverTour', onclick: () => { CHAT.apres = null; if (window.rxTour) window.rxTour.rever(); else rapida('Tente de novo em instantes.'); } }, el('span', { class: 'ic' }, icone('info')), el('span', { class: 'tx' }, el('span', { class: 't1', text: 'Rever o tour' }), el('span', { class: 't2', text: 'As dicas de cada tela, de novo' }))),
      el('a', { class: 'linha', href: 'mailto:contato@rxsync.com.br' }, el('span', { class: 'ic' }, icone('chat')), el('span', { class: 'tx' }, el('span', { class: 't1', text: 'Falar com a RXSync' }), el('span', { class: 't2', text: 'contato@rxsync.com.br' })), el('span', { class: 'seta' }, icone('seta'))),
      el('a', { class: 'linha', href: '/termos/' + VERSAO_TERMOS + '.html', target: '_blank', rel: 'noopener' }, el('span', { class: 'ic' }, icone('documento')), el('span', { class: 'tx' }, el('span', { class: 't1', text: 'Termos de Uso' })), el('span', { class: 'seta' }, icone('seta'))),
      el('a', { class: 'linha', href: '/privacidade.html', target: '_blank', rel: 'noopener' }, el('span', { class: 'ic' }, icone('escudo')), el('span', { class: 'tx' }, el('span', { class: 't1', text: 'Política de Privacidade' })), el('span', { class: 'seta' }, icone('seta')))))),
    el('div', { class: 'bloco' }, el('button', { class: 'btn sec plena', type: 'button', id: 'btnSair', onclick: e => sairPainel(e.currentTarget) }, icone('sair', 'p'), 'Sair do painel'),
      el('p', { class: 'legenda pilha', text: 'Sair encerra a sessão e esquece este aparelho: na próxima vez, o painel pede o e-mail, a senha e o código.' })),
    ehDono() ? el('div', { class: 'perigo-zona' }, btn('Cancelar e excluir a conta', () => ir('conta/assinatura'), 'perigo-sec plena')) : null]
});
// ---------------------------------------------------------------- Indicar uma clínica (rxsync-sistema DEC-299, sql/149)
// Molde D, uma página de um assunto só: o link (a ação principal é "Compartilhar o link"), os meses grátis, as indicações e
// as regras. Só o dono; o servidor manda tudo pronto (rx_indicacao_painel): o nome da indicada só depois do pagamento
// dela e o motivo do "Não valeu" nunca (Q-IND-7).
const IND_ESTADO = { em_teste: ['Em teste', ''], aguardando: ['Aguardando', 'atencao'], mes_ganho: ['Mês ganho', 'ok'], nao_valeu: ['Não valeu', ''] };
const IND_REGRAS = ['A clínica entra pelo seu link e faz os 7 dias grátis, como qualquer clínica.', 'Se continuar, a primeira mensalidade dela sai com 15% de desconto.',
  'Quando ela pagar e passarem os 7 dias para desistir, você ganha 1 mês grátis: a sua próxima cobrança não sai.', 'Os meses grátis se somam, sem limite. Não valem para a própria clínica nem viram dinheiro.'];
tela('conta/indicar', {
  montar: () => [cabTela('Indicar uma clínica', { voltar: VOLTA_CONTA, sub: 'A clínica que você indicar ganha 15% de desconto na primeira mensalidade. Você ganha 1 mês grátis quando ela pagar.' }),
    el('div', { id: 'indConteudo' }, el('div', { class: 'cartao' }, esqueleto()))],
  entrar: () => indCarregar()
});
function indCarregar() {
  const box = $('indConteudo');
  if (!ehDono()) { trocar(box, aviso('', 'A indicação fica só com o dono da conta.')); return; }
  c24('assinatura_indicacao', {}).then(r => { if (!r || !r.ok || !r.indicacao) throw new Error(r && r.mensagem ? r.mensagem : ''); indRender(r.indicacao); })
    .catch(e => trocar(box, el('div', { class: 'cartao' }, vazio('Não deu para carregar', (e && e.message) || 'A página não carregou agora.', btn('Tentar de novo', indCarregar, 'sec')))));
}
async function indCopiar(link) {
  try { await navigator.clipboard.writeText(link); rapida('Link copiado.'); } catch (e) { rapida('Não deu para copiar. Toque no link e copie.'); }
}
function indCompartilhar(link) {
  if (navigator.share) navigator.share({ title: 'RXSync', text: 'Conheça a RXSync: pelo meu link, a primeira mensalidade sai com 15% de desconto.', url: link }).catch(() => {});
  else indCopiar(link);
}
const indDiaBr = v => { const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '/' + m[2] : String(v || ''); };
function indRender(d) {
  const regras = [el('h2', { class: 'tit-bloco', text: 'Como funciona' }), el('div', { class: 'cartao pad bloco' }, el('ul', { class: 'mudo' }, IND_REGRAS.map(t => el('li', { text: t }))),
    el('p', { class: 'dica' }, 'As regras completas estão nos ', el('a', { href: '/termos/' + VERSAO_TERMOS + '.html#anexo-v-programa-de-indicação', target: '_blank', rel: 'noopener', text: 'Termos de Uso' }), '.'))];
  if (!d.pode) {
    trocar($('indConteudo'), [aviso('', 'A indicação abre depois do primeiro pagamento.'),
      el('p', { class: 'dica bloco', text: (d.trial_fim ? 'Seu teste grátis vai até ' + indDiaBr(d.trial_fim) + '. ' : '') + 'Quando a sua primeira mensalidade for paga, o seu link aparece aqui.' }), ...regras]);
    return;
  }
  const m = d.meses || {}, gratis = comoLista(d.gratis), lista = comoLista(d.lista);
  const blocos = [el('h2', { class: 'tit-bloco', text: 'Seu link de indicação' }), el('div', { class: 'cartao pad bloco' },
    el('dl', { class: 'dados' }, el('dt', { text: 'Link' }), el('dd', { text: String(d.link || '').replace(/^https:\/\//, '') }), el('dt', { text: 'Código' }), el('dd', { text: d.codigo || '' })),
    el('div', { class: 'pilha' }, btn('Compartilhar o link', () => indCompartilhar(d.link), 'pri plena', 'link'), btn('Copiar o link', () => indCopiar(d.link), 'sec plena')))];
  if (m.ganhos) blocos.push(el('h2', { class: 'tit-bloco', text: 'Seus meses grátis' }), el('div', { class: 'cartao pad bloco' }, el('dl', { class: 'dados' },
    el('dt', { text: 'Ganhos' }), el('dd', { text: fmtNum(m.ganhos) }), el('dt', { text: 'Já usados' }), el('dd', { text: fmtNum(m.usados) }),
    el('dt', { text: 'A usar' }), el('dd', { text: fmtNum(m.a_usar) + (gratis.length ? ': ' + gratis.map(v => 'a cobrança de ' + v + ' não vai sair').join('; ') : '') }))));
  blocos.push(el('h2', { class: 'tit-bloco', text: 'Suas indicações' }), lista.length ? el('div', { class: 'lista bloco' }, lista.map(i => {
    const e = IND_ESTADO[i.estado] || IND_ESTADO.em_teste;
    const t1 = i.nome || (i.estado === 'em_teste' ? 'Uma clínica em teste' : 'Uma clínica');
    const t2 = i.estado === 'em_teste' ? 'O nome aparece quando ela pagar.' : i.estado === 'nao_valeu' ? 'Esta indicação não valeu.'
      : i.estado === 'mes_ganho' ? 'Pagou em ' + i.pago_em + '. O mês grátis entrou em ' + (i.ganho_em || i.libera_em) + '.'
      : 'Pagou em ' + i.pago_em + '. O mês grátis entra em ' + i.libera_em + ', depois dos 7 dias para desistir.';
    return el('div', { class: 'linha' }, el('span', { class: 'tx' }, el('span', { class: 't1', text: t1 }), el('span', { class: 't2', text: t2 })), el('span', { class: 'valor' }, etq(e[0], e[1])));
  })) : el('div', { class: 'cartao bloco' }, vazio('Nenhuma indicação ainda', 'Quando uma clínica criar a conta pelo seu link, ela aparece aqui, com o estado.')), ...regras);
  trocar($('indConteudo'), blocos);
}
const foneBonito = n => { const d = String(n || '').replace(/\D/g, ''); return d.length === 13 || d.length === 12 ? '+' + d.slice(0, 2) + ' (' + d.slice(2, 4) + ') ' + d.slice(4, -4) + '-' + d.slice(-4) : n; };

// ---------------------------------------------------------------- Plano e pagamento (o servidor cita "Conta › Plano e pagamento")
// Preços: cópia dos oficiais (tabela precos do banco; scripts/precos_oficiais.json). O servidor decide o valor de verdade.
const ASSIN_PRECOS = {
  essencial: { nome: "Essencial", mensal: "299", parcelado: "269,10", avista: "2.990,00",
    itens: ['Atendimento 24 horas por texto e áudio', 'Agenda da RXSync e integração com o Reservio', 'Lembretes com confirmação', 'Painel com resultados', 'Até 3 pessoas da equipe no painel', 'Informações extras até 500 letras'] },
  gestao: { nome: "Gestão", mensal: "599", parcelado: "539,10", avista: "5.990,00",
    itens: ['Tudo do Essencial', 'Lista de espera e avaliação no Google', 'Avisos de retorno e convite para quem sumiu', 'Agenda por médico e perguntas antes de agendar', 'Leitura de fotos e PDFs e a aba Pacientes', 'Assistente de gestão', 'Informações extras até 2.000 letras', 'Em implantação: integração com sistema de gestão e acompanhamento de orçamentos'] }
};
const assinSufixo = forma => forma === 'avista' ? '/ano' : '/mês';
const assinForma = forma => forma === 'avista' ? 'anual à vista' : forma === 'parcelado' ? 'anual em 12x' : 'mensal';
tela('conta/assinatura', {
  montar: () => [cabTela('Plano e pagamento', { voltar: VOLTA_CONTA }), el('div', { id: 'assinConteudo' }, el('div', { class: 'cartao' }, esqueleto()))],
  entrar: () => assinCarregar()
});
// ---------------------------------------------------------------- Escolher o plano (o D6 do cadastro progressivo, rxsync-sistema DEC-283)
// A página mora num arquivo à parte (painel/plano.js, como o faq.js: o painel fica abaixo de 400 KB), carregado na
// primeira vez que ela abre. Quem confere tudo de novo e decide o valor (tabela precos) é o servidor (rx_conta_pagar).
// É o terceiro nível: no iPad deitado e no computador, o voltar dela fica à vista (o :not([data-tela$="/plano"]) do estilo).
const planoArquivo = () => window.rxPlano ? Promise.resolve(window.rxPlano) : new Promise((ok, falha) => {
  const s = el('script', { src: '/painel/plano.js' }); s.onload = () => window.rxPlano ? ok(window.rxPlano) : falha(); s.onerror = falha; document.head.append(s); });
tela('conta/assinatura/plano', {
  montar: () => [cabTela('Escolher o plano', { voltar: ['conta/assinatura', 'Plano e pagamento'] }), el('div', { id: 'planoConteudo' })],
  entrar: () => planoArquivo().then(p => p.entrar($('planoConteudo'))).catch(() => trocar($('planoConteudo'), aviso('perigo', 'A página não carregou. Tente de novo.')))
});
// Depois do "Ir para o pagamento" (plano.js): Plano e pagamento mostra "Gerando…" e só carrega de novo quando o 30 já gerou.
let ASSIN_ESPERA = 0;
function assinCarregar() {
  const box = $('assinConteudo');
  if (!ehDono()) { trocar(box, aviso('', 'Plano e pagamento ficam só com o dono da conta.')); return; }
  if (Date.now() < ASSIN_ESPERA) return;
  if (!box.firstChild) trocar(box, el('div', { class: 'cartao' }, esqueleto()));   // ao voltar, o que já está na tela fica até chegar o novo
  c24('assinatura_ver', {}).then(r => { if (!r || !r.ok || !r.assinatura) throw new Error(); assinRender(r.assinatura); })
    .catch(() => trocar(box, el('div', { class: 'cartao' }, vazio('Não deu para carregar', 'A assinatura não carregou agora.', btn('Tentar de novo', assinCarregar, 'sec')))));
}
async function assinAcao(acao, dados, conf, b) {
  if (conf && !(await confirmar(conf))) return;
  if (b) b.disabled = true;
  c24(acao, dados || {}).then(r => {
    if (b) b.disabled = false;
    rapida((r && r.mensagem) || (r && r.ok ? 'Pronto!' : 'Não consegui concluir.'), { ms: 6000 });
    if (r && r.ok && r.recarregar_assinatura) { trocar($('assinConteudo'), el('div', { class: 'cartao' }, vazio(null, 'Gerando o seu pagamento… isso leva alguns segundos.'))); setTimeout(assinCarregar, 7000); }
    else if (r && r.ok) setTimeout(() => location.reload(), 1600);
  }).catch(() => { if (b) b.disabled = false; rapida('Erro de conexão. Tente de novo.'); });
}
function assinRender(a) {
  const SIT = { em_dia: ['Em dia', 'ok'], atrasada: ['Pagamento em atraso', 'atencao'], suspensa: ['Suspensa por falta de pagamento', 'perigo'], teste: ['Teste grátis', 'marca'], teste_encerrado: ['Teste encerrado', ''], cancelada: ['Cancelada', ''],
    // rxsync-sistema DEC-223: a clínica paga por Pix combinado com a RXSync; o servidor não manda cobranças nem atraso.
    pix_combinado: ['Pagamento por Pix combinado com a RXSync', 'ok'] };
  const sit = SIT[a.situacao] || SIT.em_dia, encerrada = a.situacao === 'cancelada' || a.situacao === 'teste_encerrado';
  const abertas = (a.abertas && a.abertas.length) ? a.abertas : (a.proxima ? [a.proxima] : []);
  const blocos = [el('div', { class: 'cartao pad bloco' }, el('div', { class: 'item-cab' }, el('div', { class: 'tx' }, el('p', { class: 'legenda', text: 'Sua assinatura RXSync' }), el('h2', { text: a.sem_plano ? 'Teste grátis' : (a.plano || '—') }),
    // rxsync-sistema DEC-283: a conta do cadastro progressivo fica no teste sem plano até escolher o plano.
    a.sem_plano ? null : el('p', { class: 'mudo', text: 'R$\u00a0' + (a.valor || '—') + assinSufixo(a.forma) + ' · ' + assinForma(a.forma) }),
    // rxsync-sistema DEC-182: a Implantação completa e o ano de suporte no WhatsApp (o servidor manda quando a clínica tem).
    a.implantacao_suporte_ate ? el('p', { class: 'mudo', text: 'Implantação completa: suporte no WhatsApp até ' + String(a.implantacao_suporte_ate).split('-').reverse().join('/') + '.' }) : null), etq(sit[0], sit[1])),
    a.cancelar_em ? aviso('atencao', 'Cancelamento agendado para ' + a.cancelar_em + '. Até lá tudo funciona normalmente.') : null,
    a.situacao === 'teste' ? el('p', { class: 'dica', text: a.trial_fim ? 'O teste grátis vai até ' + a.trial_fim + '. Nada é cobrado sem você confirmar.' : CONTA.teste_volta ? 'Os 7 dias grátis contam a partir ' + voltaTexto() + '.' : 'Os 7 dias grátis começam quando a assistente entrar no ar, depois que você conectar o WhatsApp.' }) : null,
    a.situacao === 'teste_encerrado' ? el('p', { class: 'dica', text: 'O teste terminou e a assistente está parada. Pague abaixo para ela voltar ao ar.' }) : null,
    a.situacao === 'pix_combinado' ? el('p', { class: 'dica', text: 'As mensalidades são pagas por Pix, como combinado com a RXSync. Não há nada para pagar por aqui.' }) : null,
    // rxsync-sistema DEC-299: o mês grátis por indicação (as cobranças que não vão sair).
    a.indicacao && comoLista(a.indicacao.gratis).length ? el('p', { class: 'dica', text: pl(comoLista(a.indicacao.gratis).length, 'mês grátis', 'meses grátis') + ' por indicação. '
      + comoLista(a.indicacao.gratis).map(v => 'A cobrança de ' + v + ' não vai sair.').join(' ') }) : null)];
  if (a.indicacao) blocos.push(el('div', { class: 'lista bloco' }, linhaLink('Indicar uma clínica', 'Ganhe mais meses grátis', 'conta/indicar', 'clinica')));
  abertas.forEach(p => blocos.push(el('div', { class: 'cartao pad bloco' }, el('p', { class: 'legenda', text: p.vencida ? 'Cobrança vencida' : 'Cobrança em aberto' }),
    el('p', { class: 'tit-bloco', text: 'R$\u00a0' + p.valor + ' · ' + (p.vencida ? 'venceu em ' : 'vence em ') + p.vencimento }), p.descricao ? el('p', { class: 'mudo peq', text: p.descricao }) : null,
    p.link ? el('div', { class: 'pilha' }, el('a', { class: 'btn pri plena', href: p.link, target: '_blank', rel: 'noopener', text: 'Pagar agora' }), el('p', { class: 'dica', text: 'Pix, boleto ou cartão, na página segura do Asaas.' })) : null)));
  if (!abertas.length && a.proximo_vencimento) blocos.push(el('p', { class: 'mudo bloco', text: 'Próxima cobrança: ' + a.proximo_vencimento + '. O link chega por e-mail alguns dias antes.' }));
  // rxsync-sistema DEC-283 (sql/138): a conta em teste sem plano escolhe o plano e os dados de quem paga numa página só
  // (Conta › Plano e pagamento › "Escolher o plano"); antes de a assistente ir ao ar, o teste ainda não começou.
  const pagavel = (a.situacao === 'teste' || a.situacao === 'teste_encerrado') && !abertas.length && !a.cobranca_gerada;
  if (pagavel && a.sem_plano) blocos.push(el('div', { class: 'cartao pad bloco' },
    el('p', { class: 'tit-bloco', text: a.situacao === 'teste' ? 'Gostou? Escolha o plano para continuar' : 'Quer reativar a assistente?' }),
    a.trial_fim ? [el('p', { class: 'mudo', text: 'A primeira cobrança vence em ' + a.primeira_cobranca + ', e nada é cobrado antes disso.' }),
      el('div', { class: 'pilha' }, el('button', { class: 'btn pri plena', type: 'button', 'data-ir': 'conta/assinatura/plano', text: 'Escolher o plano' }))]
      : el('p', { class: 'mudo', text: 'O plano é escolhido depois que a assistente entrar no ar.' })));
  else if (pagavel) blocos.push(el('div', { class: 'cartao pad bloco' },
    el('p', { class: 'tit-bloco', text: a.situacao === 'teste' ? 'Gostou? Garanta a continuidade agora' : 'Quer reativar a assistente?' }),
    el('p', { class: 'mudo', text: 'Geramos o pagamento do plano ' + (a.plano || '') + ' (R$\u00a0' + (a.valor || '—') + assinSufixo(a.forma) + (Number(String(a.valor_setup || '').replace(/\D/g, '')) > 0 ? ', mais a Implantação completa de R$\u00a0' + a.valor_setup + ', uma única vez' : '') + '). ' + (a.situacao === 'teste' && a.trial_fim ? 'O primeiro vencimento fica para o fim do teste, ' + a.trial_fim + ', e a assistente segue sem interrupção.' : 'Assim que o pagamento for confirmado, a assistente volta ao ar.') }),
    el('div', { class: 'pilha' }, btn(a.situacao === 'teste' ? 'Quero continuar: gerar pagamento' : 'Pagar o teste agora', ev => assinAcao('assinatura_pagar_teste', {}, { titulo: 'Gerar o pagamento agora?', texto: 'Para continuar com a RXSync depois do teste.', botao: 'Gerar pagamento' }, ev.currentTarget), 'pri plena'))));
  if (a.historico && a.historico.length) blocos.push(el('h2', { class: 'tit-bloco', text: 'Histórico de cobranças' }), el('div', { class: 'lista bloco' }, a.historico.map(x => el('div', { class: 'linha' },
    el('span', { class: 'tx' }, el('span', { class: 't1', text: x.vencimento + ' · R$\u00a0' + x.valor }), el('span', { class: 't2', text: (x.descricao ? x.descricao + ' · ' : '') + x.status + (x.pago_em ? ' em ' + x.pago_em : '') })),
    x.link ? el('a', { class: 'btn fant', href: x.link, target: '_blank', rel: 'noopener', text: x.aberta ? 'Pagar' : 'Recibo' }) : null))));
  else if (a.asaas_ok === false && a.situacao !== 'pix_combinado') blocos.push(el('p', { class: 'dica bloco', text: 'O histórico de cobranças aparece aqui depois da primeira cobrança.' }));
  if (!encerrada && ASSIN_PRECOS[a.plano_chave]) blocos.push(el('h2', { class: 'tit-bloco', text: 'Mudar de plano' }), el('p', { class: 'dica bloco', text: 'O novo valor vale a partir da próxima cobrança em aberto.' }),
    el('div', { class: 'duas-ipad bloco' }, ['essencial', 'gestao'].map(k => {
      const P = ASSIN_PRECOS[k], atual = k === a.plano_chave, bloqueado = a.cancelar_em || a.situacao === 'suspensa' || (a.forma !== 'mensal' && k === 'essencial');
      return el('div', { class: 'cartao pad bloco' + (atual ? ' selecionada' : '') }, el('p', { class: 'tit-bloco' }, P.nome, atual ? etq('Seu plano', 'marca') : null), el('p', { class: 'num', text: 'R$\u00a0' + P[a.forma] + assinSufixo(a.forma) }),
        el('ul', { class: 'peq mudo' }, P.itens.map(i => el('li', { text: i }))),
        atual ? null : el('div', { class: 'pilha' }, btn('Mudar para ' + P.nome, ev => assinAcao('assinatura_trocar_plano', { plano: k }, { titulo: 'Mudar para o plano ' + P.nome + '?', texto: ['Hoje: R$\u00a0' + (a.valor || '—') + assinSufixo(a.forma) + '. Depois: R$\u00a0' + P[a.forma] + assinSufixo(a.forma) + ', a partir da próxima cobrança.'], botao: 'Mudar de plano' }, ev.currentTarget), 'sec plena', null, { disabled: !!bloqueado }),
          bloqueado ? el('p', { class: 'dica', text: a.situacao === 'suspensa' ? 'Regularize o pagamento para mudar de plano.' : a.cancelar_em ? 'Há um cancelamento agendado.' : 'No plano anual, a troca para um plano menor vale na renovação.' }) : null));
    })));
  if (!encerrada) {
    const ta = el('textarea', { class: 'entrada', id: 'assinPedido', rows: '2', maxlength: '500' });
    blocos.push(el('h2', { class: 'tit-bloco', text: 'Pedir mudança de ciclo ou outro ajuste' }), el('div', { class: 'cartao pad bloco form' }, el('div', { class: 'campo' }, el('label', { for: 'assinPedido', text: 'O que você precisa' }),
      el('p', { class: 'dica', text: 'Por exemplo: passar de mensal para anual. A nossa equipe fala com você.' }), ta),
      btn('Enviar pedido', ev => { if (!ta.value.trim()) { rapida('Escreva o que você precisa.'); return; } assinAcao('assinatura_pedido', { texto: ta.value }, null, ev.currentTarget); }, 'sec plena')));
    if (a.cancelar_em) blocos.push(el('div', { class: 'cartao pad bloco' }, el('p', { text: 'Seu cancelamento está agendado para ' + a.cancelar_em + '.' }),
      el('div', { class: 'pilha' }, btn('Desistir do cancelamento', ev => assinAcao('assinatura_desistir', {}, null, ev.currentTarget), 'pri plena'))));
    else {
      // Cancelar e excluir a conta (DEC-114): o servidor manda um link ao e-mail do dono; vale só quando ele confirma por lá.
      const teste = a.situacao === 'teste';
      blocos.push(el('div', { class: 'perigo-zona' },
        el('p', { class: 'mudo peq', text: teste ? 'O teste grátis é encerrado na hora e nada é cobrado. Os dados são apagados 15 dias depois.'
          // Ainda sem ir ao ar, o servidor encerra no dia (rx_conta_exclusao_caso, sem_golive; D-01 do pente fino da camada 3).
          : CONTA.no_ar === false ? 'A assistente ainda não foi ao ar: o contrato é encerrado no dia em que você confirmar, sem novas cobranças. Os dados são apagados 15 dias depois.'
          : a.forma === 'mensal' ? 'Pelo contrato, o aviso é de 30 dias: a assistente funciona até lá e depois é desligada, sem novas cobranças. Os dados são apagados 15 dias depois. Você pode desistir até a data.' : 'Seu plano é anual, com permanência: o pedido vai para a nossa equipe, que fala com você sobre as condições.' }),
        el('p', { class: 'mudo peq bloco', text: 'Mandamos um link para o seu e-mail; o pedido só vale quando você confirmar por ele (24 horas). Antes, baixe a agenda e os pacientes em Conta › Baixar meus dados.' }),
        btn('Cancelar e excluir a conta', ev => contaExcluirPedir(ev.currentTarget), 'perigo-sec plena')));
    }
  }
  trocar($('assinConteudo'), blocos);
}
async function contaExcluirPedir(b) {
  if (!(await confirmar({ titulo: 'Mandar o link de cancelamento?', texto: ['Vai um link para o e-mail do dono da conta. Nada muda até você confirmar pelo link, em até 24 horas.'], botao: 'Mandar o link', perigo: true }))) return;
  b.disabled = true;
  const r = await c29('conta_exclusao_pedir'); b.disabled = false;
  if (r && r.sair) { location.reload(); return; }
  rapida((r && r.mensagem) || 'Não consegui agora. Tente de novo.', { ms: 7000 });
}

// ---------------------------------------------------------------- WhatsApp da clínica: o número e "Trocar o número" (o raro)
// rxsync-sistema DEC-352: o reconectar do dia a dia mora em Hoje (o bloco "WhatsApp da clínica"); aqui ficam o número e,
// só para o dono, "Trocar o número", que abre o código no mesmo bloco de Hoje para o WhatsApp do número novo ler.
tela('conta/whatsapp', {
  montar: () => [cabTela('WhatsApp da clínica', { voltar: VOLTA_CONTA, sub: 'É o número em que a assistente atende os pacientes.' }),
    el('div', { class: 'cartao bloco' }, el('dl', { class: 'dados' }, el('dt', { text: 'Número' }), el('dd', { class: 'num', id: 'zapNumero', text: foneBonito(RO.numero_whatsapp) || 'Ainda não conectado' }))),
    // rxsync-sistema DEC-317 e DEC-334: parada, a parada em palavra (sem botão: a pausa é da Central).
    el('div', { class: 'cartao pad bloco', id: 'zapPausa', hidden: true }),
    ehDono() ? el('div', { class: 'molde-f' }, el('button', { class: 'btn sec plena', type: 'button', id: 'btnTrocarNumero', onclick: () => zapIniciar() }, icone('qr', 'p'), 'Trocar o número'),
      el('p', { class: 'dica', text: 'Para a assistente atender em outro número: o código abre em Hoje, e quem lê é o WhatsApp do número novo. Para só reconectar o mesmo número, use "Reconectar" em Hoje.' }))
      : el('p', { class: 'dica', text: 'Trocar o número é com o dono da conta. Para reconectar o mesmo número, use "Reconectar" em Hoje.' })],
  entrar: () => zapPausaRender()
});
// rxsync-sistema DEC-352: o bloco "WhatsApp da clínica" de Hoje, sempre (uma linha quando conectado; o bloco com a ação
// quando caiu, reconectando, voltou ou nunca conectou). O mesmo elemento fica entre as voltas do Hoje: o código e a espera
// não se perdem quando outra parte de Hoje carrega.
const zapMascara = n => { const b = foneBonito(n); if (!b) return ''; return b.replace(/(\d)(\d+)(-\d{4})$/, (m, p, meio, fim) => p + '•'.repeat(meio.length) + fim); };
function zapFase() {
  if (ZAPH.fase) return ZAPH.fase;
  if (semWhats()) return 'nunca';
  return desconectada() ? 'caiu' : 'conectado';
}
let ZAP_EL = null, ZAP_CHAVE = '';
function zapBloco() { if (!ZAP_EL) ZAP_EL = el('div', { class: 'bloco', id: 'hojeZap' }); zapBlocoRender(); return ZAP_EL; }
function zapBlocoRender() {
  if (!ZAP_EL) return;
  const fase = zapFase(), dono = ehDono(), chave = fase + '|' + dono + '|' + (fase === 'conectado' ? estadoAssistente().t1 : '') + '|' + (ZAPH.msg || '');
  if (chave === ZAP_CHAVE && ZAP_EL.childNodes.length) return;   // nada mudou: o código e a espera continuam
  ZAP_CHAVE = chave;
  const h = el('h2', { text: 'WhatsApp da clínica' }), num = RO.numero_whatsapp;
  // O que houve na última tentativa (DEC-352), no próprio bloco, até a próxima.
  const ultima = fase !== 'reconectando' && ZAPH.msg ? el('p', { class: 'mudo pilha', id: 'zapQrMsg', role: 'status', 'aria-live': 'polite', text: ZAPH.msg }) : null;
  if (fase === 'reconectando') {
    trocar(ZAP_EL, h, el('div', { class: 'cartao pad' },
      el('p', { class: 'tit-bloco' }, el('span', { class: 'ponto alerta' }), 'Reconectando ', el('span', { class: 'etq atencao', text: 'Esperando o código' })),
      el('ol', { class: 'zap-passos' }, el('li', { text: 'No celular da clínica, abra o WhatsApp.' }),
        el('li', { text: 'Toque em "Mais opções" ou "Configurações", depois em "Aparelhos conectados" e em "Conectar um aparelho".' }),
        el('li', { text: 'Aponte a câmera para o código.' })),
      el('div', { id: 'zapQrBox' }, el('img', { class: 'qr', id: 'zapQrImg', alt: 'Código para conectar o WhatsApp', hidden: true }),
        el('p', { class: 'codigo-numeros num', id: 'zapNumeros', hidden: true }), el('p', { class: 'mudo', id: 'zapQrMsg', role: 'status', 'aria-live': 'polite', text: 'Esperando o WhatsApp ler o código…' })),
      el('div', { class: 'zap-acoes' },
        btn('Estou no celular da clínica', () => { ZAP_MODO = 'numeros'; zapParar(); reconectar(); }, 'sec', null, { id: 'zapTrocarNum', hidden: ZAP_MODO === 'numeros' }),
        btn('Mostrar o código QR', () => { ZAP_MODO = 'qr'; zapParar(); reconectar(); }, 'sec', null, { id: 'zapTrocarQr', hidden: ZAP_MODO !== 'numeros' }),
        btn('Pedir um código novo', () => { zapParar(); reconectar(); }, 'fant', null, { id: 'btnReconectar' }))));
    return;
  }
  if (fase === 'voltou') { trocar(ZAP_EL, h, aviso('ok', el('strong', { text: 'Conectado. ' }), 'A assistente volta a responder sozinha em até 5 minutos. Não precisa tocar em mais nada.')); return; }
  if (fase === 'caiu') {
    trocar(ZAP_EL, h, el('div', { class: 'cartao pad' },
      el('p', { class: 'tit-bloco' }, el('span', { class: 'ponto off' }), 'Desconectado, a assistente parou ', el('span', { class: 'etq perigo', text: 'Desconectado' })),
      el('p', { class: 'mudo', text: ((CONTA || {}).whatsapp_estado === 'precisa_ler' || (CONTA || {}).whatsapp_precisa_ler ? 'O WhatsApp desfez a conexão. ' : '') + 'Os pacientes que escreverem agora ficam sem resposta. Reconecte com o celular da clínica' + (!dono && num ? ', o do número ' + zapMascara(num) : '') + ': ela volta a responder sozinha.' }),
      el('div', { class: 'zap-acoes' }, btn('Reconectar', () => zapIniciar(), 'pri', null, { id: 'btnZapReconectar' })),
      dono ? null : el('p', { class: 'dica', text: 'Trocar o número é com o dono da conta.' }), ultima));
    return;
  }
  if (fase === 'nunca') {
    trocar(ZAP_EL, h, el('div', { class: 'cartao pad' },
      el('p', { class: 'tit-bloco' }, el('span', { class: 'ponto' }), 'Falta conectar o WhatsApp ', el('span', { class: 'etq', text: 'Não conectado' })),
      el('p', { class: 'mudo', text: PRIM_LANCAR ? 'Lance antes as consultas já marcadas, em Agenda › Nova consulta: a assistente oferece só os horários livres no painel. Quando terminar, conecte o WhatsApp e ela começa a responder os pacientes.'
        : 'A assistente começa a responder os pacientes assim que o WhatsApp da clínica conectar. Enquanto isso, dá para conversar com ela no teste.' }),
      el('div', { class: 'zap-acoes' }, dono ? btn('Conectar o WhatsApp', () => zapIniciar(), 'pri', null, { id: 'btnZapConectar' }) : null,
        btn('Testar a assistente', () => testar(), 'sec')),
      dono ? null : el('p', { class: 'dica', text: 'Conectar o WhatsApp é com o dono da conta.' }), ultima));
    return;
  }
  const e = estadoAssistente();
  trocar(ZAP_EL, h, el('div', { class: 'lista' }, el('button', { class: 'linha', type: 'button', 'data-ir': 'conta/whatsapp', id: 'hojeZapLinha' },
    el('span', { class: 'ponto ' + (pausada() ? 'off' : 'on') }),
    el('span', { class: 'tx' }, el('span', { class: 't1', text: pausada() ? 'Conectado; a assistente está pausada' : 'Conectado, a assistente está respondendo' }), el('span', { class: 't2', text: zapMascara(num) || e.t2 })),
    el('span', { class: 'seta' }, icone('seta')))), ultima);
}
// "Reconectar" (Hoje, a faixa ou o estado do alto) e "Trocar o número" (Conta): o código abre no bloco de Hoje (1 toque).
// rxsync-sistema DEC-395: lançando as consultas já marcadas antes de ir ao ar (o painel aberto pelo passo Agenda do primeiro
// acesso); conectar volta ao primeiro acesso, que pergunta de novo pelas consultas antes do número.
let PRIM_LANCAR = false;
function primeiroVoltar() { location.href = location.pathname; }
function zapIniciar() {
  if (PRIM_LANCAR) { primeiroVoltar(); return; }
  if (!hojeAberta()) { ZAP_COMECAR = true; ir('hoje'); return; }
  // Já reconectando (o código pedido ou na tela): não pede outro (o 23 desfaria a sessão de novo; DEC-251).
  if (ZAPH.fase === 'reconectando' && $('zapQrBox')) return;
  ZAPH.fase = 'reconectando'; ZAPH.msg = ''; ZAP_CHAVE = ''; zapBlocoRender(); estadoMostrar();
  if (!zapEspera) reconectar();
}
// Conectou: "Voltando" até a vigia religar a assistente (de 5 em 5 minutos); relê o estado na hora e a cada minuto, por
// até 7 minutos. Com uma pausa de propósito (a Central, o pedido), nunca "volta sozinha": diz que a volta é com a RXSync.
function zapVoltou(r) {
  ZAPH.fase = r && r.no_ar === false ? '' : 'voltou'; ZAPH.msg = ''; ZAP_CHAVE = '';
  if (CONTA) { CONTA.whatsapp_desconectado = false; CONTA.whatsapp_precisa_ler = false; if (!(r && r.no_ar === false)) CONTA.whatsapp_estado = 'conectado'; }
  estadoMostrar();
  if (ZAPH.fase !== 'voltou') return;
  let n = 0;
  const fim = () => { ZAPH.fase = ''; ZAP_CHAVE = ''; estadoMostrar(); };
  const conferir = () => c29('assistente_estado').then(x => {
    if (x && x.ok) PAUSA = x;
    if (pausada()) { fim(); rapida(zapConectadoTexto(), { ms: 9000 }); return; }
    if ((x && x.ok && x.ativo !== false) || ++n >= 7) { fim(); return; }
    setTimeout(conferir, 60000);
  }).catch(() => { if (++n < 7) setTimeout(conferir, 60000); else fim(); });
  conferir();
}
// rxsync-sistema DEC-317: o mesmo cartão da pausa de Hoje, aqui, onde a clínica vem quando "a assistente parou de responder".
function zapPausaRender() {
  const box = $('zapPausa'); if (!box) return;
  box.hidden = !pausada() && !desconectada();
  if (box.hidden) { trocar(box); return; }
  const e = estadoAssistente();
  trocar(box, el('p', { class: 'tit-bloco' }, el('span', { class: 'ponto ' + e.ponto }), e.t1), el('p', { class: 'mudo', text: e.t2 }));
}
let zapEspera = null;
// rxsync-sistema DEC-251: no celular da clínica (tela estreita), o código de números, porque o WhatsApp do próprio celular
// não lê o QR da tela dele; "Mostrar o código QR" troca para o QR (para ler de outro aparelho). Vale só para o número do
// cadastro.
let ZAP_MODO = null;
const zapNoCelular = () => !!(window.matchMedia && matchMedia('(max-width: 600px), (pointer: coarse) and (max-height: 500px)').matches);
// O código de 8 letras e números como o WhatsApp mostra (ABCD-1234); também no primeiro acesso (painel/primeiro.js).
const zapCodigoBonito = v => { const c = String(v || '').replace(/[^0-9A-Za-z]/g, '').toUpperCase(); return c.length === 8 ? c.slice(0, 4) + '-' + c.slice(4) : c; };
const zapPedir = acao => c23(acao, ZAP_MODO === 'numeros' ? { numeros: true } : null);
// O que a página diz quando o código não vem (rxsync-sistema DEC-243): nunca só "tente de novo"; diz o que fazer.
const ZAP_ENQUANTO = ' Enquanto isso, as mensagens dos pacientes continuam chegando no WhatsApp da clínica: responda por lá.';
function zapParar() { clearInterval(zapEspera); zapEspera = null; const b = $('btnReconectar'); if (b) b.disabled = false; }
// O texto do "WhatsApp conectado" (rxsync-sistema DEC-317): com a pausa da Central, nunca "volta a responder"; a volta é
// falando com a RXSync.
function zapConectadoTexto() {
  // rxsync-sistema DEC-331: conectou, responde (a vigia religa em até 5 minutos); a pausa de propósito diz o que já dizia.
  if (!pausada()) return 'Conectado, a assistente está respondendo.';
  return 'WhatsApp conectado. ' + pausaTexto();
}
function zapQr(r) {
  const img = $('zapQrImg'), msg = $('zapQrMsg'), nums = $('zapNumeros'), trocar = $('zapTrocarQr');
  if (!img || !msg) { zapParar(); return; }   // a clínica saiu da tela: a espera para
  // rxsync-sistema DEC-352: conectou, volta sozinha (o bloco de Hoje diz "Conectado" e o alto, "Voltando"); sem botão.
  if (r && r.ok && r.status === 'conectado') { zapParar(); zapVoltou(r);
    if (r.no_ar === false) rapida('WhatsApp conectado. A assistente ainda não está no ar: a RXSync termina de ligá-la em alguns minutos e avisa pelo e-mail da clínica.', { ms: 9000 });
    return; }
  if (r && r.ok && r.codigo_numeros && nums) {
    nums.textContent = zapCodigoBonito(r.codigo_numeros); nums.hidden = false; img.hidden = true; if (trocar) trocar.hidden = false; if ($('zapTrocarNum')) $('zapTrocarNum').hidden = true;
    msg.textContent = 'No WhatsApp da clínica, toque em Aparelhos conectados, depois em Conectar um aparelho e em Conectar com número de telefone, e digite este código.' + (r.final_numero ? ' Vale para o número terminado em ' + r.final_numero + '.' : '') + ' O código muda a cada poucos segundos: se o WhatsApp recusar, volte aqui e digite o novo.';
    return;
  }
  // No modo de números, um QR sem o código de números (o guardado de antes) não serve no próprio celular: continua esperando.
  if (r && r.ok && r.qr && ZAP_MODO === 'numeros' && !r.sem_numero) { if (trocar) trocar.hidden = false; msg.textContent = 'Gerando o código… pode levar até 1 minuto.'; return; }
  if (r && r.ok && r.qr) { img.src = r.qr.indexOf('data:image') === 0 ? r.qr : 'data:image/png;base64,' + r.qr; img.hidden = false; if (nums) nums.hidden = true; if (trocar) trocar.hidden = true; if ($('zapTrocarNum')) $('zapTrocarNum').hidden = false;
    msg.textContent = r.sem_numero ? 'O número da clínica não está no cadastro, então o código de números não sai. Abra este painel em outro aparelho e aponte a câmera do WhatsApp da clínica para o código.' : 'Aponte a câmera do WhatsApp da clínica para o código.'; return; }
  // O servidor ainda não tem o código (a Evolution leva alguns segundos para gerar): a página continua esperando.
  if (r && r.ok && r.status === 'gerando') { msg.textContent = img.hidden ? 'Gerando o código… pode levar até 1 minuto.' : 'Gerando um código novo…'; return; }
  // rxsync-sistema DEC-352: a equipe leu o código com outro número (o servidor desconectou): o WhatsApp fica desconectado.
  if (r && r.numero_trocado && CONTA) CONTA.whatsapp_estado = 'desconectado';
  zapParou((r && r.mensagem) || 'O código não veio. Escreva para contato@rxsync.com.br e a RXSync resolve com você.' + ZAP_ENQUANTO);
}
// rxsync-sistema DEC-352: a espera acabou sem conectar (o outro número, o código vencido, o código que não veio, um erro):
// sai de "Reconectando" e o bloco volta ao estado de antes, com o que houve escrito nele.
function zapParou(msg) { zapParar(); ZAPH.fase = ''; ZAPH.msg = msg; ZAP_CHAVE = ''; estadoMostrar(); }
// Uns 45 segundos sem nenhum código: a página para, avisa a RXSync (o 23 manda o alerta ao Jean) e diz à clínica o que fazer.
function zapSemCodigo() {
  zapParar();
  const img = $('zapQrImg'), msg = $('zapQrMsg');
  if (img) img.hidden = true;
  if ($('zapNumeros')) $('zapNumeros').hidden = true;
  if ($('zapTrocarQr')) $('zapTrocarQr').hidden = true;
  if (msg) msg.textContent = 'O código não veio. Avisando a RXSync…';
  const fim = avisado => zapParou((avisado ? 'O código não veio. A RXSync já recebeu um aviso e fala com você pelo e-mail da clínica.'
    : 'O código não veio. Escreva para contato@rxsync.com.br e a RXSync resolve com você.') + ZAP_ENQUANTO + ' Se quiser, tente de novo daqui a alguns minutos.');
  c23('qr_nao_veio').then(r => fim(!!(r && r.ok && r.avisado))).catch(() => fim(false));
}
// O código aparece aqui mesmo; a página confere a situação a cada 4 segundos, por até 3 minutos.
let zapVez = 0;
function reconectar() {
  const vez = ++zapVez;
  let voltas = 0, viuCodigo = false, perguntando = false; const b = $('btnReconectar');
  if (!ZAP_MODO) ZAP_MODO = zapNoCelular() ? 'numeros' : 'qr';
  if (!$('zapQrBox')) return;
  if (b) b.disabled = true; $('zapQrBox').hidden = false; $('zapQrImg').hidden = true; $('zapNumeros').hidden = true; $('zapTrocarQr').hidden = true; $('zapQrMsg').textContent = 'Gerando o código…';
  const tratar = r => {
    if (vez !== zapVez) return;   // uma resposta de antes de "Mostrar o código QR"
    if (!zapEspera && voltas) return;   // a espera já terminou (conectou, expirou ou o código não veio)
    if (r && r.ok && (r.codigo_numeros || (r.qr && (ZAP_MODO !== 'numeros' || r.sem_numero)))) viuCodigo = true;
    zapQr(r);
  };
  zapPedir('qr').then(r => {
    tratar(r); if (vez !== zapVez) return;   // um pedido mais novo já tomou o lugar deste
    if (!(r && r.ok && (r.qr || r.codigo_numeros || r.status === 'gerando'))) return;
    clearInterval(zapEspera);
    zapEspera = setInterval(() => {
      ++voltas;
      if (!viuCodigo && voltas > 11) { zapSemCodigo(); return; }
      if (!$('zapQrMsg')) { zapParar(); return; }   // a clínica saiu da tela
      if (voltas > 45) { zapParou('O código venceu sem ser lido. Toque de novo para gerar outro.'); return; }
      if (perguntando) return;   // uma pergunta de cada vez (o servidor pode levar até 20 segundos)
      perguntando = true;
      zapPedir('status').then(tratar).catch(() => {}).finally(() => { perguntando = false; });
    }, 4000);
  }).catch(() => zapQr({ ok: false, mensagem: 'Este aparelho está sem internet agora. Confira a conexão e toque em “Pedir um código novo”.' }));
}

// ---------------------------------------------------------------- Contato, Assistente de gestão, Dados do contrato (molde E)
tela('conta/contato', { montar: () => [cabTela('Contato e responsável técnico', { voltar: VOLTA_CONTA, sub: 'Quem responde pela clínica na RXSync e pelo conteúdo da assistente. Mudar o e-mail atualiza o cliente no Asaas.' }),
  blocoCampos(CAMPOS_DA('contato'), { oQue: 'o e-mail, os telefones e o responsável técnico' })] });
// Como chamar o assistente no WhatsApp (rxsync-sistema DEC-498): ele só responde quando a mensagem começa com o nome da
// "Primeira mensagem" (a MESMA regra do servidor, o nó "Montar" do workflow 10; nunca um nome adivinhado) ou com "assistente".
const NOME_NAO = /^(cl[ií]nica|consult[oó]rio|recep[cç][aã]o|recepcionista|secret[aá]ria|secret[aá]rio|assistente|atendente|equipe|atendimento|instituto|centro|espa[cç]o|n[uú]cleo|hospital|est[uú]dio|studio|grupo|laborat[oó]rio|ambulat[oó]rio|unidade|virtual|doutora|doutor|dra|dr|sra|sr|senhora|senhor|enfermeira|enfermeiro|dentista|nutricionista|psic[oó]loga|psic[oó]logo|fisioterapeuta|m[eé]dica|m[eé]dico)$/i;
const NOME_DIZ = /(?:^|[^\p{L}])(?:[Aa]qui [eé]|[Qq]uem fala [eé]|[Ee]u sou|[Ss]ou|[Mm]e chamo|[Mm]eu nome [eé])\s+(?:(a|o)\s+)?(\p{Lu}\p{Ll}{1,20})(?=\s*[,.!]|\s+assistente(?![\p{L}]))/u;
function nomeAssistente() {
  const m = String(VAL.saudacao || '').match(NOME_DIZ), n = m ? m[2] : '';
  return n && !NOME_NAO.test(n) && !semAcento(String(VAL.nome_exibicao || '').trim().slice(0, 80)).split(/[^a-z0-9]+/).includes(semAcento(n)) ? n : '';
}
function comoChamar() {
  const n = nomeAssistente(), ex = n || 'Assistente';
  return el('div', { class: 'como-chamar', id: 'comoChamar' }, el('strong', { text: 'Como chamar pelo WhatsApp' }),
    el('p', { text: 'Pelo WhatsApp da clínica, ele só responde à mensagem que começa com ' + (n ? '“' + n + '” ou “assistente”' : '“assistente”') + ', por texto ou áudio. Exemplo: “' + ex + ', como está a agenda de amanhã?”' }),
    el('p', { text: 'Se ele perguntar algo, responda logo em seguida, em até 10 minutos, sem repetir o nome. Para encerrar, escreva “pare”.' }),
    el('p', { text: 'O resto ele ignora: esses números podem conversar com a clínica sem receber resposta dele e sem gastar as perguntas do dia. O áudio é transcrito para saber se ele foi chamado.' }),
    el('p', { class: 'dica', text: n ? 'O nome é o da “Primeira mensagem” da clínica.' : 'Para chamar por um nome, escreva na “Primeira mensagem” algo como “Aqui é a Rúbia, assistente virtual da clínica”.' }),
    el('button', { class: 'link', type: 'button', 'data-ir': 'assistente/conversa', text: 'Assistente › Jeito de conversar' }));
}
function comoChamarPor() {
  const c = $('fld_dono_whatsapp'), velho = $('comoChamar'); if (velho) velho.remove();
  if (c && !sem('assistente_dono')) c.append(comoChamar());
}
AO_SALVAR.push(k => { if (k === 'saudacao' || k === 'nome_exibicao') comoChamarPor(); });
tela('conta/gestao', {
  montar: () => [cabTela('Assistente de gestão', { voltar: VOLTA_CONTA, sub: 'Converse com ele pelo balão, no canto de baixo: pergunte sobre a agenda e os resultados. Se você permitir, ele também marca, remarca, bloqueia horários ("dia 20 não vou atender"), muda a grade ("quarta não atendo mais de manhã"), atualiza o que a assistente diz aos pacientes ("a consulta agora custa R$\u00a0380")' + (sem('assistente_dono') ? '.' : ' e avisa os pacientes do dia ("vou atrasar 30 minutos").') }),
    blocoCampos(CAMPOS_DA('gestao'), { oQue: 'o assistente de gestão e os números autorizados', beneficio: 'Pergunte e peça mudanças também pelo seu WhatsApp, sem abrir o painel, e receba o resumo do dia.' }),
    el('p', { class: 'legenda pilha', text: 'Até ' + (Number(REC && REC.assistente_limite_dia) || 20) + ' perguntas por dia. Elas não contam na franquia de mensagens.' })],
  entrar: () => { dependenciasAplicar(); comoChamarPor(); }
});
const READONLY = [['razao_social', 'Razão social'], ['cnpj', 'CNPJ'], ['representante_nome', 'Representante'], ['representante_cpf', 'CPF do representante'], ['endereco_faturamento', 'Endereço de faturamento'], ['plano', 'Plano'], ['valor_mensal', 'Valor'], ['numero_whatsapp', 'WhatsApp que a assistente atende']];
// O que mudou no painel (entrega 3, a troca): onde ficou cada coisa do painel de antes. Nada muda no servidor.
// caminhos-antigos: começo (a primeira coluna são os nomes de antes; a segunda, conferida, fica na tela abaixo)
const MUDOU = [['Agenda › Horários', 'Agenda › Ajustes da agenda', 'agenda/horarios'],
  ['Agenda › Integração', 'Agenda › Ajustes da agenda › Integração e planilhas', 'agenda/horarios'],
  ['Agenda › Horários (a página longa)', 'Agenda › Ajustes da agenda: uma página por assunto (horários de atendimento, regras, médicos, perguntas, feriados, receber dos pacientes)', 'agenda/horarios'],
  ['Funções da assistente', 'Assistente › O que ela faz', 'assistente/funcoes'],
  ['Agenda por médico', 'Agenda › Ajustes da agenda › Médicos e tipos, no alto', 'agenda/horarios/medicos'],
  ['"Bloquear feriados" e "Não atender em feriados"', 'Um controle só, em Agenda › Ajustes da agenda › Feriados', 'agenda/horarios/feriados'],
  ['Lembretes (a chave e os horários)', 'Um controle só, em Assistente › Mensagens automáticas', 'assistente/automaticas'],
  ['Agrupar pacientes', 'Agenda › Ajustes da agenda › Regras da agenda', 'agenda/horarios/regras'],
  ['Pacientes › importar e duplicados', 'Pacientes › Organizar', 'pacientes/organizar'],
  ['Resultados', 'Hoje › Ver resultados', 'resultados'],
  ['Assinatura', 'Conta › Plano e pagamento', 'conta/assinatura'],
  ['Agenda › Espera ("Fila de espera")', 'Agenda › Lista de espera', 'agenda/espera'],
  ['Escrever "BLOQUEIO" no serviço de uma consulta', 'Agenda › ⋯ Mais › Bloquear horário', 'agenda'],
  ['Conta › WhatsApp', 'Conta › Assinatura e WhatsApp › WhatsApp da clínica', 'conta/whatsapp'],
  ['Conta › Equipe e Acessos recentes', 'Conta › Pessoas', 'conta/equipe'],
  ['Conta › Baixar meus dados', 'Conta › Dados e contrato › Baixar meus dados', 'conta/dados']];
// caminhos-antigos: fim
tela('conta/mudou', { montar: () => [cabTela('O que mudou no painel', { voltar: VOLTA_CONTA, sub: 'O painel ganhou um visual novo e cada assunto ganhou a sua página. Nada mudou no que a assistente faz, nos dados nem nas senhas.' }),
  el('div', { class: 'bloco' }, el('h2', { text: 'Para andar no painel' }), el('div', { class: 'cartao pad' }, el('ul', { class: 'lista-texto' },
    el('li', { text: 'No celular, as abas de baixo são Hoje, Agenda, Pacientes e Assistente; a Conta fica no ícone de pessoa, no alto. No iPad e no computador, o menu fica na lateral.' }),
    el('li', { text: 'O estado da assistente fica sempre no alto ("Conectado"). Tocar nele mostra o que está acontecendo e o botão de testar.' }),
    el('li', { text: 'A lupa, no alto, acha qualquer tela pelo nome novo ou pelo antigo, e também pacientes e consultas.' }),
    el('li', { text: 'O assistente de gestão abre pelo balão, no canto de baixo.' })))),
  el('div', { class: 'bloco' }, el('h2', { text: 'Onde ficou cada coisa' }), el('div', { class: 'lista', id: 'mudouLista' }, MUDOU.map(([antes, agora, rota]) => linhaLink(agora, 'Antes: ' + antes, rota))))] });
tela('conta/contrato', { montar: () => [cabTela('Dados do contrato', { voltar: VOLTA_CONTA, sub: 'Para mudar algum desses dados, fale com a RXSync.' }),
  el('div', { class: 'cartao', id: 'somenteLeitura' }, el('dl', { class: 'dados' }, READONLY.map(([k, r]) => [el('dt', { text: r }), el('dd', { text: (k === 'numero_whatsapp' ? foneBonito(RO[k]) : RO[k]) || '—' })])))] });

// ---------------------------------------------------------------- Equipe (B, só o dono): até 3 pessoas, cada uma com o próprio e-mail (DEC-115)
tela('conta/equipe', {
  montar: () => [cabTela('Equipe', { voltar: VOLTA_CONTA, sub: 'Convide até 3 pessoas da clínica. Cada uma entra com o próprio e-mail e a própria senha, e cuida da agenda, dos pacientes e das configurações da assistente. Plano e pagamento, equipe, exclusão da conta, os dados de contato e o assistente de gestão ficam só com você.' }),
    el('div', { id: 'equipeLista', class: 'bloco' }), el('div', { class: 'cartao pad form' }, el('div', { class: 'campo' }, el('label', { for: 'equipeEmail', text: 'E-mail da pessoa' }),
      el('input', { class: 'entrada', id: 'equipeEmail', type: 'text', inputmode: 'email', autocomplete: 'off', autocapitalize: 'off', maxlength: '160', placeholder: 'recepcao@suaclinica.com.br' }),
      el('p', { class: 'dica', text: 'Ela recebe um convite por e-mail e cria a senha em "Criar senha", com esse e-mail. O convite vale 7 dias. Um e-mail só entra no painel de uma clínica.' })),
      el('button', { class: 'btn pri plena', type: 'button', id: 'btnEquipeConvidar', text: 'Convidar', onclick: equipeConvidar }))],
  entrar: () => equipeCarregar()
});
function equipeCarregar() {
  const box = $('equipeLista'); trocar(box, el('div', { class: 'cartao' }, esqueleto()));
  c29('equipe_listar').then(r => {
    if (r && r.sair) { location.reload(); return; }
    if (!r || !r.ok) { trocar(box, aviso('perigo', (r && r.mensagem) || 'Não consegui carregar a equipe agora.')); return; }
    const SIT = { ativa: '', convite: 'Convite enviado', convite_vencido: 'Convite vencido' };
    trocar(box, el('div', { class: 'lista' }, (r.pessoas || []).map(p => el('div', { class: 'linha' }, el('span', { class: 'av', text: String(p.email || '?').charAt(0).toUpperCase() }),
      el('span', { class: 'tx' }, el('span', { class: 't1 quebra', text: p.email }), el('span', { class: 't2', text: p.papel === 'dono' ? 'Dono da conta' : SIT[p.situacao] ? SIT[p.situacao] + (p.situacao === 'convite' && p.convite_ate ? ', vale até ' + p.convite_ate : '') : 'Equipe' + (p.ultimo_acesso ? ' · último acesso ' + p.ultimo_acesso : '') })),
      p.papel !== 'dono' ? btn('Remover', async ev => {
        const b = ev.currentTarget;
        if (!(await confirmar({ titulo: 'Remover da equipe?', texto: p.email + ' deixa de entrar no painel. Se estiver no painel agora, sai no próximo toque.', botao: 'Remover', perigo: true }))) return;
        b.disabled = true; c29('equipe_remover', { pessoa: String(p.id) }).then(x => { rapida((x && x.mensagem) || 'Pronto.'); equipeCarregar(); });
      }, 'perigo-sec') : null))));
  });
}
function equipeConvidar() {
  const i = $('equipeEmail'), e = i.value.trim().toLowerCase(), b = $('btnEquipeConvidar');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) { rapida('Digite um e-mail válido.'); i.focus(); return; }
  b.disabled = true;
  c29('equipe_convidar', { email: e }).then(r => { b.disabled = false; rapida((r && r.mensagem) || 'Não consegui convidar agora.', { ms: 6000 }); if (r && r.ok) { i.value = ''; equipeCarregar(); } });
}
// ---------------------------------------------------------------- Acessos recentes (B, só o dono, sem o IP; DEC-136)
tela('conta/acessos', {
  montar: () => [cabTela('Acessos recentes', { voltar: VOLTA_CONTA, sub: 'As 100 entradas e ações mais recentes no painel: quando, o quê, quem (o dono ou uma pessoa da equipe) e o aparelho. Ficam guardadas por 12 meses. Se aparecer algo que ninguém da clínica fez, troque a senha em "Esqueci a senha" e responda um e-mail nosso.' }), el('div', { id: 'acessosLista' })],
  entrar: () => {
    const box = $('acessosLista'); trocar(box, el('div', { class: 'cartao' }, esqueleto()));
    c29('acessos_recentes').then(r => {
      if (r && r.sair) { location.reload(); return; }
      if (!r || !r.ok) { trocar(box, aviso('perigo', (r && r.mensagem) || 'Não consegui carregar os acessos agora.')); return; }
      const l = r.acessos || [], q = t => { const d = new Date(t); return isNaN(d) ? String(t || '') : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
      trocar(box, l.length ? el('div', { class: 'lista' }, l.map(a => el('div', { class: 'linha' }, el('span', { class: 'tx' }, el('span', { class: 't1', text: a.o_que || a.evento || '' }), el('span', { class: 't2', text: [q(a.quando), a.quem, a.aparelho].filter(Boolean).join(' · ') })))))
        : el('div', { class: 'cartao' }, vazio(null, 'Nenhum acesso registrado ainda.')));
    });
  }
});
// ---------------------------------------------------------------- Baixar meus dados: CSV montado no aparelho, em páginas de 2.000 linhas
const DADOS_COLUNAS = {
  agenda: [['codigo', 'Código'], ['inicio', 'Início'], ['fim', 'Fim'], ['situacao', 'Situação'], ['paciente', 'Paciente'], ['telefone', 'Telefone'], ['codigo_paciente', 'Código do paciente'], ['servico', 'Serviço'], ['medico', 'Médico'], ['observacoes', 'Observações'],
    ['presenca_confirmada', 'Presença confirmada'], ['paga_em', 'Paga em'], ['marcada_por', 'Marcada por'], ['criada_em', 'Criada em'], ['nota_pesquisa', 'Nota da pesquisa']],
  pacientes: [['codigo', 'Código'], ['nome', 'Nome'], ['telefone', 'Telefone'], ['email', 'E-mail'], ['nascimento', 'Nascimento'], ['observacao', 'Observação'], ['origem', 'Origem'], ['criado_em', 'Cadastrado em'], ['ultima_consulta', 'Última consulta'], ['nao_contatar_desde', 'Não contatar desde']]
};
function csvCelula(v) {
  let t = v === null || v === undefined ? '' : (v === true ? 'sim' : (v === false ? 'não' : String(v)));
  if (/^[=+\-@\t\r]/.test(t)) t = "'" + t;   // a planilha não executa fórmula vinda de um campo
  return /[",;\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
}
async function dadosBaixar(parte, b, msg) {
  let linhas = [], pagina = 0;
  b.disabled = true; msg.textContent = 'Preparando a planilha…';
  try {
    for (;;) {
      const r = await c29('dados_exportar', { parte, pagina });
      if (r && r.sair) { location.reload(); return; }
      if (!r || !r.ok) throw new Error((r && r.mensagem) || 'Não consegui baixar agora.');
      linhas = linhas.concat(r.linhas || []); msg.textContent = 'Preparando a planilha… ' + pl(linhas.length, 'linha', 'linhas');
      if (!r.tem_mais) break; pagina++;
    }
    const cols = DADOS_COLUNAS[parte];
    baixarArquivo('﻿' + cols.map(c => csvCelula(c[1])).join(',') + '\r\n' + linhas.map(l => cols.map(c => csvCelula(l[c[0]])).join(',')).join('\r\n'), 'text/csv;charset=utf-8', 'rxsync-' + parte + '-' + new Date().toISOString().slice(0, 10) + '.csv');
    msg.textContent = 'Pronto: ' + pl(linhas.length, 'linha', 'linhas') + '.';
  } catch (e) { msg.textContent = ''; rapida(e.message, { ms: 6000 }); }
  b.disabled = false;
}
tela('conta/dados', {
  montar: () => [cabTela('Baixar meus dados', { voltar: VOLTA_CONTA, sub: 'Planilhas (CSV) com a agenda e os pacientes da clínica, montadas aqui no aparelho. Abrem no Numbers, no Excel e no Google Planilhas. Nada fica guardado no navegador.' }),
    el('div', { class: 'pilha molde-f' }, el('button', { class: 'btn sec plena', type: 'button', id: 'btnBaixarAgenda', text: 'Agenda (todas as consultas)', onclick: e => dadosBaixar('agenda', e.currentTarget, $('dadosMsg')) }),
      el('button', { class: 'btn sec plena', type: 'button', id: 'btnBaixarPacientes', text: 'Pacientes', onclick: e => dadosBaixar('pacientes', e.currentTarget, $('dadosMsg')) }),
      el('p', { class: 'mudo', id: 'dadosMsg', role: 'status', 'aria-live': 'polite' }),
      el('p', { class: 'dica', text: 'O histórico das conversas não entra aqui: ele vai por e-mail, a pedido (responda um e-mail nosso ou escreva para contato@rxsync.com.br). O arquivo chega direto no e-mail do cadastro, até 15 dias depois do encerramento (cláusula 19.2 dos Termos).' }))]
});
// Fim do contrato: o servidor avisa (so_baixar) e o painel mostra só baixar e sair, sem chamar o 24. A equipe só sai.
function fimContratoMostrar(papel) {
  $('carregando').hidden = true; $('app').hidden = true; $('fimContrato').hidden = false;
  const equipe = papel === 'equipe'; $('fimBaixar').hidden = equipe; $('fimEquipe').hidden = !equipe;
}
$('btnFimAgenda').addEventListener('click', () => dadosBaixar('agenda', $('btnFimAgenda'), $('fimMsg')));
$('btnFimPacientes').addEventListener('click', () => dadosBaixar('pacientes', $('btnFimPacientes'), $('fimMsg')));
$('btnFimSair').addEventListener('click', () => sairPainel($('btnFimSair')));
