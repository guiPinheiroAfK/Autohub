# AutoDash v3: "cidade viva e modos novos" (prompt mestre)

Prompt do ciclo que começa em 01/12. Para rodar numa sessão nova, cole:

> Leia `CLAUDE.md`, `docs/specs/autodash/GUIA-V2.md` e `docs/specs/autodash/PROMPT-V3.md`.
> Siga o PROMPT-V3 a partir da primeira fase não concluída. Não pergunte: decida,
> verifique, commite e atualize o status no mesmo commit. Pare no fim de cada
> bloco para eu testar.

---

## 1. Missão

Subir o nível do AutoDash em quatro frentes, nesta ordem:

1. **Desempenho:** abrir folga no frame, porque tudo o que vem depois desenha mais.
2. **Mundo vivo:** pessoas, NPCs e bichos com comportamento, não enfeite parado.
3. **Cenário:** cada região com marcos, luz e história próprios.
4. **Modos de corrida:** arrancada, contrarrelógio, eliminação, sprint, drift e rally.

O jogo já é bom e a jogabilidade base foi aprovada. Este ciclo **soma**, não conserta
o que funciona. A meta do dono é chegar a 10/10.

## 2. Ponto de partida (verificado em 01/12)

- Código em `web-garagem/src/game/autodash/`. Canvas 2D pseudo-3D, 960×540, sem
  biblioteca (ADR 0007). `engine.ts` guarda estado; a lógica mora nos módulos.
- Linha de base: `npm run build` ok, `npm test` com 329 testes passando (1 pulado),
  lint só com avisos antigos fora do jogo.
- Pronto: regiões por distância (cidade Tokyo, rodovia, serra, costa), viagem da
  serra com touge, posto, viaduto, túnel, ponte, eventos, polícia por estrelas,
  relógio e clima, bodykit, corrida em 3 circuitos com bots e sala online, duelo.
- Falta: modos de corrida novos (só existem como ideia), beira da pista na corrida
  (está vazia por desempenho), gente além de silhuetas na calçada, praia.

### Números de desempenho (PC do dono, AMD integrada, navegador do app)

| Cena | JS do render (mediana) | Frame com rasterização (mediana / p95) | `fill` por frame |
|---|---|---|---|
| Shibuya | 3,6 ms | 14,9 / 18,2 ms | 2866 |
| Shinjuku com chuva | 2,7 ms | 15,7 / 19,1 ms | 2090 |
| Serra, meio | 2,8 ms | 11,6 / 14,2 ms | 3191 |
| Subúrbio com neblina | 1,2 ms | 11,2 / 13,6 ms | 966 |
| Costa, orla | 1,6 ms | 9,9 / 11,1 ms | 1420 |
| Corrida com bots | 1,3 ms | 9,8 / 11,4 ms | 1433 |

Medido isoladamente (média por quadro de teste):

- 4 gradientes de tela cheia: **13,2 ms**. As mesmas 4 áreas com `drawImage` de uma
  faixa pronta: **0,6 ms**.
- 3000 polígonos com `fill` separado: 2,8 ms. Agrupados em 10 caminhos: 3,2 ms.
  **Agrupar polígonos não vale a pena; não fazer.**
- 1700 `fillRect`: 0,6 ms.

Conclusão: o gargalo é **preenchimento com gradiente criado por quadro**, não a
quantidade de formas. Metas: 144 fps no PC (≤ 6,9 ms) e 60 fps no celular
(D23). Medir antes e depois; nunca "otimizar" por intuição.

## 3. Regras que valem em todas as fases

1. Português em comentários, docs e commits (`tipo: descrição`). Um commit é uma
   mudança verificável. Branch próprio; push, PR e merge só quando o dono pedir.
2. Antes de cada commit, em `web-garagem/`: `npm run build`, `npm run lint`, `npm test`.
3. **Golden master:** mudança não intencional não passa. Mudança intencional atualiza
   o snapshot em commit próprio, com justificativa e linha no Log do GUIA.
4. Sem biblioteca nova, sem imagem externa (ADR 0007). Custo zero (ADR 0004).
   Migration aplicada não é editada.
5. Nada de lógica nova em `engine.ts`: só campos e tipos.
6. **Render determinístico:** nada de `Math.random` no desenho. Variação vem de
   `hash01(índice)`; sorteio de jogo vem de `eng.rngEv` ou da seed.
