# AutoDash: o que vem depois

Lista viva de coisas futuras. O [PROMPT-V3](PROMPT-V3.md) diz **como** executar as
fases; aqui fica **o que** ainda queremos, em ordem. Item feito sai daqui e entra
no [GUIA-V2](GUIA-V2.md).

Marcas: 🎮 precisa de você jogando · 🤔 precisa de uma decisão sua · tamanho P, M, G.

## 1. Confirmar jogando (antes de empilhar mais coisa)

| Item | O que responder |
|---|---|
| 🎮 Arrancada | Larga e troca? A janela azul está justa? Os três rivais têm diferença? |
| 🎮 Corrida | MÉDIO está bom de padrão? DIFÍCIL é vencível? |
| 🎮 Espectador | A câmera segue o rival sem tranco? |
| 🎮 Pessoas | Dá para ver o pulo e o "!"? Falta ou sobra gente? |
| 🎮 Desempenho | Alguma cena engasga no PC ou no celular? |
| 🎮 Salas | Duas abas: criar e entrar em sala de VOLTAS, ELIMINAÇÃO e SPRINT; o verde sai junto? |
| 🎮 Trânsito | Táxi e ônibus parando atrapalham na medida? Dá para reconhecer cada tipo? |
| 🎮 Modos novos | TEMPO: medalhas justas? ELIMINAÇÃO: dá para entender? SPRINT: tamanho certo? |

## 2. Perto (próximos blocos)

### Corrida e modos
- **Parciais e recordes** (P): parciais por trecho no TEMPO, recordes de eliminação e sprint, atalhos no sprint.
- **Drift em dupla (tandem)** (M): dois carros, pontos por proximidade e sincronia (o drift por pontos já existe).
- **Rally, segunda etapa** (M): mais etapas e campeonato de rally; voz do navegador; chuva virando lama.
- **Rivais com personalidade** (M): nome, carro e estilo (fecha a porta, erra na
  freada, arrisca atalho); frases curtas na largada e na chegada. 
- **Campeonato** (M): 3 etapas seguidas com pontos (cidade → serra → praia).
- **Recompensa de corrida** (P) 🤔: pódio com reputação; o que ela libera?
- **Retrovisor na corrida** (P): hoje desenha blocos; mostrar o carro do rival.
- **Toque no celular** (P): aviso de que ▲ solta a embreagem na arrancada.

### Mundo vivo
- **Resto da Fase 11** (M): moto que costura, caminhonete de pescador, crew que provoca, motorista visível.
- **Faixa de pedestre de Shibuya** (M) com gente atravessando antes de você chegar.
- **Reações com som** (P): torcida na largada, buzina, assobio.
- **Vida ambiente** (M): pássaros, gaivotas, gato no muro, avião, trem no elevado.
- **Motorista visível e carga** (M): braço para fora, bagageiro, prancha.

### Cenário
- **Shuto, Wangan e Daikoku** (G): os três distritos que faltam na cidade.
- **Praia** (G): arco de chegada, quiosques, marina, vila, mirante do pôr do sol.
- **Costa em segmentos** (M): pedágio, vale do rio, orla.
- **Segundos marcos por região** (M): ponte iluminada, estátua, cais.
- **Luz no chão** (M): poças sob postes, reflexo de neon na chuva.

## 3. Mais longe

- **Hub / rolê** (G): pátio onde se escolhe o modo andando; carros expostos. (O cruzeiro com modo foto já existe: ROLÊ. Falta o pátio e a câmera com inclinação/órbita.)
- **Builds reais do Autohub no jogo** (G) 🤔: o carro da sua garagem aparece e corre.
- **Tempo e arrancada online** (G): hoje locais; arrancada pede reação sincronizada.
- **Modo foto / cruzeiro** (M).
- **Evento "Shibuya destruída"** (G): ideia sua; personagens e visual nossos.
- **Câmbio CVT, híbrido e embreagem** (M): pendência da Fase 2.
- **Ramal com bifurcação de verdade** (G): pendência do ADR 0014.

## 4. Som (sessão própria, com você ouvindo)

- 🎮 Sirene com direção, abastecimento, V6 biturbo (ainda no VQ35 aproximado),
  W16 e rotativo gravados, volume dos bancos do simulador, turbo no boost máximo.

## 5. Técnica e dívida

- **Desempenho** (P): verniz dos carros, giroflex e powerups ainda criam gradiente
  por quadro; reaproveitar os `Map` do `renderRoad`; qualidade "leve" automática.
- **Registro de modos** (P): `passo`, `hud` e `resultado` no registro (já há mais
  de um modo próprio).
- **Eventos da polícia** ainda usam `Math.random` (replays não determinísticos).
- **Aviso de lint** em `__tests__/touge.test.ts`.
- **PR para a master** 🤔: o branch do ciclo v3 só existe nesta máquina.
- **Deploy da API** 🤔: a sala de eliminação usa o campo novo `lt` na telemetria (só código, sem migration).

## 6. Decisões em aberto 🤔

1. Moeda do jogo ou só reputação?
2. O que a reputação libera?
3. Gente pode ser atingida? Hoje **não** (regra do ciclo). Se quiser consequência,
   a proposta é: susto, buzina e perda de pontos, sem acertar ninguém.
4. Corrida com trânsito ou pista limpa como opção do lobby?
