# Instruções para o Claude neste repositório

<!-- bloco-saas-standards v16 — início (copiado do saas-standards; não editar à mão). ADICIONADO no topo do CLAUDE.md do repo; o conteúdo local continua abaixo. -->
Este repositório segue os padrões de `saas-standards` (fonte única da verdade).
**Em conflito entre este bloco e o conteúdo local abaixo, o bloco vence** (ex.: fluxo, PR, revisão, merge).

- **Fluxograma primeiro:** toda feature nova **ou mudança de comportamento** passa pelo fluxograma antes do design. Depois: pesquisa → protótipo em HTML → código. O fluxograma é fluxo/dados/conexões/toques, não visual.
- **Git é a única via de escrita em produção;** MCP é leitura/rascunho.
- **Tudo por PR em português, com revisor independente; nunca push na `main`.** Quem dá o merge é o **orquestrador** (sessão do `saas-standards`), com a CI verde; PR que apaga dado em produção precisa do ok do Jean antes. Esta sessão abre o PR e para; não mergeia. A sessão pode ser um agente aberto pelo orquestrador (ADR 0019): ela não abre subagentes, e a revisão independente fica com ele. Vários programadores podem rodar ao mesmo tempo: quando o prompt reservar números (SQL, DEC, trava), use só os seus (ADR 0027).
- **Alinhamento perfeito:** o PR escreve a doc no estado de **depois do merge** ("saiu", "concluída", nunca "aberto" sobre si mesmo); o último PR de um trabalho fecha tudo; Issues e índice são atualizados logo depois do merge.
- **Transversal é ADR; local é DEC; ADR vence DEC.**
- **Banco:** mora no projeto de cada um no Dokploy, no Postgres do modelo "n8n with Postgres", num banco separado do banco do n8n (ADR 0012). **Sem Supabase.** Mudança de banco só por plano aprovado — não migre nem adapte por conta própria.
- **Uma lista só:** tudo o que falta, de todos os projetos (inclusive o que o Jean faz à mão), mora só na Issue saas-standards#88 (ADR 0024); só o orquestrador escreve nela, e nenhum outro arquivo guarda pendência. A sessão não mantém lista própria: termina cada resultado com "O que o Jean faz à mão", só o obrigatório, passo a passo.
- **GitHub Actions econômico (ADR 0016):** todo workflow de PR com `concurrency` e `cancel-in-progress` (a publicação e a cópia não cancelam), `timeout-minutes`, `paths` nos testes pesados (os de tela só quando mexe em tela; PR só de `docs/` roda só a conferência leve), o leve antes do pesado, cache, só `ubuntu-latest` e rotina agendada no mínimo necessário.
- **Começo, meio e fim (ADR 0018):** todo prompt diz quando está pronto; chegou lá, pare e responda. Achado miúdo (frase velha, contagem, comentário, teste pequeno) se corrige no próprio PR ou é descartado; só vai para as Pendências do PR, e daí para a #88, o que importa: defeito de verdade, cliente, dinheiro, segurança, dado de terceiro, lei ou decisão do Jean (ADR 0025). Nada novo começa enquanto a #88 tiver item aberto desses, fora cliente, dinheiro ou pedido do Jean por nome. No máximo 3 itens por prompt e teto duro de 1 hora: perto disso, abra o PR com o que está pronto, liste o que faltou e pare; uma rodada de revisor por PR e só os testes do que mudou; o cliente esperando vem antes da melhoria; abra o PR e pare, sem esperar a CI longa.
- **Recurso compartilhado: pare e pergunte.** Qualquer coisa que não seja só deste site (servidor, automações, banco, formulários que chamam o sistema) é transversal; confira no repositório do sistema (o `-sistema`) antes de mexer.
<!-- bloco-saas-standards v16 — fim -->

## Específico deste SaaS (RXSync, site)

O que vem abaixo vale só para este repositório e segue o bloco acima. Aqui fica só a regra que vale sempre; o detalhe
mora nos documentos apontados.

## Método de produto (obrigatório)

Antes de qualquer mudança de tela, botão, texto ou função nova, leia o método completo no `docs/front/metodo.md` do
`rxsync-sistema` e siga os 3 passos, nesta ordem: o fluxo das informações (o que a pessoa precisa, em que ordem, onde é
o lugar natural, quantos toques), o encaixe (árvore, molde, nomes do dicionário) e só então o visual Âncora.
**Primeiro o fluxo, depois o design; o PR mostra a árvore e os toques** (seção "Fluxo e design" do modelo de PR). As
regras de fluxo, disposição e design (uma ação principal por tela, até 3 ações rápidas, nunca o `confirm()` do
navegador, celular 390 e iPad 820 e 1024 px sem rolar para o lado, contraste de 4,5:1, nada abaixo de 12 px, alvos de
44 px, nunca pizza, animação até 300 ms, 150 a 250 ms no painel) estão na seção "As regras" de lá.

