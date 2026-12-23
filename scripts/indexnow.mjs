// Aviso IndexNow: conta ao Bing (e aos outros buscadores do protocolo, https://www.indexnow.org/documentation) quais
// páginas públicas são novas ou mudaram. O Google não usa. Quem roda: a Action "Avisar o IndexNow" depois do push na main.
// - só vai endereço que está no sitemap.xml e não tem noindex; painel, Central, contratar, conectar e teste nunca vão;
// - espera o GitHub Pages publicar (a página no ar igual à do repositório) e só manda o que responde 200;
// - a chave é pública pela própria regra do protocolo: o arquivo <chave>.txt na raiz do site, com a chave dentro;
// - nunca falha a Action: o que der errado vira um aviso no registro.
// Uso: node scripts/indexnow.mjs --de=<commit> --ate=<commit>   (só o que mudou)
//      node scripts/indexnow.mjs --tudo                          (o sitemap inteiro, pelo botão "Run workflow")
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';

export const CHAVE = 'c908caec43a8fb4f4fd6707117b16e57';
export const SITE = 'https://rxsync.com.br';
const DESTINO = 'https://api.indexnow.org/indexnow';
const NUNCA = /^\/(painel\/|central\/|contratar|conectar|teste)/;
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const enderecosDoSitemap = xml => [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map(m => m[1]);
export const arquivoDe = url => { const p = new URL(url).pathname.slice(1); return !p || p.endsWith('/') ? p + 'index.html' : p; };
// Os endereços que podem ir: do sitemap, do próprio site, fora da lista NUNCA, com o arquivo e sem noindex.
export function publicos(sitemap, ler) {
  return enderecosDoSitemap(sitemap).filter(u => {
    if (!u.startsWith(SITE + '/') || NUNCA.test(new URL(u).pathname)) return false;
    const html = ler(arquivoDe(u));
    return html !== null && !/<meta\s+name="robots"\s+content="[^"]*noindex/i.test(html);
  });
}
// Dos que podem ir, os que mudaram: o arquivo da página mudou, ou o endereço entrou agora no sitemap.
export function mudados(lista, arquivos, sitemapAntes) {
  const antes = new Set(enderecosDoSitemap(sitemapAntes));
  return lista.filter(u => arquivos.includes(arquivoDe(u)) || !antes.has(u));
}
export const pedido = urls => ({ host: new URL(SITE).host, key: CHAVE, keyLocation: `${SITE}/${CHAVE}.txt`, urlList: urls });

const aviso = m => console.log('::warning title=IndexNow::' + m);
const git = (...a) => execFileSync('git', a, { cwd: RAIZ, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const ler = f => { try { return fs.readFileSync(path.join(RAIZ, f), 'utf8'); } catch { return null; } };
async function buscar(url) {
  try { const r = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(10000) }); return { status: r.status, texto: await r.text() }; }
  catch { return { status: 0, texto: '' }; }
}

// base: de onde conferir o site no ar; destino: para onde mandar (os testes apontam os dois para um servidor falso).
export async function avisar(urls, { base = SITE, destino = DESTINO, prazo = 6 * 60000, pausa = 20000, marca = String(Date.now()) } = {}) {
  const noAr = u => buscar(base + new URL(u).pathname + '?indexnow=' + marca);   // o "?…" passa por fora da cópia guardada
  const fim = Date.now() + prazo;
  let chaveOk = false, faltam = [...urls]; const respondem = new Set();
  for (;;) {
    if (!chaveOk) { const r = await noAr(`${SITE}/${CHAVE}.txt`); chaveOk = r.status === 200 && r.texto.trim() === CHAVE; }
    const ainda = [];
    for (const u of faltam) {
      const r = await noAr(u);
      if (r.status === 200) respondem.add(u); else respondem.delete(u);
      if (r.status !== 200 || r.texto !== ler(arquivoDe(u))) ainda.push(u);
    }
    faltam = ainda;
    if ((chaveOk && !faltam.length) || Date.now() >= fim) break;
    await new Promise(ok => setTimeout(ok, pausa));
  }
  if (!chaveOk) { aviso(`o arquivo da chave (/${CHAVE}.txt) não respondeu no ar; nada foi enviado`); return null; }
  // No fim do prazo, a página que responde 200 vai assim mesmo (outro Merge pode já ter publicado uma versão mais nova).
  const vao = urls.filter(u => respondem.has(u));
  for (const u of urls) if (!respondem.has(u)) aviso(`${u} não respondeu 200; ficou de fora`);
  if (!vao.length) return null;
  try {
    const r = await fetch(destino, { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify(pedido(vao)), signal: AbortSignal.timeout(20000) });
    if (r.status !== 200 && r.status !== 202) aviso(`o IndexNow respondeu ${r.status}`);
    else console.log(`IndexNow: ${vao.length} endereço(s) enviado(s), resposta ${r.status}:\n${vao.join('\n')}`);
    return { status: r.status, urls: vao };
  } catch (e) { aviso(`não consegui enviar (${e.message})`); return null; }
}

async function principal(args) {
  const opcao = n => (args.find(a => a.startsWith(`--${n}=`)) || '').split('=')[1] || '';
  let urls = publicos(ler('sitemap.xml') || '', ler);
  if (!args.includes('--tudo')) {
    let de = opcao('de'); const ate = opcao('ate') || 'HEAD';
    // Sem o commit anterior (branch nova ou história reescrita), compara com o pai.
    try { git('cat-file', '-e', de + '^{commit}'); } catch { de = ate + '^1'; }
    let antes = ''; try { antes = git('show', de + ':sitemap.xml'); } catch {}
    urls = mudados(urls, git('diff', '--name-only', '--no-renames', de, ate).split('\n'), antes);
  }
  if (!urls.length) return console.log('IndexNow: nenhuma página pública mudou; nada a enviar.');
  await avisar(urls, { marca: opcao('ate') || String(Date.now()) });
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]))
  await principal(process.argv.slice(2)).catch(e => aviso(e.message));
