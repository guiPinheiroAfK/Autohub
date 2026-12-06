# 0015 — AutoDash: modos de corrida como registro

**Status:** aceito (01/12; Fases 13 e 14 do ciclo v3)

## Contexto
O lobby só sabia correr por voltas. Vêm aí arrancada, contrarrelógio, eliminação,
sprint, drift e rally. Espalhar um `if` por modo pelo menu, teclado e simulação
não escala, e criar um valor novo de `eng.mode` obrigaria a revisar dezenas de
checagens `mode === "race"` / `mode !== "race"`.

## Decisão
- `modes/registro.ts` lista os modos: nome, resumo, botão, se tem sala online e
  `iniciar`. O lobby lê o registro.
- Um modo de corrida roda em `eng.mode === "race"`. O que ele tem de próprio fica
  no seu estado no engine (`eng.arrancada`) e no seu módulo (`modes/arrancada.ts`,
  `render/arrancada.ts`). Sem sessão de corrida (`eng.race === null`), as regras de
  voltas não rodam.
- A corrida por voltas continua com a lógica em `race/session.ts`; só a entrada
  passou pelo registro.
- Salas online: voltas, **eliminação** e **sprint**. O modo da sala viaja na seed
  (bits 3 e 4; os 3 primeiros são a pista, ADR 0014), sem migration. Tempo e
  arrancada continuam locais. Na eliminação cada cliente decide só a sua saída, com
  as voltas e o relógio da prova (`lt`) que a telemetria traz: quem sai manda
  fin=true com uma volta a menos que a rodada.

## Consequências
- A beira, a zebra e o público da corrida valem para o modo novo sem trabalho.
- Os ganchos do registro são mínimos de propósito (só `iniciar`). `passo`, `hud` e
  `resultado` entram no registro quando o segundo modo próprio precisar deles; hoje
  seriam abstração com um único uso.
- Modos de pista limpa (contrarrelógio, drift e rally) usam `regraSolo(regra)` (`race/types.ts`): sem trânsito, powerups nem clima ruim. O estado de cada um fica no engine (`eng.contrarrelogio`, `eng.driftModo`, `eng.rally`).
- Quem escrever código novo em `sim/update.ts` precisa lembrar que `mode === "race"`
  não implica `eng.race`.
