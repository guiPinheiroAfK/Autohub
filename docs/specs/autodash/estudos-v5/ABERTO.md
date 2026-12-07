# O que ficou em aberto depois das fases A–E (06/12/2026, classes e garagem no mesmo dia)

Junta o "em aberto" de cada sessão. Os detalhes estão nas seções do `../PROTOTIPO-V4.md`.
Ordem: primeiro o que só o dono pode fazer, depois o que é risco técnico.

## Só o dono pode fazer

### Rodar ou publicar
- **Migrações v9 e v10 da API** (fantasma de amigo e sinalização das salas). Nada foi rodado
  no Neon. Precisam de `bun run migrate` antes de qualquer deploy.
- **Teste online com amigos de verdade**, em redes diferentes, com um no 4G (ADR 0017). Só foi
  testado entre duas abas do mesmo PC. Ainda não sabemos quantos pares falham sem TURN.
- **Sala por chave sem API:** conectou e correu entre abas, mas as recargas do dev server
  cortaram a volta antes da chegada. O resultado final por esse caminho não foi visto.

### Jogar e dizer se é divertido
- **Pistas:** Planalto (a volta de 1 min 37 s é longa demais?), Litoral e Rua do Porto.
- **Modo Trânsito:** placar, janela e folga do "QUASE".
- **Bots v2:** a largada, os 7 rivais, o grid sorteado e as reações a toque.
  - O rival agora freia quando o carro da frente freia. É justo na pista? Tirar a regra traz
    de volta os toques e o "brake check".
  - Os toques que sobraram ficam quase todos na saída do grampo da Serra.
- **Visual:** sombra em duas camadas, hora do dia e névoa, torcida, balões e faróis. O
  metálico da garagem parece metálico?
- **ZÊNITE:** fica rápida demais para o teclado? Se ficar, `cla` 3,8 e `mu` 1,7.

- **Classes (06/12):** Rua (RAIJIN, HAYATE, KITSUNE, TAIFU, ONI), GT (CARCARÁ, TORMENTA) e
  Protótipo (ZÊNITE). Cada um tem três asas e forma própria, e a TORMENTA ficou mais lenta para
  empatar na GT. Os japoneses estão bons de dirigir no teclado? A asa baixa ou a alta vale a
  troca? As formas lembram as inspirações?

- **Garagem nova (06/12, noite):** bodykit (Rua, Widebody, Time attack), capô (tomada de ar,
  respiros, carbono), adesivos (faixas de corrida, faixa no capô, faixa lateral, dois tons,
  chamas, raio, xadrez) e número na porta; 8 visuais prontos. Os rivais também ganharam kit,
  adesivo e número. Ficou bonito? Algum adesivo some contra alguma cor?
- **11 rivais (06/12):** a opção nova do lobby. Fica divertido ou vira engarrafamento na
  primeira curva? O tempo de quadro com 11 não foi medido (o painel do navegador estava em
  segundo plano); são ~7 chamadas de desenho por rival, ~30 a mais que com 7.

### Decidir
- **Os carros que faltam do plano de 06/12:** FAÍSCA e TROPEIRO (Rua), SUÇUARANA, BRASA e
  CANGACEIRO (GT) e ESTRELA (Protótipo). Cada um é uma forma nova mais a potência achada pelo
  piloto (`balanco.test.ts`). Não há som de motor rotativo.
- **Medalhas por classe ou por carro:** hoje são por carro; as asas usam as da asa média.
- **A V4 entra no menu do AutoDash?** Hoje só se chega por URL.
- **Chicane do Mirante:** ainda invalida a maioria das voltas do dono. Ele mandou não mexer.

## Riscos e lacunas técnicas

- **Toque no celular (06/12):** lobby e garagem cabem na tela, e a corrida tem botões
  (◀ ▶, GÁS, FREIO, pausa, câmera, resgate) e pede para girar o celular. Visto só no
  navegador emulando o celular; ninguém jogou num celular de verdade. Dá para fazer curva
  com ◀ ▶ (liga/desliga, com a mesma rampa do teclado) ou precisa de volante inclinando?
- **Celular e PC fraco de verdade:** nada foi medido. Só o navegador com a CPU desacelerada
  4×, que chega a 15–16 ms por quadro na Serra com 7 rivais.
- **Montar o Planalto** leva 6,1 s com a CPU 4× mais lenta, sem aviso de "carregando".
- **localStorage:** fantasma e telemetria somam ~330 KB por carro no Planalto. Ninguém mediu o
  total salvo.
- **Online:**
  - **Aba escondida:** o jogo quase para (o host fez 2:38 no teste).
  - **Pausa:** a corrida ao vivo não pausa.
  - **Limpeza no banco:** fantasmas publicados ficam guardados para sempre; um convidado que
    cai segura a vaga até a sala fechar; as salas somem em 2 h.
  - **Upload real:** não foi medido com `getStats`.
  - **Nome do carro remoto:** continua no sprite antigo.
- **Controle (gamepad):** não foi visto no lobby, na pausa, na garagem, no Trânsito nem no
  Planalto.
- **Tela:** tema claro, 1920×1080 e lobby em telas baixas não foram vistos.
- **Câmeras:** de capô e de dentro não foram vistas com a asa alta.
- **Rua do Porto:** a "calçada" de 2 m tem a física da grama.
- **Faróis:** só o jogador tem facho de farol; os rivais não.
- **Disputa entre rivais:** há poucas trocas de posição entre eles no Porto e no Planalto.
- **Som:** a buzina e o som do "QUASE" não foram ouvidos.
