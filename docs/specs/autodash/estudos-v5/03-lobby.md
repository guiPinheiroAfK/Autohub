# Lobby: pistas, modos e design
Status: concluído

## Propósito e veredito (vale a pena? o quê, sim; o quê, não)

O lobby serve para o jogador saber **o que há para fazer, qual é a meta** e começar a
correr sem decorar teclas. Hoje a V4 abre direto no grid e tudo se troca por atalho
(X pista, U acerto, V pintura, N motor, O rivais): quem não é o dono não descobre nada.

**Vale a pena, em versão pequena.** Uma tela só, em React, com o desenho do AutoHub.
Estimativa: uma sessão de implementação.

- **Sim, agora:** lobby de uma tela (pista, "contra o relógio" ou "com rivais", acerto,
  pintura, motor), melhor tempo e medalha no cartão da pista, tela de recordes, menu de
  pausa clicável. Um Enter leva ao semáforo.
- **Sim, em seguida (barato e sem servidor):** "desafiar um amigo" por link, com o tempo e
  o fantasma dentro do próprio link.
- **Não agora:** sala online ao vivo (depende da frente 6), garagem 3D girando, escolha
  de carro (só existe um), carreira, moedas, desbloqueios, perfil, login, placar global.

**Ressalva sincera:** o dono ainda não disse que a V4 é divertida (`PROTOTIPO-V4.md:9`). O
lobby não muda isso. Ele só deve passar na frente do que mexe na pilotagem se outras
pessoas forem testar o jogo. Para o dono sozinho, o ganho é pequeno: o dono já sabe as
teclas.

## O que já temos (arquivo:linha)

Linhas conferidas em 05/12, commit `a2cee5a`. Há outras sessões ativas no repositório;
confira antes de usar. Caminhos relativos a `web-garagem/src/`.

### V4

| Peça | Onde | Serve ao lobby como |
|---|---|---|
| Página com dois canvas e o link "← AutoDash" | `pages/AutoDashV4Page.tsx:6-36` | lugar para alternar lobby e jogo |
| Rota pública, fora do Layout, em chunk próprio | `App.tsx:73` | convidado abre sem conta |
| Escolhas salvas em `localStorage` | `game/autodash/v4/jogo.ts:23-101` | o lobby grava as mesmas chaves; o construtor já as lê |
| Construtor do jogo | `v4/jogo.ts:163` | criar só quando apertar "Correr" |
| Atalhos de teclado | `v4/jogo.ts:200-244` | continuam como atalhos |
| Troca de pista e de acerto remonta a cena | `v4/jogo.ts:288`, `:305`, `:326` | não precisa no lobby |
| Pausa: só o texto "PAUSA" no canvas | `v4/jogo.ts:212`, `v4/hud.ts:403` | trocar por menu |
| Medalhas e próxima meta (`metas`), sem Three.js | `v4/medalhas.ts:12-30` | cartões e recordes |
| Pistas e geometria (`PISTAS`, `montarPista`), sem imports | `v4/pista.ts:130`, `:166` | miniatura SVG do traçado, comprimento, desnível |
| Acertos com nome e resumo | `v4/acertos.ts:10-35` | cartões de acerto |
| 8 pinturas com nome e cor | `v4/modelo.ts:16` | bolinhas de cor |
| 6 motores (só o som) | `v4/som.ts:28-35` | lista |
| Fantasma a 20 Hz; o recorde é o `tempo` dele | `v4/mundo.ts:7-9`, chave em `v4/jogo.ts:24` | recordes por pista × acerto; base do desafio |
| Rivais liga/desliga, 3 nomes, largada lançada, **sem fim de corrida** | `v4/rivais.ts:33-50` | opção "com rivais" |
| Botões do controle (só ações de jogo) | `v4/gamepad.ts:23` | falta navegação de menu (d-pad 12–15, A, B) |

### 2D e site

