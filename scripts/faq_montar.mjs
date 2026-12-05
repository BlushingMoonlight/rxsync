// Monta o FAQ da página inicial (index.html): as perguntas e respostas de cada aba e o FAQPage dos dados estruturados,
// a partir do scripts/faq.json (gerado do conhecimento da Maria, maria/conhecimento.md do rxsync-sistema, pelo
// node scripts/maria_conhecimento.mjs --faq de lá; DEC-258 do rxsync-sistema) e do scripts/faq_abas.json (as abas e a
// ordem). O texto do FAQ muda lá, por PR; aqui só se copia o faq.json e se monta de novo. Nunca edite o FAQ à mão.
// Uso: node scripts/faq_montar.mjs (grava o index.html) · node scripts/faq_montar.mjs --conferir (só confere; o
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

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const atual = fs.readFileSync('index.html', 'utf8'), novo = montar(atual);
  if (process.argv[2] === '--conferir') { if (novo !== atual) { console.log('❌ index.html: o FAQ não bate com o scripts/faq.json; rode node scripts/faq_montar.mjs'); process.exit(1); } console.log('FAQ: igual ao scripts/faq.json.'); }
  else { fs.writeFileSync('index.html', novo); console.log(novo === atual ? 'FAQ: nada mudou.' : 'FAQ montado no index.html a partir do scripts/faq.json.'); }
}
