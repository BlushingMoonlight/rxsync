// Regra de segurança do navegador (CSP) das páginas do site, com o resumo (SHA-256) de cada <script> e <style> da página.
// A Central tem a dela (scripts/central_csp.mjs, gravada pelo central_montar.mjs).
// Quem usa: scripts/verificar_site.mjs (confere) e este arquivo (grava). Depois de mudar o script ou o estilo de uma
// página da lista, rode: node scripts/csp.mjs
import crypto from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
export const N8N = 'https://rxsync-n8nwithpostgres-a30144-187-127-49-110.sslip.io';
// O que vem de fora, com o motivo de cada endereço:
// - Google Analytics: o script do Google (googletagmanager) e o envio das visitas (google-analytics e analytics.google).
//   Só carrega depois do "Aceitar" do aviso de cookies (assets/consentimento.js), mas a regra precisa deixar.
export const GA = {
  script: 'https://*.googletagmanager.com',
  img: 'https://*.google-analytics.com https://*.googletagmanager.com',
  connect: 'https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com',
};
// - O chat da Maria (rxsync-sistema DEC-266): o assets/chat-maria.js e o assets/css/chat-maria.css do próprio site ('self')
//   e o n8n (N8N); nada de fora. Vale para todas as páginas com o assets/consentimento.js.
// - O Chatwoot das clínicas (rxsync-chatwoot-7680ea-187-127-49-110.sslip.io), só na teste.html: o chat de teste da
//   assistente da própria clínica (a caixa de teste dela, pelo ?token= do e-mail do workflow 23). O script do chat, a
//   janela da conversa (frame), a conexão ao vivo (wss) e as imagens do botão; o chat põe os estilos dele na página (um
//   <style> e style= no botão), por isso a teste.html tem estilo livre; os scripts continuam presos à lista. O chat da
//   equipe do site (a caixa "RXSync" do Chatwoot) saiu no passo 16 do plano da Maria (rxsync-sistema DEC-288): nenhuma
//   outra página carrega o Chatwoot, e o verificar_site.mjs acusa se ele voltar.
export const CHATWOOT = 'https://rxsync-chatwoot-7680ea-187-127-49-110.sslip.io';
export const CHATWOOT_TESTE = { script: CHATWOOT, frame: CHATWOOT, connect: `${CHATWOOT} wss://rxsync-chatwoot-7680ea-187-127-49-110.sslip.io`, img: CHATWOOT, estiloLivre: true };
// - BrasilAPI: a busca do CEP e do CNPJ na contratação.
export const BRASILAPI = 'https://brasilapi.com.br';
export const juntar = (...xs) => xs.filter(Boolean).join(' ');
// O que cada página pode carregar além do próprio script e estilo ('self' = os arquivos do próprio site):
// - painel: o gráfico e as fontes do próprio site, o QR do WhatsApp (data:), a lista de municípios ('self') e o n8n.
// - guias (guias/<endereço>/index.html e guias/index.html, montados pelo scripts/guias_montar.mjs): nenhum script (o
//   índice do celular e o menu usam <details>), só os estilos e as fontes do site; os dados estruturados
//   (application/ld+json) não rodam. Gravada pelo guias_montar.mjs (não pelo node scripts/csp.mjs).
export const PAGINA_GUIA = { estilo: "'self'", img: "'self'", connect: "'none'", montada: true };
const GUIAS = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'guias');
const paginasGuias = () => !fs.existsSync(GUIAS) ? [] : [
  ...fs.readdirSync(GUIAS, { withFileTypes: true }).filter(d => d.isDirectory() && !d.name.startsWith('_') && fs.existsSync(path.join(GUIAS, d.name, 'index.html'))).map(d => `guias/${d.name}/index.html`),
  ...(fs.existsSync(path.join(GUIAS, 'index.html')) ? ['guias/index.html'] : [])];