| Peça | Onde | O que reaproveitar |
|---|---|---|
| Modos como registros (`nome`, `resumo`, o que aparece) | `game/autodash/modes/registro.ts:15-40` | o formato, não o código |
| Fluxo do menu: nome só quando precisa | `game/autodash/flow.ts:7-32` | pedir apelido só ao compartilhar |
| Apelido salvo (`pilotName`) | `game/autodash/data.ts:216`, `:227`, `:249` | usar o mesmo apelido |
| Medalhas do contrarrelógio 2D | `game/autodash/modes/contrarrelogio.ts:19`, `:50` | só a ideia; a V4 tem as próprias |
| Botões desenhados no canvas | `game/autodash/ui/widgets.ts:28` | **não** reaproveitar: lobby em HTML ganha foco e leitor de tela |
| Sala por código, até 4 pilotos, polling | `game/autodash/race/net.ts:48`, `race/session.ts:66`, `api/src/routes/autodash.ts:227-300` | referência para a frente 6; a pista vai codificada na seed do 2D |
| Tokens de cor, Inter + Space Grotesk, tema claro/escuro | `index.css:1-90` | todo o visual |
| `cn()`, ícones `lucide-react` | `lib/utils.ts` | já são dependências |

O site não tem pasta de componentes genéricos (`components/ui`): o padrão é Tailwind com
os tokens (`bg-surface`, `border-border`, `text-muted-foreground`, `font-display`), como no
cartão do AutoDash em `pages/GaragemOverview.tsx:56-76`.

## Estudo (com fontes: link de cada referência externa)

### O que deixa um menu de corrida rápido

