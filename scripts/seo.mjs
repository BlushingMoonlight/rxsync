// O conferidor de SEO (rxsync-sistema DEC-367): guarda, por página, o que o Google e o Analytics leem e o peso
// dela, e recusa o PR que mudar qualquer um sem gravar a referência de propósito. O refino visual muda o acabamento,
// nunca isto.
//   node scripts/seo.mjs            confere contra scripts/seo_referencia.json (o verificar_site.mjs e a CI rodam)
//   node scripts/seo.mjs --gravar   grava a referência (só quando a mudança é de propósito; o PR diz isso no resumo)
// O que guarda por página: o <title>, a descrição, o canonical, o robots, as tags Open Graph, os dados estruturados
// (JSON-LD), os títulos h1 a h3, as marcas que o Analytics lê (data-origem, data-teste, data-cta), as chamadas do gtag
// (o Analytics; o anúncio saiu, rxsync#260) da página e dos scripts dela, e cada imagem (endereço, largura, altura e texto alternativo).
// Regras que valem sempre: toda imagem tem largura, altura e texto alternativo (o vazio, alt="", só na decorativa), e o
// peso da página (o HTML e o CSS, o JavaScript, as imagens e as fontes do próprio site que ela carrega) não cresce mais
// que a margem fixa sobre a referência. A velocidade medida (LCP e CLS) fica no scripts/seo_velocidade.mjs.
import fs from 'node:fs'; import path from 'node:path';

export const REFERENCIA = 'scripts/seo_referencia.json';
export const MARGEM_PESO = { fracao: 0.05, minimoKB: 10 };   // cresce até 5% ou 10 KB (o maior) sem recusar
// Fora: as pranchetas e os protótipos (noindex, não publicados como página), o molde dos guias e o arquivo do Search Console.
const FORA = /^(_pranchetas\/|guias\/_fonte\/|google[0-9a-f]{8,32}\.html$)/;

export function paginas() {
  const r = [];
  (function andar(d) {
    for (const f of fs.readdirSync(d)) {
      if (f.startsWith('.') || f === 'node_modules' || f === 'scripts') continue;
      const p = d === '.' ? f : d + '/' + f;
      if (fs.statSync(p).isDirectory()) andar(p); else if (p.endsWith('.html') && !FORA.test(p)) r.push(p);
    }
  })('.');
  return r.sort();
}

