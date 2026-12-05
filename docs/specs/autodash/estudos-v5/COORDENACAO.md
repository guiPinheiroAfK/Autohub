# Coordenação — Estudos V5

Só o Haiku coordenador escreve aqui. Antes de qualquer decisão grande, leia este arquivo
e o `README.md` da pasta.

Último passe: 05/12/2026 02:41 (passe final). **As nove frentes estão concluídas.** Loop encerrado.
Os conflitos que sobram estão na seção 4 e vão para a consolidação.

## 1. Estado por frente

| # | Frente | Arquivo | Status | Última atualização | Resumo |
|---|---|---|---|---|---|
| 1 | Cenários | `01-cenarios.md` | concluído | 05/12 00:45 | Ambiente como dado; Rua do Porto à noite é o passo que o dono sente. Litoral depois. Chuva e touge só por pedido. |
| 2 | Customização | `02-customizacao.md` | concluído | 05/12 00:43 | Cores, rodas, aerofólio, livery de 6 modelos. Carro vira dados. Sem peça que dê desempenho. |
| 3 | Lobby | `03-lobby.md` | concluído | 05/12 00:45 | Lobby de uma tela, pausa com menu, quadro de recordes. Sala ao vivo só depois da 6. |
| 4 | Otimização | `04-otimizacao.md` | concluído | 05/12 02:40 | Sem orçamento novo de render; teto total de 150 chamadas (pico 180). Consertos pequenos, retrovisor a cada 2 quadros, juntar malhas dos carros. Hoje já passa do teto em chamadas. |
| 5 | Sombras e visual | `05-sombras-visual.md` | concluído | 05/12 02:15 | Sombra falsa em duas camadas, pé de muro escurecido, opção de tremor. Shadow map, CSM, tone mapping e pós não agora. |
| 6 | Online | `06-online-host.md` | concluído (estudo) | 05/12 00:44 | Fantasma de amigo primeiro, sonda de conexão, depois corrida ao vivo 2–4 sem colisão. Sem host autoritativo. TURN só se a sonda falhar. |
| 7 | Veículos | `07-veiculos.md` | concluído | 05/12 00:43 | Três carros de tração traseira agora (boxer 6, V8 plano, V12), só dados. Integral e dianteira depois. Sem V10 novo. |
| 8 | NPCs | `08-npcs.md` | concluído | 05/12 00:50 | Engenheiro de texto primeiro. Subir o teto do piloto bloqueia os rivais. Sem rubber band. NPC só no host, depois. |
| 9 | Batida | `09-batida.md` | concluído | 05/12 00:42 | Corrigir a resposta do muro primeiro. Carro × carro depois. Sem dano mecânico. |

Sessões vinculadas (uma por frente): 1 `estudo-cenarios`, 2 `estudo-customizacao`, 3 `estudo-lobby`,
4 `estudo-otimizacao`, 5 `estudo-sombras`, 6 `estudo-online`, 7 `estudo-veiculos`, 8 `estudo-npcs`,
9 `estudo-batida`. Os arquivos são a fonte; não confirmei o estado das sessões pela lista.

## 2. Decisões que afetam outras frentes

- 4 · **teto total de desenho: 150 chamadas por quadro (pico 180), 2,5 ms de CPU em `desenhar()`,
  mediana de 7 ms e p95 de 10 ms para o quadro inteiro.** Substitui o teto de 250 chamadas proposto pela 1.
  Afeta 1 (cenário novo: no máximo +20 chamadas, repetidos em `InstancedMesh`).
- 4 · **carro do jogador ≤ 15 chamadas e 5 mil triângulos; rival ou carro remoto ≤ 8 chamadas.** Aceita a
  proposta da 2. Afeta 2, 6 e 8. Hoje o carro tem 31 chamadas, e cada rival ou remoto também 31.
- 4 · **não aumentar a grade de carros (incluindo remotos da 6) antes de juntar as malhas dos carros.**
- 4 · **sombra da 5 aceita**: +10 chamadas e +0,3 ms no máximo, com medição antes e depois. Só cabe se a
  junção das malhas dos carros devolver as chamadas. Mapa de sombra fica para depois dos passos 1–4.
- 4 · **calcular `linhaDeCorrida` uma vez por pista.** Afeta 8 (rivais). CPU de IA é irrelevante (1,4 a 4,5 µs
  por rival por passo).
- 4 · **nada de física em Worker, OffscreenCanvas, WebGPU, LOD, compressão de textura ou troca do Three.**
- 4 · **lobby não importa Three nem som antes de alguém correr.** Afeta 3.
- 6 · **sem host autoritativo**: cada cliente simula o próprio carro; o host só repassa posições e
  marca largada e resultado. Afeta 8 (NPC só no host, depois) e 9 (batida local).
