# Pacote 3: rivais, controles, acessibilidade, tutorial de pilotagem e progresso na conta

Combinado com o dono em 20/12: "acho que nós temos capacidade de fazer tudo, desde que você
divida (pode fazer tudo em um PR só dependendo, mas uma coisa de cada vez)", com autonomia para
começar e terminar sem parar para perguntar. Controles, nas palavras dele: "controle de
sensibilidade + câmera livre quando aperta o botão direito (igual o Roblox faz) + force
feedback (na medida do possível)".

## Como fica feito

- Uma frente de cada vez, na ordem abaixo, cada uma com o seu commit e os seus testes.
- Tudo na branch `feat/autodash-v4-pacote3`, num PR só, aberto no fim (ou antes, se o PR for
  ficar grande demais para revisar: aí um PR por frente).
- Antes de cada commit: `npx tsc -b`; no fim: lint, build e o vitest completo.
- A física e os números calibrados não mudam. A Serra não muda.
- O que não der para conferir daqui (volante de verdade, celular de verdade, gosto) fica
  escrito em "Falta o dono ver" no ABERTO.md.
- O merge na master só com o ok do dono (a master vai para produção).

## Ordem

1. **Rivais.** Já cedem na azul (`disputa.ts`, "ceder"). Falta: na zona da amarela não começam
   ataque e largam o que estiver em curso (desviar do carro parado continua valendo). Conferir
   com o piloto de teste que as ultrapassagens entre rivais seguem acontecendo fora da amarela.
2. **Controles.**
   - Sensibilidade: da direção (teclado, controle e toque), zona morta do analógico e curva dos
     gatilhos. Nas opções do aparelho, com o padrão igual ao de hoje.
   - Câmera livre: segurando o botão direito do mouse, arrastar gira a câmera em volta do carro
     (como no Roblox); soltou, ela volta devagar para trás do carro. A roda do mouse continua
     trocando marcha. No toque, nada muda.
   - Força no volante: o navegador não tem força no volante pela API de controles. O caminho
     é o WebHID (Chrome e Edge, pede licença uma vez): mandar ao G29 a força de centralizar e a
     força constante do alinhamento das rodas da física. Botão "Ligar força no volante" no
     menu do volante. Sem como testar daqui: fica marcado como experimental. O tremor do
     controle (que já existe) continua.
3. **Acessibilidade.** Opções: sem tremida da tela e da câmera (batida, zebra, celular), HUD em
   alto contraste (fundo atrás do texto, letra maior), cores para daltônico (setores, bandeiras,
   delta: azul e laranja no lugar de verde e vermelho) e aviso escrito dos sons importantes
   (largada, ganhou e perdeu posição, última volta, box).
4. **Tutorial de pilotagem.** Como o de drift: lições curtas no Autódromo de Teste com meta e
   nota: frear em linha reta antes da placa, tangenciar o ápice, sair acelerando aberto, não
   passar do limite, usar o vácuo e a última, uma volta limpa abaixo do tempo. No lobby, ao lado
   do tutorial de drift.
5. **Progresso na conta.** Tabela nova (migração v11, `autodash_v4_progresso`: usuário, os dados
   em JSON até 200 kB e quando mudou) e duas rotas (ler e gravar o meu). No jogo: ao entrar com
   a conta, junta o do navegador com o da conta pelo melhor de cada um (melhor volta, medalhas,
   conquistas, recordes do drift, trânsito e arrancada, campeonato); depois grava a cada
   mudança, devagar. Os fantasmas grandes ficam só no navegador. O dono roda a migração no Neon.

## Falta o dono ver

Ver "Feito em 20/12: pacote 3" no ABERTO.md: a migração v11 no Neon, a força num G29 de verdade, as metas da escola e o jeito das câmeras.
