# AutoDash V4: subir o nível da engenharia

Prompt para uma sessão nova com o Opus 5.5. Copie tudo abaixo da linha.

---

Você vai repensar a engenharia e a arquitetura do AutoDash, o minigame de corrida do
Autohub (`web-garagem/src/game/autodash/`, branch `feat/autodash-v3-mundo-e-modos`).
Fale comigo em português, de forma direta.

## O problema, nas minhas palavras

Os modos novos (drift, rally, contrarrelógio, rolê) são razoáveis, mas o jogo ser "2D"
tira a dificuldade e parte da graça. Quero um jogo em que pilotar bem seja difícil de
dominar e dê vontade de tentar de novo. Não sei qual é o caminho técnico. Quero que
você descubra, prove e me proponha.

## Pontos de partida (confira no código, não confie)

- Canvas 2D pseudo-3D por segmentos, 960×540, sem bibliotecas (ADR 0007). Cerca de
  23 mil linhas de TypeScript fora dos testes.
- Em `sim/update.ts` o carro não tem direção própria: `playerX` é um deslocamento
  lateral, o volante vira velocidade lateral e a curva é um empurrão para o lado.
- O avanço (`eng.position`) não depende de onde o carro está na pista, fora o ganho
  dos ramais. Fechar a tangência não encurta caminho: não existe linha de corrida.
- A força centrífuga cresce com `curve * (v/240)^2.2` e, pelas constantes, parece que
  só as curvas fechadas em alta pedem freio. Meça.
- A câmera não gira nem inclina; o carro fica sempre no mesmo lugar da tela.
- Um piloto automático simples (segurar a faixa e frear nas fechadas) já pega medalha
  nos testes. Isso é um sinal de teto de habilidade baixo.

Minha suspeita, que você deve testar: parte do problema é o **modelo de física e de
pista**, não só o desenho em 2D. Trocar o renderizador sem trocar a física daria o
mesmo jogo mais bonito.

## O que quero de você, em etapas

### Etapa 1: diagnóstico (sem mudar o jogo)
Leia `CLAUDE.md`, `docs/README.md`, os ADRs 0007 e 0012 a 0015 e
`docs/specs/autodash/GUIA-V2.md`. Meça o que hoje limita a dificuldade e a sensação de
pilotar. Separe o que vem do desenho, da física, da geometria da pista e do design dos
modos.

### Etapa 2: opções e decisão (pare aqui e me pergunte)
Compare pelo menos:
- **A.** Manter o Canvas pseudo-3D e reescrever a física: direção própria do carro,
  inércia de giro, ângulo de deriva, transferência de peso, linha de corrida que vale
  tempo.
- **B.** 3D de verdade (Three.js ou WebGL), com pista como geometria, câmera livre e a
  mesma física nova.
- **C.** Qualquer híbrido ou caminho melhor que você enxergar.

Para cada uma: o que melhora na jogabilidade, o que se perde, o que se reaproveita das
23 mil linhas, peso no bundle, desempenho em máquina fraca e celular, risco e tamanho
em fases. Escreva como ADR novo (rascunho) e diga qual você recomenda.

### Etapa 3: protótipo jogável
Antes de migrar qualquer coisa, faça um protótipo isolado (rota ou flag própria): um
carro, uma pista curta com 5 ou 6 curvas diferentes, cronômetro e fantasma. Eu jogo e
digo se ficou divertido. Se não ficar, mudamos o modelo, não seguimos em frente.

### Etapa 4: migração em fases
Só depois do meu "pode". Cada fase termina jogável, com testes, e o jogo atual
continua funcionando até a substituição estar pronta.

## Critérios para dizer que melhorou

- Existe linha de corrida: duas trajetórias na mesma curva dão tempos diferentes.
- Frear, soltar e acelerar no ponto certo vale tempo de forma mensurável.
- Drift é um estado físico (ângulo entre para onde o carro aponta e para onde vai),
  com como errar e como salvar.
- Um piloto automático simples fica claramente atrás de uma trajetória boa. Escreva
  esse teste.
- O erro é legível: dá para entender na tela por que o carro saiu.
- Funciona bem só no teclado.

## Restrições

- Custo de infra zero (ADR 0004). Dependência nova só com ADR, e o jogo carregado sob
  demanda para não pesar no resto do site.
- npm no front; não criar `bun.lock`.
- 60 fps como alvo; meça, não estime.
- Salas e duelos online usam a API (`api/src/routes/autodash.ts`) por polling (ADR
  0009). Se o formato do estado mudar, versione e não quebre quem está no ar.
- Recordes e fantasmas locais antigos não valem para física nova: use chaves novas.
- Não editar migrations já aplicadas no Neon nem a pasta `legacy/`.
- Um commit por mudança verificável (`tipo: descrição`, em português); antes, build,
  lint e testes. Não faça push, PR nem merge sem eu pedir.
- Não crie código novo dentro de `engine.ts` sem necessidade.

## Como trabalhar

- Decida sozinho o que for reversível. Pare e pergunte na escolha do caminho (etapa 2)
  e depois do protótipo (etapa 3).
- Diga o que foi verificado e o que não foi. Diversão e sensação de pilotagem só eu
  posso aprovar.