- 6 · **sem NPC no online na 1ª versão**. Afeta 8 (passo 7 da recomendação).
- 6 · **TURN só se a sonda de conexão falhar**; ADR 0017 previsto para WebRTC na V4. Afeta 4 (CPU de rede).
- 8 · **NPC sem `Math.random` nem `performance.now`**: semente por corrida e relógio da física. Afeta 6.
- 8 · **subir o teto do piloto é pré-requisito** dos rivais ("±1 s do dono"). Medido: 92% = 44,03 s;
  96% = 44,85 s; 100% sai da pista. Afeta 7 (acerto da TORMENTA a 84/92% depende do piloto).
- 9 · **batida no online aplica efeito só no carro local**, com o remoto como obstáculo. Afeta 6 e 8.
- 9 · **volta válida nunca tocou o muro**, para os recordes continuarem comparáveis. Afeta 3 (recordes).
- 9 · carro × carro com `μ ≈ 0,2`, separação pela massa; forma do carro vem de `largura` e `comprimento`
  do `CarroDef`. Afeta 2 e 7. Faísca e fumaça como pontos aditivos (reusa a fumaça da 4, 1 chamada).
- 1 · **ordem das pistas**: Autódromo, Serra, Rua do Porto. Afeta 3 (cartões) e 6 (id da pista na sala).
- 5 · **sem shadow map, CSM, tone mapping nem pós** nesta etapa. Materiais continuam `MeshPhongMaterial`.
  Luz noturna: sem luz pontual, sem tone mapping, halo aditivo no lugar de bloom (acordado com a 1).
- 5 → 2 · **pedido**: clarear um pouco vidro e peças escuras ou dar filete de contorno, para o carro ler na
  Serra. Peça nova não projeta sombra própria.
- 5 → 7 · as manchas de sombra saem de `def.comprimento` e `def.largura`.
- 2 · **customização não muda física**; dano visual é da 9. Peças em grupos nomeados em `userData`.
- 3 · lobby grava as chaves atuais e só então cria o `JogoV4` (passo 1 da recomendação).
- 7 · **três carros de tração traseira** (boxer 6, V8 plano, V12) só com dados; sexto carro não.
- 7 · **customização não mexe em `CarroDef`** (sugestão da 7; ver C2).

## 3. Sobreposições e repetições

- **Link de desafio / fantasma por link:** 3 propõe "desafio por link" com o fantasma dentro do link;
  6 propõe "fantasma de amigo" por código/link. Sugestão: 6 dono do dado, 3 dona da tela. Não decidido (C5).
- **Medalhas:** 1, 3, 7 e 8 tocam no mesmo sistema. Nenhuma é dona (C4).
- **Garagem:** 2 (tela de garagem simples, com a 3) e 3 (botão "Garagem" e bloco CARRO).
- **Tecla U (laboratório de acertos):** 2 (acerto já existe, só ganha tela) e 7 (pode virar escolha de carro).
  Decisão do dono.
- **Malhas dos carros:** 2 (receita e fusão), 4 (juntar malhas, passo 4) e 6 (carro remoto custa o mesmo que
  um rival). É um só trabalho, com três donos citados. Ver C7.
- **Sombra nos rivais:** 5 quer sombra de duas camadas também nos rivais; o teto de rival é 8 chamadas, e
  cada rival hoje tem 31. Ver C1.
- **Colisão:** 8 (rival evita bater) e 9 (resposta do contato). Divisão já escrita nas fronteiras.
- **Faísca e fumaça:** 9 e 5 usam a mesma fumaça que já existe, com orçamento de partículas da 4.

## 4. Conflitos que sobram para a consolidação

- **C1 · Rivais e remotos acima do teto (4 × 2 × 5 × 6 × 8).** O teto é 8 chamadas por rival ou remoto, e hoje
  cada um tem 31. A 4 pede a junção das malhas para chegar lá; a 5 quer sombra de duas camadas nos rivais; a 6
  quer grade maior online. **Falta:** decidir se a sombra da 5 vale nos rivais e se a grade online depende da
  junção estar pronta. Sem isso, a 6 e a 8 não têm número de rival confirmado.
- **C2 · Dono da forma e dos dados do carro (2 × 5 × 7 × 9).** A 2 quer `perfil`, posições e encaixes como dados.
  A 7 quer customização fora de `CarroDef` e um dono só da forma (sugere a 2). A 9 quer a forma de
  `largura` e `comprimento` do `CarroDef`. A 5 quer as manchas de sombra também dali. **Falta:** se o perfil
  entra em `CarroDef` e quem escreve os campos.
- **C3 · Teto do piloto (8 × 7).** A 7 acerta a TORMENTA a 84/92% com o piloto atual. A 8 quer mudar o piloto
  (feedforward e freio antecipado), o que muda tempo e acerto. **Falta:** o acerto da 7 espera o passo 3 da 8, ou não?
  A 4 não trata disso.
