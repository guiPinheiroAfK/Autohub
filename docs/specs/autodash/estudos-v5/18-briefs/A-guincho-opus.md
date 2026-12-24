# Frente 1: guincho de verdade (Opus 5.6)

Dono, 24/12: "quero que o guincho seja um carro de verdade, realmente tenha um lugar para levar a gente, toda a ambientação possível, e quero que ele ande normal, faça tudo normal, enfim, o guincho tem que seguir a vida real." No print dele o caminhão laranja estava em cima da câmera, com a câmera dentro da tela de proteção.

Hoje: guincho3d.ts (desenho e roteiro por tempo, caminhão andando pela faixa de fora com `comandar`), resgate3d.ts (quem é guinchado e quando), jogo-corrida.ts `passoDestruidos`/`reviver` (regra: GUINCHO = 15 s em jogo.ts), render3d.ts câmera do guincho (~linha 606), HUD "o guincho chega em N s" em hud-pneus.ts ~152.

Seus arquivos: guincho3d.ts, resgate3d.ts, novos posto-guincho3d.ts (o galpão) e som-guincho.ts (o som), novo hud-guincho.ts (o texto do guincho sai de hud-pneus.ts para ele; em hud-pneus.ts só apague o bloco antigo e chame o novo), e em render3d.ts só a câmera do guincho e os pontos de ligação. jogo-corrida.ts: só `passoDestruidos`/`reviver`.

O que fazer:
1. Posto do guincho em cada pista (PISTAS em pista.ts): galpão com portão que abre e fecha, pátio, placa "SOCORRO", luz, um segundo caminhão parado. Perto da saída do box, por fora do muro, sem cobrir a vista da pista nem cair em cima de arquibancada/garagem (cenario3d.ts e garagens3d.ts mostram onde já tem coisa: leia, não mexa).
2. O caminhão plataforma: anda com física de verdade (novoCarro com uma CarroDef de caminhão pesado e lento, passoCarro) pela faixa de serviço por fora do muro, entra na pista por um portão de serviço só com o carro na pista, de ré até o carro (bipe), rampa desce, cabo puxa o carro rampa acima (o carro rola), cinta, rampa sobe, volta ao posto, entra, portão fecha. Motorista dentro (reuse o boneco do piloto, ver modelo/piloto3d). Giroflex âmbar, faróis à noite, pisca nas curvas.
3. Câmera: de fora, estilo transmissão, nunca dentro de muro, tela, caminhão ou carro (teste com a geometria da pista). HUD: "GUINCHO A CAMINHO · 0:12" → "NO GUINCHO" → "NO POSTO".
4. Som: diesel, bipe de ré, guincho elétrico, correntes (síntese no estilo de som.ts/som-do-box.ts; nada de arquivo baixado).
5. Depois: classificação e treino → carro volta no box consertado (hoje: grade/reviver); corrida → abandono como hoje; sala ao vivo → regra `reviver` da sala. Rivais usam o mesmo roteiro.
6. Se o tempo real do roteiro mudar o GUINCHO de 15 s, diga o novo número e ajuste os testes que dependem dele.
Testes: o caminhão nunca atravessa muro/carro (amostrar a pose contra as bordas da pista), chega, carrega e volta ao posto, o carro sai da prova na hora certa, nada fica preso, todas as pistas têm posto em lugar válido.
