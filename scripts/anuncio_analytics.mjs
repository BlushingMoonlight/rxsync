// A página do anúncio e o Google Analytics (rxsync-sistema DEC-190 e DEC-191), com o Google SIMULADO (nada sai):
//   1. sem o "Aceitar", nada vai ao Google; o endereço de chegada fica só na aba;
//   2. com o "Aceitar", o Consent Mode básico vem antes de tudo (negado por padrão; o "Aceitar" libera só a medição das
//      visitas e as permissões de anúncio ficam sempre negadas: o Google Ads saiu em 15/12/2026), o aviso cita só o
//      Google Analytics, e a primeira página vista leva o endereço de chegada (com as UTMs, sem o gclid), uma vez por aba;
//   3. o contratar não manda ao cadastro o código do clique do Google; só a campanha (utm_*, DEC-259);
//   4. o contratar manda o begin_checkout (em BRL, sem valor: o plano é escolhido no painel, DEC-285) uma vez, no "Criar a conta";
//   5. a página do anúncio tem noindex, uma chamada principal e a regra de segurança ligada, sem bloqueio.
// Uso (precisa do Playwright): node scripts/anuncio_analytics.mjs
import { abrirNavegador, servirSite } from './central_simulado.mjs';
import { contextoCsp, bloqueios, regraDa } from './csp_comum.mjs';
let falhas = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) falhas++; return c; };
const site = await servirSite(); const browser = await abrirNavegador();
const CHEGADA = '/assistente-whatsapp-clinica/?gclid=TESTE123&utm_source=Google&utm_medium=cpc&utm_campaign=Clinicas%20SP';
const fila = p => p.evaluate(() => Array.from(window.dataLayer || []).map(a => Array.from(a)));

