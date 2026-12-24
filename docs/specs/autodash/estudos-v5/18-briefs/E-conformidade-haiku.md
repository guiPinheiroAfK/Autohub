# Frente 8: conformidade (Haiku 5.5) — no fim, só lê e aponta

Revise `git diff master...HEAD -- web-garagem/src docs` (branch feat/autodash-v4-pacote-do-carro) contra esta lista e devolva uma lista com arquivo:linha e o problema. Não edite nada.
- Textos de tela e comentários em português; marcas fictícias (nenhuma marca real de carro, pneu, combustível).
- Nenhum segredo, chave, senha, URL de banco; `VITE_API_URL` não vai para o pacote do navegador.
- Nada mexido em legacy/, no motor antigo (src/game/autodash fora de v4), em migrações aplicadas.
- Material/geometria criados por quadro; objeto novo por passo da física.
- Limites de desenho do carro (jogador ≤15 chamadas e ≤5000 triângulos, rival ≤7): procure testes que meçam isso e se ainda passam.
- Celular: botões novos com alvo de toque ≥44 px (pointer-coarse:min-h-11), nada cortado.
- Cada frente com teste; documentação (ABERTO.md "Feito em…" e "Falta o dono ver") atualizada.
- Commits em português no formato `tipo: descrição`.
