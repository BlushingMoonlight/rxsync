// Conferência do site em todo pull request: links e imagens internos existem, JSON válido,
// todas as páginas apontam para o mesmo n8n e nenhuma aponta para endereço de teste.
import fs from 'node:fs'; import path from 'node:path';
import { CHATWOOT, PAGINAS as PAGINAS_CSP } from './csp.mjs';
const N8N = 'https://rxsync-n8nwithpostgres-a30144-187-127-49-110.sslip.io';
const LIMITE_PAINEL_KB = 400;
let erros = 0; const erro = m => { erros++; console.log('::error::' + m); };
const todos = [];
(function andar(d) { for (const f of fs.readdirSync(d)) { if (f.startsWith('.') || f === 'node_modules' || f === 'scripts') continue; const p = path.join(d, f); fs.statSync(p).isDirectory() ? andar(p) : todos.push(p); } })('.');
// O arquivo de verificação do Google Search Console (google<código>.html, na raiz) não é uma página: fica fora de todas as
// regras de página e é conferido à parte (uma linha só, a do Google, e fora do sitemap).
const ARQ_GOOGLE = /^google[0-9a-f]{8,32}\.html$/;
const htmls = todos.filter(f => f.endsWith('.html') && !ARQ_GOOGLE.test(f.split(path.sep).join('/').replace(/^\.\//, '')));
for (const f of fs.readdirSync('.').filter(x => ARQ_GOOGLE.test(x))) {
  if (fs.readFileSync(f, 'utf8').replace(/\n$/, '') !== `google-site-verification: ${f}`) erro(`${f}: o arquivo do Search Console tem só a linha "google-site-verification: ${f}"`);
  if (fs.existsSync('sitemap.xml') && fs.readFileSync('sitemap.xml', 'utf8').includes(f)) erro(`sitemap.xml: o arquivo do Search Console (${f}) fica fora do sitemap`);
}
// A chave do IndexNow (pública pela regra do protocolo): o arquivo <chave>.txt na raiz, com a própria chave dentro.
{
  const { CHAVE } = await import('./indexnow.mjs');
  if (!fs.existsSync(`${CHAVE}.txt`) || fs.readFileSync(`${CHAVE}.txt`, 'utf8') !== CHAVE) erro(`${CHAVE}.txt: o arquivo da chave do IndexNow precisa existir na raiz, só com a chave (scripts/indexnow.mjs)`);
}
for (const f of htmls) {
  const s = fs.readFileSync(f, 'utf8');
  if (!/<title>[^<]+<\/title>/i.test(s)) erro(`${f}: página sem <title>`);
  for (const m of s.matchAll(/\b(?:href|src)\s*=\s*"([^"]+)"/gi)) {
    let u = m[1].trim();
    if (!u || /^(https?:|mailto:|tel:|#|javascript:|data:|\/\/|\{|\$)/i.test(u) || /['+]/.test(u) || u.includes('${') || u.includes('{{')) continue;
    u = u.split('#')[0].split('?')[0]; if (!u) continue;
    let alvo = u.startsWith('/') ? path.join('.', u) : path.join(path.dirname(f), u);
    try { alvo = decodeURIComponent(alvo); } catch {}
    if (fs.existsSync(alvo) && fs.statSync(alvo).isDirectory()) alvo = path.join(alvo, 'index.html');
    if (!fs.existsSync(alvo) && !fs.existsSync(alvo + '.html')) erro(`${f}: link para "${m[1]}", que não existe no repositório`);
  }
  // Fase 4 (rxsync-sistema DEC-235): o Chatwoot das clínicas também mora num endereço sslip.io (o CHATWOOT de
  // scripts/csp.mjs), e só a teste.html (o chat de teste da clínica) aponta para ele desde o passo 16 (DEC-288).
  for (const m of s.matchAll(/https?:\/\/[a-z0-9.-]*sslip\.io/gi)) if (m[0] !== N8N && !(m[0] === CHATWOOT && f === 'teste.html')) erro(`${f}: aponta para outro n8n (${m[0]})`);
  if (/https?:\/\/(localhost|127\.0\.0\.1)/i.test(s)) erro(`${f}: tem endereço de teste (localhost)`);
}
// Os tempos do Âncora (assets/ancora/tokens.css), em ms: o var(--mov-*) vale o que o tokens.css diz (DEC-367).
const MOV_MAX = 250;
const MOV = (() => { const t = fs.readFileSync('assets/ancora/tokens.css', 'utf8'), r = {};
  for (let i = 0; i < 3; i++) for (const m of t.matchAll(/(--mov[\w-]*):\s*([^;]+);/g)) { const v = m[2].trim(), n = v.match(/^(\d+)ms$/), ref = v.match(/^var\((--mov[\w-]*)\)$/); r[m[1]] = n ? +n[1] : ref ? r[ref[1]] : undefined; }
  return r; })();
// Regras da P12 que dá para conferir lendo o estilo (rxsync-sistema docs/mapa/painel-novo.md, seção 11): valem para o
// painel (entrega 2) e para a Central (entrega 5 do novo front). css: os arquivos de estilo; pagina: o HTML montado.
function conferirP12(nome, css, pagina) {
  const estilo = css.map(f => fs.readFileSync(f, 'utf8')).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
  const regras = [...estilo.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => ({ sel: m[1].trim(), dec: m[2] }));
  const p12 = m => erro(`${nome} (estilo): ${m} (P12, rxsync-sistema docs/mapa/painel-novo.md, seção 11)`);
  for (const c of ['#B4741A', '#5E676E']) if (new RegExp(c, 'i').test(estilo + pagina)) p12(`a cor ${c} saiu da paleta`);
  for (const r of regras) {
    for (const m of r.dec.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g)) if (+m[1] < 12) p12(`${r.sel}: texto de ${m[1]} px (mínimo 12)`);
    for (const m of r.dec.matchAll(/font-weight:\s*(\w+)/g)) if (m[1] === 'bold' || m[1] === 'bolder' || +m[1] > 600) p12(`${r.sel}: peso ${m[1]} (máximo 600)`);
    for (const m of r.dec.matchAll(/(?:^|[;\s])font:\s*(\d{3})\b/g)) if (+m[1] > 600) p12(`${r.sel}: peso ${m[1]} (máximo 600)`);
    for (const m of r.dec.matchAll(/box-shadow:\s*([^;]+)/g)) if (!/^(none|var\(--sombra-(menu|janela|flutua)\))$/.test(m[1].trim())) p12(`${r.sel}: sombra ${m[1].trim()} (só no que flutua: var(--sombra-menu), var(--sombra-janela) ou var(--sombra-flutua))`);
    for (const m of r.dec.matchAll(/(?:transition|animation)(?:-duration)?:\s*([^;]+)/g)) for (const t of m[1].matchAll(/(\d+(?:\.\d+)?)(ms|s)\b|var\((--[\w-]+)\)/g)) {
      const ms = t[3] ? (MOV[t[3]] ?? 9999) : t[2] === 's' ? +t[1] * 1000 : +t[1];
      if (ms > MOV_MAX && !/!important/.test(m[1])) p12(`${r.sel}: animação de ${t[0]} (máximo ${MOV_MAX} ms; use os tempos --mov-* do tokens.css)`);
    }
    if (/gradient\(|backdrop-filter/.test(r.dec) && !/^select/.test(r.sel)) p12(`${r.sel}: sem degradê nem vidro`);   // a seta do select é desenhada assim
    if (/\.entrada|input|select|textarea/.test(r.sel) && /var\(--borda\)/.test(r.dec)) p12(`${r.sel}: campo com a borda clara (#E3E7E8); use var(--borda-campo), de 3:1`);
  }
  if (/prefers-color-scheme/.test(estilo)) p12('o escuro só vale pela escolha da pessoa (data-tema), nunca pelo aparelho');
  if (!/prefers-reduced-motion:\s*reduce/.test(estilo)) p12('falta a regra de "Reduzir movimento"');
  if (!/body\s*\{[^}]*font-variant-numeric:\s*tabular-nums/.test(estilo)) p12('os números precisam de largura fixa (font-variant-numeric: tabular-nums no body)');
}
// Central RXSync (central/): sem nada de fora, noindex e a CSP com o resumo certo do script e do estilo.
{
  const { cspCentral, N8N: N8N_CENTRAL } = await import('./central_csp.mjs');
  const arq = 'central/index.html';
  if (fs.existsSync(arq)) {
    const s = fs.readFileSync(arq, 'utf8');
    if (!/<meta name="robots" content="noindex, nofollow">/.test(s)) erro(`${arq}: falta noindex`);
    const csp = (s.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/) || [])[1];
    if (!csp) erro(`${arq}: falta a CSP`);
    else if (csp !== cspCentral(s)) erro(`${arq}: a CSP não bate com o script ou o estilo da página (rode node scripts/central_csp.mjs)`);
    if (N8N_CENTRAL !== N8N) erro('scripts/central_csp.mjs: endereço do n8n diferente do verificar_site.mjs');
    if ((s.match(/<script/g) || []).length !== 1) erro(`${arq}: só pode ter um <script>, dentro da página`);
    for (const m of s.matchAll(/\b(?:src|href)\s*=\s*"(https?:[^"]*)"/gi)) erro(`${arq}: carrega coisa de fora (${m[1]})`);
    if (/style="/.test(s)) erro(`${arq}: atributo style= é bloqueado pela CSP; use uma classe`);
    // Ícones: todo <svg> de ícone tem a classe "icone", e a regra dela tem tamanho fixo de até 48 px.
    // A foto de todas as telas (scripts/central_telas.mjs) confere o mesmo na página de verdade.
    const regra = (s.match(/svg\.icone\s*\{([^}]*)\}/) || [])[1] || '';
    const px = k => Number(((regra.match(new RegExp('(?:^|;)\\s*' + k + '\\s*:\\s*(\\d+)px')) || [])[1]) || 0);
    if (!px('width') || !px('height') || px('width') > 48 || px('height') > 48) erro(`${arq}: os ícones precisam de tamanho fixo de até 48 px (regra svg.icone)`);
    if (!/createElementNS\('http:\/\/www\.w3\.org\/2000\/svg', 'svg'\); s\.setAttribute\('class', 'icone'( \+ [^)]*)?\)/.test(s)) erro(`${arq}: a função icone() precisa pôr a classe "icone" no <svg>`);
    // localStorage: só a aparência (automática, clara ou escura, 'central_aparencia', DEC-067) e a lembrança do aparelho
    // ('central_lembranca', DEC-109; o banco guarda só o SHA-256) e a data do "Agora não" do cartão de instalar
    // ('central_instalar_depois', só a hora do toque, por 30 dias: auditoria de 01/11/2026, FD-02). Nada mais da Central fica no aparelho.
    for (const m of s.matchAll(/localStorage\s*\.\s*(\w+)\s*\(\s*([^,)]*)/g)) if (!['getItem', 'setItem', 'removeItem'].includes(m[1]) || !["'central_aparencia'", "'central_lembranca'", "'central_instalar_depois'"].includes(m[2].trim())) erro(`${arq}: só a aparência e a lembrança do aparelho podem ir para o localStorage (achei ${m[0]})`);
    if (/localStorage\s*\[|localStorage\s*\.\s*(?!getItem|setItem|removeItem)\w/.test(s)) erro(`${arq}: localStorage só com getItem, setItem ou removeItem da aparência e da lembrança`);
    // A lembrança só é gravada se tiver o formato do servidor (64 letras de 0-9a-f) e só sai da página pelo retomar,
    // pelo lembranca_usada e pelo sair (para ser esquecida).
    if (!/lembrancaNova\(v\) \{ if \(!\/\^\[0-9a-f\]\{64\}\$\/\.test\(v \|\| ''\)\) return;/.test(s)) erro(`${arq}: a lembrança do aparelho só é guardada com o formato do servidor (64 letras de 0-9a-f)`);
    // Dados sensíveis (CPF, CNPJ, e-mail, telefone) nunca ficam no navegador: só a sessão vai para o sessionStorage.
    for (const m of s.matchAll(/sessionStorage\.setItem\(\s*([^,)]*)/g)) if (m[1].trim() !== "'central_sessao'") erro(`${arq}: só a sessão pode ir para o sessionStorage (achei ${m[1].trim()})`);
    // Notificações (rxsync-sistema DEC-181): só a chave da inscrição fica no aparelho, no IndexedDB 'rxsync-central' (para o
    // service worker perguntar os números); nada mais (nem cookie nem cache).
    if (/document\.cookie|caches\.open/.test(s) || [...s.matchAll(/indexedDB\.open\(\s*'([^']*)'/g)].some(m => m[1] !== 'rxsync-central') || (s.match(/indexedDB/g) || []).length !== (s.match(/indexedDB\.open\('rxsync-central', 1\)/g) || []).length)
      erro(`${arq}: nada da Central fica no navegador (cookie ou cache); o IndexedDB só 'rxsync-central', com a chave das notificações (DEC-181)`);
    // Ficha da clínica (DEC-065): CPF e CNPJ só nos "Dados protegidos", pedidos na hora pela ação cliente_sensivel
    // e marcados com data-sensivel (somem quando a Central vai para o fundo).
    if (!/chamar\('cliente_sensivel'/.test(s) || !/'data-sensivel'/.test(s) || !/querySelectorAll\('\[data-sensivel\]'\)/.test(s)) erro(`${arq}: faltam os dados protegidos (cliente_sensivel com data-sensivel, escondidos ao sair da tela)`);
    // Página montada (DEC-068): central/index.html é exatamente o que o central_montar.mjs gera a partir de central/fonte/.
    try { const { montar } = await import('./central_montar.mjs'); if (montar() !== s) erro(`${arq}: diferente do que central/fonte/ monta (rode node scripts/central_montar.mjs e não edite a página à mão)`); }
    catch (e) { erro(`central/fonte: não consegui montar a Central (${e.message})`); }
    // Visual claro da Central (entrega 5 do novo front, DEC-156): as mesmas regras da P12 do painel.
    conferirP12('Central', ['assets/ancora/tokens.css', ...fs.readdirSync('central/fonte').filter(x => x.endsWith('.css')).map(x => 'central/fonte/' + x)], s);
    // Singular ou plural certo, como no painel (pl(n, 'falha', 'falhas')): nenhum "falha(s)", "integração(ões)", "vez(es)".
    for (const f of fs.readdirSync('central/fonte').filter(x => x.endsWith('.js')))
      for (const re of [/'(?:[^'\\\n]|\\.)*'/g, /`(?:[^`\\]|\\.)*`/g])   // só nos textos: entre aspas e entre crases (sem o ${…})
        for (const t of fs.readFileSync(path.join('central/fonte', f), 'utf8').matchAll(re))
          for (const m of t[0].replace(/\$\{[^}]*\}/g, '').matchAll(/[a-zà-ú]+\((?:s|es|ões|ns)\)/gi)) erro(`central/fonte/${f}: "${m[0]}" na tela; use pl(n, 'singular', 'plural')`);
    // Toda ação de edição tem nível no servidor (sql/030, rx_central_niveis). Ação nova precisa entrar lá e aqui.
    // ligar_chave: um toque (DEC-066); algumas chaves sobem para 2 ou 3 ao ligar (NIVEL_CHAVE).
    // Sem nível na rx_central_niveis, mas conferida no servidor pela rx_central_extra (sql/082): avisos_apagar_lidos é nível 2.
    // Os leads (sql/124, DEC-264): lead_marcar e lead_encerrar são nível 1, conferidos pela rx_central_leads (fora da rx_central_niveis, como a IA não os usa).
    // As indicações (rxsync-sistema sql/147, DEC-297): indicacao_marcar é nível 1, com o motivo, conferido pela rx_central_indicacoes (como os leads).
    // O CRM dos leads (rxsync-sistema DEC-458): as crm_* são nível 1, conferidas pela função delas no servidor; o crm_perdido com "Pediu para não chamar" sobe para 2.
    const NIVEIS = { 1: ['crm_resolvi', 'crm_acao', 'crm_dono', 'crm_mover', 'crm_plano', 'crm_nota', 'crm_reabrir', 'crm_perdido', 'indicacao_marcar', 'lead_marcar', 'lead_encerrar', 'cliente_editar_assistente', 'cliente_editar_configuracoes', 'cliente_editar_recursos', 'editar_limites', 'franquia_aviso_registrar', 'chave_api_limites', 'asaas_foto_atualizar', 'ligar_chave',
        'custo_ia_preco_salvar'],
      2: ['avisos_apagar_lidos', 'falha_feita_mao', 'situacao_pausar', 'situacao_retomar', 'situacao_reativar', 'cancelamento_desfazer', 'link_painel_reenviar', 'link_conectar_reenviar', 'reenviar_onboarding', 'recurso_liberar', 'recurso_revogar',
        'chave_api_criar', 'aviso_destino_definir', 'aviso_destino_desligar', 'desfazer', 'sair_todos', 'aparelho_esquecer',
        'conversas_enviar', 'cliente_congelar_renovar', 'cliente_editar_cadastro'],
      3: ['cliente_excluir', 'cliente_excluir_lote', 'cliente_marcar_teste', 'cliente_congelar', 'cliente_descongelar', 'plano_trocar', 'situacao_suspender', 'cancelamento_agendar', 'preco_especial', 'cobranca_proxima_data', 'cobranca_vencimento', 'implantacao_isentar', 'pagamento_receber_dinheiro', 'cobranca_pix_combinado',
        'teste_estender', 'link_painel_novo', 'chave_api_revogar', 'cobranca_teste_definir'] };
    // proposta_confirmar (IA da Central, sql/061, DEC-145): o nível é o da ação proposta, que o servidor manda com a proposta.
    const conhecidas = new Set([...Object.values(NIVEIS).flat(), 'proposta_confirmar']);
    // O assistente espera as 4 rodadas do 06 (até 60 segundos cada) com folga, e só então diz que não respondeu.
    const espera = Number((s.match(/const ESPERA_ASSISTENTE = (\d+);/) || [])[1]);
    if (!(espera >= 240000 && espera <= 300000)) erro(`${arq}: ESPERA_ASSISTENTE precisa ficar entre 4 e 5 minutos (o 06 faz até 4 rodadas de 60 segundos)`);
    if (!/limite: ESPERA_ASSISTENTE/.test(s) || !s.includes("'O assistente não respondeu agora. Tente de novo.'")) erro(`${arq}: a pergunta ao assistente precisa usar o limite ESPERA_ASSISTENTE e a mensagem de "não respondeu"`);
    for (const m of s.matchAll(/\b(?:fazer|pedirAcao)\(\s*'([a-z_]+)'/g)) if (!conhecidas.has(m[1])) erro(`${arq}: a ação ${m[1]} não tem nível (sql/030); ponha em rx_central_niveis() e na lista do verificar_site.mjs`);
    for (const m of s.matchAll(/\bformGrupo\([^;]*?, '([a-z_]+)', '/g)) if (!conhecidas.has(m[1])) erro(`${arq}: a ação ${m[1]} não tem nível (sql/030)`);
    for (const m of s.matchAll(/\b(?:fazer|pedirAcao)\(\s*([^'\s][^,)]*)/g)) if (!/^(acao|a|x\.acao|op\.acao)$/.test(m[1].trim())) erro(`${arq}: chame fazer/pedirAcao com o nome da ação escrito ('...'), para o verificar conferir o nível (achei ${m[1].trim()})`);
    if (/\.innerHTML\s*=/.test(s)) erro(`${arq}: use textContent (innerHTML deixa o texto do servidor virar código)`);
    // Sem Face ID (DEC-109, substitui a DEC-095): nada de passkey nem das ações dela na página.
    if (/navigator\.credentials|PublicKeyCredential|retomar_desafio|aparelho_desafio|aparelho_ativar/.test(s)) erro(`${arq}: a Central não usa mais Face ID (passkey); a entrada lembrada é pela lembrança do aparelho (DEC-109)`);
    // Entrada da Central (rxsync-sistema DEC-186, substitui a DEC-180): e-mail + senha + o código de 6 dígitos que o servidor
    // manda ao e-mail de cadastro. Sem app autenticador (nada das ações totp_* nem de códigos de recuperação na página) e
    // nenhum endereço de e-mail escrito na página (o e-mail do administrador fica só no servidor).
    if (/otpauth:\/\/|secret=|totp_|código de recuperação/i.test(s)) erro(`${arq}: a Central não usa mais app autenticador nem códigos de recuperação; o código de entrada chega no e-mail de cadastro (DEC-186)`);
    for (const m of s.matchAll(/[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+/gi)) erro(`${arq}: tem um endereço de e-mail escrito na página (${m[0]}); ele fica só no servidor`);
  }
}
// Páginas com a regra de segurança do navegador (CSP) gravada pelo scripts/csp.mjs: a regra bate com o script e o
// estilo da página, e nada que a regra bloquearia (atributo style= ou on…= no HTML ou nas marcas montadas pelo código).
{
  const { PAGINAS, cspPagina, META_CSP, N8N: N8N_CSP } = await import('./csp.mjs');
  if (N8N_CSP !== N8N) erro('scripts/csp.mjs: endereço do n8n diferente do verificar_site.mjs');
  const ESTILO_LIVRE = /^(teste\.html|termos\/2026-10-v[1-6]\.html)$/;
  for (const [arq, p] of Object.entries(PAGINAS)) {
    const s = fs.readFileSync(arq, 'utf8');
    const csp = (s.match(META_CSP) || [])[1];
    if (!csp) erro(`${arq}: falta a regra de segurança (rode node scripts/csp.mjs)`);
    else if (csp !== cspPagina(s, p)) erro(`${arq}: a regra de segurança não bate com o script ou o estilo da página (rode node scripts/csp.mjs)`);
    if (s.search(META_CSP) > s.search(/<(script|style|link)\b/)) erro(`${arq}: a regra de segurança precisa vir antes de qualquer <script>, <style> ou <link>`);
    // <script>: dentro da página, um arquivo do próprio site ou os dados estruturados (application/ld+json, que não rodam).
    for (const m of s.matchAll(/<script\b([^>]*)>/g)) {
      const at = m[1].trim(), src = (at.match(/\bsrc="([^"]*)"/) || [])[1];
      if (!at || at === 'type="application/ld+json"') continue;
      if (!src || /^(https?:)?\/\//i.test(src)) erro(`${arq}: <script ${at}>: só um arquivo do próprio site (ou o código dentro da página)`);
      else if (!/vendor\//.test(src)) {
        const js = fs.readFileSync(src.startsWith('/') ? '.' + src : path.join(path.dirname(arq), src), 'utf8');
        if (/\sstyle\s*=\s*\\?["']/.test(js)) erro(`${src} (usado em ${arq}): monta marca com style=, que a regra de segurança bloqueia; use uma classe`);
        if (/<[a-z][^<>]*\son[a-z]+\s*=\s*\\?["']/i.test(js)) erro(`${src} (usado em ${arq}): monta marca com on…=, que a regra de segurança bloqueia; use addEventListener`);
      }
    }
    // Estilo livre ('unsafe-inline'): só no chat de teste da clínica (teste.html) e nos Termos antigos (v1 a v6), que não
    // mudam. A página inicial perdeu o dela com o Chatwoot, no passo 16 (rxsync-sistema DEC-288).
    if (p.estiloLivre && !ESTILO_LIVRE.test(arq)) erro(`${arq}: estilo livre ('unsafe-inline') só no teste.html e nos Termos v1 a v6`);
    if (p.atributoEstilo && !/^termos\/2026-10-v[1-6]\.html$/.test(arq)) erro(`${arq}: style= no HTML só nos Termos v1 a v6, que não mudam`);
    if (/script-src[^;]*'unsafe-(inline|eval)'/.test(csp || '')) erro(`${arq}: script nunca com 'unsafe-inline' nem 'unsafe-eval'`);
    if (!p.atributoEstilo && /\sstyle\s*=\s*["']/.test(s)) erro(`${arq}: atributo style= é bloqueado pela regra de segurança; use uma classe`);
    if (/<[a-z][^<>]*\son[a-z]+\s*=\s*["']/i.test(s)) erro(`${arq}: atributo on…= (onclick etc.) é bloqueado pela regra de segurança; use addEventListener`);
    if (/javascript:/i.test(s)) erro(`${arq}: link javascript: é bloqueado pela regra de segurança`);
  }
}
// Nenhuma página publicada sem a regra de segurança: as da lista do scripts/csp.mjs, a Central (a dela) e as fontes da
// Central e do painel (que não rodam nada sozinhas).
{
  const { PAGINAS } = await import('./csp.mjs');
  for (const f of htmls.map(h => h.split(path.sep).join('/').replace(/^\.\//, ''))) {
    if (PAGINAS[f] || f === 'central/index.html') continue;
    if (f === 'painel/fonte/pagina.html') { if (!/<meta http-equiv="Content-Security-Policy" content="default-src 'none'; \{\{CSP\}\}">/.test(fs.readFileSync(f, 'utf8'))) erro(`${f}: a fonte do painel precisa da regra default-src 'none' (que a montagem troca pela de verdade)`); continue; }
    if (f === 'guias/_fonte/molde.html') { if (!/<meta http-equiv="Content-Security-Policy" content="default-src 'none'; \{\{CSP\}\}">/.test(fs.readFileSync(f, 'utf8'))) erro(`${f}: o molde dos guias precisa da regra default-src 'none' (que a montagem troca pela de verdade)`); continue; }
    if (f === 'central/fonte/pagina.html') { if (!/<meta http-equiv="Content-Security-Policy" content="default-src 'none'; \{\{CSP\}\}">/.test(fs.readFileSync(f, 'utf8'))) erro(`${f}: a fonte da Central precisa da regra default-src 'none' (que a montagem troca pela de verdade)`); continue; }
    // Pranchetas (ADR 0004, rxsync-sistema #223): desenho para o Jean aprovar pelas fotos. A pasta começa com "_" e o
    // GitHub Pages não publica; mesmo assim, noindex, e nenhuma página do site aponta para ela.
    if (f.startsWith('_pranchetas/')) {
      if (!/<meta name="robots" content="noindex, nofollow">/.test(fs.readFileSync(f, 'utf8'))) erro(`${f}: prancheta sem noindex`);
      for (const o of htmls.map(h => h.split(path.sep).join('/').replace(/^\.\//, '')).filter(h => !h.startsWith('_pranchetas/')))
        if (/_pranchetas\//.test(fs.readFileSync(o, 'utf8'))) erro(`${o}: aponta para uma prancheta (_pranchetas/), que não é publicada`);
      continue;
    }
    erro(`${f}: página sem a regra de segurança; ponha na lista PAGINAS do scripts/csp.mjs e rode node scripts/csp.mjs`);
  }
}
// A página do painel antigo saiu (rxsync-sistema DEC-213): o arquivo não volta, e nada no site aponta para ele.
if (fs.existsSync('autoedicao' + '.html')) erro('a página do painel antigo saiu (rxsync-sistema DEC-213); o painel é o painel/');
// Painel (painel/index.html, DEC-156): o que a clínica pode usar vem de "recursos" do servidor (DEC-063), não do nome do plano.
for (const arq of ['painel/index.html']) {
  const novo = true;
  if (fs.existsSync(arq)) {
    const s = fs.readFileSync(arq, 'utf8');
    if (!/resp\.recursos/.test(s)) erro(`${arq}: o painel precisa ler "recursos" da resposta do abrir (DEC-063)`);
    if ((s.match(/\/\^essencial\//g) || []).length > 1) erro(`${arq}: o plano só pode ser conferido pelo nome na regra de reserva (servidor sem "recursos")`);
    if (/PLANO_ESSENCIAL/.test(s)) erro(`${arq}: PLANO_ESSENCIAL voltou; use sem("recurso")`);
    // Entrada com e-mail e senha (DEC-097): no navegador, só a sessão (sessionStorage 'painel_sessao', some ao fechar a aba)
    // e a lembrança do aparelho (localStorage 'painel_lembranca'); todo pedido ao n8n leva a sessão pelo cabeçalho (cab());
    // a página não monta mais link com o token nem pede o "reenviar o link".
    for (const m of s.matchAll(/localStorage\s*\.\s*(\w+)\s*\(\s*([^,)]*)/g)) if (!['getItem', 'setItem', 'removeItem'].includes(m[1]) || m[2].trim() !== "'painel_lembranca'") erro(`${arq}: só a lembrança do aparelho pode ir para o localStorage (achei ${m[0]})`);
    for (const m of s.matchAll(/sessionStorage\s*\.\s*(\w+)\s*\(\s*([^,)]*)/g)) if (!['getItem', 'setItem', 'removeItem'].includes(m[1]) || m[2].trim() !== "'painel_sessao'") erro(`${arq}: só a sessão pode ir para o sessionStorage (achei ${m[0]})`);
    if (/indexedDB|document\.cookie|caches\.open|(?:local|session)Storage\s*\[/.test(s)) erro(`${arq}: nada além da sessão e da lembrança fica no navegador`);
    if (!novo) {
      for (const m of s.matchAll(/fetch\((\w+_?WEBHOOK|WEBHOOK)[^;]*?headers:\s*([^,]+),/g)) if (m[1] !== 'ENTRADA_WEBHOOK' && m[2].trim() !== 'cab()') erro(`${arq}: o pedido ao ${m[1]} precisa levar a sessão do painel (headers: cab())`);
      if ((s.match(/headers: cab\(\)/g) || []).length < 5) erro(`${arq}: os 5 endpoints do painel (24, 13, 32, 12 e 23) precisam de headers: cab()`);
    } else {
      // O painel novo fala com o n8n por um lugar só (pedir), sempre com cab(); o outro fetch é a lista de municípios do site.
      const fetches = [...s.matchAll(/\bfetch\(([^,)]*)/g)].map(m => m[1].trim());
      if (fetches.filter(f => f === 'url').length !== 1 || !/fetch\(url,\s*\{\s*method:\s*'POST',\s*headers:\s*cab\(/.test(s)) erro(`${arq}: todo pedido ao n8n passa pelo pedir(), com headers: cab() (a sessão do painel)`);
      for (const f of fetches) if (f !== 'url' && !/^'\/assets\//.test(f)) erro(`${arq}: fetch(${f}): fora do pedir(), só arquivo do próprio site (/assets/)`);
      if (!/<meta name="robots" content="noindex, nofollow">/.test(s)) erro(`${arq}: falta noindex`);
      // Página montada (DEC-156): painel/index.html é exatamente o que o painel_montar.mjs gera a partir de painel/fonte/ e
      // do assets/ancora/tokens.css (o arquivo único de cores e tamanhos).
      try { const { montar } = await import('./painel_montar.mjs'); if (montar() !== s) erro(`${arq}: diferente do que painel/fonte/ monta (rode node scripts/painel_montar.mjs e não edite a página à mão)`); }
      catch (e) { erro(`painel/fonte: não consegui montar o painel (${e.message})`); }
      // O teste de unidade do enxugarJs e do enxugarCss (DEC-421): os casos-limite, inclusive a barra ambígua, que para a montagem.
      try { const { casosEnxugar } = await import('./painel_enxugar.mjs'); for (const f of casosEnxugar().falhas) erro(`scripts/painel_enxugar.mjs: ${f}`); }
      catch (e) { erro(`scripts/painel_enxugar.mjs: não consegui rodar (${e.message})`); }
      // Peso: o painel não pode passar de 400 KB (rxsync-sistema docs/front/plano.md).
      const kb = Buffer.byteLength(s, 'utf8') / 1024;
      if (kb > LIMITE_PAINEL_KB) erro(`${arq}: ${kb.toFixed(0)} KB, acima do limite de ${LIMITE_PAINEL_KB} KB (rxsync-sistema docs/front/plano.md)`);
      // Regras da P12 (rxsync-sistema docs/mapa/painel-novo.md, seção 11), lidas no estilo do painel (tokens + fontes):
      conferirP12('painel', ['assets/ancora/tokens.css', ...fs.readdirSync('painel/fonte').filter(x => x.endsWith('.css')).map(x => 'painel/fonte/' + x)], s);
      // Cores e tamanhos só no assets/ancora/tokens.css: nas fontes do painel, nenhuma cor solta (#abc, rgb()).
      for (const f of fs.readdirSync('painel/fonte').filter(x => /\.(css|js)$/.test(x))) {
        const t = fs.readFileSync(path.join('painel/fonte', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');
        for (const m of t.matchAll(/#[0-9a-fA-F]{3,8}\b(?![\w-])|rgba?\([^)]*\)/g)) if (!/^#(FFFFFF|fff)$/i.test(m[0]) || f.endsWith('.js')) erro(`painel/fonte/${f}: cor solta ${m[0]}; use uma variável do assets/ancora/tokens.css`);
      }
    }
    if (/autoedicao\.html\?t=|chamar\("reenviar"/.test(s)) erro(`${arq}: o painel não monta mais link com o token nem pede o "reenviar" (DEC-097)`);
  }
}
// Identidade (rxsync-sistema docs/front/plano.md, "Identidade em todas as páginas"): favicon, ícone da Tela de Início e
// theme-color branco. Cada entrega do novo front acrescenta as páginas dela (a 3: o painel;
// a 4: as páginas públicas, os Termos v1 a v7 e a 404, que também precisam da prévia de compartilhamento; a 5: a Central,
// com manifest branco).
{
  const PUBLICAS = ['index.html', 'contratar.html', 'onboarding.html', 'conectar.html', 'teste.html', 'conta-excluir.html', 'parar-de-receber.html', 'privacidade.html', '404.html', 'assistente-whatsapp-clinica/index.html', 'painel-da-clinica/index.html', 'precos/index.html', 'material/clinica/index.html',
    ...[1, 2, 3, 4, 5, 6, 7].map(v => `termos/2026-10-v${v}.html`)];
  // Os guias (guias/, scripts/guias_montar.mjs) também, inclusive os rascunhos.
  const { paginasExistentes } = await import('./guias_montar.mjs');
  PUBLICAS.push(...paginasExistentes());
  const IDENTIDADE = ['painel/index.html', ...PUBLICAS, 'central/index.html'];
  for (const arq of PUBLICAS) {
    const s = fs.readFileSync(arq, 'utf8');
    const meta = k => (s.match(new RegExp(`<meta (?:property|name)="${k}" content="([^"]*)"`)) || [])[1];
    for (const k of ['og:title', 'og:description', 'og:image', 'og:url', 'twitter:card', 'twitter:title', 'twitter:image']) if (!meta(k)) erro(`${arq}: falta a prévia de compartilhamento (${k})`);
    if (meta('og:image') && !/^https:\/\/rxsync\.com\.br\/assets\/og-rxsync\.png$/.test(meta('og:image'))) erro(`${arq}: og:image precisa ser a imagem do site (https://rxsync.com.br/assets/og-rxsync.png)`);
    if (meta('twitter:card') && meta('twitter:card') !== 'summary_large_image') erro(`${arq}: twitter:card precisa ser summary_large_image`);
  }
  if (!fs.existsSync('assets/og-rxsync.png')) erro('assets/og-rxsync.png: a imagem da prévia de compartilhamento sumiu');
  // Endereço do ícone: "/..." a partir da raiz do site; o resto, a partir da pasta da página.
  const existe = (h, arq = '') => fs.existsSync(h.startsWith('/') ? '.' + h.split('?')[0] : path.join(path.dirname(arq), h.split('?')[0]));
  for (const arq of IDENTIDADE) {
    const s = fs.readFileSync(arq, 'utf8');
    const icone = (s.match(/<link rel="icon"[^>]*href="([^"]+)"/) || [])[1], toque = (s.match(/<link rel="apple-touch-icon"[^>]*href="([^"]+)"/) || [])[1];
    if (!icone || !existe(icone, arq)) erro(`${arq}: falta o favicon (<link rel="icon"> com um arquivo que exista)`);
    if (!toque || !existe(toque, arq)) erro(`${arq}: falta o ícone da Tela de Início (<link rel="apple-touch-icon"> com um arquivo que exista)`);
    if (!/<meta name="theme-color" content="#FFFFFF">/i.test(s)) erro(`${arq}: falta o theme-color branco (<meta name="theme-color" content="#FFFFFF">)`);
  }
  // O painel e a Central têm manifest próprio, para "Adicionar à Tela de Início": nome, cores do Âncora (branco) e os ícones.
  // O padrão dos nomes na Tela de Início: o nome inteiro "Painel RXSync" e "Central RXSync"; o nome curto (embaixo do ícone,
  // no Android pelo short_name e no iPhone pelo apple-mobile-web-app-title) "RXSync" e "Central". A Central tem o ícone
  // próprio (assets/icones/central-*), para não confundir com o painel instalado no mesmo aparelho.
  const iconesApp = {};
  for (const [arq, nome, curto, inicio] of [['painel/index.html', 'Painel RXSync', 'RXSync', '/painel/'], ['central/index.html', 'Central RXSync', 'Central', '/central/']]) {
  const s = fs.readFileSync(arq, 'utf8'), mf = (s.match(/<link rel="manifest" href="([^"]+)">/) || [])[1];
  const tituloApple = (s.match(/<meta name="apple-mobile-web-app-title" content="([^"]*)">/) || [])[1];
  if (tituloApple !== curto) erro(`${arq}: o nome no iPhone (<meta name="apple-mobile-web-app-title">) é "${curto}"`);
  if (!mf || !existe(mf)) erro(`${arq}: falta o manifest (<link rel="manifest">)`);
  else {
    let m = {}; try { m = JSON.parse(fs.readFileSync('.' + mf, 'utf8')); } catch (e) { erro(`${mf}: não é um JSON válido`); }
    if (m.name !== nome || m.short_name !== curto || m.id !== inicio || m.start_url !== inicio || m.display !== 'standalone') erro(`${mf}: nome "${nome}", nome curto "${curto}", id e start_url "${inicio}" e display "standalone"`);
    iconesApp[inicio] = [(s.match(/<link rel="apple-touch-icon"[^>]*href="([^"]+)"/) || [])[1], ...(m.icons || []).map(i => i.src)];
    if (String(m.theme_color).toUpperCase() !== '#FFFFFF' || String(m.background_color).toUpperCase() !== '#FFFFFF') erro(`${mf}: theme_color e background_color brancos (#FFFFFF, o Âncora)`);
    const tam = (m.icons || []).filter(i => existe(i.src)).map(i => i.sizes);
    if (!tam.includes('192x192') || !tam.includes('512x512')) erro(`${mf}: precisa dos ícones de 192 e 512 px (arquivos que existam)`);
    // DEC-202: o 192 e o 512 em "any" (com margem) e em "maskable" (fundo inteiro, desenho nos 80% centrais), cada um no seu arquivo.
    for (const p of ['any', 'maskable']) for (const t of ['192x192', '512x512']) if (!(m.icons || []).some(i => existe(i.src) && i.sizes === t && i.purpose === p)) erro(`${mf}: falta o ícone ${t} com "purpose": "${p}" (DEC-202)`);
  }
  }
  if (iconesApp['/painel/'] && iconesApp['/central/'] && iconesApp['/central/'].some(i => iconesApp['/painel/'].includes(i))) erro('central/: a Central usa um ícone do painel; o dela é o assets/icones/central-* (para não confundir na Tela de Início)');
}
// O material de vendas (material/): sem preço (ele fica só no site), noindex, fora do sitemap, e o PDF nunca no repositório.
{
  const arq = 'material/clinica/index.html', s = fs.readFileSync(arq, 'utf8');
  if (/R\$/.test(s)) erro(`${arq}: o material não tem preço (ele fica só no site)`);
  if (!/<meta name="robots" content="noindex, nofollow">/.test(s)) erro(`${arq}: falta noindex`);
  const fotos = JSON.parse(fs.readFileSync('material/clinica/prints.json', 'utf8')), painel = (await import('node:crypto')).createHash('sha256').update(fs.readFileSync('painel/index.html')).digest('hex');
  if (fotos.painel_sha256 !== painel) console.log('::warning title=Material de vendas::o painel mudou depois das fotos do material; rode node scripts/material_prints.mjs e confira no PR.');
  if (fs.readFileSync('sitemap.xml', 'utf8').includes('/material/')) erro('sitemap.xml: o material de vendas fica fora do sitemap');
  for (const f of todos) if (/\.pdf$/i.test(f)) erro(`${f}: o PDF não entra no repositório (sai do scripts/material_pdf.mjs)`);
}
// Preços (BlushingMoonlight/rxsync-sistema#79): o index.html, o contratar.html e o painel mostram os preços da cópia
// oficial (scripts/precos_oficiais.json, que espelha a tabela precos do banco).
{
  const P = JSON.parse(fs.readFileSync('scripts/precos_oficiais.json', 'utf8'));
  const num = t => Number(String(t).replace(/\./g, '').replace(',', '.'));
  const br = n => n.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const planos = ['essencial', 'gestao'];
  const ler = f => fs.readFileSync(f, 'utf8');
  const confere = (f, achou, esperado, oque) => { if (String(achou) !== String(esperado)) erro(`${f}: ${oque} é ${achou}, mas o preço oficial é ${esperado} (scripts/precos_oficiais.json, rxsync-sistema#79)`); };
  // Implantação completa (rxsync-sistema DEC-182, opcional): toda menção "R$ NNN" junto de "Implantação completa".
  for (const f of ['index.html']) for (const m of ler(f).matchAll(/Implantação completa[^<"]{0,80}?R\$(?:\s|&nbsp;|\\u00a0)*([\d.]+)/gi)) confere(f, m[1], P.implantacao, 'a Implantação completa');
  // O contratar só cria a conta (rxsync-sistema DEC-285): sem plano, sem preço e sem o plano no endereço; o plano e o preço
  // ficam no painel (Conta › Plano e pagamento › "Escolher o plano", a tabela de baixo) e nas páginas de venda.
  if (/R\$|const PLANOS|const IMPLANTACAO/.test(ler('contratar.html'))) erro('contratar.html: o contratar só cria a conta, sem plano nem preço (rxsync-sistema DEC-285)');
  for (const f of todos.filter(f => f.endsWith('.html') && !f.startsWith('_pranchetas/')))
    if (/\/contratar\.html\?plano=/.test(ler(f))) erro(`${f}: o link do contratar vai sem o plano (/contratar.html), que é escolhido no painel (rxsync-sistema DEC-285)`);
  // o painel: a tabela de Conta › Plano e pagamento.
  for (const f of ['painel/index.html']) {
  const a = ler(f);
  for (const k of planos) {
    const m = a.match(new RegExp(k + ':\\s*\\{[^}]*?mensal:\\s*"([\\d.,]+)",\\s*parcelado:\\s*"([\\d.,]+)",\\s*avista:\\s*"([\\d.,]+)"'));
    if (!m) { erro(`${f}: não achei os preços de ${k} em ASSIN_PRECOS`); continue; }
    confere(f, m[1], P[k].mensal, `a mensalidade do ${k}`); confere(f, m[2], P[k].parcelado, `o anual em 12x do ${k}`); confere(f, m[3], P[k].avista, `o anual à vista do ${k}`);
  }
  }
  // index.html: os cards (mensal e 12x), o "à vista" do texto e o preço do JSON-LD.
  const ix = ler('index.html');
  const pares = [...ix.matchAll(/data-mensal="(\d+)" data-anual="([\d,]+)"/g)].map(m => m[1] + '|' + m[2]);
  for (const k of planos) if (!pares.includes(P[k].mensal + '|' + P[k].parcelado)) erro(`index.html: o card do ${k} não mostra R$ ${P[k].mensal} e 12x de R$ ${P[k].parcelado} (rxsync-sistema#79)`);
  for (const p of pares) if (!planos.some(k => p === P[k].mensal + '|' + P[k].parcelado)) erro(`index.html: card com preço que não é oficial (${p.replace('|', ' / ')}; rxsync-sistema#79)`);
  for (const m of ix.matchAll(/12x de R\$(?:&nbsp;| )([\d,]+) ou R\$(?:&nbsp;| )([\d.]+) à vista/g)) { const k = planos.find(k => P[k].parcelado === m[1]); if (!k) erro(`index.html: 12x de R$ ${m[1]} não é oficial`); else confere('index.html', m[2], P[k].avista.replace(/,00$/, ''), `o à vista do ${k}`); }
  // Calculadora da página: "1 consulta paga a mensalidade do Essencial (R$ NNN)" e a conta Math.ceil(NNN / valor). A frase
  // precisa existir (antes a regra procurava "Essencial custa R$ NNN por mês", que saiu da página e deixou o preço sem conferência).
  const calcTxt = [...ix.matchAll(/mensalidade do Essencial \(R\$(?:&nbsp;| )(\d+)\)/g)];
  if (!calcTxt.length) erro('index.html: não achei "mensalidade do Essencial (R$ NNN)" na calculadora para conferir o preço');
  for (const m of calcTxt) confere('index.html', m[1], P.essencial.mensal, 'o preço da calculadora');
  for (const m of ix.matchAll(/Math\.ceil\((\d+) \/ val\)/g)) confere('index.html', m[1], P.essencial.mensal, 'a conta da calculadora');
  // JSON-LD (rxsync-sistema DEC-117 e DEC-210): uma oferta para cada preço oficial, pelo nome (mensal, anual parcelado em
  // 12 vezes, anual à vista de cada plano e a Implantação completa como oferta própria), e nenhum preço fora delas.
  const precoLd = t => num(t).toFixed(2);
  const nomesLd = { essencial: 'Essencial', gestao: 'Gestão' };
  const esperadasLd = new Map([
    ...planos.flatMap(k => [[`${nomesLd[k]} (mensal)`, precoLd(P[k].mensal)], [`${nomesLd[k]} (anual parcelado em 12 vezes)`, precoLd(P[k].parcelado)], [`${nomesLd[k]} (anual à vista)`, precoLd(P[k].avista)]]),
    ['Implantação completa (opcional, uma vez só)', precoLd(P.implantacao)],
  ]);
  const oficiaisLd = new Set(esperadasLd.values());
  // O mesmo vale para a página de preços (/precos/, decisão do Jean de 05/12/2026), que repete as ofertas do produto.
  for (const [f, h] of [['index.html', ix], ...(fs.existsSync('precos/index.html') ? [['precos/index.html', ler('precos/index.html')]] : [])]) {
  for (const m of h.matchAll(/"price":\s*"([\d.]+)"/g)) if (!oficiaisLd.has(m[1])) erro(`${f}: o preço ${m[1]} do JSON-LD não é um preço oficial (rxsync-sistema#79)`);
  {
    let ofertas = null;
    for (const m of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      try { const d = JSON.parse(m[1]); const app = (d['@graph'] || [d]).find(x => x['@type'] === 'SoftwareApplication'); if (app) ofertas = [].concat(app.offers || []); } catch (e) { /* acusado abaixo */ }
    }
    if (!ofertas) erro(`${f}: o JSON-LD não tem o SoftwareApplication com as ofertas (rxsync-sistema DEC-210)`);
    else {
      const achadas = new Map(ofertas.map(o => [o.name, o]));
      for (const [nome, preco] of esperadasLd) {
        const o = achadas.get(nome);
        if (!o) { erro(`${f}: falta no JSON-LD a oferta "${nome}" (R$ ${preco}; rxsync-sistema DEC-210)`); continue; }
        if (o.price !== preco) erro(`${f}: a oferta "${nome}" do JSON-LD diz ${o.price}, mas o preço oficial é ${preco} (scripts/precos_oficiais.json)`);
        if (o.priceCurrency !== 'BRL') erro(`${f}: a oferta "${nome}" do JSON-LD precisa de priceCurrency BRL`);
        const esp = [].concat(o.priceSpecification || []);
        for (const e of esp) if (e.price !== preco) erro(`${f}: o priceSpecification da oferta "${nome}" diz ${e.price}, mas o preço oficial é ${preco}`);
      }
      for (const o of ofertas) if (!esperadasLd.has(o.name)) erro(`${f}: oferta "${o.name}" no JSON-LD sem preço oficial correspondente (rxsync-sistema DEC-210)`);
    }
  }
  for (const m of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) { try { JSON.parse(m[1]); } catch (e) { erro(`${f}: JSON-LD inválido (${e.message})`); } }
  }
  // A página de preços (/precos/): cada preço marcado com data-preco="plano.ciclo" é o oficial, todos os preços oficiais
  // aparecem, a <title> diz o preço de entrada (o mensal do Essencial) e nenhum "R$ N" da página (texto, título, descrição
  // e prévia) foge dos preços oficiais.
  if (fs.existsSync('precos/index.html')) {
    const f = 'precos/index.html', h = ler(f);
    const valor = k => { const [a, b] = k.split('.'); const v = b ? (P[a] || {})[b] : P[a]; return v === undefined ? undefined : String(v).replace(/,00$/, ''); };
    const marcados = [...h.matchAll(/data-preco="([\w.]+)">([^<]*)</g)];
    for (const [, k, v] of marcados) { if (valor(k) === undefined) erro(`${f}: data-preco="${k}" não existe no scripts/precos_oficiais.json`); else confere(f, v, valor(k), `o preço ${k}`); }
    for (const k of [...planos.flatMap(p => ['mensal', 'parcelado', 'avista'].map(c => p + '.' + c)), 'implantacao']) if (!marcados.some(m => m[1] === k)) erro(`${f}: falta o preço ${k} (data-preco="${k}")`);
    confere(f, ((h.match(/<title>[^<]*?R\$&nbsp;([\d.,]+)/) || [])[1]), P.essencial.mensal, 'o preço de entrada da <title>');
    const oficiais = new Set([...planos.flatMap(p => ['mensal', 'parcelado', 'avista'].map(c => valor(p + '.' + c))), valor('implantacao')]);
    const semLd = h.replace(/<script[^>]*application\/ld\+json[^>]*>[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>(?=[\d.,]*<)/g, '').replace(/<(?!meta|title)[^>]+>/g, ' ');
    for (const m of semLd.matchAll(/R\$(?:&nbsp;|\u00a0| )*([\d][\d.,]*\d|\d)/g)) if (!oficiais.has(m[1])) erro(`${f}: o preço R$ ${m[1]} não é um preço oficial (scripts/precos_oficiais.json)`);
  }
  // As Dúvidas da página e o FAQPage dos dados estruturados dizem exatamente o mesmo, na mesma ordem: o Google só aceita
  // no FAQPage o que está visível, e uma pergunta mudada num lugar só deixa os dois diferentes (levantamento de 03/11/2026).
  {
    const limpa = h => h.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
    const naPagina = [...ix.matchAll(/<button[^>]*\sdata-faq(?=[\s>])[^>]*>([\s\S]*?)<\/button>\s*<div class="faq-content"[^>]*><div>([\s\S]*?)<\/div><\/div>/g)].map(m => [limpa(m[1]), limpa(m[2])]);
    let noLd = [];
    for (const m of ix.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      try { const d = JSON.parse(m[1]); const f = (d['@graph'] || [d]).find(x => x['@type'] === 'FAQPage'); if (f) noLd = f.mainEntity.map(q => [q.name, q.acceptedAnswer.text].map(t => t.replace(/\s+/g, ' ').trim())); } catch (e) { /* já acusado acima */ }
    }
    if (naPagina.length !== noLd.length) erro(`index.html: as Dúvidas têm ${naPagina.length} perguntas e o FAQPage tem ${noLd.length}; mude os dois juntos`);
    else naPagina.forEach(([q, r], i) => {
      if (q !== noLd[i][0]) erro(`index.html: a pergunta ${i + 1} das Dúvidas ("${q}") não é a do FAQPage ("${noLd[i][0]}")`);
      else if (r !== noLd[i][1]) erro(`index.html: a resposta de "${q}" nas Dúvidas é diferente da do FAQPage; mude as duas juntas`);
    });
  }
}
// Fontes no próprio site (rxsync-sistema DEC-117): nenhuma página chama o Google Fonts, e todo arquivo citado no
// assets/fontes/fontes.css existe.
{
  for (const f of todos.filter(f => /\.(html|css|js)$/.test(f))) if (/fonts\.(googleapis|gstatic)\.com/.test(fs.readFileSync(f, 'utf8'))) erro(`${f}: carrega fonte do Google; use /assets/fontes/fontes.css (DEC-117)`);
  const css = 'assets/fontes/fontes.css';
  if (!fs.existsSync(css)) erro(`${css}: não existe`);
  else for (const m of fs.readFileSync(css, 'utf8').matchAll(/url\('([^']+)'\)/g)) if (!fs.existsSync(path.join('.', m[1]))) erro(`${css}: a fonte ${m[1]} não existe`);
}
// Bibliotecas no próprio site (rxsync-sistema#104; Política, seção 9): nenhuma página carrega script de
// CDN (cdnjs, jsDelivr, unpkg). O Chart.js do painel fica em assets/vendor/.
{
  for (const f of todos.filter(f => /\.(html|js)$/.test(f) && !f.startsWith('scripts'))) {
    const t = fs.readFileSync(f, 'utf8');
    for (const m of t.matchAll(/https?:\/\/(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|unpkg\.com)[^"'\s]*/g)) erro(`${f}: carrega ${m[0]} de fora; guarde a biblioteca em assets/vendor/ (rxsync-sistema#104)`);
  }
}
// Política de Privacidade (rxsync-sistema DEC-143): a versão do selo, a do texto e a primeira do histórico são a mesma; e
// as promessas sem prova não voltam ao texto antes de existirem (o histórico de versões fica de fora).
{
  const pol = fs.readFileSync('privacidade.html', 'utf8');
  const selo = (pol.match(/<p class="doc-versao">Versão (\d{4}-\d{2}-v\d+)<\/p>/) || [])[1], texto = (pol.match(/<p><strong>Versão (\d{4}-\d{2}-v\d+)<\/strong>/) || [])[1],
    hist = (pol.match(/<li><strong>(\d{4}-\d{2}-v\d+)<\/strong>, vigente/) || [])[1];
  if (!selo || selo !== texto || texto !== hist) erro(`privacidade.html: a versão do selo (${selo}), a do texto (${texto}) e a primeira do histórico (${hist}) têm de ser a mesma`);
  const corpoPol = pol.replace(/<li><strong>\d{4}-\d{2}-v\d+<\/strong>, vigente[\s\S]*?<\/li>/g, '');
  for (const frase of ['cópias de segurança criptografadas', 'sem exposição à rede pública', 'separado do de testes', 'termo de confidencialidade', 'Cópias de segurança (backup)', 'Quero conversar',
    'menor privilégio', 'Expurgados automaticamente após a resolução do atendimento', 'backup diário', 'atualização periódica'])
    if (corpoPol.includes(frase)) erro(`privacidade.html: "${frase}" voltou ao texto (sem prova ou fora do produto; rxsync-sistema#101, DEC-143)`);
}
// O chat da equipe do site (a caixa "RXSync" do Chatwoot) saiu no passo 16 do plano da Maria (rxsync-sistema DEC-288): o
// chat do site é só a janela da Maria. O Chatwoot fica só na teste.html, o chat de teste da assistente da clínica (o
// Chatwoot das clínicas). Acusa a volta do widget (o SDK, a configuração ou a marca dele) em qualquer outro
// arquivo publicado (as pastas que começam com "_" não são publicadas), a volta do chat da equipe e a regra de segurança
// que libere o Chatwoot em outra página.
{
  const WIDGET = /chatwootSDK|\$chatwoot|chatwoot:ready|chatwootSettings|\/packs\/js\/sdk\.js|woot-widget|rxsync-chatwoot-/i;
  const EQUIPE = /rxChat\.equipe|Abrir o chat da equipe/;
  for (const f of todos.map(t => t.split(path.sep).join('/'))) {
    if (f === 'teste.html' || !/\.(html|js|css|json|xml|txt|webmanifest)$/.test(f)) continue;
    const s = fs.readFileSync(f, 'utf8');
    // As pranchetas (_pranchetas/) não são publicadas, mas também não mostram mais o atalho do chat da equipe (a faxina de 15/12/2026).
    if (/(^|\/)_/.test(f)) { if (f.startsWith('_pranchetas/') && /Abrir o chat da equipe/.test(s)) erro(`${f}: a prancheta mostra o "Abrir o chat da equipe", que saiu do site (rxsync-sistema DEC-288)`); continue; }
    if (WIDGET.test(s)) erro(`${f}: o widget do Chatwoot saiu do site (rxsync-sistema DEC-288); o chat do site é a janela da Maria (o Chatwoot só no teste.html)`);
    if (EQUIPE.test(s)) erro(`${f}: o chat da equipe saiu do site (rxsync-sistema DEC-288); o pedido de uma pessoa segue pela janela da Maria`);
  }
  for (const [arq, p] of Object.entries(PAGINAS_CSP)) if (arq !== 'teste.html' && JSON.stringify(p).includes(CHATWOOT)) erro(`scripts/csp.mjs: ${arq} libera o Chatwoot na regra de segurança; só o teste.html (DEC-288)`);
}
// Página da exclusão da conta (rxsync-sistema DEC-114): noindex, nada de fora além do n8n, sem Google Analytics nem
// chat, e nada guardado no navegador (o link do e-mail fica só na memória da página).
{
  const arq = 'conta-excluir.html';
  if (!fs.existsSync(arq)) erro(`${arq}: não existe`);
  else {
    const s = fs.readFileSync(arq, 'utf8');
    if (!/<meta name="robots" content="noindex, nofollow">/.test(s)) erro(`${arq}: falta noindex`);
    if (/consentimento\.js|googletagmanager|gtag\(|chatwoot/i.test(s)) erro(`${arq}: sem Google Analytics e sem chat`);
    for (const m of s.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)) erro(`${arq}: script de fora não pode (${m[1]})`);
    if (/localStorage|sessionStorage|indexedDB|document\.cookie/.test(s)) erro(`${arq}: nada pode ficar guardado no navegador`);
    if (!/conta_exclusao_ver/.test(s) || !/conta_exclusao_confirmar/.test(s)) erro(`${arq}: precisa de conta_exclusao_ver (ao abrir) e conta_exclusao_confirmar (no botão)`);
  }
  // O "não quero receber" da retomada (rxsync-sistema DEC-303): as mesmas regras, e abrir não muda nada (só o botão chama
  // o n8n), para um leitor de e-mail que abre o link sozinho não tirar ninguém da lista.
  {
    const arq2 = 'parar-de-receber.html';
    if (!fs.existsSync(arq2)) erro(`${arq2}: não existe`);
    else {
      const s = fs.readFileSync(arq2, 'utf8');
      if (!/<meta name="robots" content="noindex, nofollow">/.test(s)) erro(`${arq2}: falta noindex`);
      if (/consentimento\.js|googletagmanager|gtag\(|chatwoot/i.test(s)) erro(`${arq2}: sem Google Analytics e sem chat`);
      for (const m of s.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)) erro(`${arq2}: script de fora não pode (${m[1]})`);
      if (/localStorage|sessionStorage|indexedDB|document\.cookie/.test(s)) erro(`${arq2}: nada pode ficar guardado no navegador`);
      if (!/addEventListener\("click"[\s\S]*webhook\/retomada\/parar|PARAR[\s\S]*addEventListener\("click"[\s\S]*fetch\(PARAR/.test(s)) erro(`${arq2}: o pedido só sai no botão (fetch dentro do clique)`);
    }
  }
  for (const f of ['conectar.html', 'onboarding.html', 'teste.html']) if (fs.existsSync(f) && !/<meta name="robots" content="noindex/.test(fs.readFileSync(f, 'utf8'))) erro(`${f}: falta noindex (página de cliente, DEC-117)`);
}
// Termos vigentes (rxsync-sistema#103): a Política e as outras páginas citam a versão mais nova dos Termos (o maior
// termos/AAAA-MM-vN.html). Só avisa (não bloqueia): dá para publicar os Termos novos antes de trocar os links. O histórico
// de versões da Política (os <li> que começam com a versão em negrito) fica de fora.
let avisosTermos = 0;
{
  const versoes = fs.existsSync('termos') ? fs.readdirSync('termos').map(f => (f.match(/^(\d{4}-\d{2})-v(\d+)\.html$/) || []).slice(1)).filter(x => x.length) : [];
  const nova = versoes.sort((a, b) => Number(a[1]) - Number(b[1]) || a[0].localeCompare(b[0])).pop();
  if (nova) {
    const vigente = `${nova[0]}-v${nova[1]}`;
    for (const f of htmls.filter(f => !f.startsWith('termos' + path.sep))) {
      const s = fs.readFileSync(f, 'utf8').replace(/<li><strong>\d{4}-\d{2}-v\d+<\/strong>[\s\S]*?<\/li>/g, '');
      const citadas = new Set([...s.matchAll(/termos\/(\d{4}-\d{2}-v\d+)\.html/g)].map(m => m[1]));
      for (const m of s.matchAll(/\b(?:VERSAO|VERSAO_TERMOS|TERMOS_ASAAS)\s*=\s*["'](\d{4}-\d{2}-v\d+)["']/g)) citadas.add(m[1]);
      for (const m of s.matchAll(/data-versao-termos>(\d{4}-\d{2}-v\d+)</g)) citadas.add(m[1]);   // a apresentação para clínicas (material/)
      for (const v of citadas) if (v !== vigente) { avisosTermos++; console.log(`::warning title=Termos::${f} cita os Termos ${v}, mas a versão mais nova é ${vigente} (rxsync-sistema#103).`); }
    }
  }
}
// Preços do site com espaço fixo entre "R$" e o número (rxsync-sistema DEC-202): "R$&nbsp;299" no texto e 'R$\u00a0' nos
// scripts, para o valor nunca quebrar a linha longe do "R$"; desde a DEC-203, também no app do painel. Ficam de fora a
// Central e os Termos (texto jurídico, com versão própria).
for (const f of htmls) {
  const g = f.split(path.sep).join('/').replace(/^\.\//, '');
  if (/^(central|termos)\//.test(g)) continue;   // o painel entra desde a DEC-203
  const n = (fs.readFileSync(f, 'utf8').match(/R\$ /g) || []).length;
  if (n) erro(`${g}: ${n} preço(s) com "R$ " e espaço comum; use "R$&nbsp;" no texto e 'R$\\u00a0' nos scripts (DEC-202)`);
}
if (avisosTermos) console.log(`⚠️ ${avisosTermos} citação(ões) de Termos que não são a versão mais nova (só aviso, não bloqueia).`);
// O endereço fixo dos Termos (/termos/, rxsync-sistema DEC-281): a cópia da versão mais nova, montada pelo termos_fixo.mjs.
{
  const { montarTermosFixo, versaoMaisNova, ARQUIVO } = await import('./termos_fixo.mjs');
  if (!fs.existsSync(ARQUIVO)) erro(`${ARQUIVO}: falta o endereço fixo dos Termos (rode node scripts/termos_fixo.mjs)`);
  else if (fs.readFileSync(ARQUIVO, 'utf8') !== montarTermosFixo()) erro(`${ARQUIVO}: não é a cópia de termos/${versaoMaisNova()}.html (rode node scripts/termos_fixo.mjs)`);
}
// Sitemap
{
  // O endereço antigo da página do anúncio (saiu em 19/12/2026) só redireciona: fica fora do sitemap.
  if (fs.existsSync('sitemap.xml') && /assistente-whatsapp-clinica/.test(fs.readFileSync('sitemap.xml', 'utf8'))) erro('sitemap.xml: o endereço antigo da página do anúncio (só redireciona) fica fora do sitemap');
  // A página do painel (/painel-da-clinica/, rxsync-sistema DEC-199): os prints do próprio painel (scripts/painel_prints.mjs)
  // existem, nas duas larguras, com texto alternativo, largura e altura (a página não pula ao carregar); e um aviso quando o
  // painel mudou depois dos prints (o resumo do painel/index.html do prints.json).
  if (fs.existsSync('painel-da-clinica/index.html')) {
    const pg = fs.readFileSync('painel-da-clinica/index.html', 'utf8');
    if (!fs.existsSync('sitemap.xml') || !fs.readFileSync('sitemap.xml', 'utf8').includes('<loc>https://rxsync.com.br/painel-da-clinica/</loc>')) erro('sitemap.xml: falta a página do painel (/painel-da-clinica/)');
    const imgs = [...pg.matchAll(/<img\b[^>]*>/g)].map(m => m[0]).filter(t => /src="\/assets\/painel-da-clinica\//.test(t));
    if (!imgs.length) erro('painel-da-clinica/index.html: nenhum print do painel');
    for (const t of imgs) {
      const arqs = [...t.matchAll(/\/assets\/painel-da-clinica\/[\w.-]+\.webp/g)].map(m => m[0].slice(1));
      for (const f of arqs) if (!fs.existsSync(f)) erro(`painel-da-clinica/index.html: o print ${f} não existe (rode node scripts/painel_prints.mjs)`);
      if (!/\balt="[^"]{20,}"/.test(t)) erro(`painel-da-clinica/index.html: print sem texto alternativo que diga o que mostra (${arqs[0]})`);
      if (!/\bwidth="\d+"/.test(t) || !/\bheight="\d+"/.test(t)) erro(`painel-da-clinica/index.html: print sem largura e altura (${arqs[0]})`);
    }
    // DEC-200: os dados estruturados com o caminho Início › Painel da clínica (BreadcrumbList), sem FAQ.
    try {
      const ld = JSON.parse((pg.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/) || [])[1] || '{}');
      const g = ld['@graph'] || [], cam = g.find(x => x['@type'] === 'BreadcrumbList');
      const nomes = cam ? cam.itemListElement.map(i => i.name).join(' › ') : '';
      if (nomes !== 'Início › Painel da clínica') erro(`painel-da-clinica/index.html: o caminho dos dados estruturados é "${nomes}" (esperado: Início › Painel da clínica)`);
      if (!g.some(x => x['@type'] === 'WebPage')) erro('painel-da-clinica/index.html: falta o WebPage nos dados estruturados');
      if (g.some(x => x['@type'] === 'FAQPage')) erro('painel-da-clinica/index.html: sem FAQPage (a página não tem perguntas)');
    } catch (e) { erro(`painel-da-clinica/index.html: dados estruturados inválidos (${e.message})`); }
    try {
      const pj = JSON.parse(fs.readFileSync('assets/painel-da-clinica/prints.json', 'utf8'));
      const agora = (await import('node:crypto')).createHash('sha256').update(fs.readFileSync('painel/index.html')).digest('hex');
      if (pj.painel_sha256 !== agora) console.log('::warning title=Prints do painel::o painel mudou depois dos prints da página do painel; rode node scripts/painel_prints.mjs e confira as fotos no PR.');
    } catch (e) { erro('assets/painel-da-clinica/prints.json: não consegui ler (rode node scripts/painel_prints.mjs)'); }
  }
  // As telas grandes da página inicial e da página do painel (scripts/site_prints.mjs, rxsync-sistema DEC-497): o aviso
  // quando o painel muda, e cada foto do site com o tamanho do arquivo (a proporção, para a página não pular).
  try {
    const sp = JSON.parse(fs.readFileSync('assets/painel-da-clinica/site-prints.json', 'utf8'));
    const agora = (await import('node:crypto')).createHash('sha256').update(fs.readFileSync('painel/index.html')).digest('hex');
    if (sp.painel_sha256 !== agora) console.log('::warning title=Telas grandes do site::o painel mudou depois das fotos; rode node scripts/site_prints.mjs e confira as fotos no PR.');
    for (const f of ['index.html', 'painel-da-clinica/index.html']) for (const t of fs.readFileSync(f, 'utf8').match(/<(?:img|source)\b[^>]*>/g) || []) {
      const nome = (t.match(/\/assets\/painel-da-clinica\/([\w-]+)\.webp/) || [])[1], real = nome && sp.prints[nome]; if (!real) continue;
      if (!fs.existsSync(`assets/painel-da-clinica/${nome}.webp`)) erro(`${f}: a foto ${nome}.webp não existe (rode node scripts/site_prints.mjs)`);
      const [w, h] = real.split('x').map(Number), tw = +(t.match(/\bwidth="(\d+)"/) || [])[1], th = +(t.match(/\bheight="(\d+)"/) || [])[1];
      if (!tw || !th || Math.abs(tw / th - w / h) > 0.01) erro(`${f}: a foto ${nome}.webp tem ${real}, e a página diz ${tw}x${th} (a página pularia ao carregar)`);
    }
  } catch (e) { erro(`assets/painel-da-clinica/site-prints.json: não consegui conferir (${e.message}); rode node scripts/site_prints.mjs`); }
  // A página de preços (/precos/, decisão do Jean de 05/12/2026): no sitemap, com o caminho Início › Preços e o WebPage nos
  // dados estruturados, e com o link "Planos e preços" no rodapé da página inicial (o dos outros vem do molde dos guias).
  if (fs.existsSync('precos/index.html')) {
    const pg = fs.readFileSync('precos/index.html', 'utf8');
    if (!fs.existsSync('sitemap.xml') || !fs.readFileSync('sitemap.xml', 'utf8').includes('<loc>https://rxsync.com.br/precos/</loc>')) erro('sitemap.xml: falta a página de preços (/precos/)');
    try {
      const ld = JSON.parse((pg.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/) || [])[1] || '{}');
      const g = ld['@graph'] || [], cam = g.find(x => x['@type'] === 'BreadcrumbList');
      const nomes = cam ? cam.itemListElement.map(i => i.name).join(' › ') : '';
      if (nomes !== 'Início › Preços') erro(`precos/index.html: o caminho dos dados estruturados é "${nomes}" (esperado: Início › Preços)`);
      if (!g.some(x => x['@type'] === 'WebPage')) erro('precos/index.html: falta o WebPage nos dados estruturados');
    } catch (e) { erro(`precos/index.html: dados estruturados inválidos (${e.message})`); }
    const ix = fs.readFileSync('index.html', 'utf8'), rod = ix.slice(ix.indexOf('<footer'));
    if (!/<a href="\/precos\/">Planos e preços<\/a>/.test(rod)) erro('index.html: falta o link "Planos e preços" para /precos/ no rodapé');
    // Uma chamada só (método de produto): todos os botões da página levam ao mesmo "Começar grátis".
    const destinos = new Set([...pg.matchAll(/<a [^>]*data-origem="[^"]*"[^>]*>/g)].map(m => (m[0].match(/href="([^"]*)"/) || [])[1]));
    if (destinos.size !== 1) erro(`precos/index.html: uma chamada só; os botões levam a ${[...destinos].join(', ')}`);
  }
  // A seção "O painel da clínica" (#gestao) da página inicial (rxsync-sistema DEC-201): os prints do painel que ela mostra
  // existem, têm texto alternativo, largura e altura, e só carregam quando a pessoa chega na seção (loading="lazy": a
  // abertura da página não pesa mais); e o link "Ver o painel por dentro" leva à página do painel, com o data-cta.
  {
    const ix = fs.readFileSync('index.html', 'utf8');
    const ini = ix.indexOf('id="gestao"'), sec = ini < 0 ? '' : ix.slice(ini, ix.indexOf('</section>', ini));
    if (!sec) erro('index.html: falta a seção #gestao (O painel da clínica)');
    for (const t of sec.match(/<img\b[^>]*>/g) || []) {
      for (const f of [...t.matchAll(/\/assets\/painel-da-clinica\/[\w.-]+\.webp/g)].map(m => m[0].slice(1))) if (!fs.existsSync(f)) erro(`index.html: o print ${f} da seção do painel não existe`);
      if (!/\balt="[^"]{20,}"/.test(t) || !/\bwidth="\d+"/.test(t) || !/\bheight="\d+"/.test(t) || !/\bloading="lazy"/.test(t)) erro('index.html: o print da seção do painel precisa de texto alternativo, largura, altura e loading="lazy"');
    }
    if (sec && !/<a href="\/painel-da-clinica\/"[^>]*data-cta="painel_ver_por_dentro"/.test(sec)) erro('index.html: falta o link "Ver o painel por dentro" (data-cta="painel_ver_por_dentro") na seção do painel');
  }
  // As páginas de venda com Google Analytics têm o botão "Preferências de cookies" (data-cookies), que o consentimento.js
  // abre (rxsync-sistema DEC-200; o contratar.html desde a nota de 04/11/2026 na mesma decisão; o onboarding.html saiu da
  // lista com o CP-5, rxsync-sistema DEC-301: virou uma página que só leva ao painel, sem Google Analytics).
  for (const f of ['index.html', 'painel-da-clinica/index.html', 'precos/index.html', 'contratar.html'])
    if (fs.existsSync(f) && !/<button type="button"[^>]*data-cookies[^>]*>Preferências de cookies<\/button>/.test(fs.readFileSync(f, 'utf8'))) erro(`${f}: falta o botão "Preferências de cookies" (data-cookies) no rodapé`);
  if (fs.existsSync('assistente-whatsapp-clinica/index.html') && !/<meta name="robots" content="noindex/.test(fs.readFileSync('assistente-whatsapp-clinica/index.html', 'utf8'))) erro('assistente-whatsapp-clinica/index.html: o redirecionamento precisa do noindex');
  if (fs.existsSync('assistente-whatsapp-clinica/index.html') && !/<meta http-equiv="refresh" content="0; url=\/">/.test(fs.readFileSync('assistente-whatsapp-clinica/index.html', 'utf8'))) erro('assistente-whatsapp-clinica/index.html: o redirecionamento para a página inicial (meta refresh) sumiu');
  // Nenhuma página do site linka o endereço antigo da página do anúncio.
  for (const f of ['index.html', 'contratar.html', 'painel-da-clinica/index.html', 'precos/index.html', 'privacidade.html', 'llms.txt', 'robots.txt']) if (fs.existsSync(f) && /assistente-whatsapp-clinica/.test(fs.readFileSync(f, 'utf8'))) erro(`${f}: link para a página do anúncio, que saiu (19/12/2026)`);
  // O lastmod do sitemap acompanha a página (rxsync-sistema DEC-210; antes só avisava). Bloqueia: a página mudou depois do
  // lastmod (o último commit dela, ou uma mudança ainda não gravada, conta como hoje), lastmod no futuro e página que
  // pede para ser indexada (index, follow) fora do sitemap. Os guias usam a data de revisão (guias_montar.mjs).
  if (fs.existsSync('sitemap.xml')) {
    const { execFileSync } = await import('node:child_process');
    const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
    // Os argumentos vão em lista (sem shell): nome de arquivo com espaço ou aspas não quebra o comando. Antes, o comando
    // ia por texto, o "%H\ %cs" perdia a barra, o git falhava calado e a conferência passava sempre (06/12/2026).
    // Agora a falha do git é erro, nunca acerto.
    const git = (...args) => { try { return { ok: true, v: execFileSync('git', args, { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' }).trim() }; } catch (e) { return { ok: false, v: String(e.stderr || e.message).trim().split('\n')[0] }; } };
    const rasoRes = git('rev-parse', '--git-path', 'shallow');
    if (!rasoRes.ok) erro(`sitemap.xml: não deu para conferir os lastmod pelo git (${rasoRes.v})`);
    const rasoArq = rasoRes.ok ? rasoRes.v : '', rasos = new Set(rasoArq && fs.existsSync(rasoArq) ? fs.readFileSync(rasoArq, 'utf8').split('\n').filter(Boolean) : []);
    const sm = fs.readFileSync('sitemap.xml', 'utf8'), noMapa = new Set();
    for (const m of sm.matchAll(/<loc>https:\/\/rxsync\.com\.br\/([^<]*)<\/loc>\s*<lastmod>([0-9-]{10})<\/lastmod>/g)) {
      const arq = !m[1] || m[1].endsWith('/') ? m[1] + 'index.html' : m[1];
      noMapa.add(arq);
      if (m[2] > hoje) erro(`sitemap.xml: o lastmod de ${arq} (${m[2]}) está no futuro`);
      // Busca (05/12/2026): o canonical igual ao endereço do sitemap; a <title> até 60 letras e a descrição até 155, que é o
      // que o Google mostra sem cortar (a Política fica de fora: texto jurídico com versão e data no próprio documento).
      if (fs.existsSync(arq)) {
        const h = fs.readFileSync(arq, 'utf8'), txt = v => (v || '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&[a-z]+;/gi, 'x');
        const can = (h.match(/<link rel="canonical" href="([^"]*)"/) || [])[1];
        if (can !== 'https://rxsync.com.br/' + m[1]) erro(`${arq}: o canonical (${can || 'nenhum'}) não é o endereço do sitemap (https://rxsync.com.br/${m[1]})`);
        if (arq !== 'privacidade.html') {
          const tit = txt((h.match(/<title>([^<]*)<\/title>/) || [])[1]), des = txt((h.match(/<meta name="description" content="([^"]*)"/) || [])[1]);
          if (tit.length > 60) erro(`${arq}: a <title> tem ${tit.length} letras; o Google corta depois de 60`);
          if (des.length > 155) erro(`${arq}: a descrição tem ${des.length} letras; o Google corta depois de 155`);
        }
      }
      if (!rasoRes.ok || !fs.existsSync(arq) || arq.startsWith('guias/')) continue;
      const st = git('status', '--porcelain', '--', arq);
      if (!st.ok) { erro(`sitemap.xml: o git não respondeu sobre ${arq} (${st.v})`); continue; }
      let hash = '', data = hoje;
      if (st.v === '') {
        // A data do commit no horário de Brasília (o %cs usaria o fuso de quem gravou o commit, às vezes o UTC).
        const lg = git('log', '-1', '--format=%H %ct', '--', arq);
        if (!lg.ok || !/^[0-9a-f]{40} \d+$/.test(lg.v)) { erro(`sitemap.xml: não deu para ler a data do último commit de ${arq} (${lg.v || 'sem commit'})`); continue; }
        const [h, t] = lg.v.split(' ');
        hash = h; data = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(+t * 1000));
      }
      // Numa cópia rasa (git clone --depth), o commit da borda parece mudar todos os arquivos: a data dele não vale.
      const dia = rasos.has(hash) ? '' : data;
      if (dia && dia > m[2]) erro(`sitemap.xml: ${arq} mudou em ${dia}, mas o lastmod está em ${m[2]}; atualize o lastmod`);
    }
    for (const f of todos.filter(f => f.endsWith('.html') && !/^(scripts|node_modules)\//.test(f) && !/(^|\/)_fonte\/|\/fonte\//.test(f)))
      if (/<meta name="robots" content="index/.test(fs.readFileSync(f, 'utf8')) && !noMapa.has(f)) erro(`sitemap.xml: ${f} pede para ser indexada (index) e não está no sitemap`);
  }
  // robots.txt (rxsync-sistema DEC-210, GEO): os buscadores, as buscas dos assistentes de IA e os robôs de treino escolhidos
  // pelo Jean liberados pelo nome; o Bytespider barrado; as páginas de uso (todas com noindex) fora; o sitemap no fim.
  if (fs.existsSync('robots.txt')) {
    const r = fs.readFileSync('robots.txt', 'utf8'), grupos = r.split(/\n\s*\n/).map(g => g.replace(/#[^\n]*/g, ''));
    const grupoDe = bot => grupos.find(g => new RegExp(`^User-agent:\\s*${bot.replace('*', '\\*')}\\s*$`, 'im').test(g)) || '';
    for (const bot of ['Googlebot', 'Bingbot', 'OAI-SearchBot', 'PerplexityBot', 'Claude-SearchBot', 'GPTBot', 'ClaudeBot', 'Google-Extended', 'Applebot-Extended', 'CCBot', 'Meta-ExternalAgent', '*']) {
      const g = grupoDe(bot);
      if (!g) erro(`robots.txt: falta o robô ${bot}, liberado pelo nome`);
      else if (/^Disallow:\s*\/\s*$/m.test(g) || !/^Allow:\s*\/\s*$/m.test(g)) erro(`robots.txt: ${bot} precisa ficar liberado (Allow: /)`);
    }
    if (!/^Disallow:\s*\/\s*$/m.test(grupoDe('Bytespider'))) erro('robots.txt: o Bytespider fica barrado (Disallow: /)');
    const fora = [...grupoDe('*').matchAll(/^Disallow:\s*(\S+)/gm)].map(m => m[1]);
    for (const p of ['/painel/', '/central/', '/onboarding.html', '/conectar.html', '/contratar.html', '/conta-excluir.html', '/parar-de-receber.html', '/teste.html'])
      if (!fora.includes(p)) erro(`robots.txt: ${p} (página de uso) fica fora (Disallow) para todos`);
    for (const p of fora) {   // tudo o que fica fora também tem noindex (vale para quem chega por um link de fora)
      const arq = p.endsWith('/') ? p.slice(1) + (fs.existsSync(p.slice(1) + 'index.html') ? 'index.html' : '') : p.slice(1);
      if (arq && fs.existsSync(arq) && arq.endsWith('.html') && !/<meta name="robots" content="noindex/.test(fs.readFileSync(arq, 'utf8'))) erro(`robots.txt: ${arq} fica fora e precisa do noindex também`);
      if (fs.existsSync('sitemap.xml') && fs.readFileSync('sitemap.xml', 'utf8').includes('<loc>https://rxsync.com.br' + p)) erro(`robots.txt: ${p} fica fora e não pode estar no sitemap`);
    }
    if (!/^Sitemap:\s*https:\/\/rxsync\.com\.br\/sitemap\.xml\s*$/m.test(r)) erro('robots.txt: falta a linha do Sitemap');
    // llms.txt (rxsync-sistema DEC-408, que muda a DEC-210 só neste ponto): o formato do llmstxt.org (um H1, o resumo em
    // citação, seções com listas de links), só links do próprio site que existem, sem preço escrito e na linguagem do CFM.
    if (fs.existsSync('llms.txt')) {
      const l = fs.readFileSync('llms.txt', 'utf8'), ls = l.split('\n');
      if (!/^# \S/.test(ls[0]) || ls.filter(x => /^# /.test(x)).length !== 1) erro('llms.txt: precisa de um título H1 só, na primeira linha');
      if (!/^> \S/m.test(l)) erro('llms.txt: falta o resumo em citação (> ...)');
      if (!/^## \S/m.test(l)) erro('llms.txt: faltam as seções (## ...) com a lista de links');
      if (/R\$|\bmelhor(es)?\b|\bgarant(e|em|ido|ida)\b|\b100\s*%/i.test(l)) erro('llms.txt: sem preço escrito (aponte para /precos/) e sem "melhor", "garante" nem "100%"');
      for (const m of l.matchAll(/\]\((https?:[^)\s]*)\)/g)) {
        const u = m[1];
        if (!u.startsWith('https://rxsync.com.br/')) { erro(`llms.txt: o link ${u} não é do próprio site`); continue; }
        const rel = u.slice('https://rxsync.com.br/'.length);
        if (!(rel === '' ? fs.existsSync('index.html') : rel.endsWith('/') ? fs.existsSync(rel + 'index.html') : fs.existsSync(rel))) erro(`llms.txt: o link ${u} não existe no site`);
      }
    }
  } else erro('robots.txt: falta o arquivo');
}
// Método de produto (rxsync-sistema docs/front/metodo.md; o resumo público está no CLAUDE.md): o que dá para conferir
// lendo o código. A ação principal única e as até 3 ações rápidas são conferidas na tela, pelo painel_alcance.mjs (aviso).
{
  // 1) Cores e tamanhos só do assets/ancora/tokens.css, também na Central (o painel já é conferido acima). As exceções
  //    antigas ficam listadas aqui com aviso (sair delas pede mudar a tela, fora deste conferidor); qualquer nova bloqueia.
  //    A Central saiu das exceções na etapa 4 do refino visual (rxsync-sistema DEC-367): nenhuma cor nem tamanho à mão.
  const ANTIGAS = {};
  // Tamanhos de letra escritos em px ou rem (fora das variáveis --t-*): no máximo os que já existem em cada arquivo.
  //    O painel saiu na etapa 3 (DEC-367): nenhum tamanho de letra escrito em px nas fontes dele.
  const TAMANHOS_ANTIGOS = {};
  let antigos = 0;
  for (const d of ['central/fonte', 'painel/fonte']) for (const f of fs.readdirSync(d).filter(x => /\.(css|js)$/.test(x))) {
    const arq = d + '/' + f, t = fs.readFileSync(arq, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');
    if (d === 'central/fonte') for (const m of t.matchAll(/#[0-9a-fA-F]{3,8}\b(?![\w-])|rgba?\([^)]*\)/g)) {
      if (/^#(FFFFFF|fff)$/i.test(m[0])) continue;
      if ((ANTIGAS[arq] || []).some(c => c.toLowerCase() === m[0].toLowerCase())) { antigos++; continue; }
      erro(`${arq}: cor solta ${m[0]}; use uma variável do assets/ancora/tokens.css (método de produto, regra 11)`);
    }
    if (f.endsWith('.css')) {
      const n = [...t.matchAll(/font-size:\s*\d+(?:\.\d+)?(?:px|rem)\b/g)].length;
      if (n > (TAMANHOS_ANTIGOS[arq] || 0)) erro(`${arq}: ${n} tamanhos de letra escritos à mão (eram ${TAMANHOS_ANTIGOS[arq] || 0}); use as variáveis --t-* do assets/ancora/tokens.css (método de produto, regra 11)`);
      else if (n) antigos += n;
    }
  }
  if (antigos) console.log(`::warning title=Método de produto::${antigos} cores e tamanhos antigos fora dos tokens (listados no verificar_site.mjs); saem quando a tela for mexida.`);
  // 2) PR que muda tela precisa da seção "Fluxo e design" preenchida (só no GitHub, onde existe a descrição do PR). Aviso.
  const ev = process.env.GITHUB_EVENT_PATH && fs.existsSync(process.env.GITHUB_EVENT_PATH) ? JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')) : null;
  if (ev && ev.pull_request) {
    const { execSync } = await import('node:child_process');
    const base = ev.pull_request.base.ref;
    let mudados = [];
    try { execSync(`git fetch -q --depth=200 origin ${base}`, { stdio: 'ignore', timeout: 60000 }); mudados = execSync(`git diff --name-only origin/${base}...HEAD`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().split('\n').filter(Boolean); } catch { /* sem histórico: não confere */ }
    const TELA = /^(painel\/fonte\/|central\/fonte\/|assets\/ancora\/|[^/]+\.html$|[^/]+\/index\.html$|guias\/_fonte\/|assets\/consentimento\.js)/;
    const telas = mudados.filter(f => TELA.test(f));
    const corpo = ev.pull_request.body || '';
    const secao = (corpo.split(/^##\s+Fluxo e design\s*$/m)[1] || '').split(/^##\s/m)[0];
    const preenchida = /\[x\]/i.test(secao) || /não muda (nenhuma )?tela/i.test(secao);
    if (telas.length && !preenchida) console.log(`::warning title=Método de produto::este PR muda ${telas.length} arquivo(s) de tela (${telas.slice(0, 5).join(', ')}${telas.length > 5 ? '…' : ''}) e a seção "Fluxo e design" do modelo de PR não está preenchida (marque os itens ou escreva "Não muda tela").`);
  }
}
// Método de produto (regra 22, P9): a linguagem do CFM em todo texto do site (as páginas de venda e de cadastro) e do
// painel. Os guias já são conferidos acima; os Termos e a Política ficam de fora (texto jurídico: "não
// garante", "melhores esforços", "melhor interesse da criança"). As exceções são frases conferidas, com o motivo.
{
  const P9 = [[/\bmelhor(es)?\b/i, '"melhor"'], [/\bgarant(e|em|ido|ida|idos|idas|imos)\b/i, '"garante"'], [/\b100\s*%/, '"100%"'],
    [/nunca erra/i, '"nunca erra"'], [/substitui a secret[aá]ria/i, '"substitui a secretária"'], [/sem risco de bloqueio/i, '"sem risco de bloqueio"'], [/aprovad[oa] pelo CFM/i, '"aprovado pelo CFM"']];
  const EXCECOES = [
    /Qual fica melhor\?/g,                       // a pergunta do paciente na conversa de exemplo da página inicial
    /barato, promoção, garantido/g];              // painel: o exemplo de palavras que a assistente nunca usa
  const semComentario = t => t.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:'"\\])\/\/[^\n]*/g, '$1 ');
  const strings = t => [...semComentario(t).matchAll(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g)].map(m => m[0]).join('\n');
  const textoHtml = h => {
    const scripts = [...h.matchAll(/<script(?![^>]*application\/ld\+json)[^>]*>([\s\S]*?)<\/script>/g)].map(m => strings(m[1])).join('\n');
    return h.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ') + '\n' + scripts
      + '\n' + [...h.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n');
  };
  const fontes = [];
  for (const f of ['index.html', 'contratar.html', 'onboarding.html', 'conectar.html', 'teste.html', 'conta-excluir.html', 'parar-de-receber.html', '404.html', 'painel-da-clinica/index.html', 'precos/index.html', 'material/clinica/index.html'])
    if (fs.existsSync(f)) fontes.push([f, textoHtml(fs.readFileSync(f, 'utf8'))]);
  for (const d of ['painel/fonte'])
    if (fs.existsSync(d)) for (const f of fs.readdirSync(d).filter(x => x.endsWith('.js'))) fontes.push([d + '/' + f, strings(fs.readFileSync(path.join(d, f), 'utf8'))]);
  for (const [f, texto] of fontes) {
    const t = EXCECOES.reduce((x, re) => x.replace(re, ' '), texto).replace(/\b(width|height|max-width|min-width|left|top|inset):\s*100%/g, ' ').replace(/translate[XY]?\([^)]*100%[^)]*\)/g, ' ');
    for (const [re, nome] of P9) { const m = t.match(re); if (m) erro(`${f}: ${nome} no texto (achei "${m[0]}"); a linguagem do CFM não deixa prometer (método de produto, regra 22)`); }
  }
  // Gráficos de barra ou linha, nunca pizza nem rosca (P1, regra 23).
  for (const d of ['painel/fonte', 'central/fonte']) for (const f of fs.readdirSync(d).filter(x => x.endsWith('.js')))
    if (/type:\s*['"](pie|doughnut|polarArea)['"]/.test(fs.readFileSync(path.join(d, f), 'utf8'))) erro(`${d}/${f}: gráfico de pizza ou rosca; use barra ou linha (método de produto, regra 23)`);
}
// O mesmo atributo duas vezes na mesma tag: o navegador usa só o primeiro e ignora o resto (o destaque some calado).
for (const f of todos.filter(f => /\.html$/.test(f))) {
  const h = fs.readFileSync(f, 'utf8').replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ');
  for (const t of h.matchAll(/<[a-z][a-z0-9-]*\s([^<>]*)>/gi)) {
    const nomes = [...t[1].matchAll(/(?:^|\s)([a-z][a-z0-9:-]*)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+)/gi)].map(m => m[1].toLowerCase());
    const rep = nomes.find((n, i) => nomes.indexOf(n) !== i);
    if (rep) { erro(`${f}: o atributo ${rep} aparece duas vezes na mesma tag (${t[0].slice(0, 80)}); o navegador ignora o segundo`); break; }
  }
}
// Confirmação pelos níveis de 0 a 3, nunca a caixa do navegador (método de produto, regra de confirmação): sem confirm(),
// alert() nem prompt() no painel e na Central.
for (const d of ['painel/fonte', 'central/fonte'])
  if (fs.existsSync(d)) for (const f of fs.readdirSync(d).filter(x => x.endsWith('.js'))) {
    const s = fs.readFileSync(path.join(d, f), 'utf8').replace(/\/\/.*$/gm, ' ');
    const m = s.match(/(?<![\w.$])(?:window\.)?(confirm|alert|prompt)\(/);
    if (m) erro(`${d}/${f}: usa ${m[1]}() do navegador; confirme pela janela da tela (níveis 0 a 3, método de produto)`);
  }
// O site é público: nenhum número de achado de auditoria no código, nos comentários ou nos testes (os detalhes ficam no
// repositório privado).
for (const f of [...todos.filter(f => /\.(html|css|js|mjs|md|xml|txt)$/.test(f)), ...fs.readdirSync('scripts').map(f => path.join('scripts', f))]) {
  const m = fs.readFileSync(f, 'utf8').match(/\b(?:N|PJ)-[0-9]{2,3}\b/);
  if (m) erro(`${f}: cita um número de achado (${m[0]}); o site é público, deixe os detalhes no PR do sistema`);
}
// Guias do site (guias/, decisão da seção Guias no rxsync-sistema): as páginas são exatamente o que o
// scripts/guias_montar.mjs gera a partir de guias/_fonte/; o texto não promete ("melhor", "garante", "100%"); todo número
// tem a fonte no mesmo bloco ("(fonte: …)"); endereço publicado nunca muda; nenhum JavaScript; a chamada tem o data-origem;
// o estilo segue o Âncora. "Revisado em" com mais de 6 meses só avisa.
let avisosGuias = 0;
if (fs.existsSync('guias/_fonte')) {
  const G = await import('./guias_montar.mjs');
  let r = null;
  try { r = G.montar(); } catch (e) { erro(`guias/_fonte: ${e.message}`); }
  if (r) {
    for (const [f, s] of Object.entries(r.arquivos)) if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== s) erro(`${f}: diferente do que guias/_fonte/ monta (rode node scripts/guias_montar.mjs e não edite à mão)`);
    for (const f of G.paginasExistentes()) if (!r.arquivos[f]) erro(`${f}: página de guia sem fonte em guias/_fonte/ (rode node scripts/guias_montar.mjs)`);
    const PROIBIDAS = [[/\bmelhor(es)?\b/i, '"melhor"'], [/\bgarant(e|em|ido|ida|idos|idas|imos)\b/i, '"garante"'], [/\b100\s*%/, '"100%"']];
    const hoje = new Date();
    for (const g of r.guias) {
      const c = g.cab, textos = [c.titulo, c.descricao, c['chamada-titulo'] || '', c['chamada-texto'] || '', ...c.perguntas.flatMap(p => [p.pergunta, p.resposta]), g.corpo].join('\n');
      for (const [re, nome] of PROIBIDAS) { const m = textos.match(re); if (m) erro(`${g.arquivo}: ${nome} não entra nos guias (achei "${m[0]}"); diga o que a clínica pode fazer, sem prometer`); }
      // Todo número com a fonte no mesmo bloco: parágrafo, item, peça inteira (a tabela pode pôr a fonte na legenda) ou
      // resposta das perguntas. Ficam de fora o modelo de mensagem e a imagem (texto de exemplo e endereço do arquivo).
      const blocosTexto = []; let atual = [], peca = null;
      for (const l of g.corpo.replace(/\r\n/g, '\n').split('\n')) {
        const ab = l.match(/^:::([a-z-]+)(?: (.*))?$/);
        if (ab && !peca) { if (atual.length) blocosTexto.push(atual.join(' ')); atual = []; peca = ab[1]; if (ab[2]) atual.push(ab[2]); continue; }
        if (l === ':::' && peca) { if (!['modelo-de-mensagem', 'imagem'].includes(peca) && atual.length) blocosTexto.push(atual.join(' ')); atual = []; peca = null; continue; }
        if (peca) { if (peca === 'tabela' || peca === 'passos') atual.push(l); else if (!l.trim()) { if (atual.length) blocosTexto.push(atual.join(' ')); atual = []; } else atual.push(l); continue; }
        if (!l.trim() || /^(-|\d+\.) /.test(l) || /^#/.test(l)) { if (atual.length) blocosTexto.push(atual.join(' ')); atual = []; }
        if (l.trim()) { atual.push(l.replace(/^(\d+\.) /, '')); if (/^(-|#)/.test(l)) { blocosTexto.push(atual.join(' ')); atual = []; } }
      }
      if (atual.length) blocosTexto.push(atual.join(' '));
      blocosTexto.push(...c.perguntas.map(p => p.resposta));
      for (const b of blocosTexto) if (/\d/.test(b.replace(/\]\([^)]*\)/g, ']')) && !/\bfonte:/i.test(b)) erro(`${g.arquivo}: número sem fonte no mesmo trecho ("${b.slice(0, 80)}…"); escreva "(fonte: nome, ano)" ou um link "[fonte: …](endereço)"`);
      const meses = (hoje - new Date(c['revisado-em'] + 'T12:00:00')) / (30.44 * 86400000);
      if (!c.rascunho && meses > 6) { avisosGuias++; console.log(`::warning title=Guia::${g.arquivo}: revisado em ${c['revisado-em']}, há mais de 6 meses; reveja o texto e as fontes e troque o "revisado-em".`); }
      const f = `guias/${c.endereco}/index.html`, s = r.arquivos[f] || '';
      if (c.rascunho !== /<meta name="robots" content="noindex, nofollow">/.test(s)) erro(`${f}: ${c.rascunho ? 'rascunho precisa de noindex' : 'guia publicado não pode ter noindex'}`);
      if (/<script(?![^>]*type="application\/ld\+json")/.test(s)) erro(`${f}: nenhum JavaScript nos guias (só os dados estruturados)`);
      if (!s.includes(`data-origem="guia-${c.endereco}"`)) erro(`${f}: a chamada precisa do data-origem="guia-${c.endereco}"`);
      if (/contratar\.html\?[^"]*origem=/.test(s)) erro(`${f}: o endereço do contratar vai sem ?origem=`);
      for (const m of s.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
        let d = null; try { d = JSON.parse(m[1]); } catch (e) { erro(`${f}: dados estruturados inválidos (${e.message})`); continue; }
        const faq = (d['@graph'] || []).find(x => x['@type'] === 'FAQPage');
        for (const q of faq ? faq.mainEntity : []) if (!s.includes(`<h3>${q.name.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')}</h3>`)) erro(`${f}: a pergunta "${q.name}" dos dados estruturados não aparece na página`);
      }
    }
    const sm = r.arquivos['sitemap.xml'];
    for (const g of r.guias) if (g.cab.rascunho === sm.includes(`/guias/${g.cab.endereco}/<`)) erro(`sitemap.xml: ${g.cab.rascunho ? 'rascunho fora do sitemap' : 'guia publicado no sitemap'} (${g.cab.endereco})`);
    // Endereço publicado nunca muda: todo guia do sitemap da main continua publicado no mesmo endereço.
    const { execSync } = await import('node:child_process');
    const daMain = () => { try { return execSync('git show origin/main:sitemap.xml', { stdio: ['ignore', 'pipe', 'ignore'] }).toString(); } catch { return null; } };
    let main = daMain();
    if (main === null) { try { execSync('git fetch -q --depth=1 origin main', { stdio: 'ignore', timeout: 30000 }); } catch {} main = daMain(); }
    if (main === null) { avisosGuias++; console.log('::warning title=Guias::não consegui ler o sitemap.xml da main para conferir que nenhum endereço publicado mudou.'); }
    else for (const m of main.matchAll(/<loc>https:\/\/rxsync\.com\.br\/guias\/([a-z0-9-]*)\/?<\/loc>/g))
      if (m[1] ? !r.publicados.some(g => g.cab.endereco === m[1]) : !r.publicados.length) erro(`guias: o endereço publicado /guias/${m[1] ? m[1] + '/' : ''} sumiu ou virou rascunho; endereço publicado nunca muda (volte o endereço na fonte)`);
  }
  // Estilo dos guias: nenhuma cor solta (só as variáveis do tokens.css), pesos até 600, sem sombra de cartão nem degradê.
  const css = fs.readFileSync('assets/ancora/guias.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of css.matchAll(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)/g)) erro(`assets/ancora/guias.css: cor solta ${m[0]}; use uma variável do assets/ancora/tokens.css`);
  for (const m of css.matchAll(/font-weight:\s*(\w+)/g)) if (m[1] === 'bold' || m[1] === 'bolder' || +m[1] > 600) erro(`assets/ancora/guias.css: peso ${m[1]} (máximo 600)`);
  for (const m of css.matchAll(/box-shadow:\s*([^;}]+)/g)) if (!/^(none|var\(--sombra-menu\))$/.test(m[1].trim())) erro(`assets/ancora/guias.css: sombra ${m[1].trim()} (cartão sem sombra; só o menu aberto usa var(--sombra-menu))`);
  if (/gradient\(|backdrop-filter/.test(css)) erro('assets/ancora/guias.css: sem degradê nem vidro');
  if (!/prefers-reduced-motion:\s*reduce/.test(css)) erro('assets/ancora/guias.css: falta a regra de "Reduzir movimento"');
}
if (avisosGuias) console.log(`⚠️ ${avisosGuias} aviso(s) dos guias (não bloqueia).`);
// #219: todo caminho escrito ("Agenda › Ajustes da agenda › Feriados") nos textos do site, do painel, da Central e dos guias é um
// caminho de toque que existe. A lista vem do scripts/painel_alcance.mjs --gravar (scripts/caminhos_validos.json), a
// mesma que o verificar.mjs do rxsync-sistema usa (cópia lá). Os index.html montados do painel e da Central ficam de fora
// (as fontes são conferidas).
{
  const { arvoreDosCaminhos, caminhosQuebrados } = await import('./caminhos_conferir.mjs');
  const v = JSON.parse(fs.readFileSync('scripts/caminhos_validos.json', 'utf8'));
  const raiz = arvoreDosCaminhos(v.painel, v.central, v.botoes);   // com os botões de cada tela: o nome entre aspas no fim é conferido
  const textos = todos.filter(f => /\.(html|js|md|css)$/.test(f) && !/^(scripts|node_modules)\//.test(f) && !/^(painel|central)\/index\.html$/.test(f) && !/^guias\/[^_][^/]*\/index\.html$/.test(f));
  for (const f of textos) for (const q of caminhosQuebrados(fs.readFileSync(f, 'utf8'), raiz))
    erro(`${f}: o caminho "${q.caminho}" não existe como toque (${q.onde.startsWith('"') ? q.onde + ' não é um botão daquela tela' : '"' + q.onde + '" não está ali'}). Confira no painel ou na Central e corrija o texto (lista: scripts/caminhos_validos.json)`);
  // A descrição do PR (no GitHub) também é conferida: os caminhos que o PR passa ao Jean existem como toque.
  const evPr = process.env.GITHUB_EVENT_PATH && fs.existsSync(process.env.GITHUB_EVENT_PATH) ? JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')).pull_request : null;
  if (evPr) for (const q of caminhosQuebrados(String(evPr.title || '') + '\n' + String(evPr.body || ''), raiz))
    erro(`descrição do PR: o caminho "${q.caminho}" não existe como toque (${q.onde.startsWith('"') ? q.onde + ' não é um botão daquela tela' : '"' + q.onde + '" não está ali'}). Corrija a descrição (lista: scripts/caminhos_validos.json)`);
}
for (const f of todos.filter(f => f.endsWith('.json'))) { try { JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { erro(`${f}: JSON inválido`); } }
// Os arquivos à parte do painel e da Central (rxsync-sistema DEC-178 e DEC-181): carregados só quando precisam, cada um até
// 60 KB, sem innerHTML e sem eval; o service worker só pergunta os números (push_resumo) e nunca guarda a sessão.
for (const arq of ['painel/app.js', 'painel/sw.js', 'painel/tour.js', 'painel/faq.js', 'painel/plano.js', 'painel/importar.js', 'painel/primeiro.js', 'central/sw.js'].filter(f => fs.existsSync(f))) {
  const c = fs.readFileSync(arq, 'utf8');
  if (Buffer.byteLength(c, 'utf8') > 60 * 1024) erro(`${arq}: passou de 60 KB (DEC-178)`);
  if (/\.innerHTML\s*=|\beval\(|new Function\(/.test(c)) erro(`${arq}: sem innerHTML nem eval`);
  // O "Escolher o plano" (rxsync-sistema DEC-283): fala com o n8n só pelo c24 do painel (a sessão), e o único fetch é a
  // consulta pública do CNPJ e do CEP na BrasilAPI (a mesma do contratar, permitida na CSP do painel); os outros, nenhum fetch.
  const fetches = [...c.matchAll(/\bfetch\(([^)]*)\)/g)].map(m => m[1].trim());
  if (arq === 'painel/plano.js' ? fetches.some(f => f !== "'https://brasilapi.com.br/api/' + url") || !/buscar\('cnpj\/v1\/' \+ d\)/.test(c) || /buscar\('cpf/.test(c)
    : /painel\/(app|tour|faq|importar|primeiro)\.js$/.test(arq) && fetches.length) erro(`${arq}: fetch fora do lugar (o painel fala com o n8n pelo c24; o plano.js, também com a BrasilAPI, só o CNPJ e o CEP)`);
  if (/sw\.js$/.test(arq) && (/sessao|sessionStorage|localStorage/.test(c) || !/push_resumo/.test(c))) erro(`${arq}: o service worker só pergunta os números (push_resumo), sem a sessão (DEC-181)`);
}
// O /conectar no visual das outras páginas do molde F (rxsync-sistema #225, item 20): cabeçalho branco com a marca, sem
// degradê nem sombra de cartão nas classes da página.
// O cabeçalho das páginas da contratação é exatamente o mesmo (revisão do rxsync-sistema #225, item 20): branco (estilo só no
// assets/ancora/site.css), com o símbolo da marca e "RXSync".
{ const MARCA = '<header class="topo-f">\n  <div class="topo-f-in">\n    <a href="/" class="topo-f-marca"><span class="topo-f-ic"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg></span>RXSync</a>';
  const norm = s => s.replace(/\r/g, '').replace(/^[ \t]+/gm, m => ' '.repeat(m.length));
  const PAGINAS_CONTRATACAO = ['contratar.html', 'onboarding.html', 'conectar.html'];
  for (const f of PAGINAS_CONTRATACAO) {
    const c = norm(fs.readFileSync(f, 'utf8'));
    const tira = c.replace(/^ +/gm, '');
    if ((c.match(/<header\b/g) || []).length !== 1 || !tira.includes(MARCA.replace(/\n +/g, '\n')))
      erro(`${f}: o cabeçalho é o mesmo das páginas da contratação (${PAGINAS_CONTRATACAO.join(', ')}): <header class="topo-f">, o símbolo da marca e "RXSync" (#225, item 20)`);
    if (/\.topo-f/.test(c.split('<body')[0])) erro(`${f}: o estilo do cabeçalho fica só no assets/ancora/site.css, igual nas páginas da contratação`);
  }
  const css = fs.readFileSync('assets/ancora/site.css', 'utf8');
  if (!/\.topo-f \{[^}]*background: var\(--fundo\)/.test(css)) erro('assets/ancora/site.css: o cabeçalho das páginas da contratação (.topo-f) é branco (var(--fundo))'); }
{ const c = fs.readFileSync('conectar.html', 'utf8');
  if (/class="[^"]*\b(bg-gradient-|from-|shadow-(sm|md|lg|xl))/.test(c)) erro('conectar.html: sem degradê nem sombra de cartão (P12, #225, item 20)'); }
// Fase 4 (rxsync-sistema DEC-233): os endereços automáticos novos só existem depois que o Jean os pede no Dokploy. Até lá,
// os PRs da Fase 4 levam a marca PREENCHER-…-NOVO, que o scripts/fase4_enderecos.mjs do rxsync-sistema troca pelo endereço
// de verdade. Página ou script com a marca não pode entrar na main.
{ const { execFileSync } = await import('node:child_process');
  let arqs = []; try { arqs = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean); } catch { arqs = []; }
  for (const f of arqs) {
    if (f === 'scripts/verificar_site.mjs' || !/\.(html|js|mjs|json|css|md|xml|txt)$/.test(f) || !fs.existsSync(f)) continue;
    const m = fs.readFileSync(f, 'utf8').match(/PREENCHER-(CHATWOOT|EVOLUTION|N8N)-NOVO/);
    if (m) erro(`${f}: falta o endereço novo (${m[0]}); rode o scripts/fase4_enderecos.mjs do rxsync-sistema com --pasta (Fase 4)`);
  } }
// O FAQ da página inicial sai do conhecimento da Maria (scripts/faq.json, gerado no rxsync-sistema, DEC-258 de lá):
// o index.html tem de ser o que o scripts/faq_montar.mjs monta. Mudar o FAQ: a resposta muda lá, por PR, e a cópia vem
// para cá; nunca à mão.
{
  try { const { montar } = await import('./faq_montar.mjs'); const atual = fs.readFileSync('index.html', 'utf8');
    if (montar(atual) !== atual) erro('index.html: o FAQ não bate com o scripts/faq.json (o conhecimento da Maria no rxsync-sistema); rode node scripts/faq_montar.mjs, nunca edite o FAQ à mão');
  } catch (e) { erro('FAQ: ' + e.message); }
  // As perguntas de preço da página /precos/ saem do mesmo arquivo (a lista pagina_precos do scripts/faq_abas.json).
  try { const { montarPrecos, PAGINA_PRECOS } = await import('./faq_montar.mjs');
    if (fs.existsSync(PAGINA_PRECOS)) { const atual = fs.readFileSync(PAGINA_PRECOS, 'utf8');
      if (montarPrecos(atual) !== atual) erro(`${PAGINA_PRECOS}: as perguntas de preço não batem com o scripts/faq.json; rode node scripts/faq_montar.mjs, nunca edite à mão`); }
  } catch (e) { erro('FAQ da página de preços: ' + e.message); }
}
// O Âncora refinado (rxsync-sistema DEC-367, etapa 0 do refino visual): as regras que valem para o site, o painel e a
// Central. O conferidor de SEO (scripts/seo.mjs) garante que o acabamento não mude o que o Google e o Analytics leem.
{
  const { conferir } = await import('./seo.mjs');
  const r = conferir();
  for (const a of r.avisos) console.log('::warning title=SEO::' + a);
  for (const e of r.erros) erro('SEO: ' + e);
  const tokens = fs.readFileSync('assets/ancora/tokens.css', 'utf8');
  const semComent = t => t.replace(/\/\*[\s\S]*?\*\//g, '');
  const ANCORA = ['assets/ancora/site.css', 'assets/ancora/entrada.css', 'assets/ancora/moldura.css', 'assets/ancora/guias.css', 'assets/css/consentimento.css', 'material/material.css',
    ...['painel/fonte', 'central/fonte'].flatMap(d => fs.existsSync(d) ? fs.readdirSync(d).filter(x => x.endsWith('.css')).map(x => d + '/' + x) : [])];
  // 1) Só a Inter: a Figtree saiu com os arquivos dela (nem fonte, nem @font-face, nem font-family).
  for (const f of todos.filter(f => /\.(html|css|js)$/.test(f) && !f.split(path.sep).includes('_pranchetas'))) if (/figtree/i.test(fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, ''))) erro(`${f}: a Figtree saiu; só a Inter (DEC-367)`);
  for (const f of todos) if (/figtree/i.test(path.basename(f)) ) erro(`${f}: a Figtree saiu com os arquivos dela (DEC-367)`);
  // 2) A escala de 8 tamanhos de letra (12, 14, 16, 18, 20, 24, 28 e 32 px) nos tokens e nos estilos do Âncora (o guias.css
  //    entrou na etapa 2; as medidas próprias dele, --guia-*, só apontam para os --t-* e --l-*).
  const ESCALA = [12, 14, 16, 18, 20, 24, 28, 32];
  for (const m of semComent(tokens).matchAll(/--t-[\w-]+:\s*(\d+(?:\.\d+)?)px/g)) if (!ESCALA.includes(+m[1])) erro(`assets/ancora/tokens.css: tamanho de letra ${m[1]} px fora da escala (${ESCALA.join(', ')})`);
  for (const f of ANCORA) {
    const t = semComent(fs.readFileSync(f, 'utf8'));
    const fora = [...t.matchAll(/(?:font-size:\s*|--t-[\w-]+:\s*)(\d+(?:\.\d+)?)px/g)].map(m => +m[1]).filter(n => !ESCALA.includes(n));
    for (const n of new Set(fora)) erro(`${f}: tamanho de letra ${n} px fora da escala (${ESCALA.join(', ')}); use as variáveis --t-* do tokens.css (DEC-367)`);
    if (f === 'assets/ancora/guias.css') for (const m of t.matchAll(/--guia-(?:h\d|texto):\s*([^;}]+)/g)) if (!/^var\(--t-[\w-]+\)$/.test(m[1].trim())) erro(`${f}: ${m[0].trim()}; o tamanho de letra dos guias aponta para um --t-* do tokens.css (DEC-367)`);
    // A moldura e o aviso de cookies: nenhuma cor à mão, só as variáveis do tokens.css (DEC-367, etapa 2).
    if (/moldura\.css$|consentimento\.css$/.test(f)) for (const m of t.matchAll(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)/g)) erro(`${f}: cor solta ${m[0]}; use uma variável do assets/ancora/tokens.css (DEC-367)`);
    // 3) Os cantos só pelos tokens (6 rótulo e selo, 8 controle, 12 cartão, 16 janela, a cápsula), 0 ou 50% (círculo).
    //    A moldura.css desenha o aparelho das ilustrações (o canto dele acompanha a largura) e fica de fora.
    if (f !== 'assets/ancora/moldura.css') for (const m of t.matchAll(/border(?:-(?:top|bottom)-(?:left|right))?-radius:\s*([^;}]+)/g)) for (const v of m[1].trim().split(/\s+/)) if (!/^(0|50%|var\(--r-[\w-]+\))$/.test(v)) erro(`${f}: canto ${m[1].trim()} fora dos tokens; use var(--r-marcar), var(--r-botao), var(--r-cartao), var(--r-janela) ou var(--r-capsula) (DEC-367)`);
    // 4) Sombra só no que flutua (menu, janela, folha e botão flutuante), nunca no cartão; o anel do foco (0 0 0 3px) fica.
    for (const m of t.matchAll(/box-shadow:\s*([^;}]+)/g)) if (!/^(none|var\(--sombra-(menu|janela|flutua)\)|0 0 0 \d+px var\(--[\w-]+\))$/.test(m[1].trim())) erro(`${f}: sombra ${m[1].trim()}; só var(--sombra-menu), var(--sombra-janela) ou var(--sombra-flutua), no que flutua (DEC-367)`);
    // 5) As animações: até 250 ms, pelos tempos --mov-* do tokens.css.
    for (const m of t.matchAll(/(?:transition|animation)(?:-duration)?:\s*([^;}]+)/g)) for (const x of m[1].matchAll(/(\d+(?:\.\d+)?)(ms|s)\b|var\((--[\w-]+)\)/g)) {
      const ms = x[3] ? (MOV[x[3]] ?? 9999) : x[2] === 's' ? +x[1] * 1000 : +x[1];
      if (ms > MOV_MAX) erro(`${f}: animação de ${x[0]} (máximo ${MOV_MAX} ms; use os tempos --mov-* do tokens.css, DEC-367)`);
    }
  }
  { const { comEstilo } = await import('./inicio_estilo.mjs'); const h = fs.readFileSync('index.html', 'utf8');
    if (comEstilo(h) !== h) erro('index.html: o estilo de dentro não é a cópia do institucional.css e do inicio.css (rode node scripts/inicio_estilo.mjs e node scripts/csp.mjs, DEC-497)'); }
  // O visual institucional do site (rxsync-sistema DEC-497): os títulos grandes, o verde profundo e a sombra da janela do
  // produto moram só no :root do assets/ancora/institucional.css; nem ele (fora do :root) nem o estilo da página inicial
  // escrevem cor, sombra ou tamanho de letra à mão; e nada disso entra no tokens.css, que é também do painel e da Central.
  for (const f of ['assets/ancora/institucional.css', 'assets/ancora/pecas.css', 'assets/css/inicio.css']) {
    const t = semComent(fs.readFileSync(f, 'utf8')).replace(/:root\s*\{[^}]*\}/g, '').replace(/url\("data:[^"]*"\)/g, '');
    for (const m of t.matchAll(/#[0-9a-fA-F]{3,8}\b(?=[^{}]*\})|rgba?\([^)]*\)|hsla?\([^)]*\)/g)) erro(`${f}: cor solta ${m[0]}; use uma variável do tokens.css ou do institucional.css (DEC-497)`);
    for (const m of t.matchAll(/font-size:\s*([^;}]+)/g)) if (!/^(var\(--t-[\w-]+\)|inherit)$/.test(m[1].trim())) erro(`${f}: tamanho de letra ${m[1].trim()} fora dos tokens (DEC-497)`);
    for (const m of t.matchAll(/(?:^|[;{\s])box-shadow:\s*([^;}]+)/g)) if (!/^(none|var\(--sombra-[\w-]+\)|0 0 0 3px var\(--[\w-]+\)|16px 0 var\(--janela-ponto\), 32px 0 var\(--janela-ponto\))$/.test(m[1].trim())) erro(`${f}: sombra ${m[1].trim()} fora dos tokens (DEC-497)`);
  }
  if (/--(profundo|t-abertura|t-secao|sombra-produto)\b/.test(tokens)) erro('assets/ancora/tokens.css: os tokens do visual do site ficam no assets/ancora/institucional.css (o painel e a Central não mudam, DEC-497)');
  // Nenhuma página usa uma variável que ninguém define (rxsync-sistema DEC-499): o navegador ignora a linha em silêncio, e o tamanho
  // ou a sombra some. Vale o que a página escreve e o que os estilos dela trazem; os Termos numerados e as pranchetas ficam de fora.
  for (const f of htmls.filter(f => !/^(_pranchetas|termos[\\/]20)/.test(f))) {
    const s = fs.readFileSync(f, 'utf8'), folhas = [...s.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="\/?([^"?]+)"/g)].map(m => m[1]).filter(a => fs.existsSync(a)).map(a => fs.readFileSync(a, 'utf8'));
    const css = semComent([...folhas, ...[...s.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map(m => m[1]), ...[...s.matchAll(/\sstyle="([^"]*)"/g)].map(m => m[1])].join('\n'));
    const js = [...s.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]).join('\n');
    const tem = new Set([...css.matchAll(/(--[\w-]+)\s*:/g), ...js.matchAll(/(--[\w-]+)/g)].map(m => m[1]));
    for (const v of new Set([...css.matchAll(/var\(\s*(--[\w-]+)\s*\)/g)].map(m => m[1]))) if (!tem.has(v) && !v.startsWith('--tw-')) erro(`${f}: usa var(${v}), que nenhum estilo da página define`);
  }
  // O aviso de cookies: recusar é igual a aceitar (uma regra só para os dois botões).
  if (/\.rxc-(sim|nao)\b/.test(semComent(fs.readFileSync('assets/css/consentimento.css', 'utf8')))) erro('assets/css/consentimento.css: "Aceitar" e "Só os necessários" têm o mesmo estilo (DEC-497)');
  // As páginas de uso (excluir a conta, parar de receber e o teste da assistente) saíram da paleta própria na etapa 4:
  // o <style> delas só com as variáveis do tokens.css, sem cor, tamanho de letra nem canto à mão (DEC-367).
  for (const f of ['conta-excluir.html', 'parar-de-receber.html', 'teste.html']) if (fs.existsSync(f)) {
    const t = semComent((fs.readFileSync(f, 'utf8').match(/<style>([\s\S]*?)<\/style>/) || [])[1] || '');
    for (const m of t.matchAll(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)/g)) erro(`${f}: cor solta ${m[0]}; use uma variável do assets/ancora/tokens.css (DEC-367)`);
    for (const m of t.matchAll(/font-size:\s*([^;}]+)/g)) if (!/^var\(--t-[\w-]+\)$/.test(m[1].trim())) erro(`${f}: tamanho de letra ${m[1].trim()} fora dos tokens; use as variáveis --t-* do tokens.css (DEC-367)`);
    for (const m of t.matchAll(/border-radius:\s*([^;}]+)/g)) if (!/^(0|50%|var\(--r-[\w-]+\))$/.test(m[1].trim())) erro(`${f}: canto ${m[1].trim()} fora dos tokens (DEC-367)`);
  }
  if (!/--r-marcar:\s*6px;\s*--r-botao:\s*8px;\s*--r-cartao:\s*12px;\s*--r-janela:\s*16px;\s*--r-capsula:\s*999px;/.test(tokens)) erro('assets/ancora/tokens.css: os cantos são 6, 8, 12, 16 e a cápsula (DEC-367)');
  for (const [k, v] of Object.entries(MOV)) if (!(v <= MOV_MAX)) erro(`assets/ancora/tokens.css: ${k} de ${v} ms (máximo ${MOV_MAX}, DEC-367)`);
  // 6) A borda suave das listas: o token nos dois modos e as linhas de lista do painel e da Central com ela.
  if ((tokens.match(/--borda-suave:\s*#[0-9A-Fa-f]{6};/g) || []).length !== 2) erro('assets/ancora/tokens.css: --borda-suave no claro e no escuro (a divisória das listas, DEC-367)');
  for (const [f, sel] of [['painel/fonte/estilo.css', '.lista > * + *'], ['central/fonte/estilo.css', '.lista > li']]) if (fs.existsSync(f)) {
    const regra = (fs.readFileSync(f, 'utf8').split('\n').find(l => l.startsWith(sel + ' {')) || '');
    if (!/border-top: 1px solid var\(--borda-suave\)/.test(regra)) erro(`${f}: a linha de lista (${sel}) usa a borda suave, var(--borda-suave) (DEC-367)`);
  }
  // 7) O foco nunca fica coberto: a margem de rolagem da barra fixa e do botão flutuante.
  if (!/--margem-foco:\s*\d+px/.test(tokens) || !/html\s*\{[^}]*scroll-padding-bottom:\s*var\(--margem-foco\)/.test(tokens) || !/html\s*\{[^}]*scroll-padding-top:/.test(tokens)) erro('assets/ancora/tokens.css: falta a margem do foco (scroll-padding com --margem-foco, DEC-367)');
  // 8) O título numa cor só: nada dentro do h1 com outra cor (nem cor, nem letra pintada por degradê).
  for (const f of htmls.filter(f => !f.split(path.sep).includes('_pranchetas'))) {
    const s = fs.readFileSync(f, 'utf8');
    const estilo = semComent([...s.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map(m => m[1]).join('\n'));
    for (const m of estilo.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const sels = m[1].split(',').map(x => x.trim()).filter(x => /(^|[\s>])h1\b[^,]*[\s>]+[\w.#:[\]="-]+/.test(x) || /^#titulo-hero\s/.test(x));
      if (sels.length && /(^|;)\s*(color|-webkit-text-fill-color):\s*(?!\s|inherit|currentColor)/i.test(m[2])) erro(`${f}: ${sels.join(', ')}: o título é de uma cor só (DEC-367)`);
      if (sels.length && /background-clip:\s*text/i.test(m[2])) erro(`${f}: ${sels.join(', ')}: o título é de uma cor só, sem letra pintada (DEC-367)`);
    }
    for (const h of s.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)) if (/style="[^"]*color/i.test(h[0])) erro(`${f}: o h1 tem cor escrita no style; o título é de uma cor só (DEC-367)`);
  }
}
console.log(erros ? `${erros} problema(s).` : `Tudo certo (${htmls.length} páginas).`);
process.exit(erros ? 1 : 0);
