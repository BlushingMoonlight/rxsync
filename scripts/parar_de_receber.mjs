// Página parar-de-receber.html (rxsync-sistema DEC-303, workflow 47), com o n8n SIMULADO aqui (nada sai para a internet):
//   1. abrir com o link NÃO chama o servidor (um leitor de e-mail que abre o link sozinho não tira ninguém da lista);
//      o link sai do endereço;
//   2. "Parar de receber" manda o link a /webhook/retomada/parar e mostra a resposta; recusado, o botão continua;
//   3. link incompleto avisa sem chamar o servidor;
//   4. nada de fora além do n8n, nada guardado no navegador; a regra de segurança (CSP) está ligada e não bloqueia o uso.
// Uso (precisa do Playwright): node scripts/parar_de_receber.mjs
import { abrirNavegador, servirSite } from './central_simulado.mjs';
import { bloqueios, regraDa, provarBloqueio } from './csp_teste.mjs';
let falhas = 0; const ok = (c, m) => { if (!c) { console.log('✗ ' + m); falhas++; } else console.log('✓ ' + m); return c; };
const PARAR = 'https://rxsync-n8nwithpostgres-a30144-187-127-49-110.sslip.io/webhook/retomada/parar';
const LINK = 'cd'.repeat(32); const chamadas = []; const fora = [];
const estado = { falha: false };
const site = await servirSite(); const browser = await abrirNavegador();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addInitScript(() => { window.__bloqueios = []; document.addEventListener('securitypolicyviolation', e => window.__bloqueios.push(e.violatedDirective + ' ' + (e.blockedURI || 'inline'))); });
await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => {
  const q = r.request();
  if (q.url() !== PARAR) { fora.push(q.url()); return r.abort(); }
  if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
  chamadas.push({ corpo: JSON.parse(q.postData() || '{}'), origem: q.headers()['x-rxsync-origem'] });
  const resp = estado.falha ? { ok: false, mensagem: 'Não consegui agora. Tente de novo.' } : { ok: true, mensagem: 'Pronto: você não vai mais receber estes lembretes.' };
  return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(resp) });
});
const erros = []; const comBloqueio = [];
let p = await ctx.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => erros.push(String(e)));
await p.goto(site.base + '/parar-de-receber.html#' + LINK);
await p.getByRole('button', { name: 'Parar de receber' }).waitFor();
await p.waitForTimeout(300);
ok(chamadas.length === 0, 'abrir não chama o servidor');
ok(!p.url().includes(LINK), 'o link sai do endereço');
estado.falha = true;
await p.getByRole('button', { name: 'Parar de receber' }).click();
await p.getByText('Não consegui agora. Tente de novo.').waitFor();
ok(await p.getByRole('button', { name: 'Parar de receber' }).isEnabled(), 'recusado: a mensagem aparece e o botão continua');
estado.falha = false;
await p.getByRole('button', { name: 'Parar de receber' }).click();
await p.getByText('você não vai mais receber estes lembretes').waitFor();
ok(chamadas.length === 2 && chamadas.every(c => c.corpo.t === LINK && c.origem === 'rxsync-site-2026'), 'o botão manda o link e o cabeçalho de origem');
comBloqueio.push(...await bloqueios(p));
ok(/default-src 'none'/.test(await regraDa(p)) && await provarBloqueio(p), 'a regra de segurança está na página e bloqueia de verdade');
ok(await p.evaluate(() => localStorage.length + sessionStorage.length + document.cookie.length) === 0, 'nada guardado no navegador');
const antes = chamadas.length;
p = await ctx.newPage(); p.on('pageerror', e => erros.push(String(e)));
await p.goto(site.base + '/parar-de-receber.html#123');
ok(await p.getByText('Este link não está completo').isVisible() && !(await p.getByRole('button', { name: 'Parar de receber' }).isVisible()) && chamadas.length === antes, 'link incompleto: avisa sem chamar o servidor');
comBloqueio.push(...await bloqueios(p));
ok(!comBloqueio.length, 'os casos com a regra ligada: nenhum bloqueio' + (comBloqueio.length ? ': ' + comBloqueio.join(' | ') : ''));
ok(!fora.length, 'nada de fora além do n8n' + (fora.length ? ': ' + fora.join(', ') : ''));
ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
await browser.close(); site.fechar();
console.log(falhas ? `${falhas} falha(s).` : 'Tudo certo.');
process.exit(falhas ? 1 : 0);
