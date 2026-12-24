// O estilo da página inicial vai dentro dela (rxsync-sistema DEC-497): o navegador desenha a abertura sem esperar mais dois
// arquivos (numa rede de celular, cerca de 0,2 segundo). A fonte continua nos arquivos assets/ancora/institucional.css, do
// assets/ancora/pecas.css e do assets/css/inicio.css; o <style data-inicio> do index.html é a cópia deles, sem os comentários. Nunca edite a cópia à mão.
// Mudou um dos três: node scripts/inicio_estilo.mjs && node scripts/csp.mjs (o verificar_site.mjs acusa a cópia velha).
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const FONTES = ['assets/ancora/institucional.css', 'assets/ancora/pecas.css', 'assets/css/inicio.css'];
const BLOCO = /<style data-inicio>[\s\S]*?<\/style>/;
export function comEstilo(html) {
  if (!BLOCO.test(html)) throw new Error('index.html: não achei o <style data-inicio>');
  const css = FONTES.map(f => fs.readFileSync(path.join(RAIZ, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n\s*(?=\n)/g, '').trim()).join('\n');
  return html.replace(BLOCO, () => `<style data-inicio>\n${css}\n</style>`);
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const f = path.join(RAIZ, 'index.html'); fs.writeFileSync(f, comEstilo(fs.readFileSync(f, 'utf8'))); console.log('index.html: estilo gravado (rode node scripts/csp.mjs)');
}
