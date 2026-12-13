// Central RXSync: as capturas de antes e depois do acabamento (rxsync-sistema DEC-367, etapa 4), nas larguras do
// refino (390, 820 e 1024 px), com o servidor SIMULADO (scripts/central_simulado.mjs: dados inventados, nada sai para a
// internet). Também mede o que o refino corrige: o valor em reais em uma linha e a rolagem para o lado.
// Uso: node scripts/central_capturas.mjs --antes=_antes --depois=. --saida=_capturas/central (a Action "SEO e velocidade").
import fs from 'node:fs'; import path from 'node:path';
import { abrirNavegador, servirSite, entrar, CHAVES_LIGADAS } from './central_simulado.mjs';
const arg = k => (process.argv.find(a => a.startsWith(`--${k}=`)) || '').split('=')[1];
const SAIDA = arg('saida') || '_capturas/central';
const VERSOES = [['antes', arg('antes')], ['depois', arg('depois') || '.']].filter(([, d]) => d && fs.existsSync(path.join(d, 'central/index.html')));
const FICHA = 'Clínica Sorriso Odontologia Integrada';
const TELAS = [['hoje', 'Hoje'], ['clientes', 'Clientes'], ['clientes/CLI-001', FICHA], ['clientes/CLI-001/cobranca', FICHA], ['financeiro', 'Financeiro'],
  ['leads', 'Leads'], ['crescimento', 'Crescimento'], ['metricas', 'Métricas'], ['sistema', 'Saúde do sistema'], ['avisos', 'Avisos'], ['mais', 'Mais']];
const LARGURAS = [[390, 844], [820, 1180], [1024, 768]];
fs.mkdirSync(SAIDA, { recursive: true });
const browser = await abrirNavegador(); const linhas = ['| Versão | Largura | Tela | Valor em reais em uma linha | Rolagem para o lado |', '|---|---|---|---|---|'];
for (const [versao, dir] of VERSOES) {
  const site = await servirSite(dir);
  for (const [w, h] of LARGURAS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w < 768, hasTouch: true });
    const page = await ctx.newPage();
    await entrar(page, site.base, CHAVES_LIGADAS(), []);
    for (const [rota, titulo] of TELAS) {
      if (rota === 'mais' && w >= 768) continue;
      await page.evaluate(r => { location.hash = r; }, rota);
      await page.waitForFunction(t => document.title.startsWith(t) && !document.querySelector('#conteudo .esq'), titulo, { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(200);
      const m = await page.evaluate(() => {
        const reais = [...document.querySelectorAll('#conteudo .kpi .val')].filter(e => /R\$/.test(e.textContent));
        const quebra = reais.filter(e => e.getBoundingClientRect().height > parseFloat(getComputedStyle(e).lineHeight) * 1.5).length;
        return { reais: reais.length, quebra, rolagem: document.documentElement.scrollWidth > innerWidth + 1, alto: document.documentElement.scrollHeight };
      });
      linhas.push(`| ${versao} | ${w} | ${rota} | ${m.reais ? (m.quebra ? 'não' : 'sim') : '—'} | ${m.rolagem ? 'sim' : 'não'} |`);
      await page.setViewportSize({ width: w, height: Math.max(h, m.alto) }); await page.waitForTimeout(100);
      await page.screenshot({ path: `${SAIDA}/${w}_${rota.replace(/\//g, '-')}_${versao}.png` });
      await page.setViewportSize({ width: w, height: h });
    }
    await ctx.close();
  }
  site.fechar();
}
await browser.close();
fs.writeFileSync(`${SAIDA}/medidas.md`, linhas.join('\n') + '\n');
console.log(linhas.join('\n'));
