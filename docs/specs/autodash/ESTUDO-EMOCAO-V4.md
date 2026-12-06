# Estudo: o que falta para a V4 ter emoção

Escrito em 04/12/2026, depois de cinco rodadas de playtest e de uma rodada sem playtest
(o dono saiu e pediu para seguir sozinho). Base: os vídeos, as falas do dono, os números
medidos em `PROTOTIPO-V4.md` e o código em `web-garagem/src/game/autodash/v4/`. Não é
pesquisa de mercado: é uma leitura do que o protótipo tem e do que ainda não tem.

## O que o dono disse, rodada a rodada

| Rodada | Fala (resumo) | O que era de fato |
|---|---|---|
| 1 | medíocre, não vira, roda fácil, freio de mão desbalanceado, parece carro elétrico | modelo de pneu passando do pico, sem marchas |
| 2 | as curvas não obedecem, não parece respeitar a inércia | roda virava além do pico; carroceria sem inclinação |
| 3–4 | (vídeo) entra nas curvas lentas com o dobro da velocidade | não havia como sentir a velocidade nem referência de freada |
| 5 | melhorou bastante, mas o volante parece que não vira; a emoção não existe; não ouvi o som | teto de aderência de carro de rua; som que nunca nascia |

A queixa mudou de natureza ao longo das rodadas. As primeiras eram de **controle** (o
carro não faz o que eu peço). A da rodada 5 já é de **sensação e recompensa** (faz, mas
não empolga). Isso é progresso: só dá para trabalhar emoção depois que o controle
deixou de atrapalhar.

## Três camadas da emoção num jogo de pilotagem

1. **Controle confiável.** O carro responde já, e o limite é previsível: dá para chegar
   perto dele sem medo de um comportamento estranho. Sem isso, qualquer emoção vira
   frustração.
2. **Sentidos.** Sem volante com força de retorno, tudo o que o jogador sabe do carro
   vem da tela e do som: a velocidade passando, o pneu cantando no limite, o motor
   subindo de giro, a câmera reagindo à freada e à curva, o tranco de uma batida.
3. **Recompensa em ritmo curto.** Um objetivo que dá notícia a cada poucos segundos
   (setor, fantasma, recorde, rival ao lado), com risco: andar no limite vale tempo e
   errar custa.

## Onde a V4 está em cada camada

**Controle** (rodadas 1 a 5): direção assistida que nunca passa do pico do pneu, rampas
no teclado, câmbio automático que não reduz no meio da curva, ABS que guarda aderência
para virar, freio de mão que solta a traseira sem travar, asa que dá aderência em alta.
Os critérios da etapa 3 têm teste (`criterios.test.ts`, `sensacao.test.ts`). Falta saber
se o "volante parece que não vira" sumiu com a asa: só jogando.

**Sentidos** (rodadas 5 e 6): motor gravado de verdade (o mesmo do AutoDash antigo, com
seis motores), pneu, vento, zebra, grama, batida; tremor de câmera, campo de visão que
abre, fumaça, linhas de velocidade, carroceria que inclina, carro com forma, cenário com
profundidade. Falta o dono ouvir e ver.

**Recompensa** (rodada 6): fantasma, delta ao vivo, setores coloridos, letreiro de fim
de volta, telemetria. **É a camada mais fraca.** A V4 é uma volta lançada sozinho numa
pista vazia: não tem meta além de "bater o próprio tempo", não tem rival, não tem
largada, não tem progresso de uma sessão para a outra.

## O que eu faria a seguir, em ordem

Cada item diz o custo (de esforço, porque infra é sempre zero) e como saber se valeu.

1. **Medalhas com tempo-alvo (barato).** Bronze, prata e ouro por pista, com os tempos
   tirados dos pilotos automáticos (a linha a 88% fecha em ~50,3 s; a 92% sem vento, em
   ~49,6 s). O HUD mostra a próxima meta e quanto falta. Dá ao jogador um porquê para a
   próxima volta já na primeira sessão, antes de existir um fantasma bom. *Saber se
   valeu:* o dono joga mais voltas por sessão.

2. **Controle analógico (barato, alto impacto).** A Gamepad API do navegador não custa
   nada e dá volante e pedal proporcionais. No teclado, todo comando é 0 ou 1 e a rampa
   adivinha a dose; com um controle, o "volante que não vira" deixa de ser adivinhação.
   *Saber se valeu:* comparar o painel de teclas (I) no vídeo, com teclado e controle.

3. **Rivais na pista (médio).** Os pilotos automáticos dos testes já completam voltas na
   linha em velocidades diferentes. Três ou quatro carros com fatores de 85% a 95% dão
   alguém para passar e alguém que passa, e a emoção de disputar a mesma curva. Precisa
   de colisão carro a carro simples e de largada. *Saber se valeu:* o dono comenta das
   disputas, não só do carro.

4. **Largada com semáforo (barato). Feito.** Cinco luzes, apagou e vai. Começa a volta com
   tensão, e o lançamento (patinar ou não) já é um pequeno desafio. O jogo antigo tem os
   sons de semáforo no AudioBus.

5. **Mais pistas (médio). Feito: Circuito da Serra, tecla X.** Uma pista só cansa. O gerador de pista (`pista.ts`, peças
   de reta e arco) monta outras com pouco código; o difícil é o desenho delas ser bom.

6. **Clima e hora do dia (médio).** Chuva tira aderência e muda a linha; pôr do sol muda
   o clima da tela. O AudioBus já tem chuva.

O que eu **não** faria agora: dano, tuning de carro, modo carreira. Tudo isso pesa e só
faz sentido depois que uma volta sozinho na pista já for divertida.

## O que observar no próximo playtest

- O som aparece logo na primeira tecla? O motor parece de verdade? (N troca o motor.)
- Ainda parece que "o volante não vira"? Olhar no painel de teclas (I) quanto a roda
  vira com o volante no fundo, em curva rápida.
- As linhas de velocidade e o tremor ajudam ou incomodam?
- Os setores coloridos dão vontade de fazer mais uma volta?
- O vento se sente? A seta "CONTRA / A FAVOR" faz diferença na freada?
- Depois de cada volta, o console (F12) tem uma linha `[V4] volta ...` com o tempo e os
  erros: copiar essas linhas no fim da sessão diz mais que a memória.