const texto = s => s.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const attr = (tag, nome) => { const m = tag.match(new RegExp('\\s' + nome + '\\s*=\\s*("([^"]*)"|\'([^\']*)\')', 'i')); return m ? (m[2] ?? m[3]) : null; };
function local(u, de) {
  if (!u || /^(https?:|data:|\/\/|mailto:|tel:|#)/i.test(u)) return null;
  u = u.split('#')[0].split('?')[0];
  let a = u.startsWith('/') ? u.slice(1) : path.posix.join(path.posix.dirname(de), u);
  if (fs.existsSync(a) && fs.statSync(a).isDirectory()) a = path.posix.join(a, 'index.html');
  return fs.existsSync(a) && fs.statSync(a).isFile() ? a : null;
}
const gtag = s => [...s.matchAll(/gtag\(\s*'(event|config|consent|set)'\s*,\s*'([^']+)'/g)].map(m => m[1] + ':' + m[2]);

export function ler(f) {
  const s = fs.readFileSync(f, 'utf8');
  const cab = s.split(/<body[\s>]/i)[0];
  const metas = [...cab.matchAll(/<meta\b[^>]*>/gi)].map(m => m[0]);
  const meta = n => { const t = metas.find(x => attr(x, 'name') === n || attr(x, 'property') === n); return t ? attr(t, 'content') : null; };
  const og = {}; for (const t of metas) { const p = attr(t, 'property'); if (p && /^(og|twitter):/.test(p)) og[p] = attr(t, 'content'); }
  for (const t of metas) { const n = attr(t, 'name'); if (n && /^twitter:/.test(n)) og[n] = attr(t, 'content'); }
  const canon = [...cab.matchAll(/<link\b[^>]*>/gi)].map(m => m[0]).find(t => attr(t, 'rel') === 'canonical');
  const ld = [...s.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].map(m => {
    try { return JSON.parse(m[1]); } catch { return 'JSON inválido'; } });
  const titulos = [...s.matchAll(/<(h[1-3])\b[^>]*>([\s\S]*?)<\/\1>/gi)].map(m => m[1] + ': ' + texto(m[2]));
  const marcas = [...s.matchAll(/\sdata-(origem|teste|cta)="([^"]*)"/g)].map(m => m[1] + '=' + m[2]);
  // o gtag da página e dos scripts do próprio site que ela carrega
  const scripts = [...s.matchAll(/<script\b[^>]*\ssrc="([^"]+)"/gi)].map(m => local(m[1], f)).filter(Boolean);
  const eventos = [...new Set([...gtag(s), ...scripts.flatMap(a => gtag(fs.readFileSync(a, 'utf8')))])].sort();
  const ids = [...new Set([s, ...scripts.map(a => fs.readFileSync(a, 'utf8'))].join('\n').match(/\b(G-[A-Z0-9]{6,}|AW-\d{6,}|GTM-[A-Z0-9]{4,})\b/g) || [])].sort();
  const imagens = [...s.matchAll(/<img\b[^>]*>/gi)].map(m => ({ src: attr(m[0], 'src'), largura: attr(m[0], 'width'), altura: attr(m[0], 'height'), alt: attr(m[0], 'alt') }));
  // o peso: o HTML e o que ele carrega do próprio site (estilo, script, imagem, ícone e fonte pré-carregada; as fontes
  // do fontes.css contam pelo arquivo de estilo, não pelos .woff2, que o navegador baixa só os usados)
  const carrega = new Set();
  for (const m of s.matchAll(/<(?:link|script|img|source)\b[^>]*>/gi)) {
    const t = m[0], rel = attr(t, 'rel') || '';
    if (/^<link/i.test(t) && !/stylesheet|preload|icon/.test(rel)) continue;
    for (const u of [attr(t, 'href'), attr(t, 'src'), ...(attr(t, 'srcset') || '').split(',').map(x => x.trim().split(/\s+/)[0])]) { const a = local(u, f); if (a) carrega.add(a); }
  }
  const pesoKB = Math.round(([...carrega].reduce((n, a) => n + fs.statSync(a).size, 0) + Buffer.byteLength(s)) / 102.4) / 10;
  return {
    seo: { titulo: (s.match(/<title>([\s\S]*?)<\/title>/i) || [])[1]?.trim() ?? null, descricao: meta('description'),
      canonical: canon ? attr(canon, 'href') : null, robots: meta('robots'), og, dados: ld, titulos, marcas, eventos, ids,
      imagens: imagens.map(i => `${i.src} ${i.largura}x${i.altura} alt="${i.alt ?? ''}"`) },
    imagens, pesoKB,
  };
}

export function conferir() {
  const erros = [], avisos = [];
  const ref = fs.existsSync(REFERENCIA) ? JSON.parse(fs.readFileSync(REFERENCIA, 'utf8')) : null;
  if (!ref) return { erros: [`${REFERENCIA} não existe; rode node scripts/seo.mjs --gravar`], avisos };
  const lista = paginas();
  for (const f of lista) {
    const atual = ler(f), antes = ref.paginas[f];
    for (const i of atual.imagens) {
      if (!i.largura || !i.altura) erros.push(`${f}: a imagem ${i.src} precisa de width e height (o CLS: o espaço dela fica reservado)`);
      if (i.alt === null) erros.push(`${f}: a imagem ${i.src} precisa de alt (texto alternativo; alt="" só na decorativa)`);
    }
    if (!antes) { erros.push(`${f}: página nova; grave a referência do SEO (node scripts/seo.mjs --gravar)`); continue; }
    for (const k of Object.keys(atual.seo)) {
      const a = JSON.stringify(atual.seo[k]), b = JSON.stringify(antes.seo[k]);
      if (a !== b) erros.push(`${f}: mudou ${k} (o que o Google ou o Analytics leem). Antes: ${b.slice(0, 300)} | agora: ${a.slice(0, 300)}. Se foi de propósito, grave a referência (node scripts/seo.mjs --gravar) e diga no PR`);
    }
    const limite = antes.pesoKB + Math.max(antes.pesoKB * MARGEM_PESO.fracao, MARGEM_PESO.minimoKB);
    if (atual.pesoKB > limite) erros.push(`${f}: a página pesa ${atual.pesoKB} KB, mais que a margem sobre a referência (${antes.pesoKB} KB, até ${Math.round(limite * 10) / 10} KB)`);
    else if (atual.pesoKB < antes.pesoKB - MARGEM_PESO.minimoKB) avisos.push(`${f}: ficou ${Math.round((antes.pesoKB - atual.pesoKB) * 10) / 10} KB mais leve; grave a referência para a margem valer a partir daqui`);
  }
  for (const f of Object.keys(ref.paginas)) if (!lista.includes(f)) erros.push(`${f}: a página saiu (o Google ainda a conhece); se foi de propósito, grave a referência`);
  const mapa = fs.existsSync('sitemap.xml') ? [...fs.readFileSync('sitemap.xml', 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]) : [];
  if (JSON.stringify(mapa) !== JSON.stringify(ref.sitemap)) erros.push('sitemap.xml: a lista de endereços mudou; se foi de propósito, grave a referência');
  return { erros, avisos };
}

export function gravar() {
  const paginasRef = {};
  for (const f of paginas()) { const { seo, pesoKB } = ler(f); paginasRef[f] = { seo, pesoKB }; }
  const sitemap = [...fs.readFileSync('sitemap.xml', 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  fs.writeFileSync(REFERENCIA, JSON.stringify({ sobre: 'Gerado por node scripts/seo.mjs --gravar (rxsync-sistema DEC-367). Nunca edite à mão.', sitemap, paginas: paginasRef }, null, 1) + '\n');
  console.log(`${REFERENCIA}: ${Object.keys(paginasRef).length} páginas gravadas.`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--gravar')) gravar();
  else {
    const { erros, avisos } = conferir();
    for (const a of avisos) console.log('::warning title=SEO::' + a);
    for (const e of erros) console.log('::error title=SEO::' + e);
    console.log(erros.length ? `SEO: ${erros.length} problema(s).` : `SEO: tudo igual à referência (${paginas().length} páginas).`);
    process.exit(erros.length ? 1 : 0);
  }
}
