# Fontes dos guias

Esta pasta começa com "_", e o GitHub Pages não publica pasta assim: nada daqui vira página (nem este arquivo).
As páginas são montadas por `node scripts/guias_montar.mjs` e conferidas pelo `node scripts/verificar_site.mjs`.

## Um guia = um arquivo

`<endereço>.md`, com o cabeçalho entre as linhas `---` e depois o texto.

```
---
titulo: Título, com a pergunta que a pessoa digita no Google
titulo-busca: (opcional) o título curto da aba e do Google, até 51 letras (vira "<título> | RXSync", até 60)
descricao: Uma frase para o Google e para a prévia do link, até 155 letras, com a busca no começo
endereco: o-endereco-do-guia        (vira /guias/o-endereco-do-guia/; depois de publicado, nunca muda)
tema: atendimento | agenda | regras
pesquisa-alvo: o que a pessoa digita no Google
publicado-em: AAAA-MM-DD
revisado-em: AAAA-MM-DD             (troque a cada revisão; com mais de 6 meses, o verificar avisa)
rascunho: sim | não                 (sim: página com noindex, fora do sitemap, da página Guias e dos relacionados)
relacionados: outro-guia, mais-um   (viram os cartões de "Leia também")
perguntas:
  - pergunta: Pergunta frequente?
    resposta: Resposta curta (a mesma aparece na página e nos dados estruturados)
chamada-titulo: (opcional) o título da chamada
chamada-texto: (opcional) o texto da chamada
---
```

## O texto

- `## Título de seção` (entra no índice) e `### Subtítulo`; parágrafos separados por uma linha em branco; listas com `- `.
- `**negrito**` e `[texto](/endereço-do-site)` ou `[texto](https://…)`.
- Todo número precisa da fonte no mesmo trecho: `(fonte: Nome, ano)` ou `[fonte: Nome, ano](https://…)`.
- Nada de "melhor", "garante" ou "100%". Nada de assunto clínico.
- No fim, a seção `## Fontes`, com o link de cada fonte usada no texto (cada item com `[fonte: …](endereço)`).

## As 10 peças

Cada peça abre com `:::nome` e fecha com `:::`, sozinhos na linha.

| Peça | Como usar |
|---|---|
| `:::resposta-curta` | a resposta em 2 ou 3 frases, logo no começo |
| `:::na-rxsync` | como a RXSync faz isso |
| `:::passos` | uma linha `- ` por passo |
| `:::tabela Legenda` | tabela com `\|`; a fonte dos números pode ir na legenda |
| `:::aviso` | o cuidado que a clínica precisa ter |
| `:::modelo-de-mensagem Legenda` | o texto da mensagem para copiar |
| `:::imagem` | linhas `src:` (arquivo do site), `alt:`, `legenda:`, `largura:` e `altura:` |
| `:::perguntas` | vazia: usa as perguntas do cabeçalho |
| `:::chamada` | vazia: o botão "Testar 7 dias grátis" (`data-origem="guia-<endereço>"`) |
| `:::cartao-de-guia endereço` | o cartão de outro guia publicado |

O guia de exemplo, com as 10 peças, saiu quando o primeiro guia foi publicado (28/10/2026); ele continua no histórico do
Git. Os guias publicados mostram as peças em uso.
O topo, o rodapé e o HTML de cada peça ficam no `molde.html`; o estilo, no `assets/ancora/guias.css`.
