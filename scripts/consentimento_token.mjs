// assets/consentimento.js: um token (?t=) no endereço nunca vai ao Google Analytics, nem no endereço da página anterior.
//   1. Abre a página inicial vindo do contratar.html?t=<token inventado>, com o aceite de cookies, e confere o que a
//      página entregou ao Google (a fila de comandos, dataLayer): o endereço anterior vai sem o token, o resto fica.
//   2. O endereço antigo do onboarding (onboarding.html?t=, dos e-mails antigos; saiu no CP-5, rxsync-sistema DEC-301)
//      não passa o endereço adiante (no-referrer): quem sai dele pela marca chega à página inicial sem página anterior.
// Nada sai para a internet. Uso (precisa do Playwright): node scripts/consentimento_token.mjs
import { abrirNavegador, servirSite } from './central_simulado.mjs';
import { contextoCsp, conferidor } from './csp_teste.mjs';
const { ok, falhas } = conferidor();
const TOKEN = '12'.repeat(32);
const site = await servirSite(); const browser = await abrirNavegador();
const { page, erros } = await contextoCsp(browser, { responder: () => ({ ok: false, mensagem: 'Link inválido.' }), antes: { fn: () => { try { localStorage.setItem('rx_cookies', 'sim'); } catch (e) {} } } });
const irInicio = async () => {
  await page.evaluate(() => { const a = document.createElement('a'); a.href = '/'; a.id = 'irInicio'; a.textContent = 'início'; document.body.appendChild(a); });
  await Promise.all([page.waitForURL(u => u.pathname === '/'), page.click('#irInicio')]);
  await page.waitForFunction(() => (window.dataLayer || []).some(a => a[0] === 'config'));
};
await page.goto(site.base + `/contratar.html?t=${TOKEN}&plano=gestao`, { waitUntil: 'load' });
await irInicio();
ok(await page.evaluate(t => document.referrer.includes(t), TOKEN), '(a página anterior tinha mesmo o token no endereço)');
const ga = await page.evaluate(() => (Array.from(window.dataLayer || []).map(a => Array.from(a)).find(a => a[0] === 'config') || [])[2] || null);
const tudo = JSON.stringify(ga || {});
ok(ga && !tudo.includes(TOKEN) && !/[?&]t=/.test(ga.page_referrer), 'o endereço da página anterior vai ao Google sem o token (' + (ga && ga.page_referrer || '').replace(site.base, '') + ')');
ok(ga && /plano=gestao/.test(ga.page_referrer), 'o resto da query (o plano) continua');
// 2. O endereço antigo do onboarding
await page.goto(site.base + `/onboarding.html?t=${TOKEN}`, { waitUntil: 'load' });
await Promise.all([page.waitForURL(u => u.pathname === '/'), page.click('.topo-f-marca')]);
await page.waitForFunction(() => (window.dataLayer || []).some(a => a[0] === 'config'));
ok(await page.evaluate(() => document.referrer === ''), 'o endereço antigo do onboarding não passa o endereço (com o token) adiante');
ok(!JSON.stringify(await page.evaluate(() => Array.from(window.dataLayer || []).map(a => Array.from(a)))).includes(TOKEN), 'nada do que vai ao Google tem o token');
ok(!erros.length, 'sem erro de script' + (erros.length ? ': ' + erros.join(' | ') : ''));
await browser.close(); site.fechar();
console.log(falhas() ? `${falhas()} falha(s).` : 'Tudo certo: o token do endereço não vai ao Google Analytics.');
process.exit(falhas() ? 1 : 0);
