// Testa o aviso IndexNow (scripts/indexnow.mjs) com um servidor falso na própria máquina: a lista de endereços, o pedido
// e os casos em que nada é enviado. Nada sai para a internet. Uso: node scripts/indexnow_teste.mjs
import assert from 'node:assert/strict'; import fs from 'node:fs'; import http from 'node:http';
import { CHAVE, SITE, arquivoDe, avisar, enderecosDoSitemap, mudados, publicos } from './indexnow.mjs';

const ler = f => { try { return fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'); } catch { return null; } };
const sitemap = ler('sitemap.xml');

// A lista: tudo do sitemap, menos o que nunca vai e o que tem noindex.
const todas = publicos(sitemap, ler);
assert.deepEqual(todas, enderecosDoSitemap(sitemap));
const sujo = ['painel/', 'central/', 'contratar.html', 'conectar.html', 'teste.html', 'parar-de-receber.html', 'nao-existe/']
  .map(p => `<loc>${SITE}/${p}</loc>`).join('') + '<loc>https://exemplo.invalid/</loc>';
assert.deepEqual(publicos(sujo, ler), []);
assert.deepEqual(publicos(`<loc>${SITE}/guias/x/</loc>`, () => '<meta name="robots" content="noindex, nofollow">'), []);
assert.deepEqual(publicos(`<loc>${SITE}/painel-da-clinica/</loc>`, ler), [`${SITE}/painel-da-clinica/`]);
// Só o que mudou, e o endereço que entrou agora no sitemap.
assert.deepEqual(mudados(todas, ['precos/index.html', 'painel/index.html', 'assets/x.css'], sitemap), [`${SITE}/precos/`]);
assert.deepEqual(mudados(todas, [], sitemap.replace(`<loc>${SITE}/precos/</loc>`, '')), [`${SITE}/precos/`]);

// O envio, com o site e o IndexNow falsos.
let pedidos = [], chaveNoAr = CHAVE, resposta = 200;
const servidor = http.createServer((req, res) => {
  const p = new URL(req.url, SITE).pathname;
  if (req.method === 'POST') {
    let corpo = ''; req.on('data', d => { corpo += d; });
    return req.on('end', () => { pedidos.push({ tipo: req.headers['content-type'], corpo: JSON.parse(corpo) }); res.writeHead(resposta).end(); });
  }
  const texto = p === `/${CHAVE}.txt` ? chaveNoAr : p === '/precos/' || p === '/' ? ler(arquivoDe(SITE + p)) : null;
  res.writeHead(texto === null ? 404 : 200).end(texto ?? '');
});
await new Promise(ok => servidor.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${servidor.address().port}`;
const op = { base, destino: base + '/indexnow', prazo: 0, pausa: 1 };
const urls = [`${SITE}/`, `${SITE}/precos/`, `${SITE}/guias/`];

assert.equal((await avisar(urls, op)).status, 200);   // /guias/ responde 404 no falso: fica de fora
assert.deepEqual(pedidos[0].corpo, { host: 'rxsync.com.br', key: CHAVE, keyLocation: `${SITE}/${CHAVE}.txt`, urlList: urls.slice(0, 2) });
assert.match(pedidos[0].tipo, /^application\/json/);
resposta = 429; assert.equal((await avisar(urls, op)).status, 429);   // recusa do IndexNow: só avisa, sem erro
pedidos = []; chaveNoAr = 'outra'; assert.equal(await avisar(urls, op), null); assert.equal(pedidos.length, 0);
chaveNoAr = CHAVE; assert.equal(await avisar([`${SITE}/guias/`], op), null); assert.equal(pedidos.length, 0);
servidor.close();
console.log('✓ IndexNow: a lista, o pedido e os casos sem envio.');
