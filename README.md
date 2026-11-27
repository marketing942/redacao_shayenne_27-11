# Live de Redação — Prof.ª Shayenne · 27/11, 19h30

Landing de captura para a live de hoje. A página tem um trabalho só:
pegar o lead e entregar o PDF.

```
submit → valida → dispara o Lead → grava na planilha
       → troca o cartão → conta 5s → baixa o PDF
```

## ⚠ Antes de publicar

Falta **um** valor. Ele está no topo de `script.js`, dentro de `CONFIG`:

```js
youtube: "",   // ← link da transmissão no YouTube
```

Enquanto estiver vazio, o botão **"Entrar na live às 19h30"** simplesmente
não aparece no cartão de confirmação — é melhor não oferecer o botão do que
mandar o inscrito para uma página de erro. O **download do PDF funciona
normalmente** mesmo sem esse link.

Confira também, no mesmo `CONFIG`:

| Chave | Valor atual | O que é |
|---|---|---|
| `sheetAba` | `LIVE_REDACAO_2711` | Aba de destino na planilha de leads. O Apps Script cria a aba se ela ainda não existir. |
| `inicio` | `2026-11-27T19:30:00-03:00` | Hora da live, com fuso explícito. Sem o `-03:00`, quem estiver em outro fuso veria a contagem errada. |
| `esperaDownload` | `5` | Segundos até o download automático. O mesmo número alimenta o texto, a barra e o timer. |

## Arquivos

```
index.html   a página
styles.css   sistema visual (copiado da isolada da Shayenne)
script.js    CONFIG, validação, tracking, envio e entrega do PDF
vercel.json  cleanUrls + cache; força o PDF a baixar em vez de abrir
public/      logo, favicons, fundos da hero, retrato e o PDF da live
scripts/     crop-banner-shayenne.py — gera os fundos da hero
```

## O choque de entrada

O **logo inteiro do CPPEM** entra pela esquerda e o **brasão inteiro da
PMPE** pela direita. Os dois aceleram, se chocam no centro — clarão, anéis de
onda, risco horizontal e tremor — e **no impacto viram um emblema só**:
metade esquerda o leão, metade direita o brasão, soldados por um corte fino
com um fio de ouro aceso. Depois a cena baixa para o brilho de fundo e o
conteúdo segue por cima dela.

O corte é uma animação de **largura**, não um recorte em arquivo. Cada metade
é uma caixa com a imagem de fundo ancorada (`background-position: left` numa,
`right` na outra) e tamanho fixo. Durante o voo a caixa tem a largura cheia e
o logo aparece inteiro; no impacto ela encolhe para metade, e como o fundo
está ancorado, o que é aparado é justamente **o lado virado para a colisão**
— as faces que se bateram. Sobram os dois lados de fora, unidos.

Por isso trocar um dos logos é trocar a URL, nada mais. As larguras saem da
proporção real de cada arquivo dividida por 2, então as metades não são
iguais: cada logo mantém as suas proporções.

O tamanho vem da **altura** (`--ch-alt`), não da largura — é isso que faz as
duas bordas se encontrarem na mesma medida e a figura fechar.

A solda é desenhada com força total de propósito: a cena termina em
opacidade baixa, e um fio discreto sumiria junto. O que precisa continuar
legível depois que tudo baixa é exatamente a emenda.

Duas decisões que não são estéticas:

- **É tudo CSS, sem uma linha de JS.** A cena é uma sequência de delays
  calculados sobre `--ch-entra` e `--ch-voo`; o instante do impacto
  (`--ch-bate`) é derivado da soma. Mexa nos dois números e tudo —
  clarão, anéis, costura, tremor — continua sincronizado. Com JS
  orquestrando, um erro ali poderia travar a página, e esta página existe
  para captar lead.
- **Nada do conteúdo espera o choque.** O formulário é preenchível no
  primeiro quadro (testado: digita antes da animação terminar). Prender o
  formulário por ~1s de animação custaria lead.

Em `prefers-reduced-motion`, a cena **não some**: toda animação tem fill
`both`, então zerar duração e atraso entrega o quadro final — as metades já
unidas, solda acesa, estouro extinto.

