## O que muda

<!-- Em português simples: o que este PR faz e por quê. Lembre: este repositório é público. -->

## O que conferir

<!-- Passos que o Jean faz no iPad depois do Merge (abrir a página, testar o painel). -->
1.

## Fluxo e design

<!-- Só quando o PR muda tela, botão, texto ou função (o método está no docs/front/metodo.md do rxsync-sistema).
     Se não muda, escreva "Não muda tela". -->
- [ ] O fluxo em 3 a 6 linhas: quem, o quê, em que ordem, onde é o lugar natural.
- [ ] A árvore antes e depois (só as linhas que mudam).
- [ ] Os toques do início até a função nova, no celular: N.
- [ ] O molde usado (A a H) e a ordem dele.
- [ ] Uma ação principal por tela; o perigoso no fim.
- [ ] No máximo 3 ações rápidas no item; o raro no ⋯.
- [ ] Nada de uso semanal em "Mais"; no máximo 2 níveis abaixo da seção.
- [ ] Nomes novos no dicionário; o texto usa o nome do botão.
- [ ] Caminhos escritos conferidos (lista gravada de novo se a árvore mudou).
- [ ] Nível de confirmação de cada ação nova (0 a 3).
- [ ] Um aviso por vez no primeiro dia.
- [ ] Cores, tamanhos e pesos só dos tokens.
- [ ] Fotos a 390, 820 e 1024 px.
- [ ] Testes de tela da área passam, sem aviso novo do `painel_alcance.mjs`.
- [ ] Mapa e catálogo atualizados no par de PRs.
- [ ] Abas só para visões do mesmo conteúdo; "‹ Voltar" visível fora do primeiro nível.
- [ ] Página de ajuste com um assunto só (até cerca de 2 telas de rolagem no celular).
- [ ] Agrupado por espaço; nenhum cartão dentro de cartão; densidade igual na tela.
- [ ] Formulário em uma coluna; um jeito de salvar por seção.
- [ ] Site: a ordem de página de venda e uma chamada só por página.
- [ ] Texto na linguagem do CFM: sem "melhor", "garante", "100%" nem promessa de resultado.
- [ ] Números tabulares; gráfico de barra ou linha; estado com cor, ícone e palavra; animação até 250 ms.
- [ ] Site: o conferidor de SEO "tudo igual" (ou a referência gravada de novo, dito no resumo) e a velocidade sem piorar.
- [ ] Ajuste só visual: o fluxo da tela conferido contra as diretrizes, sem mudar texto, seção, nome de botão nem caminho.

## Issue que resolve

<!-- As Issues ficam no rxsync-sistema (público, sem dado de terceiro): escreva BlushingMoonlight/rxsync-sistema#NN. -->
BlushingMoonlight/rxsync-sistema#

## Antes do Merge

- [ ] Rodei `node scripts/verificar_site.mjs` (✓ verde no PR).
- [ ] O mapa foi atualizado num PR no `rxsync-sistema`, ou este PR não muda nenhuma página.
- [ ] Preenchi "Fluxo e design", ou escrevi "Não muda tela".
- [ ] As decisões novas foram registradas no `docs/decisoes.md` do `rxsync-sistema`, ou não houve decisão nova.
- [ ] Se mexe também no n8n: a ordem do Merge está escrita aqui (o n8n entra primeiro).
- [ ] Mudou a Política ou os Termos: versão nova, data e linha no histórico de versões, com a aprovação do Jean.
- [ ] Nenhum token, senha, dado de cliente ou de paciente, nem detalhe interno do sistema.
