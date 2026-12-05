# Customização do carro
Status: concluído

## Propósito e veredito (vale a pena? o quê, sim; o quê, não)

**Para que serve:** o carro é a única coisa na tela o tempo todo. A customização dá posse
("é o meu carro"), motivo para voltar à garagem e identidade na pista (rivais e online).
Não deixa ninguém mais rápido sem estragar medalha, fantasma e recorde.

**Vale, em parte.** O visual por opções prontas vale: o carro já é montado em código, cada
peça é pouca geometria e nenhum arquivo. Não vale: editor de livery livre, modelos de
peças feitos à mão e loja de upgrades de desempenho.

| Item | Veredito |
|---|---|
| Cores (corpo e detalhe separados), acabamento brilhante/metálico/fosco | **sim**, barato |
| Rodas (desenho e cor), pinça, faixa no pneu | **sim**, barato |
| Aerofólio (4), kit (saia, difusor, splitter, para-lama largo) | **sim**, médio |
| Altura e cambagem visuais | **sim**, barato |
| Livery de modelos prontos (faixas, número, duas cores) | **sim**, médio: o item de maior efeito |
| Vidro (tom), luzes (farol, lanterna, neon), escapamento (ponteiras, chama) | **sim**, barato; neon só se couber no fim |
| Acerto mecânico: aderência, motor atrás/na frente | **já existe** (U). Só passa a ter tela |
| Ajuste fino em faixas curtas (freio, câmbio, asa) | **depois**, se o dono pedir |
| Peças que dão potência, aderência ou peso | **não** |
| Editor de adesivos com camadas, enviar imagem, compartilhar | **não** |
| Salvar na conta (API/banco) | **não agora**; localStorage basta |

## O que já temos (arquivo:linha)

Caminhos a partir de `web-garagem/src/game/autodash/`. As linhas da V4 são as do commit
`a2cee5a` (05/12). Outra sessão estava mexendo em `v4/pista.ts` (Serra) ao fim deste estudo.

**V4 (3D)**
- `v4/modelo.ts:16` `PINTURAS`: 8 pares fixos corpo/detalhe.
- `v4/modelo.ts:67` `montarCarro`: carroceria e cabine extrudadas de um perfil (`:35`,
  `:39`), para-lamas, faixa no capô, asa, saia, difusor, faróis, lanternas, escapamentos,
  chama, retrovisores, rodas (aro e raios numa geometria só), sombra de mancha.
- `v4/modelo.ts:153` `pintar`: troca a cor sem remontar.
- `v4/jogo.ts:40` e tecla V: a pintura é um índice em `autodash_v4_pintura`.
- `v4/render3d.ts:583` e `:621`: raio da roda `0.34` repetido fora do modelo (giro).
- `v4/render3d.ts:588` e `:635`: cor da lanterna fixa no desenho (`0x550000`/`0xff2222`).
- `v4/rivais.ts:29`: 3 rivais, cada um com índice de pintura; `v4/jogo.ts:531` usa a cor no mapa.
- `v4/acertos.ts:10` `ACERTOS` (4), `:39` padrão "Motor atrás + aderência"; `id` próprio
  separa recorde, fantasma e telemetria (`v4/jogo.ts:23`, chave com a versão da física).
- `v4/carro.ts:15` `CarroDef`: massa, a/b, `mu`, `equilibrio`, `motor`, `cda`, `cla`, `freio`,
  `freioFrente`; `v4/motor.ts:11` `MotorDef` (curva, marchas).
- `v4/medalhas.ts:18`: tempos fixos, calibrados no acerto padrão.
- `v4/som.ts` + `v4/jogo.ts:34`: motor escolhido é **só som** (N).

**2D (reaproveitar como dados e ideia, não o desenho)**
- `cosmetic/bodykit.ts`: `KITS`, `AROS`, `ALTURAS` (com cambagem), `FUMACAS`, `CHAMAS`,
  `idx` (índice seguro). Regra da Fase 7: estética não muda física.
