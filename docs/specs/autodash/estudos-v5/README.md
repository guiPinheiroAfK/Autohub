# Estudos V5 — regras e mapa

Pedido do dono (05/12/2026): estudar nove frentes do próximo AutoDash 3D. Cada uma
termina num prompt pronto para uma sessão de implementação. Vários Claudes trabalham ao
mesmo tempo nesta pasta, e um Haiku coordena. **Leia este arquivo e o `COORDENACAO.md`
antes de começar, e de novo antes de qualquer decisão grande.**

## Regras (valem para todos)

1. **Sem overengineering.** A solução mais simples que entrega a experiência. O jogo
   roda no navegador, custo de infraestrutura zero; dependência nova pede ADR.
2. **Sem bagunça.** Um `.md` por frente, com o nome da tabela abaixo. Você só escreve no
   seu arquivo. Rascunho e material grande vão em `estudos-v5/anexos/<seu-numero>-*`.
3. **Não ignorar o que já existe.** Antes de propor algo, procure no código
   (`web-garagem/src/game/autodash/`, principalmente `v4/`, e o jogo 2D: `cosmetic/`,
   `physics/`, `net.ts`, `net-http.ts`, `traffic/`, `world/`, `sound/`) e nos documentos
   (`docs/specs/autodash/*.md`, principalmente `PROTOTIPO-V4.md`, `PROMPT-V4-ENGENHARIA.md`,
   `CENARIOS.md`, `MONTANHA-COSTA-PRAIA.md`, `BACKLOG.md`, `ESTUDO-CURVA-V4.md`). Cite
   arquivo e linha do que reaproveita.
4. **Não atropelar os outros.**
   - Estudo não muda código: nada de editar `web-garagem/`, nada de commit, nada de trocar
     de branch. Pode rodar coisas para medir: o jogo em http://localhost:5174/autodash/v4
     e os testes.
   - Se a sua frente encosta na de outro (exemplo: sombras × otimização, NPC × online,
     batida × customização), diga isso no seu arquivo, na seção "Fronteiras", e veja no
     `COORDENACAO.md` o que o outro já decidiu.
   - Só o Haiku escreve no `COORDENACAO.md`.
5. **Três tentativas.** Se não achar o resultado, troque de abordagem. O mesmo erro, no
   máximo 3 vezes; depois registre o bloqueio no seu arquivo e siga.
6. **Propósito antes de tudo.** O arquivo abre dizendo para que a frente serve no jogo e
   respondendo "vale o tempo e os tokens?". Se não valer, ou se valer só uma parte, diga
   isso e pare ali.
7. **Sincero.** Nem otimista, nem pessimista, nem rebelde. Diga o que é ruim, o que é
   caro demais para o ganho, o que não precisa ser feito agora e o que é arriscado.
   Número medido vale mais que adjetivo; o que for estimativa, marque como estimativa.

## Formato de cada arquivo

```
# <Frente>
Status: em andamento | concluído | bloqueado   (atualize sempre)
## Propósito e veredito (vale a pena? o quê, sim; o quê, não)
## O que já temos (arquivo:linha)
## Estudo (com fontes: link de cada referência externa)
## O que é ruim, caro ou desnecessário
## Fronteiras com as outras frentes
## Recomendação (em ordem, menor passo útil primeiro)
## Prompt para a sessão de implementação (pronto para colar; com critérios de "feito")
## Registro (data, hora, o que mudou neste arquivo; uma linha por entrada)
```

## Mapa

| # | Frente | Arquivo | Modelo |
|---|---|---|---|
| 1 | Cenários: tipos de pista, locais, ambientes, clima, cenário 3D | `01-cenarios.md` | Sonnet |
| 2 | Customização do carro (completa) | `02-customizacao.md` | Sonnet |
| 3 | Lobby: pistas, modos e design | `03-lobby.md` | Sonnet |
| 4 | Otimização: leveza e agilidade | `04-otimizacao.md` | Sonnet |
| 5 | Sombras e design visual de games | `05-sombras-visual.md` | Sonnet |
| 6 | Corrida online com o PC do jogador como servidor | `06-online-host.md` | Sonnet |
| 7 | Veículos que combinam com os motores que temos | `07-veiculos.md` | Sonnet |
| 8 | NPCs: rivais offline/online e NPC de feedback | `08-npcs.md` | Opus |
| 9 | Física de batida | `09-batida.md` | Sonnet |
| — | Coordenação (quem faz o quê, sobreposições, repetições) | `COORDENACAO.md` | Haiku |
| — | Consolidação: conflitos decididos e ordem das sessões | `CONSOLIDACAO.md` | Opus |
| — | O que ficou em aberto depois das fases A–E | `ABERTO.md` | Opus |

No fim, um Claude junta tudo a partir do `COORDENACAO.md`: soma o que vale e descarta o
que não serve. O commit destes arquivos fica para essa consolidação.

**Feito em 05/12/2026: ver `CONSOLIDACAO.md` para a ordem das sessões de implementação.**
