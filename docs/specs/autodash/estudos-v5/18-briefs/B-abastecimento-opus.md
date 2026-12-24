# Frente 2: abastecimento animado (Opus 5.6)

Dono, 24/12: "só falta animação abastecendo, o número subindo".

Hoje: oficina.ts monta o plano da parada, com o passo "combustivel" (litros / COMBUSTIVEL.vazao, carro.ts) que corre junto com o resto; mundo.ts põe os litros no fim; equipe3d.ts anima a equipe pelos passos; hud-pneus.ts mostra "ABASTECENDO" (NOME_TAREFA); som-do-box.ts é o som do box.

Seus arquivos: equipe3d.ts, hud-pneus.ts (só a parte da parada; o bloco do guincho é da frente 1), som-do-box.ts, oficina.ts (só se precisar expor quando começa/termina o abastecimento), mundo.ts (só para os litros subirem aos poucos durante a parada em vez de no fim).

O que fazer:
1. Um mecânico a mais com a mangueira (geometria simples, instanciada) vai até a boca do tanque, do lado certo de cada carro (defina o lado por carro numa tabela em equipe3d.ts; padrão traseira esquerda), encaixa, segura o tempo do abastecimento, solta. O abastecimento corre junto com a troca de pneu: a equipe dos pneus não espera.
2. Os litros sobem de verdade durante a parada (c.combustivel cresce a COMBUSTIVEL.vazao), sem mudar o tempo total.
3. HUD: "ABASTECENDO 11,4 → 26,2 L" com barra, os litros subindo (vírgula decimal).
4. Som: borbulhar da gasolina (ruído filtrado baixo) e o clique da mangueira no fim.
5. Uma cena "Parada com abastecimento" na vitrine do F8 (vitrine-animacoes.ts: só acrescente a cena na lista e o que ela precisa).
Testes: litros sobem monotônicos e terminam no tanque pedido; tempo da parada igual ao de antes; sem combustível na regra, nada muda na parada.