- `data.ts:155-173`: `PAINTS` (10), `STRIPES`, `NEONS`, `WHEELS`, `WINGS`; `data.ts:175`
  `CarCustom`; `data.ts:251` `loadConfig` preenche campos novos em dados antigos.
- `render/menus/estetica.ts`: aba de estética, "vitrine" de visuais prontos (`:53`), prévia na pista.
- `cosmetic/contraste.ts`: avisa se a pintura some no asfalto (contraste WCAG).
- `net.ts` `DuelTelemetry`: o online do 2D manda só `car` e `paint`.

**Medido nesta sessão** (montei o carro em Node com os módulos da V4, sem tocar no repo):
o carro visível tem **30 malhas, 1.350 triângulos e 14 materiais**, ou seja, cerca de 30
chamadas de desenho por carro. Com 3 rivais são ~120 antes do cenário, que a rodada 6 mediu
em 75 (`PROTOTIPO-V4.md`, rodada 6), e o retrovisor desenha a cena outra vez. O orçamento do
ADR 0016 é 150. Número de malhas não é o `renderer.info` do jogo: **quem implementar mede lá**.
Triângulo sobra (orçamento de 50 mil); o aperto é chamada de desenho.

## Estudo (com fontes: link de cada referência externa)

As páginas do Three e do MDN foram abertas; Forza, WRC e Red Bull vêm só do resumo da busca.

### Pintura: brilhante, metálico, fosco
- Hoje: `MeshPhongMaterial` (`shininess` 90), luz hemisférica + ambiente + sol, sem mapa de ambiente.
- Fosco: mesmo material com `specular` preto, ou Lambert. Brilhante: o de hoje.
- Metálico: Phong com `specular` puxado para a cor e `shininess` baixo-médio já separa os
  três (estimativa; precisa de olho). Reflexo de verdade pede mapa de ambiente, que pode
  ser uma textura pequena gerada em canvas com o degradê do céu da pista.