O emblema fica em `--ch-x`/`--ch-y`, e o estouro lê as mesmas variáveis. No
desktop ele vai para 52,5% — a faixa livre entre o fim das linhas da
descrição e a borda do cartão (medido: só 33px dele ficam atrás do cartão em
1366px, 47px em 1920px, e a solda aparece nos dois). No celular sobe para
24%, onde divide espaço só com o título.

## O fundo da hero

Os dois fundos saem de `scripts/crop-banner-shayenne.py`, que recorta o
banner da isolada (`../isoladaShayenne/public/banner-shayenne-everton.webp`).
Para regerar:

```sh
python -I scripts/crop-banner-shayenne.py
```

O original tem o **Prof. Everton na metade esquerda** — ele não dá esta aula,
então sai de todos os recortes.

A imagem **muda de papel com a tela**, e por isso vem por CSS e não por `<img>`:

| Tela | Fundo | Por quê |
|---|---|---|
| ≥761px | só o choque | O texto ocupa a esquerda e o formulário a direita: **não sobra faixa livre para um rosto**. Colocar a Shayenne ali deixava a cara dela atrás do cartão — pior do que não colocar. Ela aparece na assinatura da hero e na seção da professora. |
| ≤760px | choque + `banner-shayenne-mobile.webp` | Coluna única: ela entra inteira como textura atrás do texto, em opacidade .1. Mais que isso e as duas imagens de fundo viram borrão. |

> Se preferir a Shayenne em corpo inteiro também no desktop, o caminho é
> mover o formulário para baixo da hero e deixar o banner ocupar a largura
> toda, como na isolada. Custa a dobra: o formulário sai de vista.

O material entregue é `public/material-live-redacao-2711.pdf`. O inscrito
recebe o arquivo com o nome `Live Redacao - Prof Shayenne - 27-11.pdf`
(sem acento: alguns navegadores truncam).

## Onde caem os leads

No mesmo Apps Script das outras landings do CPPEM (`livepmpe`,
`mentoria-individual`, `alvorada`), na aba `LIVE_REDACAO_2711`. O POST vai
com `mode: "no-cors"` — a resposta fica invisível de propósito, porque o
Apps Script não devolve cabeçalho CORS. **Quem confirma a gravação é a
planilha**, não o console.

Campos gravados: nome, email, telefone, pagina_url e as quatro UTMs.

As UTMs são guardadas em `sessionStorage` no **primeiro** acesso. Sem isso,
quem recarrega a página ou volta pelo histórico chegaria na planilha sem
origem nenhuma.

## Tracking — Modelo A (o painel dispara)

Contrato de `../operacao-alvorada/TRACKING.md`, nomenclatura canônica da
§6.0. **Esses nomes não são estilo, são o vínculo**: trocar um faz o Lead não
chegar ao Meta.

| Elemento | Atributo | Valor |
|---|---|---|
| `<form>` | `id` | `IPEyzyfmJhKQEYIXAlZH` (id do painel, o mesmo das outras landings do CPPEM) |
| `<form>` | `name` | `lead_form` |
| nome | `id` / `name` | `lead_name` / `name` |
| e-mail | `id` / `name` | `lead_email` / `email` |
| telefone | `id` / `name` / `class` | `lead_phone` / `phone` / `pxa_mask_phone` |
| botão | `id` / `type` | `lead_submit` / `submit` |
| spans de erro | `data-error-for` | `name`, `email`, `phone` |

O id do `<form>` aparece em **dois lugares** — no HTML e no
`document.getElementById(...)` do `script.js`. Trocar só um deixa
`form === null`, a barreira de submit nunca casa e **a página recarrega com
os dados na URL**.

**Quem dispara o Lead é a regra do painel**, no evento `submit`, vinculada ao
id do `<form>`. Por isso a barreira de submit **propaga** quando os dados são
válidos: cortar ali zeraria a conversão.

Consequência obrigatória (§11-D): este site **não tem emissor próprio**. Nada
de `fbq`, nada de push de Lead no dataLayer, nada de `send_event` manual.

