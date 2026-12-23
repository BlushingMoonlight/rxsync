// Central RXSync: fotos de TODAS as telas nos 4 tamanhos (celular, iPad em pé, iPad deitado, computador) e nos 2 temas
// (claro e escuro), com o servidor SIMULADO (scripts/central_simulado.mjs: nada sai para a internet, dados inventados).
// Confere em cada tela: nenhum ícone maior que 48 px, nenhum texto espremido, nenhuma rolagem para o lado, botões e
// campos com pelo menos 44 px, nenhum "null" ou "undefined" escrito na tela (links do caminho, 32 px), contraste do texto (4,5:1; texto grande 3:1) e nenhum erro no console.
// Uso (precisa do Playwright): node scripts/central_telas.mjs [pasta das fotos]   ·   sem fotos: node scripts/central_telas.mjs - sem-fotos
import fs from 'node:fs';
import { abrirNavegador, servirSite, entrar, medir, CHAVES_LIGADAS } from './central_simulado.mjs';
const OUT = process.argv[2] && process.argv[2] !== '-' ? process.argv[2] : 'fotos-central', FOTOS = process.argv[3] !== 'sem-fotos';
if (FOTOS) fs.mkdirSync(OUT, { recursive: true });
let falhas = 0; const ok = (c, m) => { if (!c) { console.log('✗ ' + m); falhas++; } return c; };
const FICHA = 'Clínica Sorriso Odontologia Integrada';
const TELAS = [['hoje', 'Hoje'], ['clientes', 'Clientes'], ['clientes/CLI-001', FICHA], ['clientes/CLI-001/cobranca', FICHA], ['clientes/CLI-001/recursos', FICHA],
  ['clientes/CLI-001/cadastro', FICHA, 'protegidos'], ['clientes/CLI-001/historico', FICHA], ['financeiro', 'Financeiro'], ['sistema', 'Saúde do sistema'], ['leads', 'Leads'], ['leads/' + 'a'.repeat(32), 'Clínica Mar Azul · Paulo Reis'], ['crescimento', 'Crescimento'],
  ['crescimento/90', 'Crescimento'], ['uso', 'Uso e limites'], ['avisos', 'Avisos'], ['agregados', 'Agregados de pacientes'], ['seguranca', 'Segurança'], ['seguranca/registro', 'Segurança'],
  ['api', 'API (Enterprise)'], ['ajustes', 'Ajustes da Central'], ['mais', 'Mais'], ['clientes/CLI-001/cobranca', FICHA, 'janela'],
  // IA da Central e Métricas (rxsync-sistema sql/061, DEC-145 e DEC-146): a tela Métricas e o assistente aberto, com uma
  // resposta e as 3 propostas (níveis 1, 2 e 3), em cima da ficha da clínica.
  ['metricas', 'Métricas'], ['clientes/CLI-001', FICHA, 'assistente'],
  // O programa de indicação (rxsync-sistema sql/147, DEC-297): a lista, a indicação e a janela do "Vale".
  ['financeiro/indicacoes', 'Indicações'], ['financeiro/indicacoes/31', 'Clínica Aurora → Aurora Centro'], ['financeiro/indicacoes/31', 'Clínica Aurora → Aurora Centro', 'vale']];
const APARELHOS = [['celular', { width: 390, height: 844 }, true], ['ipad_em_pe', { width: 820, height: 1180 }, true], ['ipad_deitado', { width: 1180, height: 820 }, true], ['computador', { width: 1440, height: 900 }, false]];
const TEMAS = ['claro', 'escuro'];

