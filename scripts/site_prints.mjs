// As telas grandes do painel no site (rxsync-sistema DEC-497): as da página inicial ("O painel da clínica")
// e as da página do painel. São fotos do próprio painel (painel/index.html), com o servidor
// SIMULADO e a clínica inventada do scripts/painel_prints.mjs; nada sai para a internet e nenhum dado é de cliente. Na
// inicial, a clínica é a "Clínica Bem Estar", da Dra. Ana, a mesma da conversa de exemplo. Na página do painel, é a "Clínica Exemplo", a mesma do chat dela.
// Grava assets/painel-da-clinica/<nome>.webp (WebP feito pelo próprio Chrome, sem programa a instalar) e o
// site-prints.json, com o resumo (SHA-256) do painel/index.html (o verificar_site.mjs avisa quando o painel mudar)
// Quando o painel mudar: node scripts/site_prints.mjs (e confira as fotos no PR). Só algumas: node scripts/site_prints.mjs hoje,agenda
// É uma ferramenta, não um teste (fica na lista FERRAMENTAS do testes_tela.mjs).
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
import { abrirNavegador, servirSite } from './central_simulado.mjs';
import { N8N, AGORA, responder, mascarar } from './painel_prints.mjs';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SAIDA = path.join(RAIZ, 'assets', 'painel-da-clinica');
const bemEstar = r => JSON.parse(JSON.stringify(r).replaceAll('Dra. Clara', 'Dra. Ana').replaceAll('Clínica Exemplo', 'Clínica Bem Estar').replaceAll('clara@clinica', 'ana@clinica'));

function dados(caminho, b, foto) {
  const r = foto.exemplo ? responder(caminho, b) : bemEstar(responder(caminho, b));
  if (b.acao === 'indicadores') delete r.data.pesquisa;
  if (b.acao === 'abrir') r.editaveis = { ...r.editaveis, func_lembretes: 'SIM', lembrete_horarios: '24,2' };   // o site vende o lembrete: a foto o mostra ligado
  return r;
}
const verDia = async p => { const v = p.locator('#calVisao'); if (await v.count()) { await v.selectOption('dia'); await p.waitForTimeout(600); } };
const descer = px => async p => { await p.waitForTimeout(1500); await p.evaluate(y => { scrollTo(0, y); document.querySelectorAll('main, #app, .conteudo').forEach(e => { e.scrollTop = y; }); }, px); await p.waitForTimeout(2000); };
const COMPUTADOR = [1280, 860], INICIAL = [1280, 800], CELULAR = [390, 744];   // as da inicial são mais baixas: a tela inteira cabe na seção, sem corte
// Cada foto: a tela, o tamanho da janela, a hora, o que fazer antes e os arquivos que saem dela ([nome, largura] ou, no
// recorte, [nome, largura, [x, y, largura, altura]], em pontos da foto, que tem o dobro da janela).
const FOTOS = [
  { nome: 'hoje', rota: 'hoje', tela: [1180, 738],   // nesta largura, os três números de 30 dias ficam um embaixo do outro, sem espaço vazio
    sai: [['hoje-pc', 1840]] },
  { nome: 'agenda', rota: 'agenda', tela: INICIAL, sai: [['agenda-pc', 1840]] },
  { nome: 'pacientes', rota: 'pacientes', tela: INICIAL, sai: [['pacientes-pc', 1840]] },
  { nome: 'resultados', rota: 'resultados', tela: INICIAL, antes: descer(215), sai: [['resultados-pc', 1840]] },
  { nome: 'c-hoje', rota: 'hoje', tela: CELULAR, sai: [['hoje-cel', 780]] },
  { nome: 'c-agenda', rota: 'agenda', tela: CELULAR, antes: verDia, sai: [['agenda-cel', 780]] },
  { nome: 'c-pacientes', rota: 'pacientes', tela: CELULAR, sai: [['pacientes-cel', 780]] },
  { nome: 'c-resultados', rota: 'resultados', tela: CELULAR, sai: [['resultados-cel', 780]] },
  // a página do painel (/painel-da-clinica/): as mesmas telas, na "Clínica Exemplo"
  ...[['hoje', 'hoje'], ['agenda', 'agenda'], ['valores', 'assistente/valores'], ['resultados', 'resultados', descer(170)], ['pacientes', 'pacientes'], ['equipe', 'conta/equipe'], ['receber', 'agenda/horarios/pagamento']]
    .map(([n, rota, antes]) => ({ nome: 'g-' + n, rota, tela: COMPUTADOR, antes, exemplo: true, sai: [[n + '-grande', 1840]] }))
];

