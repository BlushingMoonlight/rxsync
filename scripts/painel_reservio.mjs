// Painel (painel/, DEC-156): testa pela tela a integração com o Reservio (rxsync-sistema DEC-173, #220), no padrão do
// painel (DEC-248, #223), com o n8n SIMULADO aqui (nada sai para a internet):
//   1. Hoje e a Agenda: "Ajustes da agenda" sem moldura; o que fazer no Reservio em "Precisa de você", que abre a Agenda no
//      filtro "Para fazer no Reservio"; "Já fiz" manda pendencia_resolver só com o número e o "Desfazer" manda
//      pendencia_reabrir;
//   2. a página do Reservio (molde E): cada campo salva ao sair (configurar manda os serviços marcados, com o "quando
//      usar" e o convênio), sem "Salvar"; "Sincronizar agora" no ⋯; a linha de contagem; token recusado: a faixa com
//      "Conectar de novo", a contagem e "Desconectar" (R-08);
//   3. conectar em 2 passos (molde F): a clínica de teste só conecta com a confirmação (R-12); conectar de novo o mesmo
//      negócio mantém os serviços marcados no passo 2 (a resposta do conectar vem sem eles);
//   4. Nova consulta: o serviço do Reservio é obrigatório e os horários livres aparecem sozinhos; sem hora à mão nem
//      "Permitir encaixe"; o horário escolhido vai com o serviço e o profissional; a recusa do Reservio aparece com os
//      horários livres; o aviso "Lançada também no Reservio" aparece;
//   5. consulta que veio do Reservio: Remarcar e Cancelar aparecem (R-04, R-05) e o aviso "Cancele também no Reservio"
//      aparece depois de cancelar;
//   6. a tarefa "conferir" (rxsync-sistema DEC-311): o lembrete que não saiu porque o Reservio não respondeu aparece com o
//      texto próprio, nunca com o nome interno do tipo.
// Uso (precisa do Playwright): node scripts/painel_reservio.mjs   (NAVEGADOR=webkit roda no motor do Safari)
import { abrirNavegador, servirSite, errosDaPagina } from './central_simulado.mjs';
let falhas = 0; const ok = (c, m) => { if (!c) { console.log('✗ ' + m); falhas++; } else console.log('✓ ' + m); return c; };
const N8N = 'https://rxsync-n8nwithpostgres-a30144-187-127-49-110.sslip.io/webhook/';
const SESSAO = 'b'.repeat(64);
const chamadas = []; const E = { token_recusado: false, interna: false, recusar: false, resolvida: false, conectar_ok: false, reabrir_falha: false, conferir: false };
const dia = (n, h, m = 0) => { const d = new Date(Date.now() + n * 86400000); d.setHours(h, m, 0, 0); return d.toISOString(); };
const local = iso => { const d = new Date(iso), p = x => String(x).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:00-03:00`; };
const SERVICOS = [{ id: 's30', nome: 'Consulta online', duracao_min: 30 }, { id: 's40', nome: 'Primeira consulta presencial', duracao_min: 40 }, { id: 's55', nome: 'Consulta Convênio Exemplo', duracao_min: 55 }];
const status = () => ({ ok: true, conectado: !E.interna, plataforma: 'reservio', plataforma_nome: 'Reservio', plataformas: { reservio: 'Reservio' }, business_nome: 'Consultório Teste',
  servicos: SERVICOS, recursos: [{ id: 'r1', nome: 'Dra. Ana Lima' }, { id: 'r2', nome: 'Dr. Bruno Melo' }], recurso_id: '',
  servicos_ia: [{ id: 's30', quando_usar: 'consulta online, particular', convenio: false }], importar_horarios: false, status: E.token_recusado ? 'token_recusado' : 'ok',
  token_recusado: E.token_recusado, pedir_confirmacao_teste: E.interna, ultima_sync: new Date().toISOString(),
  pendencias: E.conferir ? [{ id: 78, tipo: 'conferir', nome: 'Davi Prado', inicio: dia(1, 15), quem: 'sistema', profissional: 'Dra. Ana Lima' }]
    : E.resolvida ? [] : [{ id: 77, tipo: 'cancelar', nome: 'Carla Souza', inicio: dia(2, 9), quem: 'equipe', profissional: 'Dra. Ana Lima' }] });
const CONSULTAS = () => [
  { id: 31, nome_paciente: 'Rita Reservio', telefone_paciente: '41966664444', servico: 'Consulta online', inicio: dia(3, 9), fim: dia(3, 9, 30), status: 'confirmado', criado_por: 'manual', visto: true,
    origem_externa: 'reservio', externo_plataforma: 'reservio', externo_servico_id: 's30' }];
function responder(url, h, b) {
  const caminho = url.slice(N8N.length);
  chamadas.push({ caminho, acao: b.acao, sessao: h['x-rxsync-painel'] || '', dados: b.dados || {} });
  if (caminho === 'autoedicao' && b.acao === 'abrir') return { ok: true, editaveis: { nome_exibicao: 'Clínica Reservio', fuso_horario: 'America/Sao_Paulo', func_reservio: 'SIM' }, papel: 'equipe',
    recursos: Object.fromEntries(['documentos', 'fila', 'pesquisa', 'medicos', 'pacientes'].map(k => [k, k !== 'medicos'])) };
  if (caminho === 'autoedicao' && b.acao === 'agenda_listar') return { ok: true, data: CONSULTAS() };
  if (caminho === 'autoedicao' && b.acao === 'agenda_criar') return { ok: true, data: E.recusar
    ? { ok: false, erro: 'reservio', mensagem: 'O Reservio não tem Primeira consulta presencial livre nesse horário. A consulta não foi criada.', horarios_livres: [{ inicio: local(dia(1, 15)), fim: local(dia(1, 15, 40)), recurso_id: 'r1', profissional: 'Dra. Ana Lima' }] }
    : { ok: true, id: 99, aviso_reservio: 'Lançada também no Reservio: Primeira consulta presencial, com Dr. Bruno Melo.' } };
  if (caminho === 'autoedicao' && b.acao === 'agenda_editar') return { ok: true, data: { ok: true } };
  if (caminho === 'autoedicao' && b.acao === 'agenda_cancelar') return { ok: true, data: { ok: true, aviso_reservio: 'Cancele também no Reservio: Rita Reservio. A integração não consegue cancelar lá.' } };
  if (caminho === 'autoedicao' && b.acao === 'agenda_medicos_listar') return { ok: true, data: { medicos: [] } };
  if (caminho === 'integracao-agenda') {
    if (b.acao === 'horarios') return Object.assign(status(), { horarios_livres: [{ inicio: local(dia(1, 9, 10)), fim: local(dia(1, 9, 50)), recurso_id: 'r2', profissional: 'Dr. Bruno Melo' }] });
    if (b.acao === 'pendencia_resolver') { E.resolvida = true; return Object.assign(status(), { mensagem: 'Pronto. Saiu da lista.' }); }
    if (b.acao === 'pendencia_reabrir') { if (E.reabrir_falha) return Object.assign(status(), { ok: false, mensagem: 'Voltou para a lista.' }); E.resolvida = false; return Object.assign(status(), { mensagem: 'Voltou para a lista.' }); }
    if (b.acao === 'configurar') return Object.assign(status(), { servicos_ia: (b.dados || {}).servicos_ia || [], mensagem: 'Salvo.' });
    // O 12 guarda os serviços do mesmo negócio, mas a resposta do conectar vem com a lista vazia (ou só o serviço único).
    if (b.acao === 'conectar') return E.conectar_ok ? Object.assign(status(), { token_recusado: false, status: 'ok', servicos_ia: [], mensagem: 'Conectado.' }) : Object.assign(status(), { ok: false, conectado: false, mensagem: 'Conectei (teste).' });
    return status();
  }
  return { ok: true, data: [] };
}

const site = await servirSite(); const browser = await abrirNavegador();
const ctx = await browser.newContext({ viewport: { width: 820, height: 1000 }, hasTouch: true });
await ctx.addInitScript(s => { try { sessionStorage.setItem('painel_sessao', s); } catch (e) {} }, SESSAO);
await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => {
  const q = r.request();
  if (!q.url().startsWith(N8N)) return r.abort();
  if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
  let b = {}; try { b = JSON.parse(q.postData() || '{}'); } catch {}
  return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(responder(q.url(), q.headers(), b)) });
});
const erros = [];
const page = await ctx.newPage(); page.setDefaultTimeout(8000); const conferirErros = errosDaPagina(page, erros, N8N);   // o cancelado do Safari na recarga não conta (o porquê, no central_simulado.mjs)
const ultima = acao => chamadas.filter(c => c.acao === acao).pop();

// 1. Hoje e a Agenda (DEC-248)
await page.goto(site.base + '/painel/#hoje');
await page.locator('#hojeReservio').waitFor();
ok(/1 para fazer no Reservio/.test(await page.locator('#hojeReservio').innerText()), 'Hoje: o que fazer no Reservio aparece em "Precisa de você"');
await page.locator('#hojeReservio').click();
await page.locator('#agReservio').getByText('Cancele: Carla Souza').waitFor();
ok(await page.locator('#agReservio').getByText('feito pela equipe').count() === 1, 'a linha abre a Agenda no filtro "Para fazer no Reservio", com quem fez a mudança');
ok(!(await page.locator('.cab-tela').getByRole('button', { name: 'Ajustes da agenda' }).getAttribute('class')).includes('sec'), '"Ajustes da agenda" sem moldura, como o ⋯ (Q-223-1)');
await page.locator('#agReservio').getByRole('button', { name: 'Já fiz' }).click();
await page.locator('#toast', { hasText: 'Feito.' }).waitFor();
const pr = ultima('pendencia_resolver');
ok(pr && pr.dados.id === '77' && Object.keys(pr.dados).join() === 'id', '"Já fiz" manda pendencia_resolver só com o número, sem confirmação');
await page.getByText('Nada para fazer no Reservio.').waitFor();
await page.locator('#toast').getByRole('button', { name: 'Desfazer' }).click();
await page.locator('#agReservio').getByText('Cancele: Carla Souza').waitFor();
ok(ultima('pendencia_reabrir') && ultima('pendencia_reabrir').dados.id === '77', '"Desfazer" manda pendencia_reabrir e a tarefa volta para a lista');
E.reabrir_falha = true;
await page.locator('#agReservio').getByRole('button', { name: 'Já fiz' }).click();
await page.locator('#toast').getByRole('button', { name: 'Desfazer' }).click();
await page.locator('#toast', { hasText: 'Não deu para desfazer' }).waitFor();
ok(true, '"Desfazer" que o servidor não consegue fazer avisa, em vez de dizer que voltou');
E.reabrir_falha = false; E.resolvida = false;
await page.evaluate(() => { location.hash = '#hoje'; }); await page.waitForTimeout(200);
await page.evaluate(() => { location.hash = '#agenda'; }); await page.locator('#agReservio').getByText('Cancele: Carla Souza').waitFor();

// 2. a página do Reservio, só tocando: Agenda › Ajustes da agenda › Integração e planilhas › Reservio (R-13)
await page.locator('.cab-tela').getByRole('button', { name: 'Ajustes da agenda' }).click();
await page.locator('#horIndice').getByRole('heading', { name: 'Integração e planilhas' }).waitFor();
await page.locator('#horIndice').getByText('1 para fazer no Reservio').waitFor();
ok(true, 'o grupo "Integração e planilhas" fica em Ajustes da agenda e mostra o que há para fazer no Reservio (AF-25)');
await page.locator('#horIndice').getByText('Reservio', { exact: true }).click();
await page.getByText('Serviços que a assistente oferece').waitFor();
ok(await page.getByRole('button', { name: 'Salvar' }).count() === 0 && await page.locator('#intBox .cartao').count() === 0, 'a página não tem "Salvar" nem cartões (molde E)');
ok(await page.locator('#intPendLinha').getByText('1 para fazer no Reservio').count() === 1, 'a página mostra só a linha de contagem do que fazer no Reservio');
const marca = nome => page.locator('#intServicos label.marcar', { hasText: nome }).locator('input[type=checkbox]');
ok(await marca('Consulta online').isChecked() && await page.inputValue('#intQuando0') === 'consulta online, particular', 'o serviço já marcado aparece marcado, com o "quando usar"');
await marca('Consulta Convênio Exemplo').check();
await page.locator('#toast', { hasText: 'Salvo.' }).waitFor();
await page.locator('#intQuando2').fill('pacientes do Convênio Exemplo'); await page.locator('#intQuando2').blur();
await page.waitForTimeout(300);
await page.getByRole('switch', { name: 'Consulta Convênio Exemplo é de convênio' }).click();
await page.waitForTimeout(300);
const cfg = ultima('configurar');
ok(cfg && JSON.stringify(cfg.dados.servicos_ia) === JSON.stringify([{ id: 's30', quando_usar: 'consulta online, particular', convenio: false }, { id: 's55', quando_usar: 'pacientes do Convênio Exemplo', convenio: true }]),
  'cada campo salva ao sair: configurar manda os serviços marcados, com o "quando usar" e o convênio');
E.token_recusado = true;
await page.locator('#intMais').click();
await page.getByRole('button', { name: 'Sincronizar agora' }).click();
await page.locator('#intFaixa').getByText('O Reservio recusou o token.').waitFor();
ok(ultima('atualizar_opcoes') && await page.locator('#intPendLinha').count() === 1 && await page.getByRole('button', { name: 'Desconectar do Reservio' }).count() === 1,
  '"Sincronizar agora" (no ⋯) também atualiza os serviços; com o token recusado ficam a contagem e "Desconectar"');
await page.locator('#intFaixa').getByRole('button', { name: 'Conectar de novo' }).click();
ok(await page.locator('#intToken').isVisible(), 'token recusado: a faixa com "Conectar de novo" abre o passo 1, com o token (R-08)');
// 3. conectar de novo o mesmo negócio: o passo 2 mantém os serviços marcados
E.conectar_ok = true;
await page.fill('#intToken', 'token-novo-123'); await page.locator('#intConectar').click();
await page.getByText('Quais serviços a assistente oferece?').waitFor();
ok(await marca('Consulta online').isChecked(), 'passo 2: os serviços marcados antes continuam marcados (a resposta do conectar veio sem eles)');
await page.getByRole('button', { name: 'Voltar' }).first().click();
await page.locator('#intConectar').click();
await page.getByText('Quais serviços a assistente oferece?').waitFor();
ok(await marca('Consulta online').isChecked(), 'passo 2 depois do "Voltar" e de conectar de novo: os serviços de antes continuam marcados');
E.token_recusado = false;
await page.locator('#intConcluir').click();
await page.getByText('Serviços que a assistente oferece').waitFor();
ok(ultima('configurar').dados.servicos_ia.some(x => x.id === 's30' && x.quando_usar === 'consulta online, particular'), '"Concluir" salva os serviços com o "quando usar" de antes');
E.conectar_ok = false;

// clínica de teste: a confirmação de que a conta é só de teste (R-12)
E.interna = true;
await page.evaluate(() => { location.hash = '#agenda'; }); await page.waitForTimeout(200);
await page.evaluate(() => { location.hash = '#agenda/horarios/integracao/reservio'; });
await page.locator('#intTeste').waitFor();
ok(await page.locator('#intPlat').count() === 0, 'o campo "Plataforma" saiu da tela do Reservio (os outros sistemas ficam no "Link de agendamento do seu sistema")');
await page.fill('#intToken', 'token-de-teste-123');
const antes = chamadas.filter(c => c.acao === 'conectar').length;
await page.locator('#intConectar').click();
ok(chamadas.filter(c => c.acao === 'conectar').length === antes, 'sem a confirmação, "Conectar" não manda nada');
await page.check('#intTeste'); await page.locator('#intConectar').click();
await page.getByText('Conectei (teste).').waitFor();
ok(ultima('conectar').dados.teste_confirmado === true, 'com a confirmação, conectar vai com teste_confirmado');
E.interna = false;
await page.evaluate(() => { location.hash = '#agenda'; }); await page.waitForTimeout(200);
await page.evaluate(() => { location.hash = '#agenda/horarios/integracao/reservio'; });
await page.getByText('Serviços que a assistente oferece').waitFor();   // o estado da integração volta a "conectado"

// 4. Nova consulta com o Reservio (DEC-248)
await page.evaluate(() => { location.hash = '#agenda'; });
await page.locator('#agLista, #calViews').first().waitFor();
await page.locator('.cab-tela').getByRole('button', { name: 'Nova consulta' }).first().click();
await page.locator('#agfRsv').waitFor();
ok(await page.locator('#agfHora').count() === 0 && await page.locator('#agfServ').count() === 0 && await page.locator('#agfEncaixe').count() === 0,
  'sem hora à mão, sem o outro campo de serviço e sem "Permitir encaixe"');
await page.fill('#agfNome', 'Joana Pereira'); await page.fill('#agfTel', '41977776666');
await page.click('#agfSalvar');
await page.getByText('Escolha o serviço do Reservio.').waitFor();
ok(!ultima('agenda_criar'), 'sem o serviço do Reservio, nada é salvo');
await page.fill('#agfData', local(dia(1, 9)).slice(0, 10));
await page.selectOption('#agfRsv', 's40');
await page.locator('#agfRsvLista').getByRole('button', { name: /09:10 · Dr\. Bruno Melo/ }).click();
ok(await page.locator('#agfSalvar').innerText() === 'Salvar 09:10', 'os horários livres aparecem sozinhos com o serviço e o dia; o escolhido vai no botão');
await page.click('#agfSalvar');
await page.locator('#toast', { hasText: 'Lançada também no Reservio' }).waitFor();
const cr = ultima('agenda_criar');
ok(cr && cr.dados.reservio_servico_id === 's40' && cr.dados.reservio_recurso_id === 'r2' && cr.dados.forcar === true && cr.dados.servico === 'Primeira consulta presencial'
  && new Date(cr.dados.fim) - new Date(cr.dados.inicio) === 40 * 60000, 'salvar manda o serviço, o profissional e a duração do Reservio (quem confere é o Reservio)');
E.recusar = true;
await page.locator('#toast', { hasText: 'Lançada' }).waitFor({ state: 'hidden', timeout: 15000 });
await page.locator('.cab-tela').getByRole('button', { name: 'Nova consulta' }).first().click();
await page.locator('#agfRsv').waitFor();
await page.fill('#agfNome', 'Joana Pereira'); await page.fill('#agfTel', '41977776666');
await page.fill('#agfData', local(dia(1, 9)).slice(0, 10)); await page.selectOption('#agfRsv', 's40');
await page.locator('#agfRsvLista').getByRole('button', { name: /09:10/ }).click();
await page.click('#agfSalvar');
await page.getByText('O Reservio não tem Primeira consulta presencial livre').waitFor();
ok(await page.locator('#agfRsvLista').getByRole('button', { name: /15:00 · Dra\. Ana Lima/ }).count() === 1, 'a recusa do Reservio aparece com os horários livres dele');
await page.keyboard.press('Escape'); await page.getByRole('button', { name: 'Descartar' }).click(); E.recusar = false;

// 5. consulta que veio do Reservio
await page.locator('#calViews').getByRole('button', { name: 'Lista' }).click().catch(() => {});
await page.locator('#agLista .linha', { hasText: 'Rita Reservio' }).first().locator('.linha-abrir').click();
ok(await page.getByRole('button', { name: 'Remarcar' }).count() === 1 && await page.getByRole('button', { name: 'Cancelar consulta' }).count() === 1, 'a consulta do Reservio tem Remarcar e Cancelar (R-04, R-05)');
await page.getByRole('button', { name: 'Remarcar' }).click();
// DEC-369: "Remarcar" abre a folha com os horários livres; o formulário fica em "Outro dia ou hora à mão".
await page.locator('#agfManter, #remMao').first().waitFor();
if (await page.locator('#remMao').count()) await page.click('#remMao');
await page.locator('#agfManter').waitFor();
ok(await page.locator('#agfManter').getAttribute('aria-pressed') === 'true', 'Remarcar com o Reservio começa em "Manter" o horário');
await page.fill('#agfTel', '41955554444'); await page.click('#agfSalvar');
await page.locator('#toast', { hasText: 'Salvo.' }).waitFor();
const ed = ultima('agenda_editar'), rita = CONSULTAS()[0];
ok(ed && ed.dados.telefone_paciente === '41955554444' && !ed.dados.reservio_servico_id && ed.dados.inicio === rita.inicio && ed.dados.fim === rita.fim,
  'corrigir o telefone sem mudar o horário manda o mesmo início e fim, sem o serviço do Reservio');
await page.locator('#agLista .linha', { hasText: 'Rita Reservio' }).first().locator('.linha-abrir').click();
await page.getByRole('button', { name: 'Cancelar consulta' }).click(); await page.click('#confOk');
await page.locator('#toast', { hasText: 'Cancele também no Reservio' }).waitFor();
ok(true, 'depois de cancelar, aparece "Cancele também no Reservio"');

// 6. a tarefa "conferir" (DEC-311): o lembrete não saiu porque o Reservio não respondeu
E.conferir = true; E.token_recusado = false;
await page.goto(site.base + '/painel/#hoje'); await page.reload();
await page.locator('#hojeReservio').waitFor();
await page.locator('#hojeReservio').click();
await page.locator('#agReservio').getByText('Confira no Reservio (o lembrete não saiu): Davi Prado').waitFor();
ok(await page.locator('#agReservio').getByText('conferir:').count() === 0 && await page.locator('#agReservio').getByText('feito pela RXSync').count() === 1,
  'a tarefa "conferir" aparece com o texto próprio, sem o nome interno do tipo');

await conferirErros();
ok(!erros.length, 'nenhum erro de JavaScript na página' + (erros.length ? ': ' + erros.join(' | ') : ''));
await browser.close(); site.fechar();
console.log(falhas ? `${falhas} falha(s).` : 'Tudo certo.');
process.exit(falhas ? 1 : 0);
