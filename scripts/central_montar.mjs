// Central RXSync: monta central/index.html a partir das partes em central/fonte/ (DEC-068).
// - estilo: assets/ancora/tokens.css (as cores e os tamanhos de todas as telas, rxsync-sistema DEC-156) e depois os .css
//   em ordem de nome, dentro do único <style> (só com as variáveis do Âncora, sem nomes próprios, rxsync-sistema DEC-367);
// - código: todos os .js em ordem de nome, dentro do único <script> (numa função, com 'use strict');
// - regra de segurança (CSP): resumo SHA-256 do <script> e do <style> (scripts/central_csp.mjs).
// - rótulos dos campos: o mapa chave → rótulo do catálogo do painel (painel/fonte/04_campos_dados.js, o "label" de cada
//   "key"), gerado aqui como ROTULOS_PAINEL no começo do código, para a ficha da Central usar os mesmos nomes do painel
//   (ajuste fino AF-10 e AF-11); só o mapa vem, nada mais do painel.
// Rode depois de mudar qualquer parte: node scripts/central_montar.mjs (o verificar_site.mjs confere).
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { cspCentral } from './central_csp.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const FONTE = path.join(RAIZ, 'central', 'fonte');
export const DESTINO = path.join(RAIZ, 'central', 'index.html');
export const TOKENS = path.join(RAIZ, 'assets', 'ancora', 'tokens.css');
// A entrada (o login) igual no painel e na Central (rxsync-sistema DEC-203).
export const ENTRADA = path.join(RAIZ, 'assets', 'ancora', 'entrada.css');
export const CAMPOS_PAINEL = path.join(RAIZ, 'painel', 'fonte', '04_campos_dados.js');

// O mapa chave → rótulo do catálogo do painel (a lista CAMPOS, em JSON, de "const CAMPOS = [" até "\n];").
export function rotulosPainel() {
  const t = fs.readFileSync(CAMPOS_PAINEL, 'utf8').replace(/\r\n/g, '\n');
  const i = t.indexOf('const CAMPOS = ['), j = t.indexOf('\n];', i);
  if (i < 0 || j < 0) throw new Error('Não achei a lista CAMPOS em painel/fonte/04_campos_dados.js.');
  let lista;
  try { lista = JSON.parse(t.slice(i + 'const CAMPOS = '.length, j + 2)); } catch (e) { throw new Error('A lista CAMPOS de painel/fonte/04_campos_dados.js deixou de ser JSON puro (sem vírgula no fim nem comentário): ' + e.message); }
  return Object.fromEntries(lista.map(c => [c.key, c.label]));
}

// Trava (revisão do ajuste fino): todo campo que a ficha edita nos grupos do catálogo tem rótulo, do painel ou da
// própria Central, e todo ROTULOS_PAINEL.x citado existe; senão a montagem para, em vez de mostrar o nome técnico.
export function conferirRotulos(rot) {
  const f = fs.readFileSync(path.join(FONTE, '05_clientes.js'), 'utf8');
  const g = f.match(/const GRUPOS = \{([\s\S]*?)\n\};/), r = f.match(/const ROTULOS = \{([\s\S]*?)\};/);
  if (!g || !r) throw new Error('Não achei GRUPOS ou ROTULOS em central/fonte/05_clientes.js.');
  const proprios = new Set([...r[1].matchAll(/(\w+):/g)].map(m => m[1])), faltam = [];
  for (const m of g[1].matchAll(/\n\s*(assistente|configuracoes|recursos|limites): \[([^\]]*)\]/g))
    for (const k of [...m[2].matchAll(/'(\w+)'/g)].map(x => x[1])) if (!rot[k] && !proprios.has(k)) faltam.push(k);
  const fontes = fs.readdirSync(FONTE).filter(x => x.endsWith('.js')).map(x => fs.readFileSync(path.join(FONTE, x), 'utf8')).join('\n');
  for (const m of fontes.matchAll(/ROTULOS_PAINEL\.(\w+)/g)) if (!rot[m[1]]) faltam.push(m[1]);
  if (faltam.length) throw new Error('Campos sem rótulo na Central (o painel não tem e a Central não define): ' + [...new Set(faltam)].join(', ') + '.');
}

export function montar() {
  const ler = f => fs.readFileSync(path.isAbsolute(f) ? f : path.join(FONTE, f), 'utf8').replace(/\r\n/g, '\n').trimEnd();
  const lista = ext => fs.readdirSync(FONTE).filter(f => f.endsWith(ext)).sort();
  const css = [ler(TOKENS), ler(ENTRADA), ...lista('.css').map(ler)].join('\n');
  const rp = rotulosPainel(); conferirRotulos(rp);
  const rotulos = '// ==== rótulos do painel (gerado pelo central_montar.mjs de painel/fonte/04_campos_dados.js)\nconst ROTULOS_PAINEL = ' + JSON.stringify(rp) + ';\n\n';
  const js = "'use strict';\n(function () {\n" + rotulos + lista('.js').map(f => '// ==== ' + f + '\n' + ler(f)).join('\n\n') + '\n})();';
  for (const [nome, txt] of [['estilo', css], ['código', js]]) if (/<\/(script|style)/i.test(txt)) throw new Error(`O ${nome} da Central não pode conter "</script" nem "</style".`);
  let html = ler('pagina.html') + '\n';
  html = html.replace('{{CSS}}', () => css).replace('{{JS}}', () => js);
  // A fonte, aberta sozinha, não roda nada (default-src 'none'); na Central montada, a regra vira a de verdade.
  return html.replace("default-src 'none'; {{CSP}}", () => cspCentral(html));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  fs.writeFileSync(DESTINO, montar());
  console.log('central/index.html montada a partir de central/fonte/.');
}
