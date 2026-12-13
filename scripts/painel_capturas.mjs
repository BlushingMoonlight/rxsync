// Painel da clínica: as capturas de antes e depois do acabamento (rxsync-sistema DEC-367, etapa 3), nas larguras do
// refino (390, 820 e 1024 px), com o servidor SIMULADO e a clínica inventada do scripts/painel_prints.mjs (nomes
// abreviados, telefones mascarados antes da foto; nada sai para a internet). Também mede o que a etapa confere: a rolagem
// para o lado, o botão flutuante "Assistente de gestão" sobre o fim do conteúdo, os botões com menos de 44 px e o estado
// do alto repetido em Hoje.
// Uso: node scripts/painel_capturas.mjs --antes=_antes --depois=. --saida=_capturas/painel (a Action "SEO e velocidade").
import fs from 'node:fs'; import path from 'node:path';
import { abrirNavegador, servirSite } from './central_simulado.mjs';
import { responder, mascarar, AGORA, N8N } from './painel_prints.mjs';
const arg = k => (process.argv.find(a => a.startsWith(`--${k}=`)) || '').split('=')[1];
const SAIDA = arg('saida') || '_capturas/painel';
const VERSOES = [['antes', arg('antes')], ['depois', arg('depois') || '.']].filter(([, d]) => d && fs.existsSync(path.join(d, 'painel/index.html')));
const TELAS = ['hoje', 'agenda', 'pacientes', 'resultados', 'assistente', 'assistente/valores', 'agenda/horarios', 'conta', 'conta/equipe', 'conta/whatsapp'];
const LARGURAS = [[390, 844], [820, 1180], [1024, 768]];
fs.mkdirSync(SAIDA, { recursive: true });
const browser = await abrirNavegador();
const linhas = ['| Versão | Largura | Tela | Rolagem para o lado | O balão cobre o fim | Botões abaixo de 44 px | Estado do alto à vista |', '|---|---|---|---|---|---|---|'];
for (const [versao, dir] of VERSOES) {
  const site = await servirSite(dir);
  for (const [w, h] of LARGURAS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w < 768, hasTouch: true, colorScheme: 'light', reducedMotion: 'reduce', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
    await ctx.clock.setFixedTime(AGORA);
    await ctx.addInitScript(() => { try { sessionStorage.setItem('painel_sessao', 'e'.repeat(64)); localStorage.setItem('painel_instalar_depois', String(Date.now())); } catch (e) { /* nada */ } });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => {
      const q = r.request(); if (!q.url().startsWith(N8N)) return r.abort();
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
      let b = {}; try { b = JSON.parse(q.postData() || '{}'); } catch { /* corpo vazio */ }
      return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(responder(q.url().slice(N8N.length), b)) });
    });
    const p = await ctx.newPage(); p.setDefaultTimeout(10000);
    await p.goto(site.base + '/painel/#hoje'); await p.locator('#app').waitFor({ state: 'visible' }); await p.waitForTimeout(1200);
    for (const rota of TELAS) {
      await p.evaluate(r => { location.hash = r; }, rota); await p.waitForTimeout(900);
      await p.evaluate(mascarar);
      // no fim da página: o balão não pode ficar sobre um texto ou um botão da tela (WCAG 2.4.11)
      await p.evaluate(() => { window.scrollTo(0, document.documentElement.scrollHeight); document.querySelectorAll('.item-lado').forEach(e => { e.scrollTop = e.scrollHeight; }); }); await p.waitForTimeout(150);
      const m = await p.evaluate(() => {
        const vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && !e.closest('[hidden]'); };
        const sec = document.querySelector('#telas > section:not([hidden])');
        const b = document.querySelector('.balao-ia'); let cobre = 0;
        if (b && vis(b) && sec) {
          const rb = b.getBoundingClientRect();
          for (const e of sec.querySelectorAll('button, a, input, select, textarea, .etq, .t1, .t2, p, h2, .val')) {
            if (!vis(e)) continue; const r = e.getBoundingClientRect();
            if (r.left < rb.right && r.right > rb.left && r.top < rb.bottom && r.bottom > rb.top) cobre++;
          }
        }
        const pequenos = sec ? [...sec.querySelectorAll('button, select, input:not([type=checkbox]):not([type=radio]):not([type=file])')].filter(e => vis(e) && e.getBoundingClientRect().height < 43.5).length : 0;
        const est = document.getElementById('btnEstadoIa');
        return { rolagem: document.documentElement.scrollWidth > innerWidth + 1, cobre, pequenos, estado: !!(est && vis(est)), alto: document.documentElement.scrollHeight };
      });
      linhas.push(`| ${versao} | ${w} | ${rota} | ${m.rolagem ? 'sim' : 'não'} | ${m.cobre ? 'sim (' + m.cobre + ')' : 'não'} | ${m.pequenos} | ${m.estado ? 'sim' : 'não'} |`);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.setViewportSize({ width: w, height: Math.max(h, Math.min(m.alto, 6000)) }); await p.waitForTimeout(150);
      await p.screenshot({ path: `${SAIDA}/${w}_${rota.replace(/\//g, '-')}_${versao}.png` });
      await p.setViewportSize({ width: w, height: h });
    }
    await ctx.close();
  }
  site.fechar();
}
await browser.close();
fs.writeFileSync(`${SAIDA}/medidas.md`, linhas.join('\n') + '\n');
console.log(linhas.join('\n'));
