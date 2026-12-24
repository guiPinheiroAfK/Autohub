# Regras comuns a todo subagente (estudo 18)

- Repo: C:\Users\guiva\Downloads\Autohub, app em web-garagem, branch feat/autodash-v4-pacote-do-carro (PR #86). Não troque de branch, não commite, não faça push: quem commita é o coordenador.
- Plano completo: docs/specs/autodash/estudos-v5/18-guincho-drs-polimento.md. Leia a sua frente.
- Mexa SÓ nos arquivos que a sua frente lista como seus. Precisou de outro? Pare e diga qual e por quê no relatório.
- Não mexa em: legacy/, o motor antigo (src/game/autodash fora de v4), migrações aplicadas, api/package-lock.json.
- Física calibrada não muda (números de carro, pneu, ritmo), a não ser que a frente peça.
- Comentários e textos em português, no estilo do arquivo (comentário curto dizendo o porquê, citando o dono quando for pedido dele). Marcas fictícias. Sem segredo.
- Limites: carro do jogador ≤15 chamadas de desenho e ≤5000 triângulos; rival ≤7 chamadas. Nada de material ou geometria novos por quadro: crie uma vez e reuse.
- Laço da física a 240 Hz: nada de objeto novo por passo.
- Testes: escreva os da sua frente em web-garagem/src/game/autodash/v4/__tests__/. Rode só os arquivos da sua frente e os vizinhos (`npx vitest run <arquivos> --maxWorkers=3`). Nunca a suíte inteira (outro agente pode estar rodando). `npx tsc -b` e `npx eslint <seus arquivos>` antes de terminar.
- Bash: comece cada comando com `cd /c/Users/guiva/Downloads/Autohub/web-garagem`.
- Não suba servidor de desenvolvimento nem abra navegador: o coordenador confere na tela.
- Relatório final: o que fez, arquivo por arquivo; o que testou e o resultado; o que não deu e por quê; o que só o dono pode julgar (visual, som, sensação). Nada de "parece bom" sem ter medido.
