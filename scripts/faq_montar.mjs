// Monta o FAQ da página inicial (index.html): as perguntas e respostas de cada aba e o FAQPage dos dados estruturados,
// a partir do scripts/faq.json (gerado do conhecimento da Maria, maria/conhecimento.md do rxsync-sistema, pelo
// node scripts/maria_conhecimento.mjs --faq de lá; DEC-258 do rxsync-sistema) e do scripts/faq_abas.json (as abas e a
// ordem). O texto do FAQ muda lá, por PR; aqui só se copia o faq.json e se monta de novo. Nunca edite o FAQ à mão.
// As perguntas de preço da página /precos/ (precos/index.html) saem do mesmo arquivo, pela lista "pagina_precos" do
// faq_abas.json, entre as marcas "perguntas de preço" (montarPrecos).
// Uso: node scripts/faq_montar.mjs (grava o index.html e o precos/index.html) · node scripts/faq_montar.mjs --conferir (só confere; o
// verificar_site.mjs chama o mesmo e acusa o FAQ diferente do arquivo).
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\u00a0/g, '&nbsp;');
const SETA = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
const jsonTexto = s => JSON.stringify(s).replace(/ /g, '\\u00a0');

export function montar(html = fs.readFileSync('index.html', 'utf8')) {
  const faq = JSON.parse(fs.readFileSync('scripts/faq.json', 'utf8')).respostas, abas = JSON.parse(fs.readFileSync('scripts/faq_abas.json', 'utf8')).abas;
  const por = Object.fromEntries(faq.map(r => [r.id, r])), usados = abas.flatMap(a => a.ids);
  const faltam = faq.filter(r => !usados.includes(r.id)).map(r => r.id), sobram = usados.filter(id => !por[id]);
  if (faltam.length || sobram.length) throw new Error(`scripts/faq_abas.json: ${faltam.length ? 'falta pôr numa aba ' + faltam.join(', ') : ''}${sobram.length ? ' não existe no faq.json: ' + sobram.join(', ') : ''}`);
  // As abas (os botões ficam como estão; aqui só os painéis).
  const paineis = abas.map((a, i) => `<div class="faq-panel${i ? ' hidden' : ''}" id="faq-panel-${i}" role="tabpanel" aria-labelledby="faq-tab-${i}">\n` +
    a.ids.map((id, j) => `        <div class="faq-item">\n          <button type="button" data-faq aria-expanded="false" aria-controls="faq-r-${i}-${j}">${esc(por[id].pergunta)}${SETA}</button>\n` +
      `          <div class="faq-content" id="faq-r-${i}-${j}"><div><p>${esc(por[id].resposta)}</p></div></div>\n        </div>\n`).join('') + '      </div>\n      ').join('');
  const ini = html.indexOf('<div class="faq-panel" id="faq-panel-0"'), fim = html.indexOf('<p class="faq-mais">');
  if (ini < 0 || fim < ini) throw new Error('index.html: não achei o FAQ (faq-panel-0 e faq-mais)');
  let novo = html.slice(0, ini) + paineis + html.slice(fim);
  // O FAQPage dos dados estruturados, na mesma ordem.
  const ld = usados.map(id => `        {\n          "@type": "Question",\n          "name": ${jsonTexto(por[id].pergunta)},\n          "acceptedAnswer": {\n            "@type": "Answer",\n            "text": ${jsonTexto(por[id].resposta)}\n          }\n        }`).join(',\n');
  const k = novo.indexOf('"@type": "FAQPage",'), a0 = novo.indexOf('"mainEntity": [\n', k), a1 = novo.indexOf('\n      ]\n', a0);
  if (k < 0 || a0 < 0 || a1 < 0) throw new Error('index.html: não achei o FAQPage dos dados estruturados');
  novo = novo.slice(0, a0 + '"mainEntity": [\n'.length) + ld + novo.slice(a1);
  return novo;
}

// A página de preços (/precos/): as perguntas de preço, abertas e fechadas com <details> (sem script), na ordem da lista
// "pagina_precos" do faq_abas.json, com o mesmo texto do FAQ da página inicial.
export const PAGINA_PRECOS = 'precos/index.html';
export function montarPrecos(html = fs.readFileSync(PAGINA_PRECOS, 'utf8')) {
  const faq = JSON.parse(fs.readFileSync('scripts/faq.json', 'utf8')).respostas, ids = (JSON.parse(fs.readFileSync('scripts/faq_abas.json', 'utf8')).pagina_precos || {}).ids || [];
  const por = Object.fromEntries(faq.map(r => [r.id, r])), sobram = ids.filter(id => !por[id]);
  if (!ids.length || sobram.length) throw new Error(`scripts/faq_abas.json: a lista pagina_precos ${ids.length ? 'tem id que não existe no faq.json: ' + sobram.join(', ') : 'está vazia'}`);
  const ini = '<!-- perguntas de preço: montadas pelo scripts/faq_montar.mjs a partir do scripts/faq.json (não edite à mão) -->', fim = '<!-- /perguntas de preço -->';
  const a = html.indexOf(ini), b = html.indexOf(fim);
  if (a < 0 || b < a) throw new Error(`${PAGINA_PRECOS}: faltam as marcas das perguntas de preço`);
  const itens = ids.map(id => `    <details class="pergunta">\n      <summary>${esc(por[id].pergunta)}${SETA}</summary>\n      <p>${esc(por[id].resposta)}</p>\n    </details>`).join('\n');
  return html.slice(0, a + ini.length) + '\n' + itens + '\n    ' + html.slice(b);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const conferir = process.argv[2] === '--conferir';
  const paginas = [['index.html', montar]].concat(fs.existsSync(PAGINA_PRECOS) ? [[PAGINA_PRECOS, montarPrecos]] : []);
  let diferentes = 0;
  for (const [arq, fn] of paginas) {
    const atual = fs.readFileSync(arq, 'utf8'), novo = fn(atual);
    if (conferir) { if (novo !== atual) { console.log(`❌ ${arq}: o FAQ não bate com o scripts/faq.json; rode node scripts/faq_montar.mjs`); diferentes++; } }
    else { fs.writeFileSync(arq, novo); console.log(novo === atual ? `${arq}: nada mudou.` : `${arq}: FAQ montado a partir do scripts/faq.json.`); }
  }
  if (conferir) { if (diferentes) process.exit(1); console.log('FAQ: igual ao scripts/faq.json.'); }
}
