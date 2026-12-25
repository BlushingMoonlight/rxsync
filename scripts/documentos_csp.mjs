// Documentos do site (a Política de Privacidade e os Termos de Uso v1 a v7), com a regra de segurança (CSP) ligada e nada
// saindo para a internet: cada um abre com a regra, ela bloqueia de verdade (um script escrito depois não roda), nada do
// documento é bloqueado e a versão aparece no topo. Os Termos antigos (v1 a v6) são, letra por letra, o arquivo de antes,
// só com a linha da regra e as linhas da identidade (favicon, theme-color e prévia, rxsync-sistema DEC-156, entrega 4) a
// mais; e o criar a conta leva aos Termos e à Política numa aba nova (rxsync-sistema DEC-285).
// Uso (precisa do Playwright): node scripts/documentos_csp.mjs
import { abrirNavegador, servirSite } from './central_simulado.mjs';
import crypto from 'node:crypto'; import fs from 'node:fs';
import { contextoCsp, regraDa, provarBloqueio, conferidor } from './csp_comum.mjs';
import { META_CSP } from './csp.mjs';
const { ok, semBloqueio, falhas } = conferidor();
const DOCUMENTOS = [['privacidade.html', /Versão 2026-12-v44<\/strong> · Vigente a partir de 24 de dezembro de 2026/],
  ...[1, 2, 3, 4, 5, 6, 7].map(v => [`termos/2026-10-v${v}.html`, new RegExp(`Versão 2026-10-v${v}</strong>`)]), ['termos/2026-11-v8.html', /Versão 2026-11-v8<\/strong>/], ['termos/2026-11-v9.html', /Versão 2026-11-v9<\/strong>/], ['termos/2026-12-v10.html', /Versão 2026-12-v10<\/strong>/], ['termos/2026-12-v11.html', /Versão 2026-12-v11<\/strong>/], ['termos/2026-12-v12.html', /Versão 2026-12-v12<\/strong>/], ['termos/2026-12-v13.html', /Versão 2026-12-v13<\/strong>/], ['termos/2026-12-v14.html', /Versão 2026-12-v14<\/strong>/], ['termos/2026-12-v15.html', /Versão 2026-12-v15<\/strong>/], ['termos/2026-12-v16.html', /Versão 2026-12-v16<\/strong>/], ['termos/2026-12-v17.html', /Versão 2026-12-v17<\/strong>/], ['termos/2026-12-v18.html', /Versão 2026-12-v18<\/strong>/], ['termos/2026-12-v19.html', /Versão 2026-12-v19<\/strong>/]];
// O resumo (SHA-256) de cada Termos antigo antes da regra: o arquivo sem a linha da regra tem de dar o mesmo resumo.
const ANTES = {
  '2026-10-v1': 'cd82f9d0e61096979e0b3b938dcccfa6e6369b5047b125e32be6eacc8f15e736',
  '2026-10-v2': '651475d5e13cf9c803409c36e7e71d0e13d4d4eb9c577869ed26ba332f5e4d63',
  '2026-10-v3': '79d2ae052f2cea3d6b5067cc9188f9dcb71b4aaf3179e6aefe7074d04027dcea',
  '2026-10-v4': 'cf72252fa7fcb8652f0dc5552a036b49a6d1ee1d66fafaf8d5c039c321411968',
  '2026-10-v5': '02cdf002fffbdffebe07bc1fd2401eaeb68140d7eeb09507dbb64a3551e0899a',
  '2026-10-v6': '08edc978c02b80457d5250b5159514a9f16f8b194dcc354a72312db892b25ad1',
};
for (const [v, h] of Object.entries(ANTES)) {
  const IDENTIDADE = /^<meta name="theme-color" content="#FFFFFF">$|^<link rel="(icon|apple-touch-icon)" type="image\/png" sizes="\d+x\d+" href="\/assets\/icones\/rxsync-\d+\.png">$|^<link rel="apple-touch-icon" sizes="180x180" href="\/assets\/icones\/rxsync-180\.png">$|^<meta (property="og:[a-z_:]+"|name="twitter:[a-z]+") content="[^"]*">$/;
  const sem = fs.readFileSync(`termos/${v}.html`, 'utf8').replace(new RegExp(META_CSP.source + '\n'), '').split('\n').filter(l => !IDENTIDADE.test(l)).join('\n');
  ok(crypto.createHash('sha256').update(sem, 'utf8').digest('hex') === h, `Termos ${v}: letra por letra o arquivo de antes, só com a linha da regra e as da identidade a mais`);
}
const site = await servirSite(); const browser = await abrirNavegador();
const { page, erros } = await contextoCsp(browser, { viewport: { width: 390, height: 844 } });
for (const [arq, versao] of DOCUMENTOS) {
  await page.goto(site.base + '/' + arq);
  await page.waitForLoadState('networkidle');
  ok(/default-src 'none'/.test(await regraDa(page)) && await provarBloqueio(page), `${arq}: a regra está na página e bloqueia de verdade`);
  ok(versao.test(await page.content()), `${arq}: a versão e a data no topo`);
  await semBloqueio(page, arq);
}
// Criar a conta (rxsync-sistema DEC-285): o aceite único leva aos Termos (o endereço fixo, que mostra a versão vigente)
// e à Política, numa aba nova; os Termos não ficam mais dentro da página.
await page.goto(site.base + '/contratar.html');
ok(await page.locator('#d1 a[href="/termos/"][target="_blank"]').count() === 1 && await page.locator('#d1 a[href="/privacidade.html"][target="_blank"]').count() === 1
  && await page.locator('iframe').count() === 0, 'o contratar leva aos Termos e à Política numa aba nova, sem os Termos dentro da página');
await semBloqueio(page, 'o contratar');
ok(!erros.length, 'sem erro de script nem aviso da regra no console' + (erros.length ? ': ' + erros.join(' | ') : ''));
await browser.close(); site.fechar();
console.log(falhas() ? `${falhas()} falha(s).` : 'Tudo certo: os documentos abrem com a regra de segurança, sem nenhum bloqueio.');
process.exit(falhas() ? 1 : 0);
