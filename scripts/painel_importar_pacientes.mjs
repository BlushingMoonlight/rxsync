// Painel (painel/, DEC-156): testa pela tela a importação dos pacientes (Pacientes › Organizar › "Importar pacientes"),
// que mora no arquivo à parte painel/importar.js (carregado na primeira vez que a página abre), com o n8n SIMULADO aqui
// (nada sai para a internet):
//   1. a página vem do arquivo à parte, e o arquivo CSV é lido no aparelho, com as colunas reconhecidas;
//   2. a prévia e a gravação vão ao 24 (paciente_importar), com a sessão e só as colunas da lista fechada (o CPF do
//      arquivo nunca sai do aparelho);
//   3. a importação termina com o "Desfazer importação".
// Uso (precisa do Playwright): node scripts/painel_importar_pacientes.mjs
import { abrirNavegador, servirSite } from './central_simulado.mjs';
let falhas = 0; const ok = (c, m) => { if (!c) { console.log('✗ ' + m); falhas++; } else console.log('✓ ' + m); return c; };
const N8N = 'https://rxsync-n8nwithpostgres-a30144-187-127-49-110.sslip.io/webhook/';
const SESSAO = 'b'.repeat(64);
const CSV = 'Nome;Telefone;E-mail;CPF\nAna Exemplo;(41) 99999-1111;ana@exemplo.com;111.222.333-44\nBruno Exemplo;41988882222;;\nSem Telefone;;;\n';
const chamadas = [];
function responder(url, h, b) {
  const caminho = url.slice(N8N.length);
  chamadas.push({ caminho, acao: b.acao, sessao: h['x-rxsync-painel'] || '', dados: b.dados || {} });
  if (caminho === 'autoedicao' && b.acao === 'abrir') return { ok: true, editaveis: { nome_exibicao: 'Clínica Painel A', fuso_horario: 'America/Sao_Paulo' }, somenteLeitura: { plano: 'Gestão Inteligente' },
    recursos: Object.fromEntries(['documentos', 'fila', 'pesquisa', 'reconhecer', 'tipo_visita', 'empilhamento', 'preconsulta', 'medicos', 'relacionamento', 'assistente_dono'].map(k => [k, false]).concat([['pacientes', true]])), limite_catalogo: 500 };
  if (caminho === 'autoedicao' && b.acao === 'paciente_importar') {
    const n = (b.dados.linhas || []).length;
    return { ok: true, data: { ok: true, novos: n, existentes: 0, completados: 0, parecidos: 0, repetidas: 0, erros: 0, lista_erros: [], importacao_id: b.dados.gravar ? 9 : null } };
  }
  return { ok: true, data: [] };
}

const site = await servirSite(); const browser = await abrirNavegador();
const ctx = await browser.newContext({ viewport: { width: 1024, height: 900 } });
await ctx.addInitScript(s => { try { sessionStorage.setItem('painel_sessao', s); } catch (e) {} }, SESSAO);
await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => {
  const q = r.request();
  if (!q.url().startsWith(N8N)) return r.abort();
  if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
  let b = {}; try { b = JSON.parse(q.postData() || '{}'); } catch {}
  return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(responder(q.url(), q.headers(), b)) });
});
const page = await ctx.newPage(); page.setDefaultTimeout(8000);
const erros = []; page.on('pageerror', e => erros.push(String(e)));
await page.goto(site.base + '/painel/#pacientes/importar');
await page.locator('#impArquivo').waitFor({ state: 'attached' });
ok(await page.evaluate(() => !!document.querySelector('script[src="/painel/importar.js"]')), 'a página vem do arquivo à parte painel/importar.js');
await page.setInputFiles('#impArquivo', { name: 'pacientes.csv', mimeType: 'text/csv', buffer: Buffer.from(CSV, 'utf8') });
await page.getByRole('button', { name: 'Ver a prévia' }).waitFor();
ok(await page.locator('#impCol_nome').inputValue() === '0' && await page.locator('#impCol_telefone').inputValue() === '1', 'as colunas do nome e do telefone são reconhecidas');
await page.getByRole('button', { name: 'Ver a prévia' }).click();
const botao = page.getByRole('button', { name: /^Importar 2 pacientes$/ });
await botao.waitFor();
const previa = chamadas.find(c => c.acao === 'paciente_importar');
ok(previa && previa.dados.gravar === false && previa.dados.linhas.length === 2 && previa.sessao === SESSAO, 'prévia: 2 linhas válidas (a sem telefone fica no aparelho), com a sessão');
ok(previa && !JSON.stringify(previa.dados).includes('111.222'), 'o CPF do arquivo não vai ao servidor');
ok(await botao.isDisabled(), 'o "Importar" só libera com a confirmação da LGPD marcada');
await page.getByRole('checkbox', { name: /Confirmo que a clínica tem/ }).check();
await botao.click();
await page.click('#confOk');
await page.getByRole('button', { name: 'Desfazer importação' }).waitFor();
ok(chamadas.some(c => c.acao === 'paciente_importar' && c.dados.gravar === true && c.sessao === SESSAO), 'gravação com a sessão, e o fim com o "Desfazer importação"');
ok(!erros.length, 'sem erro de script na página' + (erros.length ? ': ' + erros.join(' | ') : ''));
await browser.close(); site.fechar();
console.log(falhas ? `${falhas} falha(s).` : 'Tudo certo: importar os pacientes pela tela, pelo arquivo à parte, com a sessão e só as colunas da lista fechada.');
process.exit(falhas ? 1 : 0);
