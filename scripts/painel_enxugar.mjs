// O teste de unidade do enxugarJs e do enxugarCss (scripts/painel_montar.mjs, rxsync-sistema DEC-421): os casos-limite
// do que a montagem tira do código e do estilo do painel. Sem navegador e sem rede, roda em menos de um segundo.
// Quem usa: o verificar_site.mjs, em todo pull request (pela função casosEnxugar), e quem quiser rodar sozinho.
// Uso: node scripts/painel_enxugar.mjs
import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { enxugarJs, enxugarCss } from './painel_montar.mjs';

// [o caso, a entrada, o que sai]. No código, o que sai também roda igual à entrada (a mesma resposta das duas).
const JS = [
  ['aspas simples com escape e espaços', "const s = 'a  b\\' c' ;", "const s='a  b\\' c';"],
  ['aspas duplas com // e /* dentro', 'const t = "x // y /* z" ;', 'const t="x // y /* z";'],
  ['expressão regular com espaços', "const r = 'q a  b q'.replace(/ a  b /g, '-');", "const r='q a  b q'.replace(/ a  b /g,'-');"],
  ['expressão regular depois de return', 'const f = s => { return / x /.test(s); };', 'const f=s=>{return/ x /.test(s);};'],
  ['expressão regular com / dentro da classe', "const r = /[/ ]/.test('a b');", "const r=/[/ ]/.test('a b');"],
  ['expressão regular dentro de if (', "let r = 0; if (/ a /.test(' a ')) r = 1;", "let r=0;if(/ a /.test(' a '))r=1;"],
  ['expressão regular depois de ? e :', "const r = 1 ? / a b / : / c /;", 'const r=1?/ a b /:/ c /;'],
  ['divisão depois de )', 'const a = 3, b = 5; const r = (a + b) / 2;', 'const a=3,b=5;const r=(a+b)/2;'],
  ['divisões seguidas', 'const a = 8, b = 2; const r = a / 2 / b;', 'const a=8,b=2;const r=a/2/b;'],
  ['a - -b', 'const a = 1, b = 2; const r = a - -b;', 'const a=1,b=2;const r=a- -b;'],
  ['a + ++b', 'let a = 1, b = 2; const r = a + ++b;', 'let a=1,b=2;const r=a+ ++b;'],
  ['a - --b e a+ +b', 'let a = 1, b = 2; const r = [a - --b, a + +b];', 'let a=1,b=2;const r=[a- --b,a+ +b];'],
  ['ponto e vírgula automático: as linhas ficam', 'let a = 1\nlet b = a\nconst r = b', 'let a=1\nlet b=a\nconst r=b'],
  ['ponto e vírgula automático depois de return', 'const f = () => {\nreturn\n1\n}; const r = f();', 'const f=()=>{\nreturn\n1\n};const r=f();'],
  ['comentário do fim da linha e /* */', 'const a = 1; // nota\nconst r = /* x */ a;', 'const a=1;\nconst r=a;'],
  ['palavras juntas por espaço', "const r = typeof 'a' + typeof 1;", "const r=typeof'a'+typeof 1;"],
];
// O caso ambíguo: a montagem para com erro, em vez de adivinhar.
const AMBIGUO = [
  ['expressão regular depois do ) de if', "let r; const ok = 1; if (ok) / a b/.test('a b');"],
  ['expressão regular depois do ) de while', 'while (x) /a/.test(y);'],
  ['expressão regular depois do ) de for', 'for (;;) / a /.test(y);'],
  ['expressão regular depois do ) de with', 'with (o) / a /.test(y);'],
  ['barra depois de }', 'const f = () => {} / a b/;'],
  ['barra no começo da linha, depois de um valor', 'const r = a\n/ b /g'],
  ['barra no começo da linha, depois de )', 'const r = f()\n/ 2'],
];
const ERRO = [
  ['aspas sem fim', "const s = 'abc;"],
  ['expressão regular sem fim', 'const r = / abc\n;'],
  ['comentário /* sem fim', 'const a = 1; /* abc'],
];
const CSS = [
  ['em volta de { } ; , > e depois de :', '.a , .b > .c { color: red ; margin: 0 ; }', '.a,.b>.c{color:red;margin:0}'],
  ['espaço antes de : no seletor fica', '.a :hover { color: red; }', '.a :hover{color:red}'],
  ['calc() com espaços', '.a { width: calc(100% - 2px); }', '.a{width:calc(100% - 2px)}'],
  ['calc() com + e -', '.a { width: calc(var(--x) + -2px); }', '.a{width:calc(var(--x) + -2px)}'],
  ['content: com ; { } e espaços', '.a::before { content: "a ; { }  b: c"; }', '.a::before{content:"a ; { }  b: c"}'],
  ['content: com aspas simples e escape', ".a::after { content: 'x \\' ;  y'; }", ".a::after{content:'x \\' ;  y'}"],
  ['--var: o valor passa inteiro', ':root { --x : 1px  2px ; --y: "a ; b"; }', ':root{--x: 1px  2px ;--y: "a ; b"}'],
  ['@media', '@media (min-width: 768px) and (max-width: 1024px) { .a { b: c; } }', '@media (min-width:768px) and (max-width:1024px){.a{b:c}}'],
  ['quebras de linha viram um espaço', '.a\n.b {\n  color: red;\n}', '.a .b{color:red}'],
];

// O que a expressão do código devolve (a variável r, quando existe), para conferir que a saída roda igual à entrada.
const rodar = src => { try { return JSON.stringify(new Function(src + '\n;return typeof r === "undefined" ? null : r;')()); } catch (e) { return 'erro: ' + e.name; } };

export function casosEnxugar() {
  const falhas = [];
  for (const [caso, ent, esp] of JS) {
    let sai; try { sai = enxugarJs(ent, 'teste'); } catch (e) { falhas.push(`enxugarJs, ${caso}: parou com erro (${e.message})`); continue; }
    if (sai !== esp) falhas.push(`enxugarJs, ${caso}: saiu ${JSON.stringify(sai)}, esperado ${JSON.stringify(esp)}`);
    else if (rodar(ent) !== rodar(sai)) falhas.push(`enxugarJs, ${caso}: a saída roda diferente da entrada (${rodar(ent)} e ${rodar(sai)})`);
  }
  for (const [caso, ent] of AMBIGUO) {
    let msg = ''; try { enxugarJs(ent, 'teste'); } catch (e) { msg = e.message; }
    if (!/barra ambígua/.test(msg)) falhas.push(`enxugarJs, ${caso}: devia parar com "barra ambígua"` + (msg ? `, parou com: ${msg}` : ', e passou'));
  }
  for (const [caso, ent] of ERRO) {
    let parou = false; try { enxugarJs(ent, 'teste'); } catch (e) { parou = true; }
    if (!parou) falhas.push(`enxugarJs, ${caso}: devia parar com erro`);
  }
  for (const [caso, ent, esp] of CSS) {
    const sai = enxugarCss(ent);
    if (sai !== esp) falhas.push(`enxugarCss, ${caso}: saiu ${JSON.stringify(sai)}, esperado ${JSON.stringify(esp)}`);
  }
  return { total: JS.length + AMBIGUO.length + ERRO.length + CSS.length, falhas };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const { total, falhas } = casosEnxugar();
  for (const f of falhas) console.log('✗ ' + f);
  console.log(falhas.length ? `${falhas.length} de ${total} caso(s) falharam.` : `Tudo certo: ${total} casos do enxugarJs e do enxugarCss.`);
  process.exit(falhas.length ? 1 : 0);
}
