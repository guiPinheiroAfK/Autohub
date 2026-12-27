# Regras comuns a todo subagente (estudo 22)

- Repo: C:\Users\guiva\Downloads\Autohub, app em web-garagem, branch feat/autodash-v4-rua-de-verdade. Não troque de branch, não commite, não faça push: quem commita é o coordenador.
- Plano completo: docs/specs/autodash/estudos-v5/22-rua-de-verdade.md. Leia a sua frente.
- Mexa SÓ nos arquivos que a sua frente lista como seus. Precisou de outro? Pare e diga qual e por quê no relatório.
- Não mexa em: legacy/, o motor antigo (src/game/autodash fora de v4), migrações aplicadas, api/package-lock.json.
- Física calibrada não muda (números de carro, pneu, ritmo), a não ser que a frente peça.
- Comentários e textos em português, no estilo do arquivo (comentário curto dizendo o porquê, citando o dono quando for pedido dele). Marcas fictícias. Sem segredo.
- Limites: carro do jogador ≤15 chamadas de desenho e ≤5000 triângulos; rival ≤7 chamadas. Nada de material ou geometria novos por quadro: crie uma vez e reuse.
- Laço da física a 240 Hz: nada de objeto novo por passo.
- Testes: escreva os da sua frente em web-garagem/src/game/autodash/v4/__tests__/. Rode só os arquivos da sua frente e os vizinhos (`npx vitest run <arquivos> --maxWorkers=3`). Nunca a suíte inteira (outro agente pode estar rodando). `npx tsc -b` e `npx oxlint <seus arquivos>` antes de terminar.
- Bash: comece cada comando com `cd /c/Users/guiva/Downloads/Autohub/web-garagem`.
- Não suba servidor de desenvolvimento nem abra navegador: o coordenador confere na tela.
- Relatório final: o que fez, arquivo por arquivo; o que testou e o resultado; o que não deu e por quê; o que só o dono pode julgar (visual, som, sensação). Nada de "parece bom" sem ter medido.
- Outras frentes rodam AO MESMO TEMPO no mesmo checkout. Se `npx tsc -b` acusar erro num arquivo que não é seu, não conserte: diga no relatório. Não rode `git checkout`, `git stash`, `git reset` nem nada que mexa em arquivo de outra frente.
- Tudo novo nasce com o padrão "de fábrica" igual ao de hoje: save antigo lê, carro Original anda idêntico.
- A pista nova tem id fixo `shibuya` (ambiente `toquio`). Quem precisar dela antes de existir usa esse id.
- O nível dos rivais tem o tipo fixo `JeitoDosRivais = "educados" | "duros" | "sujos"` (campo `rivais?` em `Prova`, padrão `"duros"` = o comportamento de hoje com os ajustes da frente 1). Quem precisar dele antes de existir usa esse nome.
