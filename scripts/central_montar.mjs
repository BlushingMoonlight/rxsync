// Central RXSync: monta central/index.html a partir das partes em central/fonte/ (DEC-068).
// - estilo: assets/ancora/tokens.css (as cores e os tamanhos de todas as telas, rxsync-sistema DEC-156) e depois os .css
//   em ordem de nome, dentro do único <style> (os nomes próprios da Central apontam para os do Âncora, entrega 5);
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
  return Object.fromEntries(JSON.parse(t.slice(i + 'const CAMPOS = '.length, j + 2)).map(c => [c.key, c.label]));
}

export function montar() {
  const ler = f => fs.readFileSync(path.isAbsolute(f) ? f : path.join(FONTE, f), 'utf8').replace(/\r\n/g, '\n').trimEnd();
  const lista = ext => fs.readdirSync(FONTE).filter(f => f.endsWith(ext)).sort();
  const css = [ler(TOKENS), ler(ENTRADA), ...lista('.css').map(ler)].join('\n');
  const rotulos = '// ==== rótulos do painel (gerado pelo central_montar.mjs de painel/fonte/04_campos_dados.js)\nconst ROTULOS_PAINEL = ' + JSON.stringify(rotulosPainel()) + ';\n\n';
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
