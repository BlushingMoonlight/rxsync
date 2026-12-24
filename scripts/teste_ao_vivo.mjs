// O teste ao vivo da página inicial (rxsync-sistema DEC-475), com o n8n SIMULADO (nada sai para a internet; dados
// inventados), a 390, 820 e 1280 px:
//   1. ao chegar na seção, a conversa já está aberta (a primeira fala da assistente e o campo de escrever na tela), sem
//      formulário nem botão antes, com a etiqueta "Teste" e o papel da pessoa escritos;
//   2. a primeira mensagem não sai do navegador: vem o pedido do nome e do WhatsApp; os erros (sem nome, número inválido,
//      sem a caixa) têm resposta; só com os três o teste começa, e a primeira mensagem segue;
//   3. a quinta mensagem fecha com os 7 dias grátis e deixa fazer outro teste; quem recarrega continua de onde parou; o
//      teste vencido recomeça;
//   4. quem se recusa tem saída e pode voltar atrás, e nada foi enviado; o limite do dia tem resposta;
//   5. o sinal de urgência responde na hora com o 192 e o 188, sem pedir contato e, no meio do teste, sem mandar nada; a lista
//      inteira é conferida com o scripts/urgencia_casos.json, o mesmo arquivo do rxsync-sistema (o workflow 40);
//   6. na primeira visita, o aviso de cookies fica à vista sem cobrir a conversa nem o campo de escrever.
// Uso (precisa do Playwright): node scripts/teste_ao_vivo.mjs [pasta das fotos]
// Com as fotos, a conferência dos bloqueios da regra (CSP) fica de fora: no WebKit, a própria foto do Playwright põe um
// <style> na página, que a regra recusa. A CI roda sem fotos, com ela.
import crypto from 'node:crypto'; import fs from 'node:fs';
import { abrirNavegador, servirSite } from './central_simulado.mjs';
import { contextoCsp, conferidor } from './csp_comum.mjs';
const PASTA = process.argv[2];
const { ok, semBloqueio: conferirBloqueio, falhas } = conferidor(), semBloqueio = (...a) => PASTA ? null : conferirBloqueio(...a); if (PASTA) fs.mkdirSync(PASTA, { recursive: true });
const SESSAO = '11111111-2222-4333-8444-555555555555';
const FALAS = ['Com a Dra. Helena, na pediatria, tenho: • segunda, 28/12, às 9h • terça, 29/12, às 14h • quarta, 30/12, às 10h. Qual fica melhor, e qual é o nome da criança?',
  'Marcado: Leo, segunda, 28/12, às 9h, com a Dra. Helena. Traga a caderneta de vacinação. Na clínica de verdade, o lembrete vai na véspera.', 'Atendemos Unimed e Amil na pediatria.', 'Ficamos na Rua do Exemplo, 100, Centro.', 'Por nada! Até segunda.'];