7. **Desempenho:** nenhum `createLinearGradient`/`createRadialGradient` por quadro em
   área grande; usar `render/gradientes.ts`. Sem `shadowBlur` na corrida. Tudo que
   se repete tem teto e LOD (longe vira bloco, muito longe some).
8. **Gente nunca é atropelada.** Pessoa fica atrás de mureta, grade ou calçada; se o
   carro chega, ela recua. Sem sangue, sem ragdoll.
9. Marcas, personagens e músicas são nossos ou genéricos. Nada de marca real nem
   personagem de anime.
10. Regra de design já paga caro (perseguição): nada de elástico/rubber-band em rival.
11. Toque e celular: todo comando novo tem botão de toque ou é dispensável.
12. Cada fase termina com um roteiro "Como testar" curto no GUIA.

## 4. Fases

Bloco A = fases 9–10, bloco B = 11–12, bloco C = 13–15, bloco D = 16–19.

### Fase 9: desempenho
- [x] `render/gradientes.ts`: degradê vertical e halo radial pré-desenhados em
      sprite, refeitos só quando as cores mudam.
- [x] Trocar os gradientes grandes por quadro: céu, chão, brilho e molhado do
      asfalto, névoa do horizonte, véu de neblina, farol e clarão.
- [ ] Trocar os gradientes por sprite repetido: nuvens, verniz dos carros, neon,
      giroflex, powerups.
- [x] Ferramenta de medida repetível (`medir.ts`, no dev: `(await import(
      "/src/game/autodash/medir.ts")).medir()`): roda N quadros por cena e devolve
      mediana e p95.
- [ ] Segundo passo só se a medida pedir: reaproveitar os `Map`/vetores do
      `renderRoad`, busca de trecho em O(1), qualidade "leve" automática quando o
      quadro passa de 16 ms por 2 s (menos enfeite, `DRAW_DIST` menor).
- **Aceite:** Shibuya com mediana pelo menos 35% menor no mesmo PC, sem diferença
  visível lado a lado.

### Fase 10: gente
- [x] `render/pessoas.ts`: atlas de sprites pré-desenhados (6+ corpos × poses:
      andar 4 quadros, parado, acenar, filmar, torcer, sentar), com variação de roupa,
      altura, guarda-chuva na chuva. Desenhar pessoa vira um `drawImage`.
- [ ] `world/pessoas.ts`: onde cada grupo aparece, por trecho (dados): calçada,
      ponto de ônibus, fila da konbini, frentista, obra, blitz, mirante, barraca.
- [ ] Reações (só desenho, determinísticas): virar e filmar carro rápido, pular para
      trás no near-miss pela beira, torcer no drift, abrir guarda-chuva na chuva,
      menos gente de madrugada.
- [ ] Faixa de pedestre de Shibuya: gente atravessando **antes** de o trecho entrar
      no alcance, nunca na frente do jogador.
- [x] Público na corrida: arquibancada e grade na largada e nas curvas nomeadas,
      bandeiras, fotógrafos nos atalhos, quadriculada na chegada.
- **Aceite:** dá para ver gente reagindo em pelo menos 3 trechos e no grid; custo
  total de pessoas ≤ 0,6 ms na cena mais cheia.

### Fase 11: NPCs e vida
- [ ] Tipos de veículo com comportamento: táxi (freia para pegar passageiro, com
      seta), ônibus (para no ponto), kei lento, van larga, moto que costura,
      carro de crew que provoca (farol, arrancada), caminhonete de pescador na costa.
      Dados em tabela; um `Driver` por comportamento (ADR 0008).
- [ ] Peso de cada tipo por região (tabela de CENARIOS §1.5).
- [ ] Motorista visível de perto, braço para fora, bagageiro, prancha.
- [ ] Vida ambiente: pássaros, gaivotas, gato no muro, avião, trem no elevado ao
      fundo, barco na costa.
- **Aceite:** o jogador reconhece o tipo pelo comportamento; trânsito continua justo
  (nunca fecha as 4 faixas) e os testes de trânsito passam.

### Fase 12: cenário nível 2
- [ ] Cidade: **Shuto** (elevado de sódio), **Wangan** (baía, ponte iluminada, torre
      ao fundo) e **Daikoku PA** (pátio de encontro com carros expostos).
- [ ] Luz no chão: poças de luz sob postes, reflexo de neon na chuva, janelas e
      placas que acendem no entardecer.
