// As duas telas do painel que aparecem no material de vendas (material/clinica/): trechos do próprio painel
// (painel/index.html), com o servidor simulado e a clínica inventada do scripts/painel_prints.mjs. Só os dados de exemplo
// mudam, para o texto caber numa linha e a lista do dia terminar inteira. Nada sai para a internet.
// Grava material/clinica/<nome>.webp (3x, a medida do PDF) e o prints.json com o resumo do painel: o verificar_site.mjs
// avisa quando o painel mudar. Quando avisar: node scripts/material_prints.mjs (e confira as fotos no PR).
// É uma ferramenta, não um teste (fora da lista do testes_tela.mjs).
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
import { abrirNavegador, servirSite } from './central_simulado.mjs';
import { N8N, AGORA, responder, mascarar } from './painel_prints.mjs';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SAIDA = path.join(RAIZ, 'material', 'clinica');
const as = (h, m = 0) => new Date(Date.UTC(2026, 10, 4, h + 3, m)).toISOString();   // 04/11/2026, hora de Brasília

const CHAMADO = [{ id: 1, nome_paciente: 'Lia S.', telefone: '48987652318', motivo: 'Pediu para falar com uma pessoa', urgente: false, criado_em: AGORA.toISOString() }];
// O dia inteiro da agenda: quatro consultas, todas já vistas, três pagas.
const DIA = [[8, 'Ana R.', 'Retorno', 'manual', 1, true], [9, 'Bruno C.', 'Consulta', 'ia', 2, true], [10, 'Carla M.', 'Consulta', 'ia', 1, true], [11, 'Elisa P.', 'Consulta', 'manual', 2, false]]
  .map(([h, nome, servico, por, medico, paga], i) => ({ id: 500 + i, nome_paciente: nome, telefone_paciente: '4898765231' + i, servico, inicio: as(h), fim: as(h, 40), status: 'agendado', visto: true, criado_por: por, presenca: null, medico_id: medico, pago_em: paga ? as(7) : null }));

// nome, tela, o que os dados de exemplo trocam e o trecho: do título até o fim do cartão logo abaixo dele
const TELAS = [
  { nome: 'hoje', rota: 'hoje', titulo: 'Precisa de você', dados: { agenda_chamados: CHAMADO } },
  { nome: 'agenda', rota: 'agenda', titulo: 'Quarta-feira, 04 de novembro', dados: { agenda_listar: DIA }, antes: async p => { await p.locator('#calVisao').selectOption('dia'); await p.waitForTimeout(600); } },
];

const site = await servirSite(), navegador = await abrirNavegador();
for (const t of TELAS) {
  const ctx = await navegador.newContext({ viewport: { width: 390, height: 1400 }, deviceScaleFactor: 3, colorScheme: 'light', reducedMotion: 'reduce', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
  await ctx.clock.setFixedTime(AGORA);
  await ctx.addInitScript(() => { try { sessionStorage.setItem('painel_sessao', 'e'.repeat(64)); localStorage.setItem('painel_instalar_depois', String(Date.now())); } catch (e) { /* nada */ } });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => {
    const q = r.request(); if (!q.url().startsWith(N8N)) return r.abort();
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
    let b = {}; try { b = JSON.parse(q.postData() || '{}'); } catch { /* corpo vazio */ }
    const d = b.dados || {}, troca = d.nao_pagas || d.sem_lembrete ? null : t.dados[b.acao];
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(troca ? { ok: true, data: troca } : responder(q.url().slice(N8N.length), b)) });
  });
  const p = await ctx.newPage(); p.setDefaultTimeout(10000);
  await p.goto(site.base + '/painel/#' + t.rota); await p.locator('#app').waitFor({ state: 'visible' }); await p.waitForTimeout(1200);
  if (t.antes) await t.antes(p);
  await p.evaluate(mascarar);
  const clip = await p.evaluate(titulo => {
    const h = [...document.querySelectorAll('main *, #app *')].find(e => e.textContent.trim().toLowerCase() === titulo.toLowerCase() && e.getClientRects().length);
    if (!h) return null;
    const base = h.getBoundingClientRect();
    // o primeiro bloco com borda e canto depois do título
    const c = [...document.querySelectorAll('main *, #app *')].find(e => { const b = e.getBoundingClientRect(), s = getComputedStyle(e); return b.top >= base.bottom - 1 && b.width > 300 && parseFloat(s.borderTopWidth) > 0 && parseFloat(s.borderTopLeftRadius) > 0; });
    if (!c) return null;
    const b = c.getBoundingClientRect(), y = Math.floor(base.top);
    return { x: b.left, y, width: b.width, height: Math.ceil(b.bottom) - y };
  }, t.titulo);
  if (!clip) { console.log(`${t.nome}: não achei o trecho "${t.titulo}"`); process.exit(1); }
  const png = await p.screenshot({ type: 'png', clip });
  const [w, h, b64] = await p.evaluate(async b => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').drawImage(img, 0, 0);
    return [c.width, c.height, c.toDataURL('image/webp', 0.9).split(',')[1]];
  }, png.toString('base64'));
  fs.writeFileSync(path.join(SAIDA, t.nome + '.webp'), Buffer.from(b64, 'base64'));
  console.log(`✓ ${t.nome}: ${w}×${h}`);
  await ctx.close();
}
await navegador.close(); site.fechar();
const hash = crypto.createHash('sha256').update(fs.readFileSync(path.join(RAIZ, 'painel', 'index.html'))).digest('hex');
fs.writeFileSync(path.join(SAIDA, 'prints.json'), JSON.stringify({ _sobre: 'Gerado por node scripts/material_prints.mjs; o painel_sha256 é o painel/index.html do dia das fotos.', painel_sha256: hash }, null, 2) + '\n');
