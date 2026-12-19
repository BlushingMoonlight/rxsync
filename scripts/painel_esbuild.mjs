// Painel (rxsync-sistema DEC-421): confere que o enxugar da montagem (enxugarJs e enxugarCss, no painel_montar.mjs) não
// muda nada além dos espaços. Monta o painel duas vezes, com e sem o enxugar, passa o código e o estilo das duas pelo
// mesmo minificador de espaços de fora (o esbuild, só nesta conferência: ele não entra no site nem na montagem) e exige
// o mesmo resultado, byte a byte. Quem usa: a Action "Conferir pull request", no job leve, quando o PR mexe no painel.
// Uso (precisa do esbuild): npm install --no-save --no-package-lock esbuild@0.25.12 && node scripts/painel_esbuild.mjs
import { montar } from './painel_montar.mjs';
let esbuild;
try { esbuild = await import('esbuild'); } catch { console.error('Falta o esbuild: npm install --no-save --no-package-lock esbuild@0.25.12'); process.exit(2); }
const partes = html => ({ js: html.match(/<script[^>]*>([\s\S]*?)<\/script>/)[1], css: html.match(/<style[^>]*>([\s\S]*?)<\/style>/)[1] });
const com = partes(montar()), sem = partes(montar({ enxugar: false }));
let falhas = 0;
for (const [nome, loader] of [['código', 'js'], ['estilo', 'css']]) {
  const k = loader;
  const [a, b] = await Promise.all([com[k], sem[k]].map(t => esbuild.transform(t, { loader, minifyWhitespace: true }).then(r => r.code)));
  if (a === b) { console.log(`✓ ${nome}: com e sem o enxugar, o esbuild dá o mesmo resultado (${a.length} bytes; o enxugar tirou ${sem[k].length - com[k].length} bytes)`); continue; }
  falhas++;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  console.log(`✗ ${nome}: com o enxugar, o esbuild dá outro resultado a partir do byte ${i}:\n    com: ${JSON.stringify(a.slice(Math.max(0, i - 60), i + 60))}\n    sem: ${JSON.stringify(b.slice(Math.max(0, i - 60), i + 60))}`);
}
console.log(falhas ? `${falhas} falha(s): o enxugar mudou mais do que espaços (corrija o painel_montar.mjs e o painel_enxugar.mjs).` : 'Tudo certo.');
process.exit(falhas ? 1 : 0);