- [x] Cada região com um marco no horizonte (torre, farol, pico, cata-ventos; falta o segundo marco).
- [ ] Beira de pista na corrida, com os mesmos trechos, dentro do orçamento.
- [ ] Costa em segmentos (pedágio, vale do rio, orla) e **Praia** (arco, quiosques,
      marina, vila, mirante do pôr do sol), conforme `CENARIOS.md` §2 e §3.
- **Aceite:** em 30 s de pista dá para dizer onde se está sem ler nada.

### Fase 13: base dos modos
- [ ] `modes/registro.ts`: cada modo é um objeto com `id`, nome, descrição, opções do
      lobby, `preparar`, `passo`, `hud`, `resultado` e chave de recorde. Menu,
      lobby e resultado leem o registro; nada de `if (modo === ...)` espalhado.
- [x] Lobby da corrida com seletor de modo ([M]/setas) e cartão explicando em 2 linhas.
- [ ] Recordes locais por modo, pista e carro (`localStorage`).
- **Aceite:** a corrida por voltas passa a ser um modo do registro com comportamento
  idêntico (golden inalterado, salvo o seletor).

### Fase 14: arrancada (drag)
- [x] Reta plana, 201 m ou 402 m, 1 rival, câmbio manual, sem direção.
- [x] Largada com semáforo: queimar desclassifica; tempo de reação medido.
- [x] Cada troca recebe nota (cedo, perfeita, tarde) pela faixa de força do motor;
      nitro de uso único.
- [x] Placar: reação, 0–100, tempo, velocidade final, vantagem. Recorde por carro.
- [x] Rival honesto: tempo calculado pela mesma física, com erro sorteado por nível.
- **Aceite:** trocar bem ganha do rival médio; trocar mal perde. Teste cobre os dois.

### Fase 15: contrarrelógio com fantasma
- [x] Circuito fixo, sem trânsito, 3 voltas lançadas; parciais por trecho nomeado.
- [x] Fantasma = amostras (z, x) a 10 Hz da melhor volta, salvo por pista e carro.
- [x] Delta ao vivo (verde/vermelho) e medalhas por pista (tempos em dados).
- **Aceite:** o fantasma reproduz a volta salva; teste de gravação e leitura.

### Fase 16: eliminação e sprint
- [x] Eliminação: 4 pilotos, a cada volta sai o último; sem teleporte.
- [x] Sprint A→B com trânsito: chegada única, atalhos contam, placar de distância.

### Fase 17: drift
- [x] Circuito de curvas, pontos por ângulo × velocidade, combo por cadeia, parede ou
      grama zera a cadeia (não a corrida), zonas de bônus marcadas na pista.
      (Serpente Neon, `modes/drift.ts`; no GUIA é a Fase 18.)

### Fase 18: rally
- [x] Trechos de terra com aderência variável, navegador cantando a curva
      ("direita 4"), parciais, penalidade de tempo, sem reset.
      (Estrada do Vale, `modes/rally.ts`; no GUIA é a Fase 19.)

### Fase 19: hub e rolê
- [ ] Daikoku / Mirante como lugar de menu: carros expostos (builds dos usuários só
      quando houver API para isso), escolha de modo andando pelo pátio.
- [x] Modo cruzeiro sem pontuação, com câmera livre para foto.
      (Rolê, `modes/role.ts`: [V] abre o modo foto, [ENTER] salva PNG; câmera só lateral e
      até 350 de altura, sem inclinação.) O pátio andável com carros expostos segue pendente.

## 5. Como trabalhar

1. Ler o ADR/spec da área antes de mudar algo estrutural; decisão estrutural nova
   vira ADR.
2. Medir ou escrever o teste primeiro; depois mudar.
3. Verificar no navegador por conta própria (`preview_start "web"`). Se a aba ficar
   oculta, avançar `update`/`render` à mão (GUIA, nota de verificação).
4. Se algo não puder ser verificado, dizer exatamente o quê.
5. Quando o dono estiver testando, não mexer no código.

## 6. Decisões em aberto (não decidir sozinho o que é difícil de desfazer)

Moeda do jogo; o que a reputação libera; builds reais do Autohub dentro do jogo;
modos novos no multiplayer online (hoje só a corrida por voltas e o duelo).
Enquanto isso: modos novos são **locais** (bots e recordes no aparelho).