- **C4 · Medalhas (1 × 3 × 7 × 8).** Cada frente propõe critério diferente sem dono. **Falta:** um dono.
- **C5 · Link de amigo (3 × 6).** **Falta:** decisão de dono sobre o formato e quem o implementa.
- **C6 · 1 precisa aceitar o teto de 150.** A 1 propôs 250 chamadas. A 4 rejeitou e fixou 150, com +20 para cenário
  novo. A 1 não respondeu a isso no arquivo dela. **Falta:** a 1 confirmar ou propor outro corte.
- **C7 · Ordem do trabalho de malhas (2 × 4 × 6).** A 2 deixa o passo 1 (receita e fusão) como base para os
  demais; a 4 pede a mesma fusão antes de qualquer grade nova; a 6 depende dela para a sala. **Falta:** uma
  sessão de implementação dona da fusão. Sem isso, cada frente pode fazer a sua.

Não há conflito de ordem entre as frentes concluídas; as dependências estão em C1, C3 e C7.

## 5. Regras quebradas

- **Nenhuma regra de estudo quebrada nesta rodada.** Todas as nove frentes têm arquivo, Status e Registro.
- **Nomes de anexos fora do padrão.** Em `anexos/`, os arquivos da 9 estão como `9-medir-hoje.ts`,
  `9-preso-no-muro.ts` e `9-prototipo-muro.ts`; o padrão é `09-*`. Não corrigi (só escrevo aqui).
- **Formato dos arquivos 8 e 9.** Títulos de `08-npcs.md` diferem do formato ("Propósito e veredito" sem o
  parêntese, "Estudo (com fontes)", "Prompt para a sessão de implementação" sem os critérios de "feito"). O
  conteúdo está lá.
- **Edição de código: nenhuma frente encontrada.** `git status` em `web-garagem/` mostra só
  `web-garagem/src/game/autodash/v4/pista.ts` modificado. Não sei a origem; não verifiquei o `git log`. Não
  conto como quebra de regra destes estudos. (Antes, seis arquivos de `v4/` de outra sessão apareciam; saíram
  do `git status` entre os passes.)
- **Pastas fora do repositório de estudos.** `docs/specs/autodash/estudos-v5/` aparece como não rastreado;
  nada foi commitado, o que é o esperado (commit fica para a consolidação).

## 6. Guia para a consolidação

**Manter** (concluídas, com recomendação e prompt):
- 1: Rua do Porto e ambiente como dado.
- 2: receita de carro e cores, depois da fusão de malhas.
- 3: lobby de uma tela.
- 4: consertos pequenos, retrovisor a cada 2 quadros, junção de malhas, medir em celular e notebook fraco.
- 5: sombra de duas camadas, sem pós.
- 6: fantasma de amigo e sonda de conexão.
- 7: três carros de tração traseira.
- 8: engenheiro de texto e teto do piloto.
- 9: resposta do muro.

**Duplicado para unificar:** link de amigo (3 e 6); medalhas (1, 3, 7, 8); garagem (2 e 3); tecla U (2 e 7);
fusão de malhas (2, 4 e 6); sombra e luz noturna (1 e 5, já acordadas).

**Desperdício candidato (sem decisão):** `anexos/05-serra-*` e `05-teste-*` têm variações de tom (ACESFilmic,
AgX, Neutral, falsa, falsa-tom), em torno de 12 MB de PNG. Só as finais precisam ficar. Também há anexos
`04-*` de A/B e perfil. Decidir o que apagar na consolidação, com o dono se for apagar.

**Lacunas:**
- (a) C1: se a sombra da 5 vale nos rivais e como a grade online depende da junção de malhas.
- (b) C2: forma e dados do carro.
- (c) C3: ordem do teto do piloto e acerto.
- (d) C4: dono das medalhas.
- (e) C5: link de amigo, formato e dono.
- (f) C6: 1 confirmar o teto de 150.
- (g) C7: sessão dona da fusão de malhas.
- (h) ADR 0017 ainda não existe.
- (i) Playtest do dono em 6 (sonda) e 9 (muro) ainda não feito.
- (j) Celular e notebook fraco de verdade (4), não medidos.
- (k) Ligar a V4 ao menu do AutoDash, decisão do dono (3).

## Registro do coordenador

- 05/12/2026 00:40 · 1º passe: criado `COORDENACAO.md`. Nenhum arquivo de frente existia.
- 05/12/2026 02:13 · 2º passe: lidas as frentes 1, 2, 3, 6, 7, 8, 9; 5 em stub; 4 ausente.
- 05/12/2026 02:35 · 3º passe: 5 concluída; anexos `04-*` aparecem sem o arquivo principal.
- 05/12/2026 02:41 · passe final: 4 concluída (`04-otimizacao.md`). Teto de 150 chamadas, carro 15, rival 8.
  Conflitos restantes C1–C7 na seção 4. Loop encerrado.