const so = process.argv[2] ? process.argv[2].split(',') : null, resumoArq = path.join(SAIDA, 'site-prints.json');
const site = await servirSite(), browser = await abrirNavegador();
const antigo = fs.existsSync(resumoArq) ? JSON.parse(fs.readFileSync(resumoArq, 'utf8')) : {}, medidas = Object.fromEntries(Object.entries(antigo.prints || {}).filter(([n]) => fs.existsSync(path.join(SAIDA, n + '.webp'))));
for (const foto of FOTOS) {
  if (so && !so.includes(foto.nome)) continue;
  const [width, height] = foto.tela;
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, reducedMotion: 'reduce', colorScheme: 'light', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
  await ctx.clock.setFixedTime(AGORA);
  await ctx.addInitScript(() => {
    let C; Object.defineProperty(window, 'Chart', { configurable: true, get() { return C; }, set(v) { C = v; try { v.defaults.animation = false; } catch { /* sem gráfico */ } } });   // o gráfico sai pronto
    sessionStorage.setItem('painel_sessao', 'e'.repeat(64)); localStorage.setItem('painel_instalar_depois', String(Date.now()));
  });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => {
    const q = r.request(); if (!q.url().startsWith(N8N)) return r.abort();
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
    let b = {}; try { b = JSON.parse(q.postData() || '{}'); } catch { /* corpo vazio */ }
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(dados(q.url().slice(N8N.length), b, foto)) });
  });
  const p = await ctx.newPage(); p.setDefaultTimeout(15000);
  await p.goto(site.base + '/painel/#' + foto.rota); await p.locator('#app').waitFor({ state: 'visible' }); await p.waitForTimeout(1200);
  if (foto.antes) await foto.antes(p);
  await p.evaluate(mascarar);
  // o balão do assistente de gestão fica fora da foto: ele cobriria a tela
  await p.evaluate(() => document.querySelectorAll('button, a').forEach(e => { const c = e.getBoundingClientRect(); if (getComputedStyle(e).position === 'fixed' && (c.width < 80 && c.top > 600 || /Assistente de gestão/.test(e.textContent))) e.style.visibility = 'hidden'; }));
  // na inicial, nada cortado no meio: a linha ou o cartão que passaria da borda de baixo (ou da barra do celular) sai da foto, e o
  // botão flutuante do celular também, que cobriria a lista
  if (!foto.exemplo) await p.evaluate(() => {
    const cel = innerWidth < 700, fixo = e => { for (let x = e; x && x !== document.body; x = x.parentElement) if (/fixed|sticky/.test(getComputedStyle(x).position)) return x; return null; };
    let limite = innerHeight;
    if (cel) for (const e of document.querySelectorAll('nav, button, a')) { const f = fixo(e); if (!f) continue; const c = f.getBoundingClientRect(); if (c.bottom >= innerHeight - 1 && c.height < 100 && c.width > innerWidth * 0.9) limite = Math.min(limite, c.top); else if (c.top > innerHeight / 2) f.style.visibility = 'hidden'; }
    const visitar = e => { for (const x of e.children) { const c = x.getBoundingClientRect(); if (fixo(x) === x && c.top > 0 || !c.height || c.top >= limite || c.bottom <= limite + 1) continue; if (c.top > limite - 70 || c.height < 200 && c.top > 100) x.style.visibility = 'hidden'; else visitar(x); } };
    visitar(document.body);
  });
  const png = await p.screenshot({ type: 'png' });
  for (const [nome, largura, corte] of foto.sai) {
    const [w, h, b64] = await p.evaluate(async ([b64, largura, corte]) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
      const [x, y, cw, ch] = corte || [0, 0, img.width, img.height];
      const c = document.createElement('canvas'); c.width = largura; c.height = Math.round(ch * largura / cw);
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, x, y, cw, ch, 0, 0, c.width, c.height);
      return [c.width, c.height, c.toDataURL('image/webp', 0.7).split(',')[1]];
    }, [png.toString('base64'), largura, corte || null]);
    fs.writeFileSync(path.join(SAIDA, nome + '.webp'), Buffer.from(b64, 'base64')); medidas[nome] = `${w}x${h}`;
    console.log(`✓ ${nome}: ${w}×${h}, ${Math.round(b64.length * 0.75 / 1024)} KB`);
  }
  await ctx.close();
}
await browser.close(); site.fechar();
const painel_sha256 = crypto.createHash('sha256').update(fs.readFileSync(path.join(RAIZ, 'painel', 'index.html'))).digest('hex');
fs.writeFileSync(resumoArq, JSON.stringify({ _sobre: 'Gerado por node scripts/site_prints.mjs. painel_sha256 é o painel/index.html do dia das fotos: o verificar_site.mjs avisa quando o painel mudar.', painel_sha256, prints: medidas }, null, 2) + '\n');