- Site: não usa os moldes do painel; segue a ordem de página de venda (promessa, prova, como funciona, preço, perguntas,
  chamada final), com uma chamada só por página.
- Linguagem do CFM em todo texto do site, do painel e dos e-mails: nada de "melhor", "garante", "100%",
  "nunca erra", "substitui a secretária", "sem risco de bloqueio", "aprovado pelo CFM" nem promessa de resultado
  ("reduz X% das faltas"); diga o que a clínica pode fazer. Os Termos e a Política, que são texto jurídico, ficam de fora.
- Texto: o mesmo nome do botão e do dicionário, sem jargão; versão escrita igual à do link.
- Visual: o Âncora. Cores e tamanhos só do `assets/ancora/tokens.css` (as páginas do site usam também o
  `assets/ancora/site.css`, depois do estilo de cada página); branco predominante (o verde profundo, só como na DEC-497), só a Inter (a Figtree saiu,
  rxsync-sistema DEC-367), a escala de 8 tamanhos, título numa cor só, os cantos do `tokens.css`, pesos até 600, sombra
  só no que flutua, animação até 250 ms, escuro só pela escolha da pessoa.
- Visual institucional do site (rxsync-sistema DEC-497), só nas páginas públicas (o painel e a Central não mudam): o
  `assets/ancora/institucional.css`, depois do `tokens.css`, é a única fonte dos títulos grandes (`--t-abertura`,
  `--t-secao`, `--t-cifra`), do verde profundo (`--profundo`, permitido em área grande: embaixo do produto na abertura,
  Segurança e rodapé), da sombra da janela do produto (`--sombra-produto`, só na tela do painel e na conversa, nunca em
  cartão de texto) e do topo e do rodapé, iguais em todas as páginas. A página inicial leva a cópia dele e do
  `assets/css/inicio.css` num `<style data-inicio>`: mudou um dos dois, rode `node scripts/inicio_estilo.mjs` e
  `node scripts/csp.mjs`; nunca edite a cópia. O aviso de cookies é uma faixa fina embaixo, com "Aceitar" e "Só os
  necessários" iguais. A seção com `data-abertura` esconde o botão e o balão do chat enquanto está na tela: eles nunca
  cobrem o produto. As telas do painel no site saem do `node scripts/site_prints.mjs` (dados inventados); nada de foto de
  banco na página inicial.
- O `verificar_site.mjs` bloqueia a Figtree, tamanho de letra fora da escala, canto, sombra e tempo fora dos tokens,
  título de duas cores, cor e tamanho fora dos tokens, caminho que não existe, as palavras proibidas do CFM e
  gráfico de pizza, e avisa quando o PR muda tela sem "Fluxo e design".

## PR, Merge e Issues

- Site público da RXSync (GitHub Pages, domínio em `CNAME`). O Pages publica o repositório inteiro, inclusive este
  arquivo e o `README.md`: nunca coloque token, senha, dado de cliente nem nada interno (arquitetura, falhas abertas,
  clientes).
- O dono (Jean) trabalha só pelo iPad. Toda entrega é um **pull request** em português, no modelo
  `.github/pull_request_template.md`, com resumo do que muda e o que conferir, e passa por um revisor independente.
  Nunca faça push direto na `main`. Esta sessão abre o PR e para: o Merge é do **orquestrador** (a sessão do
  `saas-standards`), com a CI verde e o revisor sem bloqueio; PR que apaga dado em produção precisa antes do ok do Jean
  (rxsync-sistema DEC-222).
- Antes de abrir o PR: `node scripts/verificar_site.mjs` (roda também o conferidor de SEO, `scripts/seo.mjs`). Mudou de
  propósito um título, uma descrição, o canonical, os dados estruturados ou a medida de uma imagem: grave a referência
  (`node scripts/seo.mjs --gravar`) no mesmo PR e diga isso no resumo (rxsync-sistema DEC-367).
- Nunca abra Issue aqui (tudo é público). Pendências vão no fim da descrição do PR, e o orquestrador as leva à
  saas-standards#88, a lista única (ADR 0024); o detalhe fica nas Issues do `rxsync-sistema`, e as decisões no
  `docs/decisoes.md` de lá. No PR, cite a Issue como `BlushingMoonlight/rxsync-sistema#NN`.