| Achado | Fonte | Decisão aqui |
|---|---|---|
| Queixa de jogador: sair de um contrarrelógio obriga a escolher região, trecho, grupo e carro de novo | [fórum EA WRC](https://forums.ea.com/discussions/wrc-general-discussion-en/start-menu-and-time-trial-mode-/8379369) | o lobby abre com a última escolha e o foco em **Correr** |
| GT6 mostra um menu rápido antes da prova (repetir, ajustes do carro, fantasma, sair) | [manual GT6](https://www.gran-turismo.com/us/gt6/manual/howtorace/quickmenu.html) | a pausa traz recomeçar, fantasma, voltar |
| PolyTrack (corrida no navegador): busca e compartilhar pista, correr contra até 10 fantasmas, voltar à escolha de pista ao sair | [PolyTrack 0.5.0](https://www.kodub.com/updates/2025-04-07/polytrack-0.5.0) | fantasma escolhido antes de largar; com 2 pistas, busca não faz sentido |
| PolyTrack escolhe fantasmas adversários pelo placar (só vi o resumo da busca; a página recusou a leitura) | [PolyTrack 0.3.0](https://kodub.itch.io/polytrack/devlog/624385/polytrack-030-checkpoints-leaderboards) | desafio por link é a versão sem servidor |
| Trackmania: o rival é o fantasma da medalha ou o da região; jogadores reclamam de ter de reescolher após recomeçar | [relato](https://devtrackers.gg/trackmania/p/a6173a84-convoluted-and-bad-designed-spectating-function-it-is-just-bad-or-there-is-a-trick-to-use-it) | recomeçar nunca perde a escolha |
| Navegação igual em todas as telas, ordem de foco previsível, tudo alcançável só com entrada digital, voltar sempre disponível | [Xbox XAG 112](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/112) | teclado e d-pad fazem tudo; B/Esc volta |
| Foco sempre bem visível; ao abrir um diálogo o foco entra nele e não sai | [Xbox XAG 113](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/113) | `<dialog>` nativo na pausa; anel de foco forte |
| Convite por link; quem entra primeiro cai numa sala já criada; telas de entrada puláveis; grupo continua junto na revanche | [CrazyGames, requisitos de multiplayer](https://docs.crazygames.com/requirements/multiplayer/) | link abre direto no desafio ou na sala, sem cadastro |
| Compartilhar pelo sistema (`navigator.share`) exige clique e HTTPS e não existe em todo navegador | [MDN, Web Share](https://developer.mozilla.org/en-US/docs/Web/API/Web_Share_API) | "Copiar link" é o principal; `share` só se houver |

Não achei documentação boa sobre o menu do art of rally nem medida publicada de "cliques
até correr". Não usei nenhum dos dois como base. As referências acima são textos, não
capturas de tela: o desenho abaixo é proposta, não cópia de nenhum jogo.

### Modos: o que existe de verdade na V4

| Modo do 2D | Na V4 hoje | Veredito |
|---|---|---|
| Tempo | existe (volta, fantasma, setores, medalhas) | **opção "Contra o relógio"** |
| Voltas | rivais existem, mas não há número de voltas, posição nem bandeirada | **"Com rivais"** (treino); só vira "Corrida" quando houver chegada |
| Rolê | é o contra o relógio sem se importar com o tempo | supérfluo |
| Eliminação | precisa da chegada e da ordem | depois da corrida |
| Drift | precisa de placar | depois, se o dono pedir |
| Sprint, arrancada, rally | precisam de pista aberta, reta ou terra | fora (frente 1 se quiser) |

Chamar de "Corrida" um modo que não termina frustra. Dois botões lado a lado bastam.

### Esboço das telas

Uma tela. Sem assistente de passos: com 2 pistas, 2 modos e 1 carro, passos só criam
cliques.

**Lobby** (16:9, 1280×720 sem rolagem)

```
┌──────────────────────────────────────────────────────────────────────────┐
│ AutoDash 3D · protótipo                      [Recordes]  [← AutoDash]    │
├──────────────────────────────────────────────────────────────────────────┤
│ PISTA                                                                    │
│ ┌──────────────────────────┐  ┌──────────────────────────┐               │
│ │   ╭────────╮             │  │  ╭─╮    ╭───╮            │               │
│ │   │        ╰──╮          │  │  │ ╰────╯   │            │               │
│ │   ╰───────────╯          │  │  ╰──────────╯            │               │
│ │ Autódromo de Teste  ✓    │  │ Circuito da Serra        │               │
│ │ 1,83 km · plano · dia    │  │ x,xx km · morro · tarde  │               │
│ │ ● Prata  43,98           │  │ ○ sem volta              │               │
│ │ Meta ouro 43,20 · −0,78  │  │ Meta bronze 47,00        │               │
│ └──────────────────────────┘  └──────────────────────────┘               │
│                                                                          │
│ MODO   [ Contra o relógio ✓ ]  [ Com 3 rivais ]     Fantasma [ ligado ]  │
│                                                                          │
│ CARRO  Protótipo GT                                                      │
│  Acerto  ‹ Motor atrás + aderência (padrão) ›  pneu grudento, nariz entra│
│  Pintura ● ● ● ● ● ● ● ●           Motor (som) ‹ V8 plano ›              │
│                                                                          │
│                      ┏━━━━━━━━━━━━━━━━━━━━━┓                             │
│                      ┃  CORRER      Enter  ┃   Câmbio [auto | seq.]      │
│                      ┗━━━━━━━━━━━━━━━━━━━━━┛   [Como jogar]              │
│ ←→ em CORRER troca de pista · ↑↓ linha · Enter  · controle: d-pad, A, B  │
└──────────────────────────────────────────────────────────────────────────┘
```

(Números do desenho são ilustrativos, menos as metas e o comprimento do Autódromo.)

**Pausa** (Esc, P ou Start, sobre o jogo congelado)

```
        ┌──────────── PAUSA ────────────┐
        │  Serra · contra o relógio     │
        │  Melhor 44,12 · Prata         │
        │  ▸ Continuar          Esc     │
        │    Recomeçar do grid          │
        │    Voltar ao lobby            │
        │    Fantasma  [ligado]         │
        │    Linha de corrida [desl.]   │
        │    Som       [ligado]         │
        │    Comandos (lista das teclas)│
        └───────────────────────────────┘
```

**Recordes** (um quadro; sem aba, sem gráfico)

```
 Recordes (neste navegador)                         [Fechar  Esc]
                        Autódromo        Serra
 Motor atrás + aderência  43,98 ●prata   —
 Atual                    45,10 ●bronze  48,30
 Motor atrás              —              —
 Aderência alta           44,60 ●bronze  —
 Metas   ● ouro           43,20          43,90
         ● prata          44,20          44,90
         ● bronze         46,10          47,00
```

**Desafio recebido** (fase 2; o link abre isto no lugar do lobby)

```
 ┌───────────────────────────────────────────────┐
 │  GUI te desafiou                              │
 │  Circuito da Serra · Motor atrás + aderência  │
 │  Tempo a bater: 43,73                         │
 │  ┏━━━━━━━━━━━━━━━━━━┓                         │
 │  ┃ ACEITAR    Enter ┃    [Ir para o lobby]    │
 │  ┗━━━━━━━━━━━━━━━━━━┛                         │
 └───────────────────────────────────────────────┘
 No fim da volta: "Bateu o GUI por 0,21 s" · [Devolver o desafio]
```

### Convidar amigos: duas coisas diferentes

1. **Desafio assíncrono (recomendado).** O link leva tudo no fragmento (`#d=...`), que não
   vai para o servidor: versão da física, pista, acerto, tempo, apelido e fantasma. Custo
   de infra zero, funciona com o amigo em outro horário.
   - Medido com uma volta **sintética** de 44 s (880 amostras): o JSON do fantasma tem
     ~66 KB; com posição a 10 cm, rumo a 0,01 rad, em diferenças, `deflate` e base64url,
     **~1,7 KB**. O `s` não vai: recalcula-se com `projetar`. Com volta real, estimo
     2–4 KB. `CompressionStream` é do navegador, sem dependência.
   - Não verifiquei se WhatsApp e afins cortam links desse tamanho. Plano B no mesmo
     formato: link só com o tempo (< 200 caracteres).
2. **Sala ao vivo.** Depende da frente 6. O lobby só precisa de um contrato:
   "Convidar" → `criarSala({pista, acerto, voltas})` → código e link
   `/autodash/v4?sala=CODIGO` → tela com a lista de pilotos e "Largar" para o dono. A API
   atual (`api/src/routes/autodash.ts:227`) aceita 4 pilotos, mas codifica a pista do 2D na
   seed e não conhece acerto. Não desenhar essa tela antes de a frente 6 decidir.

### Armadilhas técnicas achadas no código

- **O teclado do jogo é global** (`v4/jogo.ts:183-184`) e dá `preventDefault` em setas,
  espaço e Tab (`:205-208`), mesmo pausado. Com menu por cima, a navegação quebra. Saída:
  no lobby o jogo não existe; na pausa o jogo ignora tudo menos Esc/P (soltando as teclas).
- **O controle é lido mesmo pausado** (`v4/jogo.ts:545`): na pausa, só "pausa" pode valer.
- **Fantasma de amigo não pode entrar em `mundo.fantasma`.** Esse campo define o recorde
  (`v4/mundo.ts:70`) e é gravado quando melhora (`v4/jogo.ts:415-416`): o tempo alheio
  viraria meta, medalha e filtro dos seus recordes. Precisa de campo separado.
- **As chaves de salvamento são privadas de `jogo.ts`.** Mover para um módulo
  (`v4/salvos.ts`) usado pelo jogo e pelo lobby, sem mudar o texto de nenhuma chave.
- **Medalhas só foram calibradas para o acerto padrão** (`v4/acertos.ts:37`). No cartão,
  mostrar o melhor tempo entre os acertos, com o nome do acerto usado.
- **Mudar `FISICA` zera recordes e invalida desafios antigos.** O link com versão antiga
  precisa dizer isso, não falhar calado.
- **Com rivais, o toque não invalida a volta** (`v4/jogo.ts:421-429`), então um empurrão
  pode virar recorde. Hoje os dois modos dividem o mesmo recorde. Manter, e perguntar ao
  dono (frentes 8 e 9).
- **Recomeçar custa o semáforo inteiro** (3,3 a 4,4 s mais 40 m até a linha,
  `v4/largada.ts:10-17`). Nenhum menu compensa isso no "tentar de novo". É decisão de
  jogo, fora desta frente; vale o dono testar um semáforo curto no contra o relógio.

## O que é ruim, caro ou desnecessário

**Supérfluo para um protótipo:**
- garagem 3D com o carro girando, câmera de apresentação, pista ao fundo ("attract mode");
- animações de transição, música de menu, tela de carregamento enfeitada;
- escolha de carro: existe um só; o que muda é o acerto;
- carreira, XP, moedas, desbloqueio de pista por medalha (com 2 pistas, esconde conteúdo);
- quarta medalha, placar global (pede servidor e antitrapaça), perfil e conta;
- tradução EN, layout de celular (a V4 não tem toque: basta avisar "use teclado ou controle");
- tela separada de configurações; assistente em passos; busca e filtros de pista;
- ajudas TC/ABS/direção no lobby: continuam nas teclas T, B, K.

**Ruim ou arriscado:**
- lobby desenhado em canvas, como o 2D: refaz foco, clique e acessibilidade à mão;
- miniatura de pista como imagem feita à mão: envelhece a cada mudança de traçado. O SVG
  gerado de `montarPista` não envelhece;
- criar uma segunda cópia das escolhas em estado React: o `localStorage` já é a fonte;
- fazer a sala ao vivo agora: é o item mais caro e depende de outra frente.

**Custo escondido:** navegar com controle no menu não vem de graça com HTML. São umas
dezenas de linhas (estimativa) para d-pad e A/B movendo o foco.

## Fronteiras com as outras frentes

| Frente | Ela decide | O lobby faz |
|---|---|---|
| 1 Cenários | quais pistas, nomes, ambiente, clima | um cartão por item de `PISTAS`; grade aguenta 6 sem rolar. Se houver clima escolhível, entra como mais uma linha |
| 2 Garagem | o que se customiza e como se guarda | bloco "CARRO" com pintura e motor de hoje; se crescer, vira um botão "Garagem" que abre a tela da 2 |
| 6 Online | transporte, sala, quem manda, antitrapaça | só o botão, o link `?sala=` e a lista de pilotos; **não** implementar antes |
| 7 Veículos | quais carros | troca o rótulo "Protótipo GT" por uma lista, quando houver |
| 8 NPCs | quantos rivais, níveis, nomes, NPC de feedback | hoje liga/desliga. Se houver nível: mais um seletor na linha MODO. Fim de corrida e posição são da 8 (ou de quem fizer o modo) |
| 9 Batida | efeito do toque | só o aviso sobre recorde com rivais |
| 4 Otimização | orçamento de pacote e quadro | o lobby não pode carregar nada pesado a mais |
| 5 Visual | linguagem visual do jogo e do HUD | o lobby segue os tokens do AutoHub |

Estado em 05/12 00:42: o `COORDENACAO.md` não registra decisões de nenhuma frente.

## Recomendação (em ordem, menor passo útil primeiro)

1. **Lobby de uma tela** que grava as chaves atuais e só então cria o `JogoV4`.
2. **Pausa com menu** (continuar, recomeçar, voltar) e o jogo surdo ao resto enquanto isso.
3. **Quadro de recordes.**
4. **Navegação por controle** no lobby e na pausa.
5. **Desafio por link** (outra sessão, depois que o dono aprovar o lobby).
6. **Sala ao vivo:** só depois da frente 6.

Ficam para o dono decidir, sem travar os passos 1–4: ligar a V4 no menu do AutoDash (hoje
só por URL, de propósito, `PROTOTIPO-V4.md:25-26`); semáforo curto no contra o relógio;
recorde separado para "com rivais".

## Prompt para a sessão de implementação (pronto para colar; com critérios de "feito")

```
Projeto: AutoDash 3D (V4), em C:\Users\guiva\Downloads\Autohub, rota /autodash/v4.
Leia antes: docs/specs/autodash/estudos-v5/03-lobby.md (telas, armadilhas, linhas de
código), docs/specs/autodash/PROTOTIPO-V4.md e web-garagem/src/pages/AutoDashV4Page.tsx,
web-garagem/src/game/autodash/v4/jogo.ts. Confira com git status se outra sessão está
mexendo em v4/ antes de editar.

TAREFA: dar à V4 um lobby, um menu de pausa e um quadro de recordes.

1. v4/salvos.ts: mova para lá as chaves e leitores de localStorage de jogo.ts (pista,
   acerto, pintura, motor, rivais, câmbio, fantasma por pista×acerto, FISICA). Nenhuma
   chave muda de texto. Sem importar three.
2. Lobby em React (components/autodash/ ou junto da página), conforme o esboço do estudo:
   cartões de pista com miniatura SVG gerada de montarPista, comprimento, melhor tempo
   (entre os acertos, dizendo qual), medalha e próxima meta (metas() de medalhas.ts);
   "Contra o relógio" / "Com 3 rivais"; fantasma; acerto; pintura; motor; câmbio;
   "Como jogar"; botão CORRER com o foco inicial. Fonte da verdade: as chaves salvas.
3. O JogoV4 só é criado ao apertar CORRER e é destruído ao voltar. As teclas X, U, V, N,
   O seguem como atalhos, e o lobby reflete o que elas gravaram.
4. Pausa: o jogo avisa a página (callback) e expõe continuar/recomeçar. Só o jogo escuta
   Esc/P/Start. Pausado, ele ignora o resto do teclado e do controle, não dá
   preventDefault e solta as teclas presas. O overlay usa <dialog> ou foco preso, com os
   itens do esboço. Tire o "PAUSA" do canvas.
5. Recordes: tabela pista × acerto com tempo, medalha e as três metas.
6. Teclado: ↑↓ muda de linha, ←→ muda a opção (com o foco em CORRER, ←→ troca de
   pista), Enter aciona, Esc volta. Controle: d-pad
   (botões 12–15), A confirma, B volta. Foco sempre visível.
7. Visual: Tailwind com os tokens de web-garagem/src/index.css (segue o tema claro/escuro),
   font-display nos títulos, ícones lucide-react. Sem dependência nova. Textos em
   português.

NÃO FAÇA: sala online, desafio por link, garagem 3D, animações de apresentação, mudar
física, tempos de medalha, HUD além do item 4, o jogo 2D ou o menu do site.

FEITO quando (meça e escreva o número no PR/relatório):
- [ ] Abrindo /autodash/v4 com escolhas salvas, 1 Enter leva ao semáforo. Trocar de pista
      e correr: no máximo 3 teclas.
- [ ] Da corrida: Esc + 2 teclas recomeçam; Esc + 3 voltam ao lobby.
- [ ] Todo o fluxo (lobby → corrida → pausa → lobby → recordes) feito só com teclado e,
      em teste, só com o controle (teste automático do mapeamento; se não houver controle
      físico, diga que não foi testado na mão).
- [ ] Do Enter em CORRER ao primeiro quadro desenhado: ≤ 1 s no dev server (meça).
- [ ] 20 ciclos lobby → corrida → lobby: nenhum erro ou aviso de WebGL no console, um
      único laço de animação ativo e o tempo do ciclo 20 não passa de 1,5× o do ciclo 2.
- [ ] 1280×720 e 1920×1080: lobby inteiro sem rolagem; captura de cada tela anexada.
- [ ] Testes novos: chaves iguais às antigas; melhor tempo e medalha para as 2 pistas × 4
      acertos com dados salvos, vazios e corrompidos; pausado, o jogo não consome setas,
      espaço nem Tab.
- [ ] npm run build, npm run lint (sem aviso novo) e npm test verdes.
- [ ] Chunk da V4 cresce ≤ 8 kB (brotli) e o chunk principal do site não muda mais que
      0,2 kB. Informe antes e depois.
- [ ] PROTOTIPO-V4.md atualizado com o lobby.
Não faça commit sem o dono pedir.
```

### Fase 2, só depois de o dono aprovar o lobby

```
Desafio por link no AutoDash 3D (estudo: 03-lobby.md, "Convidar amigos").
- "Desafiar um amigo" no fim da volta válida e nos recordes: gera
  /autodash/v4#d=<base64url de deflate-raw> com versão do formato, FISICA, pista, acerto,
  tempo, apelido (pilotName do 2D, pedido só aqui, até 12 caracteres) e fantasma (x, y a
  0,1 m e psi a 0,01 rad, em diferenças). "Copiar link"; navigator.share se existir.
- Abrir o link mostra o cartão de desafio; o fantasma do amigo vai num campo separado de
  mundo.fantasma e nunca é gravado como recorde, medalha ou histórico seu.
- O link é dado não confiável: limite o tamanho antes e depois de descomprimir, confira
  pista, acerto, tipos, NaN e comprimento das listas; apelido só como texto.
FEITO quando: ida e volta com erro de posição ≤ 0,1 m (teste); volta real de 60 s gera
link ≤ 6000 caracteres (informe o tamanho; testar o envio por WhatsApp é do dono); link
truncado, enorme, adulterado ou de outra FISICA leva ao lobby com aviso, sem exceção
(teste); correr um desafio não altera nenhuma chave de recorde alheia à sua própria volta.
```

## Registro (data, hora, o que mudou neste arquivo; uma linha por entrada)

- 05/12/2026 00:45 · criado e concluído. Estudo só de leitura: nenhum código alterado. Não abri o jogo no navegador, não medi tempos de carga; o tamanho do fantasma no link foi medido com volta sintética.
