// O PDF do material de vendas (material/): o Chromium imprime a página em folhas A4 em pé (794 × 1123 px) e o
// script confere o resultado. O PDF nunca entra no repositório. Roda na Action "Material de vendas" e aqui:
//   npm install --no-save playwright@1.63.0 pdf-lib@1.17.1 && npx playwright install chromium   (uma vez)
//   node scripts/material_pdf.mjs --saida=pasta [--capturas=pasta]
// Recusa: a Inter ou uma imagem que não carregou; texto cortado ou para fora da folha; a página do site rolando para o
// lado a 320, 360, 390 ou 820 px; folha com mais de um quinto vazio (fora a capa); link do sumário para uma página que não
// é a escrita; menos de 12 ou mais de 16 folhas; medida errada; arquivo acima de 10 MB.
// É uma ferramenta, não um teste (fora da lista do testes_tela.mjs).
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
import { abrirNavegador, servirSite } from './central_simulado.mjs';

const MATERIAIS = [['clinica', 'rxsync-para-clinicas.pdf']];   // a pasta em material/ e o nome do PDF
const MB = 1024 * 1024;
const require = createRequire(import.meta.url);
let PDFDocument;
for (const m of ['pdf-lib', '/opt/npm-tools/node_modules/pdf-lib']) { try { ({ PDFDocument } = require(m)); break; } catch { /* tenta o próximo */ } }
if (!PDFDocument) { console.log('Falta o pdf-lib: npm install --no-save pdf-lib@1.17.1'); process.exit(1); }
const arg = nome => { const a = process.argv.find(x => x.startsWith(`--${nome}=`)); return a ? path.resolve(a.slice(nome.length + 3)) : null; };
const saida = arg('saida'), capturas = arg('capturas');
if (!saida) { console.log('Diga a pasta do PDF: --saida=pasta'); process.exit(1); }
for (const d of [saida, capturas].filter(Boolean)) fs.mkdirSync(d, { recursive: true });

let erros = 0;
const erro = m => { erros++; console.log('::error title=Material::' + m); };
const site = await servirSite(), navegador = await abrirNavegador();
for (const [pasta, arquivo] of MATERIAIS) {
  const nome = `material/${pasta}`, url = `${site.base}/${nome}/`;
  const p = await navegador.newPage({ viewport: { width: 794, height: 1123 }, deviceScaleFactor: 2 });
  await p.emulateMedia({ media: 'print' });
  await p.goto(url, { waitUntil: 'networkidle' });
  const info = await p.evaluate(async () => {
    await document.fonts.ready;
    const folhas = [...document.querySelectorAll('.pagina')];
    return {
      titulo: document.title, assunto: document.querySelector('meta[name="description"]').content, autor: document.querySelector('meta[name="author"]').content,
      inter: [...document.fonts].some(f => f.family.replace(/"/g, '') === 'Inter' && f.status === 'loaded'),
      semImagem: [...document.images].filter(i => !i.complete || !i.naturalWidth).map(i => i.getAttribute('src')),
      folhas: folhas.length,
      // cortado: a folha rola por dentro, ou um elemento passa da margem dela (a capa tem a faixa até a borda)
      cortadas: folhas.flatMap((f, i) => {
        const r = f.getBoundingClientRect(), e0 = getComputedStyle(f), lado = parseFloat(e0.paddingLeft) - 1, baixo = parseFloat(e0.paddingBottom) - 1;
        const fora = i && [...f.querySelectorAll('*:not(defs, defs *)')].find(e => { const b = e.getBoundingClientRect(); return b.left < r.left + lado || b.right > r.right - lado || b.bottom > r.bottom - baixo; });
        return f.scrollHeight > f.clientHeight + 1 || fora ? [`${i + 1}${fora ? ` (${fora.tagName.toLowerCase()} "${fora.textContent.trim().slice(0, 40)}")` : ''}`] : [];
      }),
      // o espaço livre entre o último bloco e o rodapé
      vazias: folhas.flatMap((f, i) => { const rod = f.querySelector('.rodape'); if (!i || !rod) return []; const livre = rod.getBoundingClientRect().top - rod.previousElementSibling.getBoundingClientRect().bottom; return livre > f.clientHeight / 5 ? [`${i + 1} (${Math.round(livre)} px livres)`] : []; }),
      sumario: [...document.querySelectorAll('.sumario a')].filter(a => folhas.findIndex(f => '#' + f.id === a.getAttribute('href')) + 1 !== +a.querySelector('.pg').textContent).map(a => a.textContent),
    };
  });
  if (!info.inter) erro(`${nome}: a Inter do site não carregou`);
  for (const i of info.semImagem) erro(`${nome}: a imagem ${i} não carregou`);
  for (const c of info.cortadas) erro(`${nome}: conteúdo cortado ou fora da margem na folha ${c}`);
  for (const v of info.vazias) erro(`${nome}: folha meio vazia: ${v}`);
  for (const l of info.sumario) erro(`${nome}: o sumário aponta para a página errada: ${l}`);
  if (info.folhas < 12 || info.folhas > 16) erro(`${nome}: ${info.folhas} folhas; o material tem de 12 a 16`);
  if (capturas) for (const [i, f] of (await p.$$('.pagina')).entries()) await f.screenshot({ path: path.join(capturas, `${pasta}-${i + 1}.png`) });

  const pdf = await PDFDocument.load(await p.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true, outline: true }), { updateMetadata: false });
  pdf.setTitle(info.titulo, { showInWindowTitleBar: true }); pdf.setAuthor(info.autor); pdf.setSubject(info.assunto); pdf.setLanguage('pt-BR');
  pdf.setCreator('RXSync'); pdf.setProducer('RXSync');
  const bytes = await pdf.save({ useObjectStreams: false });
  const medidas = pdf.getPages().map(f => `${Math.round(f.getWidth() / 0.75)}×${Math.round(f.getHeight() / 0.75)}`);
  if (medidas.length !== info.folhas || pdf.getPages().some(f => Math.abs(f.getWidth() / 0.75 - 794) > 1.5 || Math.abs(f.getHeight() / 0.75 - 1123) > 1.5)) erro(`${nome}: o PDF saiu com as folhas ${medidas.join(', ')}; são ${info.folhas} de 794×1123`);
  if (bytes.length > 10 * MB) erro(`${nome}: o PDF tem ${(bytes.length / MB).toFixed(1)} MB (máximo 10)`);
  fs.writeFileSync(path.join(saida, arquivo), bytes);
  console.log(`${arquivo}: ${medidas.length} folhas, ${(bytes.length / MB).toFixed(2)} MB`);
  await p.close();

  for (const largura of [320, 360, 390, 820]) {
    const t = await navegador.newPage({ viewport: { width: largura, height: 844 } });
    await t.goto(url, { waitUntil: 'networkidle' });
    if (await t.evaluate(() => document.documentElement.scrollWidth > innerWidth)) erro(`${nome}: a ${largura} px, a página rola para o lado`);
    if (capturas) await t.screenshot({ path: path.join(capturas, `${pasta}-tela-${largura}.png`), fullPage: true });
    await t.close();
  }
}
await navegador.close(); site.fechar();
console.log(erros ? `${erros} problema(s) no material.` : 'Material conferido.');
process.exit(erros ? 1 : 0);
