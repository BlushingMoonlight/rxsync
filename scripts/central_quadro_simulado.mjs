// Central RXSync: o servidor SIMULADO do quadro de Leads e de Clientes (crm_quadro, crm_marca, crm_mover, crm_resolvi e as outras crm_*), no contrato
// do rxsync-sistema (sql/285, DEC-496). Pessoas, clínicas, telefones e valores inventados, no volume de verdade. Guarda o que muda.
// Quem usa: central_quadro.mjs e painel_alcance.mjs. const s = quadroSimulado(); entrar(page, base, chaves, chamadas, s.respostas).
import { cli, ficha, DADOS, CRM } from './central_simulado.mjs';
const hoje = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
export const mais = n => { const d = new Date(hoje() + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const COLUNAS = { leads: ['chegou', 'contatado', 'conversa', 'proposta', 'conta'], clientes: ['teste', 'implantacao', 'ativo', 'atraso'] }, FORA = { leads: 'perdido', clientes: 'saiu' };
const NOMES = ['Odonto Serra Azul', 'Clínica Boa Vereda', 'Fisio Pé de Vento', 'Dermato Pedra Clara', 'Psicologia Rio Manso', 'Pediatria Lua Cheia', 'Odonto Bem-te-vi', 'Clínica Nova Aurora', 'Instituto Trilha Verde', 'Odonto Três Pinheiros',
    'Clínica Vale do Sol', 'Nutri Campo Aberto', 'Clínica Porto Alto', 'Odonto Lago Sereno', 'Fisio Vento Norte', 'Clínica Ipê Amarelo', 'Oftalmo Mirante', 'Psicologia Maré Alta', 'Odonto Pedra Alta', 'Clínica Bom Retiro',
    'Estética Flor de Lis', 'Clínica Água Doce', 'Odonto Vila Rosa', 'Cardio Monte Claro', 'Clínica Alto da Serra', 'Fono Beira-Rio', 'Odonto Sabiá', 'Clínica Jardim Real', 'Fisio Caminho Novo', 'Dermato Areia Fina',
    'Clínica Santa Lavanda', 'Odonto Céu Aberto', 'Psicologia Janela Azul', 'Pediatria Pipa', 'Clínica Terra Boa', 'Orto Passo Firme', 'Odonto Girassol', 'Clínica Ponte Nova', 'Nutri Folha Verde', 'Fisio Maratona',
    'Clínica Horizonte', 'Odonto Cristal', 'Endócrino Equilíbrio', 'Clínica Recanto', 'Psicologia Abrigo', 'Odonto Marfim', 'Clínica Estação', 'Fisio Movimento Livre', 'Dermato Orquídea', 'Clínica Farol',
    'Odonto Manacá', 'Pediatria Cata-vento', 'Clínica Riacho', 'Gineco Primavera', 'Odonto Araucária', 'Clínica Colina', 'Psicologia Clareira', 'Fisio Raiz', 'Clínica Travessia', 'Odonto Luar'];
const GENTE = ['Otto', 'Caio', 'Nina', 'Marta', 'Lúcia', 'Irene', 'Davi', 'Teresa', 'Bento', 'Célia', 'Hugo', 'Rosa', 'Elias', 'Vera', 'Igor', 'Dora', 'Lauro', 'Alba', 'Ciro', 'Noemi'];
const area = n => /Odonto/.test(n) ? 'odontologia' : /Fisio|Trilha/.test(n) ? 'fisioterapia' : /Psico/.test(n) ? 'psicologia' : /Pedi/.test(n) ? 'pediatria' : /Dermato/.test(n) ? 'dermatologia' : /Nutri/.test(n) ? 'nutrição' : 'clínica geral';
export function quadroSimulado({ vazio, poucos } = {}) {
  const s = { marca: 1, itens: [], desfazer: null, reg: 100 }, quando = (d, h = '09:12') => mais(-d) + 'T' + h + ':00-03:00';
  const novo = x => { s.itens.push({ versao: 3, cliente_id: null, cidade: 'Vila Exemplo', origem: 'procurada', plano: 'Essencial', valor: 299, selos: [], precisa_jean: null, esfriando: false, acao: null, acao_em: null, acao_parada_por: null, atividades: [], ...x }); return s.itens.at(-1); };
  NOMES.forEach((clinica, i) => {
    const e = i < 4 ? 'chegou' : i < 32 ? 'contatado' : i < 52 ? 'conversa' : 'proposta', j = i - { chegou: 0, contatado: 4, conversa: 32, proposta: 52 }[e];
    const l = novo({ lead: 'LEAD-' + String(i + 1).padStart(6, '0'), quadro: 'leads', coluna: e, clinica, pessoa: GENTE[i % 20], especialidade: area(clinica), telefone: '4899990' + String(1000 + i) });
    if (e === 'chegou') Object.assign(l, { origem: ['chat', 'demonstracao', 'teste_ao_vivo', 'cadastro'][j], parado_dias: 0, acao: 'abrir', acao_em: hoje(), atividades: [{ em: quando(0), quem: 'pessoa', o_que: ['chat', 'pedido', 'teste_ao_vivo', 'cadastro'][j] }] });
    if (e === 'contatado') { const p = j % 3 !== 0; Object.assign(l, { pessoa: j % 3 === 1 ? null : l.pessoa, parado_dias: [2, 6, 9, 1, 5, 11, 3, 8][j % 8], acao: 'retorno', acao_em: p ? null : mais(1 + j % 5), acao_parada_por: p ? 'prospeccao_pausada' : null, tentativa: 1, tentativas_max: 2 }); }
    if (e === 'conversa') Object.assign(l, { origem: j % 2 ? 'procurada' : 'chat', parado_dias: [0, 1, 2, 0, 3, 1, 4, 0, 2, 6][j % 10], acao: ['responder', 'mandar_link', 'voltar_a_falar', 'retorno'][j % 4], acao_em: mais([0, 1, 13, 2][j % 4]), valor: j % 5 ? 299 : 599 });
    if (e === 'proposta') Object.assign(l, { origem: 'demonstracao', parado_dias: [1, 0, 5, 2, 1, 0, 7, 3][j], acao: j === 3 || j === 5 ? 'ajudar_a_configurar' : 'retorno', acao_em: mais([1, 0, 2, 1, 3, 1, 1, 2][j]), valor: j % 2 ? 299 : 599, ...(j === 3 || j === 5 ? { coluna: 'conta', cliente_id: 'CLI-02' + j } : {}) });
    if (l.valor === 599) l.plano = 'Gestão';
    if (e !== 'chegou') l.atividades = [l.cliente_id ? { em: quando(l.parado_dias), quem: 'sistema', o_que: 'conta' } : null, e === 'proposta' ? { em: quando(l.parado_dias, '09:00'), quem: 'maria', o_que: 'escreveu', assunto: 'link' } : null, e !== 'contatado' ? { em: quando(l.parado_dias, '08:40'), quem: 'pessoa', o_que: 'respondeu' } : null, { em: quando(l.parado_dias + 2, '10:40'), quem: 'maria', o_que: 'escreveu', assunto: 'abertura' }].filter(Boolean);
  });
  for (const [i, k] of [[32, 'pediu_pessoa'], [41, 'desconto_ou_pagamento'], [52, 'quer_fechar']]) Object.assign(s.itens[i], { precisa_jean: k, acao_em: hoje() });
  for (const i of [43, 46, 50]) Object.assign(s.itens[i], { acao: null, acao_em: null });
  for (const i of [38, 48, 54, 58]) Object.assign(s.itens[i], { esfriando: true, parado_dias: Math.max(s.itens[i].parado_dias, 5), acao_em: mais(-1) });
  const cliente = (n, clinica, pessoa, coluna, plano, x) => novo({ lead: 'LEAD-0009' + String(n).padStart(2, '0'), cliente_id: 'CLI-' + String(n).padStart(3, '0'), quadro: 'clientes', coluna, clinica, pessoa, especialidade: area(clinica), telefone: '48999902' + String(n).padStart(3, '0'), origem: 'teste_ao_vivo', plano, valor: plano === 'Gestão' ? 599 : 299, ...x });
  cliente(12, 'Odonto Campo Belo', 'Sílvia', 'teste', 'Essencial', { selos: [{ codigo: 'teste_fim', em: mais(5) }], acao: 'ajudar_a_configurar', acao_em: mais(1), parado_dias: 0, atividades: [{ em: quando(1, '15:10'), quem: 'sistema', o_que: 'no_ar' }, { em: quando(1, '14:52'), quem: 'sistema', o_que: 'conta' }] });
  cliente(11, 'Clínica Morada Nova', 'Renato', 'teste', 'Gestão', { selos: [{ codigo: 'teste_fim', em: mais(1) }], acao: 'voltar_a_falar', acao_em: hoje(), parado_dias: 1, atividades: [{ em: quando(1), quem: 'maria', o_que: 'escreveu', assunto: 'fim_do_teste' }] });
  cliente(9, 'Fisio Bela Vista', 'Joana', 'implantacao', 'Essencial', { selos: [{ codigo: 'falta_conectar' }], acao: 'ajudar_a_configurar', acao_em: mais(1), parado_dias: 2, atividades: [{ em: quando(2), quem: 'sistema', o_que: 'pagou' }] });
  cliente(4, 'Odonto Porto Sul', 'Marcos', 'ativo', 'Gestão', { parado_dias: null, atividades: [{ em: quando(12), quem: 'sistema', o_que: 'pagou' }] });
  const mot = ['sem_resposta', 'sem_resposta', 'nao_quis', 'sem_resposta', 'preco', 'ja_tem_outro', 'sem_resposta', 'nao_e_o_publico', 'nao_quis', 'sem_resposta'], pre = ['Clínica', 'Odonto', 'Fisio', 'Psicologia', 'Dermato'], suf = ['Beija-flor', 'Quatro Ventos', 'do Lago', 'Ametista', 'Vitória-régia', 'Campo Largo'];
  for (let i = 0; i < 30; i++) novo({ lead: 'LEAD-1' + String(i).padStart(5, '0'), quadro: 'leads', coluna: 'perdido', clinica: pre[i % 5] + ' ' + suf[i % 6], pessoa: GENTE[i % 20], motivo_codigo: mot[i % 10], fora_em: mais(-1 - i), telefone: '4899990' + (3100 + i), parado_dias: null });
  [['Clínica Água Clara', 'teste_encerrado'], ['Odonto Raio de Sol', 'teste_encerrado'], ['Fisio Aliança', 'cancelou']].forEach(([clinica, m], i) => cliente(i + 1, clinica, null, 'saiu', 'Essencial', { motivo_codigo: m, fora_em: mais(-16 - i * 9), valor: 0, parado_dias: null }));
  // Os casos de borda: contatado sem próximo passo, Enterprise sem preço, motivo desconhecido e os fatos novos.
  Object.assign(s.itens[4], { acao: null, acao_em: null, acao_parada_por: null }); s.itens[33].valor = null; s.itens[52].precisa_jean = 'motivo_novo';
  s.itens[32].atividades.unshift({ em: quando(0), quem: 'maria', o_que: 'retorno_marcado' }, { em: quando(0), quem: 'pessoa', o_que: 'interesse' });
  cliente(6, 'Clínica Alto da Serra', 'Alba', 'atraso', 'Essencial', { valor: 0, selos: [{ codigo: 'suspensa' }, { codigo: 'sai_em', em: mais(9) }, { codigo: 'pausada' }], parado_dias: null });
  if (poucos) { s.itens = s.itens.filter((l, i) => s.itens.findIndex(x => x.coluna === l.coluna) === i); for (const l of s.itens) l.clinica = 'Clínica Vale do Sol'; }   // um cartão por coluna, para o painel_alcance.mjs
  if (vazio) s.itens = s.itens.filter(l => l.coluna === 'ativo' || l.coluna === 'saiu');

  const ordem = l => l.fora_em ? '' : [l.precisa_jean ? 0 : l.esfriando ? 1 : 2, l.acao_em || '9999', l.lead].join(' '), sem = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const carta = l => { const { atividades, plano, telefone, cidade, origem, tentativa, tentativas_max, ...c } = l; return c; };
  const achar = d => s.itens.find(l => d.lead ? l.lead === d.lead : l.cliente_id === d.cliente_id), mudou = l => { if (l) l.versao++; s.marca++; };
  const quadro = d => {
    const todos = s.itens.filter(l => l.quadro === d.quadro), fora = FORA[d.quadro], abertos = todos.filter(l => l.coluna !== fora), t = sem(d.busca);
    const f = todos.filter(l => (!t || sem([l.clinica, l.pessoa, l.telefone].join(' ')).includes(t)) && (!d.precisa || l.precisa_jean) && (!d.esfriando || l.esfriando) && (!d.motivo || l.motivo_codigo === d.motivo)).sort((a, b) => ordem(a) < ordem(b) ? -1 : 1);
    const motivos = {}; for (const l of todos) if (l.coluna === fora) motivos[l.motivo_codigo] = (motivos[l.motivo_codigo] || 0) + 1;
    return { ok: true, dados: { marca: mais(0) + '-' + s.marca, contagem: { abertos: abertos.length, precisa: abertos.filter(l => l.precisa_jean).length, esfriando: abertos.filter(l => l.esfriando).length, fora: todos.length - abertos.length },
      valor: f.filter(l => l.coluna !== fora).reduce((n, l) => n + (l.valor || 0), 0), valor_hoje: d.quadro === 'clientes' ? 599 : null, ...(d.coluna === fora ? { motivos: Object.entries(motivos).map(([codigo, n]) => ({ codigo, n })).sort((a, b) => b.n - a.n) } : {}),
      colunas: (d.coluna ? [d.coluna] : COLUNAS[d.quadro]).map(codigo => { const g = f.filter(l => l.coluna === codigo), de = d.coluna ? Number(d.desde) || 0 : 0, ate = d.coluna ? de + 20 : Math.max(20, Number((d.ate || {})[codigo]) || 0); return { codigo, total: g.length, valor: g.reduce((n, l) => n + (l.valor || 0), 0), mais: g.length > ate, cartoes: g.slice(de, ate).map(carta) }; }) } };
  };
  // Uma ação do Jean: confere a versão, muda, guarda o "Desfazer".
  const acao = (muda, atividade) => d => { const l = achar(d); if (!l) return { ok: false, mensagem: 'Este lead não existe mais.' }; if (d.versao !== undefined && d.versao !== l.versao) return { ok: false, versao_velha: true, mensagem: 'Este lead mudou enquanto a tela estava aberta. Confira e tente de novo.' };
    const antes = structuredClone(l), e = muda(l, d); if (e) return { ok: false, mensagem: e }; l.atividades.unshift({ em: new Date().toISOString(), quem: 'jean', ...atividade(d) }); mudou(l); s.desfazer = { id: ++s.reg, l, antes }; return { ok: true, registro_id: s.reg, pode_desfazer: true, versao: l.versao, lead: l.lead, coluna: l.coluna }; };
  const linhaCli = l => cli(l.cliente_id, l.clinica, l.plano, l.coluna === 'saiu' ? 'Cancelado' : 'Ativo', { relacao: l.coluna === 'ativo' ? 'cliente' : 'lead', quadro: l.quadro, coluna: l.coluna, saiu: l.coluna === 'saiu' });
  s.respostas = {
    crm_quadro: quadro, crm_marca: () => ({ ok: true, dados: { marca: mais(0) + '-' + s.marca } }),
    crm_lead: d => { const l = achar(d); return !l ? { ok: false, mensagem: 'Este lead não existe mais.' } : { ok: true, dados: { ...l, nome: l.pessoa, email: null, relacao: l.coluna === 'ativo' ? 'cliente' : 'lead', etapa_codigo: l.coluna === 'perdido' ? 'perdido' : 'conversa', junto_de: null, junto: l.lead === 'LEAD-000033' ? [{ lead: 'LEAD-000099', nome: 'Secretária' }] : [], fontes_detalhe: [],
      plano: { plano: l.plano === 'Gestão' ? 'gestao' : 'essencial', nome: l.plano, ciclo: 'mensal', valor: l.valor, combinado: null }, apagar_em: null } }; },
    crm_mover: acao((l, d) => { if (l.coluna === 'conta' || !COLUNAS.leads.slice(0, 4).includes(d.coluna)) return 'A conta, o teste e o pagamento andam sozinhos, pelo que acontece: aqui não dá para mover à mão.'; Object.assign(l, { coluna: d.coluna, parado_dias: 0, esfriando: false }); }, d => ({ o_que: 'moveu', assunto: d.coluna })),
    crm_resolvi: acao(l => { Object.assign(l, { precisa_jean: null, acao: null, acao_em: null }); }, () => ({ o_que: 'resolveu' })),
    crm_acao: acao((l, d) => { Object.assign(l, { acao: d.acao, acao_em: d.em, acao_parada_por: null, esfriando: false }); }, () => ({ o_que: 'acao_mudou' })),
    crm_plano: acao((l, d) => { l.plano = d.plano === 'gestao' ? 'Gestão' : 'Essencial'; l.valor = d.plano === 'gestao' ? 599 : 299; }, () => ({ o_que: 'plano_mudou' })),
    crm_nota: acao(() => {}, d => ({ o_que: 'nota', texto: d.nota })),
    crm_perdido: acao((l, d) => { Object.assign(l, { coluna: 'perdido', motivo_codigo: d.motivo, fora_em: hoje(), precisa_jean: null, esfriando: false }); }, d => ({ o_que: 'perdido', motivo: d.motivo })),
    crm_reabrir: acao(l => { Object.assign(l, { coluna: 'conversa', motivo_codigo: null, fora_em: null, parado_dias: 0 }); }, () => ({ o_que: 'reabriu' })),
    desfazer: d => { const x = s.desfazer; if (!x || x.id !== d.registro_id) return { ok: false, mensagem: 'Não dá mais para desfazer.' }; const v = x.l.versao; for (const k of Object.keys(x.l)) delete x.l[k]; Object.assign(x.l, x.antes, { versao: v }); mudou(x.l); s.desfazer = null; return { ok: true, mensagem: 'Desfeito.' }; },
    clientes: () => ({ ok: true, dados: { clientes: [...s.itens.filter(l => l.cliente_id).map(linhaCli), cli('RX-TESTE-INTERNA', 'Clínica interna', 'Gestao', 'Ativo', { interna: true, relacao: null, quadro: null })] } }),
    cliente: d => { const l = achar(d); return { ok: true, cliente: { ...ficha(), ...(l ? linhaCli(l) : {}) } }; },
    inicio: () => { const n = k => s.itens.filter(l => l.quadro === k && l.precisa_jean).length, b = CRM.inicio(); return { ...b, dados: { ...b.dados, pendencias: { ...b.dados.pendencias, leads_esperam: n('leads') + n('clientes') + 1, leads_precisam: n('leads'), clientes_precisam: n('clientes') } } }; }
  };
  // A Maria passa um cartão (sem o Jean tocar em nada).
  s.maria = (lead, muda) => { const l = s.itens.find(x => x.lead === lead); Object.assign(l, muda); mudou(l); return l; };
  return s;
}