// 1. Sem o "Aceitar"
let { ctx } = await contextoCsp(browser, {});
let page = ctx.pages()[0];
await page.goto(site.base + CHEGADA); await page.waitForTimeout(500);
ok((await fila(page)).length === 0, 'sem o "Aceitar": nada na fila do Google');
ok(await page.evaluate(() => { const c = sessionStorage.getItem('rx_chegada') || ''; return /utm_campaign=Clinicas/.test(c) && !/gclid|TESTE123/.test(c); }), 'o endereço de chegada fica só na aba, com as UTMs e sem o gclid, para o Google Analytics ler depois do "Aceitar"');
const SO_DOMINIO = /^(|([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]([a-z0-9-]*[a-z0-9])?)$/;
const abaDaChegada = p => p.evaluate(() => Object.fromEntries(Object.keys(sessionStorage).map(k => [k, sessionStorage.getItem(k)])));
let aba = await abaDaChegada(page);
ok(Object.keys(aba).every(k => ['rx_chegada', 'rx_utm', 'rx_ref'].includes(k)) && SO_DOMINIO.test(aba.rx_ref ?? ''),
  'nada mais da chegada fica guardado na aba (o endereço, a campanha da DEC-259 e, desde a DEC-325, só o domínio de origem)');
ok(await page.evaluate(() => { const o = JSON.parse(sessionStorage.getItem('rx_utm') || '{}'); return Object.keys(o).every(k => /^utm_(source|medium|campaign)$/.test(k)) && !JSON.stringify(o).includes('TESTE123'); }), 'a campanha guardada para o cadastro tem só os nomes da campanha, sem o código do clique do Google (DEC-259)');
ok(await page.locator('meta[name="robots"][content^="noindex"]').count() === 1, 'a página do anúncio tem noindex');
ok(await page.locator('main a.chamada').first().textContent() === 'Testar 7 dias grátis, sem cartão', 'a chamada principal: "Testar 7 dias grátis, sem cartão"');
ok(/default-src 'none'/.test(await regraDa(page)) && !(await bloqueios(page)).length, 'a regra de segurança está ligada e nada é bloqueado');
// 1b. Vindo de outro site (DEC-325): na aba fica só o domínio, sem "www.", nunca o caminho nem a busca
{
  const c2 = await contextoCsp(browser, {}); const p2 = c2.ctx.pages()[0];
  await p2.goto(site.base + CHEGADA, { referer: 'https://www.Busca-Exemplo.com.br/resultados?q=clinica+agenda' }); await p2.waitForTimeout(300);
  const a2 = await abaDaChegada(p2);
  ok(a2.rx_ref === 'busca-exemplo.com.br' && !/resultados|q=/.test(JSON.stringify(a2)), 'vindo de outro site, a aba guarda só o domínio de origem, nunca o endereço completo (DEC-325)');
  await c2.ctx.close();
}

// 2. O "Aceitar" na página seguinte: o Google lê o endereço de chegada
await page.goto(site.base + '/contratar.html');
ok((t => t.includes('Usamos cookies do Google Analytics para medir as visitas, só se você aceitar') && !/Ads|anúncio/.test(t))(await page.locator('.rxc-aviso').textContent()), 'o aviso de cookies cita só o Google Analytics (sem o Google Ads)');
await page.getByRole('button', { name: 'Aceitar' }).click();
await page.waitForFunction(() => (window.dataLayer || []).some(a => a[0] === 'config'));
let f = await fila(page);
const iDef = f.findIndex(a => a[0] === 'consent' && a[1] === 'default'), iUpd = f.findIndex(a => a[0] === 'consent' && a[1] === 'update'), iCfg = f.findIndex(a => a[0] === 'config');
ok(iDef >= 0 && iUpd > iDef && iCfg > iUpd && f[iDef][2].ad_storage === 'denied' && f[iDef][2].analytics_storage === 'denied' && f[iUpd][2].analytics_storage === 'granted',
  'Consent Mode básico: negado por padrão, liberado pelo "Aceitar", antes do config');
ok(['ad_storage', 'ad_user_data', 'ad_personalization'].every(k => f[iDef][2][k] === 'denied' && f[iUpd][2][k] === 'denied'),
  'o "Aceitar" libera só a medição das visitas (analytics_storage); as permissões de anúncio ficam sempre negadas');
ok(!/gclid|TESTE123/.test(f[iCfg][2].page_location) && /utm_campaign=Clinicas/.test(f[iCfg][2].page_location), 'a primeira página vista depois do "Aceitar" leva o endereço de chegada (as UTMs, sem o gclid)');
aba = await abaDaChegada(page);
ok(Object.keys(aba).every(k => ['rx_chegada', 'rx_utm', 'rx_ref'].includes(k)) && SO_DOMINIO.test(aba.rx_ref ?? ''),
  'o contratar guarda da chegada só a campanha (DEC-259) e o domínio de origem (DEC-325) para o cadastro');
await page.fill('#nome', 'Ana Inventada'); await page.fill('#email', 'ana@clinica-inventada.test'); await page.fill('#whatsapp', '41999990101'); await page.check('#aceite');
await page.click('#btnCriar'); await page.locator('#d2:visible').waitFor();
await page.click('#btnCorrigir'); await page.click('#btnCriar'); await page.locator('#d2:visible').waitFor();
f = await fila(page);
const bc = f.filter(a => a[0] === 'event' && a[1] === 'begin_checkout');
ok(bc.length === 1 && bc[0][2].currency === 'BRL' && !('value' in bc[0][2]), 'begin_checkout uma vez no "Criar a conta", em BRL e sem valor (o plano é escolhido no painel)');
await page.reload(); await page.waitForFunction(() => (window.dataLayer || []).some(a => a[0] === 'config'));
f = await fila(page);
ok(!/utm_campaign=Clinicas/.test(f.find(a => a[0] === 'config')[2].page_location), 'o endereço de chegada vale uma vez por aba');
await ctx.close(); await browser.close(); site.fechar();
console.log(falhas ? `${falhas} falha(s).` : 'Tudo certo: a página do anúncio, o Consent Mode básico, a chegada pelo anúncio e o begin_checkout.');
process.exit(falhas ? 1 : 0);