- Site e n8n: os workflows ficam no `BlushingMoonlight/rxsync-sistema`; webhooks em
  `https://rxsync-n8nwithpostgres-a30144-187-127-49-110.sslip.io/webhook/...` (cabeçalho
  `x-rxsync-origem: rxsync-site-2026`). Mudança que envolve site e n8n vira um PR em cada repositório, com a ordem do
  Merge.
- Mapa: todo PR que mudar uma página do site ou do painel atualiza o mapa num PR no `rxsync-sistema` (`docs/mapa/`),
  com a ordem do Merge.

## Páginas montadas (nunca à mão)

- O painel da clínica é o `painel/` (fontes em `painel/fonte/`, `node scripts/painel_montar.mjs`); a Central é a
  `central/` (fontes em `central/fonte/`, `node scripts/central_montar.mjs`). Nunca edite `painel/index.html` nem
  `central/index.html` à mão.
- Guias: a fonte de cada um é um Markdown em `guias/_fonte/` (como escrever no `guias/_fonte/LEIA-ME.md`), montado por
  `node scripts/guias_montar.mjs` (que põe também o topo e o rodapé na página do painel, na de preços e na Política; no
  `/termos/`, o `termos_fixo.mjs`; as versões numeradas dos Termos não mudam). Nunca edite `guias/*/index.html` à mão. Um PR por guia; endereço publicado nunca
  muda; rascunho com noindex e fora do sitemap; nenhum JavaScript nos guias.
- FAQ da página inicial: sai do `scripts/faq.json` (gerado no `rxsync-sistema`) e do `scripts/faq_abas.json`, montado
  por `node scripts/faq_montar.mjs`. Nunca edite o FAQ à mão: a resposta muda no `rxsync-sistema`, por PR, e a cópia
  vem para cá.
- Material de vendas: `material/clinica/` (noindex, fora do sitemap, sem JavaScript), um documento institucional em A4, de
  12 a 16 páginas, só com os tokens. Cada página termina com as fontes: mudou o site, os Termos ou a Política, confira a
  página que os cita (a versão dos Termos fica só no `data-versao-termos` da página 2). As telas saem do `node scripts/material_prints.mjs`, e o PDF, do `node scripts/material_pdf.mjs
  --saida=pasta --capturas=pasta`, que recusa texto cortado, folha meio vazia e sumário errado; ele nunca entra no repositório: a Action "Material de vendas" o põe no Release `material-de-vendas`, no Merge.
  Sem preço (só o endereço do site), e só o que o site já afirma.
- Ao mudar `privacidade.html` ou `termos/`, atualize a versão e a data no próprio documento. Versão nova dos Termos:
  rode `node scripts/termos_fixo.mjs` (copia a mais nova para o endereço fixo `/termos/`).
- Toda página precisa de favicon, ícone da Tela de Início e `theme-color` branco; as públicas, também da prévia de
  compartilhamento (os ícones em `assets/icones/`, gerados do `assets/logo-rxsync.png`; o `verificar_site.mjs` confere).

## Caminhos e testes

- Caminhos: antes de passar um caminho ao Jean ou a uma clínica ("Agenda › Ajustes da agenda › Feriados"), confira que
  ele existe como toque na `scripts/caminhos_validos.json`; nome de botão vai entre aspas no fim. O `verificar_site.mjs`
  acusa caminho escrito que não existe, também na descrição do PR. Mudou uma tela, um botão, um campo ou um nome do
  painel ou da Central: grave a lista de novo (`node scripts/painel_alcance.mjs --gravar`) e copie para o `scripts/` do
  `rxsync-sistema` no PR de lá.
- Botão, aba e etiqueta do site (pedido do Jean, 23/12/2026): até 3 palavras, sempre em uma linha a 344, 384 e 820 px, com
  um sistema só (principal, secundário e link, a mesma altura e o mesmo canto); a página inicial tem até 11.000 px no
  celular e 8.000 px no computador, com cada tela do produto uma vez só. O que é detalhe vai numa dobra (`<details>`), com
  o texto na página. O `scripts/site_botoes.mjs` confere. As peças (seção, botão, dobra, planos, comparação) moram no
  `assets/ancora/pecas.css`, o mesmo na inicial, em Preços e na página do painel.
- No celular e no iPad em pé (abaixo de 1024 px), nada flutua em cima da página: o chat abre pelo "Falar no chat" (no menu do topo; no
  contratar, no fim da página) e pelo "Pergunte no chat" das Perguntas; o aviso de cookies espera a pessoa descer.
- Testes: `node scripts/testes_tela.mjs` (todos, no Chrome; `NAVEGADOR=webkit` roda no motor do Safari). O
  `verificar_site.mjs` confere também a CSP de cada página (`scripts/csp.mjs`), o limite de 400 KB do painel e as
  regras da P12.