const site = await servirSite(); const browser = await abrirNavegador();
let fotos = 0;
for (const tema of TEMAS) for (const [nomeAp, vp, toque] of APARELHOS) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: nomeAp === 'celular', hasTouch: toque, colorScheme: tema === 'claro' ? 'light' : 'dark' });
  const page = await ctx.newPage(); const erros = [];
  page.on('pageerror', e => erros.push(String(e))); page.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  const pre = `${nomeAp}_${tema}`;
  await entrar(page, site.base, CHAVES_LIGADAS(), []);
  let n = 0;
  for (const [rota, titulo, extra] of TELAS) {
    n++;
    if (rota === 'mais' && nomeAp !== 'celular') continue;
    await page.evaluate(() => { const j = document.querySelector('#camada .janela'); if (j) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
    await page.evaluate(() => { const f = document.querySelector('#assistente [aria-label="Fechar o assistente"]'); if (f) f.click(); });
    await page.evaluate(r => { location.hash = r; }, rota);
    await page.waitForFunction(t => document.title.startsWith(t) && !document.querySelector('#conteudo .esq'), titulo, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(200);
    if (extra === 'protegidos') { await page.getByRole('button', { name: 'Mostrar os dados protegidos' }).click(); await page.waitForSelector('[data-sensivel]'); }
    if (extra === 'assistente') { await page.locator('#btn-assistente').click(); await page.fill('#ia-texto', 'Quantas clínicas estão no ar?'); await page.click('#ia-enviar');
      await page.waitForSelector('#assistente .ia-proposta'); await page.waitForTimeout(250); }
    if (extra === 'vale') { await page.getByRole('button', { name: 'Vale', exact: true }).first().click(); await page.waitForSelector('#camada .janela'); await page.waitForTimeout(250); }
    if (extra === 'janela') { await page.getByRole('button', { name: 'Trocar o plano' }).first().click(); await page.waitForSelector('#camada .janela'); await page.waitForTimeout(250); }
    await page.evaluate(() => document.querySelectorAll('#conteudo details').forEach(d => { d.open = true; }));
    const med = await page.evaluate(medir);
    const titOk = await page.evaluate(t => document.title.startsWith(t), titulo);
    const onde = `${pre} ${rota}${extra ? ' (' + extra + ')' : ''}`;
    ok(titOk, `${onde}: a tela não abriu (título "${await page.title()}")`);
    ok(!med.grandes.length, `${onde}: ícone maior que 48 px: ${JSON.stringify(med.grandes)}`);
    ok(!med.espremidos.length, `${onde}: texto espremido: ${JSON.stringify(med.espremidos)}`);
    ok(!med.lixo.length, `${onde}: texto quebrado na tela: ${med.lixo.join(', ')}`);
    ok(!med.rolagem, `${onde}: rolagem para o lado`);
    ok(!med.pequenos.length, `${onde}: alvo de toque pequeno: ${JSON.stringify(med.pequenos)}`);
    ok(!med.baixos.length, `${onde}: contraste baixo: ${JSON.stringify(med.baixos)}`);
    if (FOTOS) {
      // Foto da página inteira: a janela do navegador cresce até a altura da página (assim a barra de baixo e o menu
      // lateral ficam no lugar certo, em vez de aparecerem no meio da foto). A janela de confirmação sai do tamanho da tela.
      const alto = extra === 'janela' || extra === 'assistente' ? vp.height : Math.max(vp.height, await page.evaluate(() => document.documentElement.scrollHeight));
      if (alto !== vp.height) { await page.setViewportSize({ width: vp.width, height: alto }); await page.waitForTimeout(150); }
      await page.screenshot({ path: `${OUT}/${pre}_${String(n).padStart(2, '0')}_${rota.replace(/\//g, '-')}${extra ? '_' + extra : ''}.png` }); fotos++;
      if (alto !== vp.height) await page.setViewportSize(vp);
    }
  }
  ok(!erros.length, `${pre}: erro no console: ${erros.join(' | ')}`);
  await ctx.close();
}
await browser.close(); site.fechar();
console.log(`${fotos} fotos. ` + (falhas ? falhas + ' falha(s).' : 'Tudo certo: ícones até 48 px, nada espremido, sem rolagem para o lado, alvos de toque e contraste.'));
process.exit(falhas ? 1 : 0);