> **Por que não o Modelo B.** Uma chamada manual a `send_event` é
> **não-roteada**: não passa por regra de conversão nenhuma, então a PixelX
> entrega pelo padrão da conta — que pode ser todos os destinos ou nenhum.
> Foi o que aconteceu no PMPE (§8.7), onde o Lead manual não chegou a tag
> Meta nenhuma. Quem roteia é a regra, e a regra só existe atrelada ao id do
> `<form>`.

⚠ **Não cadastre `lead_submit` como conversão por clique** na PixelX: uma
regra de clique convivendo com a de submit é o caso clássico de Lead
duplicado, sem nenhuma pista no código (§10.3).

## Validação

- **Nome**: exige nome **e** sobrenome (duas palavras de 2+ letras). Só
  "Maria" não passa — é o que chegava torto na planilha.
- **E-mail**: formato.
- **WhatsApp**: 11 dígitos com o 9 na frente (`PHONE_MODE = "celular_br"`).
  Conta dígitos, não caracteres. Vai para o pixel em E.164 (`+55…`) — sem o
  código do país, `81999967415` viraria Japão e o match falharia.

A máscara do telefone é uma **rede de segurança**: ela só entra se, no
primeiro toque no campo, não houver sinal da PixelX. Rodar as duas juntas
embaralharia o valor a cada tecla.

## Os ganchos de inscrição

Cinco caminhos para o mesmo formulário. Todo gancho é um `.js-ancora`
apontando para `#cadastro`, e cada clique manda `clique_ancora` ao dataLayer
com o `local` — é assim que, depois, dá para saber qual gancho vale a pena
manter.

| # | Onde | Por quê |
|---|---|---|
| 1 | Botão no header | Sempre à vista; quem rolou longe volta em um clique |
| 2 | O formulário na hero | É sticky no desktop, acompanha a rolagem |
| 3 | Depois da bio da professora | Momento de maior disposição: ela acabou de se provar |
| 4 | Faixa de fecho | Último lugar onde o prazo ainda muda a decisão |
| 5 | Barra fixa no celular | Só quando o formulário sai da tela |

A barra fixa usa `IntersectionObserver` observando o **cartão do
formulário**, não a posição de rolagem — a regra continua valendo se o
layout mudar de altura. Ela some de vez na tela de confirmação: insistir em
"quero o material" ali seria pedir de novo o que a pessoa acabou de fazer.

## A seção da professora

Os números de `#professora` vieram da isolada
(`../isoladaShayenne/index.html`, seção `#professora`): 8 aprovações, as
colocações e a citação. **Se algum desses dados mudar lá, muda aqui também** —
são duas cópias, não uma fonte só.

Ela vem **antes** do conteúdo da aula de propósito: muita gente chega por
anúncio sem conhecer a Shayenne, e saber quem ensina pesa mais na decisão de
assistir do que a lista de tópicos.

## A hero cabe na dobra

A hero inteira — título, contagem, aviso e o formulário com o botão —
fecha em **692px**, dentro de um notebook de ~860px úteis. Os paddings
curtos são o que sustenta isso: cada respiro a mais ali empurra o botão para
fora da tela. A contagem é uma **faixa**, não três blocos empilhados;
empilhada ela sozinha custava ~110px.

No celular o piso de respiro lateral é **16px** (`.wrap`), medido em tela de
360px: formulário, aviso, aprovações, cards e faixa final, todos a 16px das
duas bordas, sem estouro horizontal.

## Testado

Fluxo verificado ponta a ponta em Chromium (sem tocar na planilha real —
a chamada ao Apps Script foi interceptada):

- submit vazio e nome sem sobrenome são barrados, sem disparar Lead;
- máscara do WhatsApp aplicada progressivamente;
- payload com UTMs preservadas após recarga;
- cartão de confirmação, contagem de 5 → 0 e download automático;
- botão manual de download funciona depois do automático;
- botão da live removido quando `youtube` está vazio, presente quando preenchido;
- estado "a live já começou" depois das 19h30;
- nenhum erro de JS no console.
