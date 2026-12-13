// A velocidade e as capturas, antes e depois (rxsync-sistema DEC-367): serve duas cópias do site (a da base do PR e a
// do PR), mede o LCP e o CLS das páginas principais no Chrome e tira as capturas a 390, 820 e 1024 px de cada uma.
// Recusa o PR que piorar a velocidade além da margem fixa. Roda na Action "SEO e velocidade" (o artefato leva as capturas).
//   node scripts/seo_velocidade.mjs --antes=pasta-da-base --depois=. --saida=capturas
// Nada sai para a internet: os pedidos para fora do site são cortados (o Analytics só carrega depois do aceite, de todo jeito).
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';

export const PAGINAS = ['index.html', 'precos/', 'contratar.html', 'painel-da-clinica/', 'assistente-whatsapp-clinica/', 'guias/', 'guias/reduzir-faltas-consultorio/', 'privacidade.html', 'termos/', '404.html'];
export const LARGURAS = [390, 820, 1024];
// A regra: recusa o que piorar além da margem (o LCP, 25% e mais 300 ms; o CLS, 0,02: o ruído da máquina da Action) e
// passar do limite "bom" da web.dev (LCP 2,5 s, CLS 0,1), e o CLS que subir mais de 0,05 em qualquer caso.
export const MARGEM = { lcpFracao: 0.25, lcpMs: 300, cls: 0.02, lcpBom: 2500, clsBom: 0.1, clsSalto: 0.05 };
const RODADAS = 3;

const arg = n => (process.argv.find(a => a.startsWith(`--${n}=`)) || '').split('=')[1];
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.xml': 'application/xml' };

function servir(raiz) {
  return new Promise(ok => {
    const s = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]); let f = path.join(raiz, p);
      if (!f.startsWith(path.resolve(raiz))) { res.writeHead(403); return res.end(); }
      if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
      if (!fs.existsSync(f) && fs.existsSync(f + '.html')) f += '.html';
      if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
    }).listen(0, '127.0.0.1', () => ok({ s, url: `http://127.0.0.1:${s.address().port}/` }));
  });
}

async function medir(nav, base, pagina, largura) {
  const ctx = await nav.newContext({ viewport: { width: largura, height: largura < 768 ? 844 : 900 } });
  await ctx.route(u => !u.href.startsWith(base), r => r.abort());
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    window.__lcp = 0; window.__cls = 0;
    new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
  });
  await page.goto(base + pagina, { waitUntil: 'load' }); await page.waitForTimeout(1500);
  const r = await page.evaluate(() => ({ lcp: Math.round(window.__lcp), cls: Math.round(window.__cls * 1000) / 1000 }));
  return { r, page, ctx };
}

const mediana = v => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)];

if (import.meta.url === `file://${process.argv[1]}`) {
  const antes = path.resolve(arg('antes') || '.'), depois = path.resolve(arg('depois') || '.'), saida = path.resolve(arg('saida') || 'capturas');
  fs.mkdirSync(saida, { recursive: true });
  let pw; try { pw = await import('playwright'); } catch { pw = await import('/opt/node-tools/node_modules/playwright/index.mjs'); }
  const nav = await pw.chromium.launch().catch(() => pw.chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }));
  const servidores = { antes: await servir(antes), depois: await servir(depois) };
  const linhas = ['| Página | Largura | LCP antes | LCP depois | CLS antes | CLS depois | |', '|---|---|---|---|---|---|---|'];
  let falhas = 0;
  for (const pagina of PAGINAS) {
    if (!fs.existsSync(path.join(depois, pagina))) continue;
    for (const largura of LARGURAS) {
      const med = {};
      for (const lado of ['antes', 'depois']) {
        if (!fs.existsSync(path.join(lado === 'antes' ? antes : depois, pagina))) continue;
        const lcps = [], clss = [];
        for (let i = 0; i < RODADAS; i++) {
          const { r, page, ctx } = await medir(nav, servidores[lado].url, pagina, largura);
          lcps.push(r.lcp); clss.push(r.cls);
          if (i === 0) await page.screenshot({ path: path.join(saida, `${pagina.replace(/\/$/, '').replace(/\//g, '_').replace(/\.html$/, '') || 'inicio'}-${largura}-${lado}.png`), fullPage: true });
          await ctx.close();
        }
        med[lado] = { lcp: mediana(lcps), cls: mediana(clss) };
      }
      const a = med.antes, d = med.depois;
      // a velocidade só é conferida a 390 e 1024 px (o celular e o computador); o 820 é só captura
      let estado = 'ok';
      if (a && d && largura !== 820) {
        if (d.lcp > a.lcp * (1 + MARGEM.lcpFracao) + MARGEM.lcpMs && d.lcp > MARGEM.lcpBom) { estado = 'LCP piorou'; falhas++; }
        if ((d.cls > a.cls + MARGEM.cls && d.cls > MARGEM.clsBom) || d.cls > a.cls + MARGEM.clsSalto) { estado = (estado === 'ok' ? '' : estado + ', ') + 'CLS piorou'; falhas++; }
        else if (d.cls > a.cls + MARGEM.cls) estado = 'CLS um pouco maior, dentro do bom';
      } else if (largura === 820) estado = 'só captura';
      linhas.push(`| ${pagina} | ${largura} | ${a ? a.lcp + ' ms' : 'nova'} | ${d.lcp} ms | ${a ? a.cls : 'nova'} | ${d.cls} | ${estado} |`);
      if (/piorou/.test(estado)) console.log(`::error title=Velocidade::${pagina} a ${largura} px: ${estado} (antes LCP ${a.lcp} ms e CLS ${a.cls}; depois ${d.lcp} ms e ${d.cls}; margem: LCP +${MARGEM.lcpFracao * 100}% e +${MARGEM.lcpMs} ms acima de ${MARGEM.lcpBom} ms; CLS +${MARGEM.cls} acima de ${MARGEM.clsBom}, ou +${MARGEM.clsSalto})`);
    }
  }
  await nav.close(); for (const { s } of Object.values(servidores)) s.close();
  const tabela = linhas.join('\n');
  console.log(tabela);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '## SEO e velocidade (LCP e CLS, mediana de 3)\n\n' + tabela + '\n\nAs capturas (390, 820 e 1024 px, antes e depois) estão no artefato "capturas".\n');
  console.log(falhas ? `Velocidade: ${falhas} piora(s) além da margem.` : 'Velocidade: nada piorou além da margem.');
  process.exit(falhas ? 1 : 0);
}
