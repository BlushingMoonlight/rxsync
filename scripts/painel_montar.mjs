// Painel da clínica: monta painel/index.html a partir das partes em painel/fonte/ (rxsync-sistema DEC-156), como a Central.
// - estilo: assets/ancora/tokens.css (o único arquivo de cores e tamanhos) e depois os .css da fonte, em ordem de nome;
// - código: todos os .js em ordem de nome, dentro do único <script> (numa função, com 'use strict'); as linhas que são só
//   comentário, os comentários do CSS e o recuo das linhas ficam na fonte e não vão para a página (o peso, até 400 KB;
//   nenhum texto do código passa por várias linhas);
// - o peso (rxsync-sistema DEC-421): a página leva o código e o estilo sem os espaços que não fazem diferença (enxugarJs e
//   enxugarCss, abaixo); os textos entre aspas, os nomes e as quebras de linha ficam iguais, e a fonte fica como está;
// - regra de segurança (CSP): resumo SHA-256 do <script> e do <style> (scripts/csp.mjs, PAGINAS['painel/index.html']).
// Rode depois de mudar qualquer parte: node scripts/painel_montar.mjs (o verificar_site.mjs confere).
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { cspPagina, PAGINAS } from './csp.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const FONTE = path.join(RAIZ, 'painel', 'fonte');
export const TOKENS = path.join(RAIZ, 'assets', 'ancora', 'tokens.css');
// A entrada (o login) igual no painel e na Central (rxsync-sistema DEC-203).
export const ENTRADA = path.join(RAIZ, 'assets', 'ancora', 'entrada.css');
export const DESTINO = path.join(RAIZ, 'painel', 'index.html');

