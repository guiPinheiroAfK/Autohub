# Estudo 20 — finalizar o jogo (25/12/2026)

Status: concluído em 25/12 (o que ficou está em `ABERTO.md`, "Feito em 25/12 (tarde)").

Pedido do dono (25/12): "Faça TUDO que for possível ou necessário/interessante, deixa o lobby legal,
bem funcional e fácil de entender, usa o 5.6 e vamos finalizar esse game".

Branch `feat/autodash-v4-outro-nivel` (o PR #87 continua sendo o único PR: regra "um PR só").
Regras de todo agente: `20-briefs/00-regras-comuns.md`.

## O que vi no lobby (25/12, no navegador)

- A barra de modos tem 7 modos numa grade de 6: a "Escola" fica sozinha numa segunda linha, com
  o resto da linha vazio (PC e celular).
- Dez pistas numa grade de 3 colunas tomam o painel inteiro: o recorde e as opções da prova ficam
  embaixo da dobra, e no celular o CORRER cobre a terceira linha.
- As pistas novas não dizem o que são: `AMBIENTE` em `PainelPista.tsx` não tem `cidade`,
  `quarto` nem `subsolo`.
- Quem chega pela primeira vez não sabe por onde começar: Carreira, Campeonato, Desafio e os 7
  modos aparecem com o mesmo peso; a carreira, que é o jogo "de verdade", é um cartão entre outros.
- No PC a coluna da esquerda corta o "Com amigos" embaixo.
- A V4 só se acha pela URL (nenhum caminho a partir do AutoDash 2D a não ser o link de volta).

## Frentes (cada uma num agente Opus 5.6, ao mesmo tempo, arquivos separados)

### A — Lobby claro e funcional
Arquivos: `src/pages/autodash-v4/Lobby.tsx`, `src/pages/autodash-v4/lobby/*`,
`src/pages/autodash-v4/Eventos.tsx`, `src/pages/autodash-v4/Dicas.tsx`,
`src/game/autodash/v4/lobby.ts` (só o que é do lobby, nada de física), `src/pages/AutoDashPage.tsx`
(só um cartão/link para a V4), testes novos `__tests__/lobby-*.test.ts(x)`.
- Hierarquia: **Carreira** em destaque (o "comece aqui"), depois "Corrida rápida" (os modos) e
  "Com amigos". O jogador novo entende em 5 segundos o que fazer.
- Os modos agrupados sem linha sobrando (ex.: Corrida · Relógio · Drift · Trânsito · Arrancada e
  um grupo "Aprender" com Tutorial e Escola), no PC e no celular.
- Pistas: escolha compacta que cabe com 10+ pistas (lista ou carrossel com miniatura, ambiente,
  km e a medalha do jogador), com as três novas descritas ("cidade · noite", "dentro de casa"…).
- Cada opção com uma linha do que ela faz; nada escondido só em `title`.
- Primeira visita: uma faixa curta "Primeira vez? Comece pela Escola ou pela Carreira",
  que some quando fecha (chave `autodash_v4_*` nova, padrão igual ao de hoje para quem já jogou).
- Teclado, controle e toque seguem andando (data-linha, usePadMenu); celular sem rolagem lateral.
- Um cartão "AutoDash 3D" no AutoDash 2D que leva à V4.

### B — Modos que faltam fechar
Arquivos: `src/game/autodash/v4/jogo.ts`, `jogo-corrida.ts`, `jogo-desenho.ts`, `jogo-box.ts`,
`prova.ts`, `fantasma*.ts`, `src/pages/autodash-v4/TelaJogo.tsx`, `Pausa.tsx`, testes novos.
- Contra o relógio da carreira: fantasma do tempo-alvo na pista e a prova acaba sozinha
  (volta(s) pedidas → resultado), como as outras provas.
- Aviso de "carregando a pista" enquanto a cena monta (o Planalto leva ~6 s em PC fraco).
- Conferir que todo evento da carreira termina e volta ao hub com Enter (eliminação, duelo,
  arrancada, drift, resistência, noite), com teste de ponta a ponta na lógica.

### C — Animações que ficaram para depois
Arquivos: `piloto3d.ts`, `cabine3d.ts`, `troca3d.ts`, `destrocos3d.ts`, `render3d.ts` (só o que
liga destroços dos rivais), testes novos.
- As mãos não cruzam no grampo: acima de ~200° de volante, uma mão solta e volta a pegar (como
  piloto de verdade).
- Rivais também soltam destroços e faíscas numa batida forte (dentro do limite de ≤7 chamadas por
  rival: um pool único para todos).

### D — Acabamento da mecânica e do desempenho
Arquivos: `preparacao.ts` (só textos), `medir-pecas.ts`, `src/pages/autodash-v4/MecanicaPrep.tsx`,
e as funções antigas `passoCarro`/`encostar`/`projetar` (onde estiverem), testes novos.
- Freio "Corrida": o texto passa a dizer o que ele faz de verdade (fade menor e mais estável),
  medido; o número não muda.
- A medida da aba Mecânica sai do clique (pré-calculada em fatias ou guardada por peça).
- Tirar a alocação por passo de física de `passoCarro`, `encostar` e `projetar` com resultado
  idêntico bit a bit (teste comparando antes e depois).

### Depois das frentes
- Auditoria Haiku 5.5 (textos em português, marcas fictícias, acessibilidade, nada quebrado no
  celular), conserto do que for médio ou grave.
- Checagem inteira (tsc, lint, build, vitest em duas metades, api) e olhar no navegador: lobby no
  PC e no celular, uma prova contra o relógio da carreira.
- Docs: `ABERTO.md` (seção "Feito em 25/12: finalizar"), `status.md`.

## O que continua sendo do dono
Luzes de largada (0,6 s ou 1 s), `TRANCO_CAMERA`, quem troca na borboleta, chuva no Centro, força
do nitro recarregável, o galpão SOCORRO no quarto, e tudo que é gosto (visual, som, graça).