- `MeshPhysicalMaterial` tem clearcoat feito para pintura de carro, mas é o material mais
  caro por pixel do Three e pede mapa de ambiente
  ([docs](https://threejs.org/docs/pages/MeshPhysicalMaterial.html.md)). **Não recomendo.**
- `RoomEnvironment` + `PMREMGenerator` dá ambiente sem arquivo
  ([docs](https://threejs.org/docs/pages/RoomEnvironment.html)), mas é uma sala: serve para a
  vitrine da garagem, não para a pista a céu aberto, e só funciona bem em material PBR.

### Adesivos e livery
- `DecalGeometry` projeta um adesivo numa malha; a documentação avisa que distorce ao
  dobrar quinas ([docs](https://threejs.org/docs/pages/DecalGeometry.html.md)). A carroceria
  é toda quina e chanfro, e cada adesivo vira mais uma chamada de desenho.
- Melhor aqui: **textura pintada em canvas**. A carroceria (`ExtrudeGeometry`) já vem com UV
  e dois grupos (verificado: grupo 0 = as duas laterais, grupo 1 = capô, teto, frente,
  traseira). Reescrevendo o UV por projeção (grupo 0 por x/y, grupo 1 por x/z) numa textura
  única 1024×1024, um modelo de livery é uma função `(ctx, cores, numero) => void`. Custo de
  desenho: zero chamadas a mais com um material só; ~4 MB de memória de vídeo por carro
  (5,3 MB com mipmaps; rivais podem usar 512).
- Riscos: chanfro e faces quase verticais do grupo 1 (frente e traseira) esticam na projeção
  de cima; desenhar os modelos sabendo disso. Para-lamas são outra malha e ficam na cor do
  corpo ou de detalhe.
- Editor livre é outro produto. O Forza limita camadas por painel na casa das centenas a
  milhares e os jogadores ainda estouram
  ([guia FH3](https://forums.forza.net/t/forza-horizon-3-game-guide-faq/36955/51),
  [dicas FM4](https://www.gtplanet.net/forum/threads/forza-motorsport-4-livery-editor-tips-and-tricks.275894/));
  no WRC 10 reclamaram da falta de espelhamento e valor numérico
  ([discussão](https://forums.ea.com/discussions/wrc-general-discussion-en/livery-editor---suggestion-thread/8386402/replies/8386420)).
  Estimativa para um editor mínimo usável (camadas, mover/girar/escalar, espelhar,
  desfazer, salvar): 4 a 8 sessões grandes, mais a interface de toque e controle. Modelos
  prontos: 1 sessão.

### Rodas e pneus
- Desenhos por código no mesmo `mergeGeometries` de hoje: 5 raios, 10 raios, raios duplos,
  disco/turbofan, aro fundo. Cor do aro: prata, preto, dourado, branco (as do 2D) e a cor de detalhe.
- Pinça: caixa vermelha presa ao pivô (não gira); só nos modelos de raios.
- Pneu: faixa colorida na lateral (anel). Tamanho do aro muda a razão aro/pneu (hoje 0,68),
  **sem** mudar o raio da roda: `0.34` é usado no giro e na posição das peças.

### Aerofólio e kit
- Aerofólios do 2D (`WINGS`): nenhum, ducktail, GT, alta. Cada um são 1 a 4 caixas ou um
  perfil extrudado. Conferir a câmera de trás: asa alta não pode tapar a pista.
- Kit (`KITS`): sem kit, saias, saias + difusor, widebody (para-lamas com `scale.z` maior e
  cor do corpo). Splitter dianteiro é novo, uma caixa.
- A colisão (`CONTATO` em `rivais.ts`, muro) usa raio fixo: widebody e asa não mudam nada.
- Modelos feitos à mão (Blender, glTF): fora. Exige carregador, arquivos, tempo de arte por
  peça e por carro, e desfaz a decisão "geometria por código" do ADR 0016.

### Altura e cambagem (só visual)
- Altura: descer `chassi.position.y` (0, −0,04, −0,08 m). O desenho só mexe em `rotation` do
  chassi, então não conflita; o para-lama tem folga de ~10 cm sobre a roda. O cockpit é
  filho do chassi e desce junto; conferir a câmera de dentro.
- Cambagem: `pivo.rotation.x` (0, 3°, 7°), sinal oposto de cada lado. Não toca no
  esterçamento (`rotation.y`) nem no giro.

### Vidro, luzes, escapamento
- Vidro: 4 tons no material da cabine. Transparência não: não há interior para mostrar e o
  cockpit troca a carroceria inteira.
- Farol: cor (branco, amarelo). Lanterna: forma (barra, dupla, redonda); a cor continua
  vermelha para a freada se ler, e precisa sair de `render3d.ts` para `userData`.
- Neon por baixo: um plano aditivo como a sombra. Fraco de dia; vale com pista noturna (frente 1).
- Escapamento: 1, 2 ou 4 ponteiras, saída no centro ou nos cantos; cor da chama (`CHAMAS`).
  Fumaça: a da V4 é de pneu, não de escape; a opção de cor do 2D não tem onde entrar. Cortar.

### Desempenho: o que cada ajuste faz de verdade
O `ESTUDO-CURVA-V4.md` já mediu: o raio da curva no limite só muda com aderência (`mu`);
peso por eixo, equilíbrio e asa mudam o caráter; com `mu` ≥ 1,65 o carro roda freando sem
`circuloNaAssistida`.

Medido aqui o **tempo de volta** (piloto automático a 88%, acerto padrão, sem vento,
uma mudança de cada vez; negativo = mais rápido; Serra como estava no começo de 05/12,
refazer se o traçado mudar):

| Mudança | Autódromo (43,71 s) | Serra (44,52 s) |
|---|---|---|
| torque +10% / −10% | −0,68 / +0,79 | −0,65 / +0,74 |
| massa −100 kg | −0,58 | −0,63 |
| `mu` +0,1 / −0,1 | −0,71 / +0,72 | −0,82 / +0,89 |
| asa (`cla` ±0,5 com `cda` ±0,06) | −0,15 / +0,16 | −0,34 / +0,33 |
| marchas 5% mais curtas | +0,02 | +0,08 |
| freio +10% | +0,03 | +0,03 (o piloto não usa o freio extra: **método não serve** para freio) |

Da prata ao ouro são 1,0 s (`v4/medalhas.ts`). Um único "turbo nível 1" de +10% entrega
dois terços disso. Peça de desempenho acumulável torna medalha, fantasma e placar
inúteis, ou obriga a ter classes, índice de desempenho e balanceamento, como o PP e o
BoP do Gran Turismo ([manual](https://gran-turismo.com/us/gt7/manual/tips/05); só o título
carregou nesta sessão, o resumo vem de [Red Bull](https://redbull.com/gb-en/gran-turismo-7-tuning-setup-tips-guide)).
Para um jogo de um carro e duas pistas, isso é caro e não paga.

**Equilíbrio proposto**
1. Visual nunca entra em `CarroDef`. Mesma regra da Fase 7, com um teste que prova.
2. Mecânica é **caráter, não nível**: os acertos de hoje, cada um com recorde próprio,
   todos liberados, sem moeda.
3. Se o dono quiser mexer mais: 3 controles com 3 posições (balanço de freio, câmbio
   curto/longo, asa), cada um com troca (o que ganha e o que paga). Voltas com ajuste
   fino não valem medalha, ou o `id` do carro inclui o ajuste. Isso multiplica fantasmas
   no localStorage e medições: por isso fica para depois.
4. Ressalva: hoje os acertos já têm "melhor" e "pior" (aderência alta é mais rápida) e as
   medalhas valem para o padrão. Não é problema com um jogador; num placar online, é:
   o acerto precisa ser fixo por sala ou por tabela (frente 6).

### Onde fica salvo
- Hoje a V4 usa uma chave por preferência (`autodash_v4_*`). Customização vira **um objeto
  só**: `autodash_v4_carro` = `{ v: 1, carros: { "<idCarro>": VisualCarro } }`, com índices
  ou ids curtos e leitura tolerante (campo ausente ou inválido = padrão, como `idx`).
  Migrar `autodash_v4_pintura` na primeira leitura.
- Tamanho: menos de 1 KB. O limite do localStorage é de alguns MiB por origem e o Safari
  apaga dados de site sem interação há 7 dias de uso
  ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)).
  Para visual, perder é chato e aceitável. Não grave textura nem imagem, só a receita.
- O visual **não** entra na chave de fantasma, telemetria ou recorde; o acerto entra (já é assim).
- Conta/API: só quando houver online na V4. A receita compacta (uma string de ~30
  caracteres) é o que viaja; a API atual descarta campo que não conhece (ADR 0016), então
  pede mudança e deploy.
- Não misturar com `autodash.config.v1` do 2D: índices e peças são outros.

## O que é ruim, caro ou desnecessário

- **Editor de livery livre:** o item mais caro da lista, para um público de poucos jogadores.
- **Upload de imagem:** armazenamento, e no online vira moderação de conteúdo. Não.
- **Peças modeladas à mão / glTF:** custo de arte recorrente por peça **e por carro** (frente 7).
- **Upgrades com progressão/moeda:** quebra medalhas e fantasmas; pede economia e balanceamento.
- **Clearcoat/PBR:** custo por pixel para um ganho pequeno neste estilo de geometria.
- **Ruim hoje:** ~30 chamadas de desenho por carro. Acrescentar peças como malhas soltas
  piora; juntar por material é pré-requisito, não acabamento.
- **Teclas:** a V4 já usa quase o alfabeto. Customização com tecla por opção (como no 2D)
  não escala: precisa de tela.
- **Risco:** muitas opções, pouco visíveis. A câmera preferida do dono é a do capô
  (`v4/jogo.ts`, comentário de `CHAVE_CAMERA`), onde quase nada do carro aparece. O ganho
  está na garagem, na largada, no Tab, na câmera de trás e nos rivais. É o motivo para não
  gastar demais aqui.
- **Defeito visto de passagem (não é desta frente):** em `v4/modelo.ts:193` (commit `a2cee5a`),
  o comentário no meio da linha engole `coluna.add(volante); g.add(coluna)`: o
  volante do cockpit nunca entra na cena (confirmado montando o cockpit em Node).

## Fronteiras com as outras frentes

- **7 (veículos):** ela decide quais carros e a forma de cada um. Esta frente pede que cada
  carro seja **dados**: perfil do corpo e da cabine, posições (a/b, largura), raio de roda e
  pontos de encaixe (asa, retrovisor, faróis, ponteiras), e que as opções funcionem em todos
  sem arte extra. A livery projetada serve para qualquer perfil extrudado. Visual salvo por
  id de carro. Desempenho entre carros é dela; acerto dentro do carro é daqui e de `acertos.ts`.
- **9 (batida):** dano visual é dela. Pede-se: as peças ficam em grupos nomeados em
  `userData` (asa, splitter, difusor, retrovisores) para poderem soltar ou entortar; juntar
  malhas por material não pode fundir as peças soltáveis. Peça visual não muda massa nem raio
  de colisão. Se a 9 quiser deformar a carroceria, a textura de livery acompanha os vértices.
- **3 (lobby):** ela decide onde fica a garagem e o fluxo. Daqui sai a lista de categorias,
  a função `montarCarro(def, visual)` para a prévia girando e a regra "trocar na hora, sem
  confirmar". Acerto pode aparecer no lobby, perto da pista, e não dentro da garagem visual.
- **4 (otimização):** ela dá o orçamento. Proposta a confirmar: carro do jogador até **15
  chamadas e 5 mil triângulos**; rival até **8 chamadas**; 1 textura de 1024 (jogador) e 512
  (rivais); nenhum material PBR.
- **5 (sombras/visual):** mapa de ambiente, tom e material da pintura têm de combinar com o
  que ela decidir sobre luz. Neon depende disso.
- **1 (cenários):** neon e farol só pesam se houver noite.
- **6 (online) e 8 (NPCs):** a receita do visual é o que se transmite; rivais podem usar
  receitas prontas (as da "vitrine"), o que dá identidade a cada um sem custo.
- `COORDENACAO.md` (1º passe) registra 2×9 e 2×7 como sobreposições; as divisões acima são a proposta desta frente.

## Recomendação (em ordem, menor passo útil primeiro)

Tamanhos são estimativa, em sessões de implementação.

1. **Receita + fusão de malhas (1).** `VisualCarro` salvo, `montarCarro(def, visual)`,
   malhas estáticas juntadas por material. Sem opção nova ainda; ganho de desempenho e base.
2. **Cores e acabamento, rodas, aerofólio (1).** O que mais se vê pela câmera de trás.
3. **Tela de garagem simples (1, junto com a frente 3).** Categorias, prévia girando,
   setas e mouse/controle, 4 visuais prontos. Sem ela as opções ficam escondidas.
4. **Livery de modelos prontos (1).** 6 modelos + número, 2 cores livres de uma paleta.
5. **Altura, cambagem, kit, vidro, luzes, ponteiras e chama (1).**
6. **Rivais com receitas próprias (pequeno).**
7. **Só se o dono pedir:** ajuste fino mecânico com troca (1); reflexo por mapa de ambiente.

Se for para parar cedo, parar depois do 3. Os passos 1 a 3 já entregam "meu carro".

## Prompt para a sessão de implementação (pronto para colar; com critérios de "feito")

```
Implemente a customização visual do carro no AutoDash V4 (repo Autohub,
web-garagem/src/game/autodash/v4). Leia antes: docs/specs/autodash/estudos-v5/02-customizacao.md,
v4/modelo.ts, v4/render3d.ts, v4/jogo.ts, cosmetic/bodykit.ts, e o que as frentes 3, 4, 7 e 9
decidiram em estudos-v5/ (se a 7 mudou como o carro é descrito, siga a dela).
Confira git status: se v4/ tiver mudanças não commitadas de outra sessão, pare e pergunte ao dono.
Regras: sem dependência nova, sem arquivos de modelo ou imagem, nada de visual entra na
física, na colisão ou nas chaves de recorde/fantasma. Commit só quando o dono pedir.

Entregue em três etapas, parando para o dono olhar ao fim de cada uma:

Etapa A: base.
- v4/visual.ts (sem Three): tipo VisualCarro, tabelas de opções, ler/salvar em
  localStorage "autodash_v4_carro" ({ v: 1, carros: { [idCarro]: VisualCarro } }), leitura
  tolerante e migração de "autodash_v4_pintura". O idCarro é o do carro, não o do acerto.
- montarCarro(def, visual); malhas estáticas juntadas por material; asa, splitter, difusor
  e retrovisores continuam grupos separados, nomeados em userData. Cores da lanterna e raio
  da roda saem de render3d.ts para userData/constante. O cockpit continua escondendo a
  carroceria.

Etapa B: opções e tela.
- Cor do corpo e do detalhe (paleta de 12), acabamento (brilhante, metálico, fosco),
  4 aros + 4 cores de aro, 4 aerofólios.
- Tela de garagem (onde a frente 3 mandar; sem decisão dela, uma sobreposição aberta por
  uma tecla livre com o jogo pausado): prévia girando, teclado, mouse e controle,
  4 visuais prontos, aviso de contraste com o asfalto (reuse cosmetic/contraste.ts). V
  continua trocando a cor.

Etapa C: livery e detalhes.
- UV da carroceria reescrito por projeção e textura em canvas; 6 modelos (lisa, faixa
  central, dupla, lateral, duas cores, corrida com número 1–99).
- Altura (3), cambagem (3), kit (4), vidro (4 tons), farol (2), lanterna (3 formas),
  ponteiras (3), chama (4 cores). Rivais com receitas fixas e diferentes.

Feito quando (anote cada número no relatório):
1. renderer.info com o carro do jogador sozinho: ≤ 15 chamadas e ≤ 5.000 triângulos em
   qualquer combinação; cada rival ≤ 8 chamadas.
2. Quadro completo (3 rivais, retrovisor, Serra): chamadas e ms medianos medidos antes e
   depois na mesma máquina; ms não piora mais que 0,5 e as chamadas não sobem.
3. Teste: para todo visual, CarroDef é o mesmo objeto/valores e as chaves de fantasma e
   telemetria não mudam; os testes de v4/__tests__ passam sem alterar tempos.
4. Teste: dado salvo ausente, corrompido, com índice fora da faixa ou do formato antigo
   carrega sem erro com o padrão (pintura antiga preservada).
5. Trocar qualquer opção aparece em menos de 100 ms e não acumula: após 200 trocas,
   renderer.info.memory (geometries, textures) é igual ao do começo.
6. Capturas de tela dos 6 modelos de livery em 3 ângulos (frente, lado, trás), sem faixa
   cortada ou esticada à vista; câmeras de trás, capô e dentro sem peça tapando a pista,
   com a asa alta e a suspensão mais baixa.
7. Recarregar a página mantém o visual. Chunk da V4 cresce no máximo 10 KB em brotli.
8. npm run test, npm run build e npm run lint passam.
Diga o que o dono precisa julgar jogando (se o metálico parece metálico, se as opções
valem), porque isso os números não provam.
```

## Registro (data, hora, o que mudou neste arquivo; uma linha por entrada)

- 05/12/2026 00:43 · versão completa: levantamento do código, medições (carro e tempo de volta), fontes, recomendação e prompt.