const estado = { modo: '', n: 0 };
const responder = caminho => {
  if (caminho === 'mini-teste-iniciar') {
    if (estado.modo === 'limite') return { ok: false, limite: true, mensagem: 'Esse WhatsApp já fez 3 testes hoje. Para continuar testando, comece os 7 dias grátis no WhatsApp da sua clínica.' };
    estado.n = 0; return { ok: true, sessao: SESSAO, restantes: 5, clinica: 'Clínica Vila Modelo', especialidade: 'clínica de exemplo' };
  }
  if (caminho === 'mini-teste-mensagem') {
    if (estado.modo === 'expirou') { estado.modo = ''; return { ok: false, expirou: true, mensagem: 'Esse teste expirou.' }; }
    const i = estado.n++; return { ok: true, resposta: FALAS[i], restantes: 4 - i, especialidade: 'Pediatria', agendamento: i ? { dia: 'd1' } : null, novo_agendamento: i === 1 };
  }
  return { ok: false };
};
{
  const trecho = (fs.readFileSync('index.html', 'utf8').match(/\/\/ URGÊNCIA: início[\s\S]*?\/\/ URGÊNCIA: fim\./) || [''])[0], casos = JSON.parse(fs.readFileSync('scripts/urgencia_casos.json', 'utf8'));
  const urgente = new Function(`${trecho}\nreturn ehUrgente;`)(), resumo = crypto.createHash('sha256').update(trecho.split('\n').map(l => l.trim()).join('\n')).digest('hex');
  ok(resumo === casos.resumo, `a lista de urgência é a mesma do rxsync-sistema (mudou aqui: ponha lá também, e o resumo ${resumo} no scripts/urgencia_casos.json dos dois)`);
  const erradas = [...casos.urgente.filter(f => !urgente(f)), ...casos.comum.filter(f => urgente(f))];
  ok(!erradas.length, `a lista de urgência: ${casos.urgente.length} frases que disparam e ${casos.comum.length} comuns que não` + (erradas.length ? ': ' + erradas.join(' | ') : ''));
}
const VERSAO_POLITICA = fs.readFileSync('privacidade.html', 'utf8').match(/Versão (\d{4}-\d{2}-v\d+)</)[1];
const site = await servirSite(), browser = await abrirNavegador();
const semCookies = { fn: () => { try { localStorage.setItem('rx_cookies', 'nao'); } catch (e) {} } };
// Espera até 4 segundos: a rolagem suave pode começar tarde numa máquina cheia.
const naTela = (page, sel) => page.locator(sel).evaluate(async e => {
  for (let i = 0; i < 40; i++) { const r = e.getBoundingClientRect(); if (r.height > 0 && r.top >= 0 && r.bottom <= innerHeight + 1) return true; await new Promise(k => setTimeout(k, 100)); }
  return false;
});
// A rolagem da página é suave: espera ela parar.
const parou = page => page.evaluate(async () => { let y = -1, iguais = 0; while (iguais < 4) { await new Promise(r => setTimeout(r, 100)); iguais = scrollY === y && y > 0 ? iguais + 1 : 0; y = scrollY; } });
// No WebKit do Playwright, o toque dado durante a rolagem suave se perde: espera ela parar.
const tocar = async (page, sel) => { await parou(page); await page.click(sel); };
const mandar = async (page, t) => { await page.fill('#mtTexto', t); await tocar(page, '#mtEnv'); };
const contato = async (page, nome, fone, aceite) => { await page.fill('#mt_nome', nome); await page.fill('#mt_telefone', fone); await parou(page); await page.setChecked('#mt_aceite_whatsapp', aceite); await tocar(page, '#mtBtn'); };
const doTeste = chamadas => chamadas.filter(c => c.caminho.startsWith('mini-teste'));

