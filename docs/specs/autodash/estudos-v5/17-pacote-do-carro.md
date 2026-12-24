# Pacote do carro: câmbio, híbrido, pneu quente, combustível, ajustes e detalhes

Combinado com o dono em 24/12. Eu sugeri seis coisas para mexer no carro e ele respondeu: "da
para fazer tudo hein, sabe o que também é legal? algo tipo aquele motor elétrico da F1 que ajuda
em alta, o problema é que tipo, carros como o kitsune batem o limitador rápido, mas o giro nao
esta no alto na vida real".

## Como fica feito

Segue o combinado do pacote 3:

- Uma frente de cada vez, na ordem abaixo, cada uma com o seu commit e os seus testes.
- Tudo na branch `feat/autodash-v4-pacote-do-carro`, num PR só.
- Antes de cada commit: `npx tsc -b`. No fim: lint, build e o vitest completo.
- O que não der para conferir daqui (sensação, som, celular) fica em "Falta o dono ver" no
  ABERTO.md.
- O merge só com o ok do dono.

**A calibração:**

- O câmbio (frente 1) mexe na física de todo carro, a pedido do dono. Por isso a máxima de cada
  carro fica a mesma de antes, e a aceleração quase não muda.
- O resto entra por fora da física calibrada:
  - o híbrido e os ajustes são peças da Mecânica: o carro ganha o sufixo `-prep` e fica sem
    medalha, como as peças de hoje;
  - o combustível é uma regra opcional da corrida, como o dano;
  - o pneu quente só muda a aderência fora da janela boa, e na janela vale 1.

## Ordem

1. **Câmbio realista** (`motor.ts` `longa`, `carros.ts` `SEXTA_LONGA`):
   - **O problema:** medido numa reta, todo carro da Rua chegava à máxima no corte da 6ª e
     passava o resto da reta no limitador (o KITSUNE, 13 s numa reta de 70 s; o FAÍSCA, 37 s).
     Só pelo arrasto, eles iriam a 290–330 km/h.
   - **Rua:** a 6ª passa a ser 16% mais longa, e um limitador de velocidade eletrônico segura
     a máxima de antes (como os carros de rua limitados a 250). Na máxima o motor fica a ~86%
     do corte (o KITSUNE a 6400 em vez de 7400).
   - **GT e protótipo:** já chegavam à máxima pelo arrasto, no fim do giro, então ficam como
     estavam. Com a 6ª 5% mais longa, o freio-motor caía e o CARCARÁ a 100% rodava no fim da
     reta do Planalto.
   - A picape da arrancada fica como está.
   - A tabela de ritmo da Rua é refeita pelo piloto. As medalhas saem dela.
   - **O mergulho dos rivais fica no que o pneu aguenta** (`disputa.ts` `mergulhoQueCabe`):
     - atacando, o rival freia mais tarde, com um alvo 10% mais rápido;
     - a 100% do ritmo, isso pedia 103% da aderência na freada de 260 km/h do Planalto, e ele
       rodava. Agora o mergulho vai até 97% da aderência;
     - nas 8 sementes do Planalto, nenhum rival preso, resgatado ou no muro. Antes, a semente 3
       já batia.
2. **Híbrido** (o "motor elétrico da F1"):
   - É um grupo novo da Mecânica, com três peças: Original, Híbrido de rua e Híbrido de
     corrida.
   - A bateria carrega na freada e um pouco tirando o pé. Segurando a tecla do híbrido, o
     motor elétrico soma potência constante: força = potência ÷ velocidade. Por isso ele ajuda
     mais nas marchas altas, onde o motor a combustão já entrega pouca força na roda.
   - A bateria dura alguns segundos por volta. A peça pesa.
   - O HUD ganha a barra da bateria, e o som ganha o zunido do motor elétrico.
   - Os rivais seguem de fábrica. Na carreira, a peça é vendida na oficina.
3. **Temperatura do pneu:**
   - Na corrida com pneus, cada pneu tem temperatura. Frio, ele tem menos aderência; na janela
     boa, aderência 1 (a de hoje); quente demais (escorregando muito), perde de novo.
   - O pneu esquenta com o trabalho e esfria nas retas.
   - Sai da grade morno (a volta de apresentação) e do box frio.
   - O HUD pinta cada roda de azul (frio), verde (bom) ou vermelho (quente).
   - Vale para os rivais também.
4. **Combustível:**
   - É uma regra opcional da corrida, no lobby ao lado do dano.
   - Cada carro tem um tanque. O gasto acompanha o pé no acelerador, e a gasolina pesa (0,75
     kg por litro).
   - O engenheiro põe gasolina para a prova com folga. No box dá para abastecer, e cada litro
     leva tempo.
   - Sem gasolina o motor engasga e morre.
   - Os rivais largam com o que precisam e não param para abastecer.
5. **Ajustes finos:**
   - Na aba Mecânica, controles deslizantes para o que a física já tem: asa (entre a baixa e
     a alta), divisão do freio entre frente e trás, rigidez da suspensão (o equilíbrio de
     frente e trás) e pressão do pneu (aderência contra desgaste).
   - Cada um mostra uma frase sobre o que muda.
   - Mudar qualquer ajuste dá o sufixo `-prep`, como as peças.
6. **Detalhes:**
   - **Motor que sofre** (com a regra de dano): ficar no limitador e andar batido esquenta o
     motor. Passou do limite, ele perde força até esfriar (aviso no HUD).
   - **Chama no escape:** um clarão rápido na ponta do escape no pipoco ao tirar o pé, mais
     forte nos carros com peça de motor.
   - **Luzes de troca:** uma régua de LEDs no HUD que acende até a hora de trocar e pisca no
     limitador.
7. **Atalho para testar** (dono, 24/12: "ja monta um bgl tipo o atalho do f8 para eu poder testar
   tudo"):
   - É uma bancada do carro, ao lado da vitrine do F8.
   - Ela põe o carro na pista já no estado de cada frente: híbrido carregado, pneu frio, tanque
     quase vazio, motor quente e luzes de troca acesas.
   - Também liga e desliga cada coisa sem passar pelo lobby nem pela Garagem.

## Como ficou

Tudo feito em 24/12. O que saiu diferente do plano, e por quê, está em ABERTO.md ("Feito em 24/12:
pacote do carro"):

- GT e protótipo ficaram sem a 6ª longa;
- o acerto fino usa passos de −3 a +3 no lugar de controles deslizantes, como os outros seletores
  da Garagem;
- os rivais não gastam combustível;
- o motor esquenta só no limitador, não por andar batido;
- a chama não muda com a peça de motor;
- a bancada abre no F7, ao lado da vitrine do F8, e é só no teclado.