export const PAGINAS = {
  ...Object.fromEntries(paginasGuias().map(f => [f, PAGINA_GUIA])),
  // - painel (DEC-156): só o próprio site e o n8n. Gravada pelo painel_montar.mjs (não pelo node scripts/csp.mjs).
  'painel/index.html': { script: "'self'", estilo: "'self'", img: "'self' data:", connect: `'self' ${N8N} ${BRASILAPI}`, manifest: "'self'", montada: true },
  // - exclusão da conta: só o próprio código, as fontes do site e o n8n.
  'conta-excluir.html': { estilo: "'self'", img: "'self'", connect: N8N },
  // - o "não quero receber" da retomada do cadastro (rxsync-sistema DEC-303): o mesmo da exclusão da conta.
  'parar-de-receber.html': { estilo: "'self'", img: "'self'", connect: N8N },
  // - contratar (criar a conta, rxsync-sistema DEC-285): os ícones e o aviso de cookies (arquivos do site), o Google
  //   Analytics e o n8n (o código no e-mail). Sem a BrasilAPI e sem os Termos dentro da página: o CNPJ e o CEP saíram para o
  //   painel (Conta › Plano e pagamento › "Escolher o plano"). O chat da Maria na página (o n8n).
  'contratar.html': { script: juntar("'self'", GA.script), estilo: "'self'", img: juntar("'self' data:", GA.img), connect: juntar(N8N, GA.connect) },
  // - página inicial: o aviso de cookies (arquivo do site), o Google Analytics, o n8n (o teste ao vivo, o formulário e o
  //   chat da Maria). Sem o Chatwoot desde o passo 16 (DEC-288): os estilos pelo resumo de cada <style>, sem estilo livre.
  'index.html': { script: juntar("'self'", GA.script), estilo: "'self'", img: juntar("'self' data:", GA.img), connect: juntar(N8N, GA.connect) },
  // - teste da assistente: só o chat dentro da página (sem Google Analytics nem n8n).
  'teste.html': { script: CHATWOOT_TESTE.script, estilo: "'self'", estiloLivre: true, img: juntar("'self' data:", CHATWOOT_TESTE.img), connect: CHATWOOT_TESTE.connect, frame: CHATWOOT_TESTE.frame },
  // - página do painel e página do anúncio (noindex): o aviso de cookies (arquivo do site), o Google Analytics e, desde a
  //   DEC-266, o n8n do chat da Maria (na própria página); o resto é texto. O teste ao vivo fica na página inicial (link).
  'painel-da-clinica/index.html': { script: juntar("'self'", GA.script), estilo: "'self'", img: juntar("'self'", GA.img), connect: juntar(N8N, GA.connect) },
  // - página de preços (/precos/, decisão do Jean de 05/12/2026): o mesmo da página do painel (o aviso de cookies, o Google
  //   Analytics e o n8n do chat da Maria); o resto é texto.
  'precos/index.html': { script: juntar("'self'", GA.script), estilo: "'self'", img: juntar("'self'", GA.img), connect: juntar(N8N, GA.connect) },
  // - o endereço antigo da página do anúncio (saiu em 19/12/2026): só leva à página inicial; nada roda.
  'assistente-whatsapp-clinica/index.html': { estilo: "'self'", img: "'self'", connect: "'none'" },
  // - os endereços antigos do onboarding e do conectar (rxsync-sistema DEC-301, o CP-5): levam ao painel; nada roda.
  'onboarding.html': { estilo: "'self'", img: "'self'", connect: "'none'" },
  'conectar.html': { estilo: "'self'", img: "'self'", connect: "'none'" },
  // - o material de vendas (material/clinica/, noindex): só o estilo, as fontes e as imagens do site; nada roda.
  'material/clinica/index.html': { estilo: "'self'", img: "'self'", connect: "'none'" },
  // - página 404 (DEC-156, entrega 4): só o estilo, as fontes e o ícone do site; nada roda.
  '404.html': { estilo: "'self'", img: "'self'", connect: "'none'" },
  // - Política de Privacidade: só o estilo e as fontes do site; nada roda.
  'privacidade.html': { estilo: "'self'", img: "'self'", connect: "'none'" },
  // - Termos de Uso: o pacote de ícones e o preenchimento dos dados de quem contrata (o script da página); nada de fora.
  //   As versões antigas (v1 a v6) não mudam (só ganham esta regra), por isso têm estilo livre e style= no texto.
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map(v => [`termos/2026-10-v${v}.html`,
    { script: "'self'", estilo: "'self'", img: "'self' data:", connect: "'none'", ...(v <= 6 ? { estiloLivre: true, atributoEstilo: true } : {}) }])),
  // Termos v8 (rxsync-sistema #225, DEC-182): o mesmo da v7.
  'termos/2026-11-v8.html': { script: "'self'", estilo: "'self'", img: "'self' data:", connect: "'none'" },
  // Termos v9 (rxsync-sistema DEC-219): o mesmo da v8.
  'termos/2026-11-v9.html': { script: "'self'", estilo: "'self'", img: "'self' data:", connect: "'none'" },
  // Termos v10 (rxsync-sistema DEC-237): o mesmo da v9.
  'termos/2026-12-v10.html': { script: "'self'", estilo: "'self'", img: "'self' data:", connect: "'none'" },
  // Termos v11 (rxsync-sistema DEC-276): o mesmo da v10.
  'termos/2026-12-v11.html': { script: "'self'", estilo: "'self'", img: "'self' data:", connect: "'none'" },
  // Termos v12 (rxsync-sistema DEC-286): o mesmo da v11.
  'termos/2026-12-v12.html': { script: "'self'", estilo: "'self'", img: "'self' data:", connect: "'none'" },
  // Termos v13 (rxsync-sistema DEC-299): o mesmo da v12.
  'termos/2026-12-v13.html': { script: "'self'", estilo: "'self'", img: "'self' data:", connect: "'none'" },
  'termos/2026-12-v14.html': { script: "'self'", estilo: "'self'", img: "'self' data:", connect: "'none'" },
  'termos/2026-12-v15.html': { script: "'self'", estilo: "'self'", img: "'self' data:", connect: "'none'" },
  'termos/2026-12-v16.html': { script: "'self'", estilo: "'self'", img: "'self' data:", connect: "'none'" },
  'termos/2026-12-v17.html': { script: "'self'", estilo: "'self'", img: "'self' data:", connect: "'none'" },
  'termos/2026-12-v18.html': { script: "'self'", estilo: "'self'", img: "'self' data:", connect: "'none'" },
  'termos/2026-12-v19.html': { script: "'self'", estilo: "'self'", img: "'self' data:", connect: "'none'" },
  // O endereço fixo (/termos/, DEC-281): a cópia da versão mais nova, com a mesma regra dela.
  'termos/index.html': { script: "'self'", estilo: "'self'", img: "'self' data:", connect: "'none'" },
};
export const META_CSP = /<meta http-equiv="Content-Security-Policy" content="([^"]*)">/;
const resumo = t => `'sha256-${crypto.createHash('sha256').update(t, 'utf8').digest('base64')}'`;
// O <style data-guias> que o guias_montar.mjs põe na página inicial também entra (só atributos data-, nunca src=).
const blocos = (html, tag) => [...html.matchAll(new RegExp(`<${tag}(?: data-[a-z-]+)*>([\\s\\S]*?)</${tag}>`, 'g'))].map(m => resumo(m[1]));
// Estilo livre ('unsafe-inline'): vai sem os resumos dos <style>, porque o navegador ignora o 'unsafe-inline' quando a
// mesma regra tem um resumo.
export function cspPagina(html, p) {
  const fontes = (tag, extra) => [...blocos(html, tag), extra].filter(Boolean).join(' ') || "'none'";
  const estilo = p.estiloLivre ? juntar(p.estilo, "'unsafe-inline'") : fontes('style', p.estilo);
  return `default-src 'none'; script-src ${fontes('script', p.script)}; style-src ${estilo}; font-src 'self'; `
    + `img-src ${p.img}; connect-src ${p.connect}; ${p.frame ? `frame-src ${p.frame}; ` : ''}${p.manifest ? `manifest-src ${p.manifest}; ` : ''}base-uri 'none'; form-action 'none'`;
}

// node scripts/csp.mjs: grava a regra certa em cada página da lista (logo depois do <meta charset>).
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  for (const [arq, p] of Object.entries(PAGINAS)) {
    if (p.montada) continue;
    const f = path.join(raiz, arq); let s = fs.readFileSync(f, 'utf8');
    const meta = `<meta http-equiv="Content-Security-Policy" content="${cspPagina(s, p)}">`;
    s = META_CSP.test(s) ? s.replace(META_CSP, meta) : s.replace(/(<meta charset="UTF-8">\r?\n)/i, `$1${meta}\n`);
    if (!META_CSP.test(s)) { console.log(`${arq}: não achei o <meta charset> para pôr a regra`); process.exit(1); }
    fs.writeFileSync(f, s); console.log(`${arq}: regra gravada`);
  }
}
