# Frente 7: otimização geral (Opus 5.6) — por último, depois das outras

Dono, 24/12: lobby ~420 MB, jogando ~900 MB (gerenciador de tarefas do Chrome). Medido no PR #86: JS 16 MB no lobby e 40–100 MB na corrida; cena ~11 MB de geometria, ~10 MB de textura, 147 geometrias, 38 texturas, 70 programas de shader; sons até ~75 MB; sem vazamento ao recomeçar; ~5 MB/s de alocação em dev.

Faça, medindo antes e depois com testes/contas que rodem no vitest (não no navegador):
1. Laço da física a 240 Hz: ache objetos/arrays criados por passo (mundo.ts, carro.ts, rivais.ts, disputa.ts, piloto.ts, jogo.ts) e troque por rascunhos reaproveitados.
2. Desenho: materiais iguais repetidos (cada um vira um programa de shader) → compartilhar; geometrias e texturas duplicadas → compartilhar; InstancedMesh onde há muitos iguais.
3. Som: bancos de motor que não estão na corrida saem da memória (audio.ts `bancos` nunca esvazia; só o v4 pode mudar, o audio.ts é do motor antigo: se precisar, diga ao coordenador antes).
4. Lobby e Garagem (vitrine.ts): desenhar só quando algo muda (parado, sem girar → não desenha).
Critério: nenhum comportamento muda; todos os testes da física passam (ritmo, disputa, etc. — rode os arquivos que tocar e os de física). Relatório com os números antes e depois.