// enxugar: false monta sem o enxugarJs e o enxugarCss (só para o painel_esbuild.mjs conferir que eles não mudam nada).
export function montar({ enxugar = true } = {}) {
  const xJs = enxugar ? enxugarJs : t => t, xCss = enxugar ? enxugarCss : t => t;
  const ler = f => fs.readFileSync(path.isAbsolute(f) ? f : path.join(FONTE, f), 'utf8').replace(/\r\n/g, '\n').trimEnd();
  const lista = ext => fs.readdirSync(FONTE).filter(f => f.endsWith(ext)).sort();
  // O peso (rxsync-sistema DEC-363, o arrastar para remarcar): a página não leva os comentários do CSS nem o recuo das
  // linhas; as fontes ficam como estão. Nenhum texto do código nem do CSS passa por várias linhas nem contém "/*".
  // A montagem para com erro se uma fonte tiver texto de várias linhas (a barra no fim da linha) ou template literal
  // (a crase): tirar o recuo mudaria esse texto sem aviso.
  const conferir = (f, t) => t.split('\n').forEach((l, i) => {
    if (/^\s*\/\//.test(l)) return;
    if (l.includes('`')) throw new Error(`${f}, linha ${i + 1}: template literal (crase) no painel; use aspas simples numa linha só.`);
    if (/\\$/.test(l)) throw new Error(`${f}, linha ${i + 1}: texto de várias linhas (barra no fim da linha) no painel; deixe numa linha só.`);
  });
  for (const f of [TOKENS, ENTRADA, ...lista('.css'), ...lista('.js')]) conferir(path.basename(f), ler(f));
  const enxuto = t => t.split('\n').map(l => l.trim()).filter(Boolean).join('\n');
  const css = xCss(enxuto([ler(TOKENS), ler(ENTRADA), ...lista('.css').map(ler)].join('\n').replace(/\/\*[\s\S]*?\*\//g, '')));
  const semComentario = t => enxuto(t.split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n'));
  const js = "'use strict';\n(function () {\n" + lista('.js').map(f => '// ==== ' + f + '\n' + xJs(semComentario(ler(f)), f)).join('\n\n') + '\n})();';
  for (const [nome, txt] of [['estilo', css], ['código', js]]) if (/<\/(script|style)/i.test(txt)) throw new Error(`O ${nome} do painel não pode conter "</script" nem "</style".`);
  let html = ler('pagina.html') + '\n';
  html = html.replace('{{CSS}}', () => css).replace('{{JS}}', () => js);
  // A fonte, aberta sozinha, não roda nada (default-src 'none'); no painel montado, a regra vira a de verdade.
  return html.replace("default-src 'none'; {{CSP}}", () => cspPagina(html, PAGINAS['painel/index.html']));
}

// O peso (rxsync-sistema DEC-421): tira do código os espaços e os comentários do fim da linha que não mudam nada. Lê o
// código pedaço por pedaço: o texto entre aspas e a expressão regular passam inteiros; o espaço entre duas palavras
// (return x, const a) fica; o espaço que juntaria dois sinais num só (a + +b, a - -b) fica; as quebras de linha ficam
// (nada muda no ponto e vírgula automático). Qualquer dúvida (aspas sem fim, ou uma barra que pode ser divisão ou
// expressão regular) para a montagem com erro, em vez de adivinhar. A barra é ambígua para esta leitura: depois de }
// (fim de bloco ou de objeto), depois do ) de if, while, for ou with (no JavaScript, ali começa uma expressão regular) e
// no começo de uma linha que vem depois de um valor (no JavaScript, ali é divisão). Nesses casos, escreva a expressão
// regular numa constante ou entre parênteses, ou junte a divisão na linha de cima. O teste é o painel_enxugar.mjs.
const PALAVRA = /[\w$\u0080-\uffff]/;
const ANTES_DE_REGEX = new Set(['return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'throw', 'case', 'do', 'else', 'yield', 'await']);
const CONTROLE = new Set(['if', 'while', 'for', 'with']);
export function enxugarJs(src, nome = 'código') {
  let out = '', i = 0, ult = '', palavra = '', espaco = false, linha = 1, fecha = '', antes = null;
  const n = src.length, parens = [];
  const ambigua = motivo => { throw new Error(`${nome}, linha ${linha}: barra ambígua (${motivo}); a montagem não adivinha se é divisão ou expressão regular. Escreva a expressão regular numa constante ou entre parênteses, ou junte a divisão na linha de cima.`); };
  const emitir = (t, tipo) => {
    if (espaco && out && !out.endsWith('\n')) {
      const a = out[out.length - 1], b = t[0];
      if ((PALAVRA.test(a) && PALAVRA.test(b)) || ((a === '+' || a === '-') && a === b) || (a === '/' && (b === '/' || b === '*'))) out += ' ';
    }
    espaco = false; out += t; ult = tipo;
  };
  while (i < n) {
    const c = src[i];
    if (c === ' ' || c === '\t') { espaco = true; i++; continue; }
    if (c === '\n') { if (out && !out.endsWith('\n')) out += '\n'; if (ult !== 'linha') antes = { ult, palavra }; espaco = false; ult = 'linha'; linha++; i++; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { const j = src.indexOf('*/', i + 2); if (j < 0) throw new Error(nome + ': comentário /* sem fim'); linha += src.slice(i, j).split('\n').length - 1; espaco = true; i = j + 2; continue; }
    if (c === '\'' || c === '"') {
      let j = i + 1; while (j < n && src[j] !== c) { if (src[j] === '\\') j++; if (src[j] === '\n') throw new Error(nome + ': texto entre aspas sem fim'); j++; }
      if (j >= n) throw new Error(nome + ': texto entre aspas sem fim');
      emitir(src.slice(i, j + 1), 'texto'); i = j + 1; continue;
    }
    if (c === '/') {
      if (ult === 'fecha' && fecha === '}') ambigua('depois de }');
      if (ult === 'fecha' && fecha === 'controle') ambigua('depois do ) de if, while, for ou with');
      if (ult === 'linha' && antes && (['numero', 'texto', 'fecha', 'regex'].includes(antes.ult) || (antes.ult === 'palavra' && !ANTES_DE_REGEX.has(antes.palavra)))) ambigua('no começo da linha, depois de um valor');
    }
    if (c === '/' && !(ult === 'palavra' && !ANTES_DE_REGEX.has(palavra)) && !['numero', 'texto', 'fecha', 'regex'].includes(ult)) {
      let j = i + 1, classe = false;
      while (j < n && (classe || src[j] !== '/')) { if (src[j] === '\\') j++; else if (src[j] === '[') classe = true; else if (src[j] === ']') classe = false; if (src[j] === '\n') throw new Error(nome + ': expressão regular sem fim'); j++; }
      j++; while (j < n && /[a-z]/.test(src[j])) j++;
      emitir(src.slice(i, j), 'regex'); i = j; continue;
    }
    if (PALAVRA.test(c)) {
      let j = i; while (j < n && PALAVRA.test(src[j])) j++;
      const t = src.slice(i, j); palavra = t; emitir(t, /^\d/.test(t) ? 'numero' : 'palavra'); i = j; continue;
    }
    if (c === '(') parens.push(ult === 'palavra' && CONTROLE.has(palavra));
    fecha = c === ')' ? (parens.pop() ? 'controle' : ')') : c;
    emitir(c, c === ')' || c === ']' || c === '}' ? 'fecha' : 'sinal'); i++;
  }
  return out.trimEnd();
}
// O estilo: tira o espaço em volta de { } ; , > e depois de :, e o ; antes de }. O texto entre aspas e o valor das
// variáveis (--nome: valor) passam inteiros; o espaço antes de : (o seletor ".a :hover") e o do calc() (a + b) ficam.
export function enxugarCss(src) {
  const guardados = [];
  const guardar = t => '\u0000' + (guardados.push(t) - 1) + '\u0000';
  const t = src.replace(/(--[\w-]+\s*:)((?:'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|[^;{}'"])*)/g, (m, nome, valor) => nome.replace(/\s+/g, '') + guardar(valor))
    .replace(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"/g, guardar);
  return t.replace(/\s+/g, ' ').replace(/\s*([{};,>])\s*/g, '$1').replace(/:\s+/g, ':').replace(/;}/g, '}').trim()
    .replace(/\u0000(\d+)\u0000/g, (m, k) => guardados[+k]);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  fs.writeFileSync(DESTINO, montar());
  console.log('painel/index.html montado a partir de painel/fonte/.');
}