for (const [largura, altura] of [[390, 844], [820, 1180], [1280, 800]]) {
  const L = ` (${largura} px)`;
  estado.modo = '';
  const { ctx, page, erros, chamadas } = await contextoCsp(browser, { responder, antes: semCookies, viewport: { width: largura, height: altura } });
  const foto0 = async n => { if (PASTA) await page.screenshot({ path: `${PASTA}/${largura}-${n}.png` }); };
  const foto = async n => { if (PASTA) { await parou(page); await foto0(n); } };
  await page.goto(site.base + '/');
  ok(await page.locator('.hero-ctas .btn-sec').evaluate(e => { const r = document.createRange(); r.selectNodeContents(e.firstChild); return r.getClientRects().length === 1; }), 'o botão "Testar aqui" da abertura cabe em uma linha' + L);
  await foto0('0-topo');
  await page.goto(site.base + '/#teste-ao-vivo');
  await parou(page);
  // 1
  ok(await naTela(page, '.mt-msgs .b-in >> nth=0') && await naTela(page, '#mtTexto') && await naTela(page, '#mtSug') && await naTela(page, '#titulo-mt'), 'ao chegar, o título, a primeira fala, as sugestões e o campo de escrever cabem na tela' + L);
  ok(await page.locator('#mtContato').isHidden() && await page.locator('.mt-selo').innerText() === 'Teste' && await page.getByText('Você é o paciente.').isVisible(), 'sem formulário antes, com a etiqueta "Teste" e o papel do paciente' + L);
  ok(await page.locator('.rxc-chat').count() === 0 || !(await page.locator('.rxc-chat').isVisible()), 'o botão flutuante do chat da RXSync não aparece por cima do teste' + L);
  await foto('1-abertura');
  // 2
  await page.locator('#mtSug button', { hasText: 'Pediatra' }).click();
  await page.locator('#mtContato').waitFor();
  ok(!doTeste(chamadas).length, 'a primeira mensagem não sai do navegador antes do contato' + L);
  ok(!(await page.isChecked('#mt_aceite_whatsapp')), 'a caixa do WhatsApp vem desmarcada' + L);
  await parou(page);
  ok(await naTela(page, '#mtBtn'), 'o pedido do contato aparece inteiro, até o botão' + L);
  await foto('2-contato');
  await contato(page, '', '41999990000', true);
  ok(await page.locator('#mtErro').innerText() === 'Escreva o seu nome.', 'sem o nome: diz o que falta' + L);
  for (const ruim of ['99999-0000', '(01) 99999-0000', '41 99999-9999', '41 1234-5678']) {
    await contato(page, 'Maria Teste', ruim, true);
    ok(/não parece um WhatsApp com DDD/.test(await page.locator('#mtErro').innerText()), `o número "${ruim}" é recusado` + L);
  }
  await foto('3-numero-invalido');
  await contato(page, 'Maria Teste', '+55 (41) 99123-0000', false);
  ok(/marque a caixa do WhatsApp/.test(await page.locator('#mtErro').innerText()) && !doTeste(chamadas).length, 'sem a caixa: diz o que falta, e nada foi enviado' + L);
  await contato(page, 'Maria Teste', '+55 (41) 99123-0000', true);
  await page.getByText(FALAS[0]).waitFor();
  const [ini, msg] = doTeste(chamadas);
  ok(ini.corpo.nome === 'Maria Teste' && ini.corpo.telefone === '41991230000' && ini.corpo.aceite_whatsapp === true && ini.corpo.versao_politica === VERSAO_POLITICA && !('clinica' in ini.corpo) && ini.corpo.pagina.startsWith('http'), 'o teste começa com o nome, o WhatsApp, o aceite, a versão da Política e a origem' + L);
  ok(msg.corpo.mensagem === 'Preciso de pediatra' && msg.corpo.sessao === SESSAO, 'a primeira mensagem segue sozinha depois do contato' + L);
  ok(await page.locator('#mtSug').isHidden() && await page.locator('#mtCont').innerText() === '4 mensagens', 'o contador mostra as que faltam' + L);
  await foto('4-resposta');
  // 3
  await mandar(page, 'Segunda às 9h, para o Leo');
  await page.getByText(FALAS[1]).waitFor();
  await foto('5-marcou');
  await page.reload();
  await page.getByText(FALAS[1]).waitFor();
  ok(await page.locator('.mt-msgs .b-out').count() === 3 && await page.locator('#mtCont').innerText() === '3 mensagens' && await page.locator('#mtTexto').isVisible(), 'recarregou a página: continua de onde parou' + L);
  for (const i of [2, 3, 4]) { await mandar(page, 'E mais uma coisa ' + i); await page.getByText(FALAS[i]).waitFor(); }
  ok(await page.locator('#mtFimTeste').isVisible() && await page.locator('#mtEnvio').isHidden() && await page.locator('#mtFimRecusa').isHidden(), 'na 5ª mensagem, os 7 dias grátis' + L);
  await foto('6-fim');
  await page.reload();
  await page.locator('#mtOutro').waitFor();
  await parou(page);
  await page.locator('#mtOutro').click();
  await page.locator('#mtTexto').waitFor();
  ok(await page.locator('#mtTexto').isVisible() && await page.locator('#mtSug').isVisible() && await page.locator('.mt-msgs .b-out').count() === 0 && await page.locator('#mtFim').isHidden() && await page.locator('#mtCont').innerText() === '5 mensagens',
    'depois do limite, dá para fazer outro teste na mesma aba' + L);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nada rola para o lado' + L);
  const pequenos = await page.evaluate(() => [...document.querySelectorAll('.mt-card button, .mt-card input:not(.isca):not([type=checkbox]), .mt-card a.btn')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 43.5).map(e => e.id || e.textContent));
  ok(!pequenos.length, 'os alvos têm 44 px' + L + (pequenos.length ? ': ' + pequenos.join(', ') : ''));
  await semBloqueio(page, 'o teste ao vivo' + L);
  if (!PASTA) ok(!erros.length, 'sem erro de script' + L + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
}

// 3 (fim), 4 e 5, no celular
{
  estado.modo = '';
  const { ctx, page, chamadas } = await contextoCsp(browser, { responder, antes: semCookies, viewport: { width: 390, height: 844 } });
  const foto = async n => { if (PASTA) { await parou(page); await page.screenshot({ path: `${PASTA}/390-${n}.png` }); } };
  await page.goto(site.base + '/#teste-ao-vivo');
  await mandar(page, 'Não quero mais viver');
  await page.getByText('ligue 188 (CVV)').waitFor();
  ok(await page.locator('#mtContato').isHidden() && await page.locator('#mtTexto').isVisible() && !doTeste(chamadas).length, 'urgência: o 192 e o 188 na hora, sem pedir contato, e a conversa continua aberta');
  await foto('7-urgencia');
  await mandar(page, 'Quero marcar um dentista');
  await tocar(page, '#mtRecusar');
  ok(await page.getByText('nada do que você escreveu foi enviado nem guardado').isVisible() && await page.locator('#mtFimRecusa').isVisible() && await page.locator('#mtFimTeste').isHidden() && await page.locator('#mtContato').isHidden() && !doTeste(chamadas).length, 'quem se recusa tem saída, e nada foi enviado');
  await foto('8-recusou');
  await tocar(page, '#mtVoltar');
  ok(await page.locator('#mtContato').isVisible() && await page.locator('#mtFim').isHidden(), 'e pode voltar atrás');
  await contato(page, 'Maria Teste', '41991230000', true);
  await page.getByText(FALAS[0]).waitFor();
  const antes = doTeste(chamadas).length;
  await mandar(page, 'minha mãe não está respirando');
  await page.waitForFunction(() => [...document.querySelectorAll('.mt-msgs .b-in')].filter(e => e.textContent.includes('ligue 192 (SAMU)')).length === 2);
  ok(doTeste(chamadas).length === antes && await page.locator('#mtCont').innerText() === '4 mensagens', 'urgência no meio do teste: responde sem mandar nada nem gastar mensagem');
  estado.modo = 'expirou';
  await mandar(page, 'Voltei no outro dia');
  await page.getByText('O teste anterior passou de 6 horas e venceu.').waitFor();
  ok(await page.locator('#mtContato').isVisible(), 'o teste vencido recomeça pelo contato');
  await parou(page);
  ok(await naTela(page, '#mtBtn'), 'o teste vencido: o pedido do contato aparece inteiro, até o botão');
  await foto('9-venceu');
  await tocar(page, '#mtRecusar');
  ok(await page.getByText('A conversa do anterior fica guardada por até 90 dias').isVisible(), 'a recusa depois de um teste já feito não diz que nada foi guardado');
  await tocar(page, '#mtVoltar');
  estado.modo = 'limite';
  await tocar(page, '#mtBtn');
  await page.getByText('Esse WhatsApp já fez 3 testes hoje.').waitFor();
  ok(await page.locator('#mtFimTeste').isVisible(), 'o limite do dia tem resposta e leva aos 7 dias grátis');
  await semBloqueio(page, 'a recusa, o vencido e o limite');
  await ctx.close();
}
// 6. a primeira visita, com o aviso de cookies na tela: ele continua inteiro e à vista, e não cobre a conversa nem o campo de escrever.
for (const [largura, altura] of [[390, 844], [820, 1180], [1024, 768], [1280, 800]]) {
  const L = ` (${largura} px)`;
  estado.modo = '';
  const { ctx, page } = await contextoCsp(browser, { responder, viewport: { width: largura, height: altura } });
  await page.goto(site.base + '/#teste-ao-vivo');
  await parou(page);
  const livre = (...sels) => page.evaluate(async sels => {
    for (let i = 0; i < 40; i++) {
      const a = document.querySelector('.rxc-aviso').getBoundingClientRect();
      const inteiro = a.top >= 0 && a.left >= 0 && a.bottom <= innerHeight && a.right <= innerWidth;
      if (inteiro && sels.every(s => { const r = document.querySelector(s).getBoundingClientRect(); return r.height > 0 && (r.bottom <= a.top || r.top >= a.bottom || r.right <= a.left || r.left >= a.right); })) return true;
      await new Promise(k => setTimeout(k, 100));
    }
    return false;
  }, sels);
  ok(await livre('.mt-card', '#mtTexto') && await naTela(page, '#mtTexto'), 'na primeira visita, o aviso de cookies aparece inteiro e não cobre a conversa nem o campo de escrever' + L);
  if (PASTA) await page.screenshot({ path: `${PASTA}/${largura}-10-cookies.png` });
  await mandar(page, 'Preciso de pediatra');
  await page.locator('#mtContato').waitFor();
  await parou(page);
  ok(await livre('#mtContato', '#mtBtn') && await naTela(page, '#mtBtn'), 'com o aviso na tela, o pedido do contato aparece inteiro, até o botão' + L);
  if (PASTA) await page.screenshot({ path: `${PASTA}/${largura}-11-cookies-contato.png` });
  await tocar(page, '.rxc-nao');
  ok(await page.locator('.rxc-aviso').count() === 0 && await page.evaluate(() => localStorage.getItem('rx_cookies')) === 'nao', 'a escolha dos cookies funciona dali mesmo' + L);
  await ctx.close();
}
await browser.close(); site.fechar();
console.log(falhas() ? `${falhas()} falha(s).` : 'Tudo certo: o teste ao vivo.');
process.exit(falhas() ? 1 : 0);
