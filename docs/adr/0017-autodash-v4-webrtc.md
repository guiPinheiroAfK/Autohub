# ADR 0017 — AutoDash V4: salas ao vivo por WebRTC

**Status:** Aceito em 2026-12-05 para o protótipo da V4 (fase E da
[consolidação dos estudos V5](../specs/autodash/estudos-v5/CONSOLIDACAO.md)). Nenhum teste com
rede real ainda: a [sonda de conexão](../specs/autodash/estudos-v5/06-online-host.md) com amigos
do dono é que confirma (ou derruba) a parte de NAT.

## Contexto
A V4 tem física a 240 Hz, carros em planta e pista em 3D. Correr contra amigos ao vivo pede
posições várias vezes por segundo. O ADR 0009 resolveu o 2D com polling pela API (um POST a
cada ~0,3–1 s por piloto), mas para a V4 isso não serve: a posição precisaria de 20 a 30
atualizações por segundo, e cada uma seria uma chamada de Function, o que gasta o tier grátis
(ADR 0004; estimativa no estudo 06, seção 2) e traz centenas de milissegundos de atraso.

Netlify Functions não seguram WebSocket (ADR 0003). O único caminho do navegador para falar
direto com outro navegador, sem servidor no meio, é o WebRTC (`RTCPeerConnection` e
`RTCDataChannel`), que é nativo: não pede dependência.

## Decisão
1. **WebRTC só para a V4.** O 2D continua no polling do **ADR 0009**, que segue valendo.
2. **Transporte:** dois `RTCDataChannel` por par: `estado` (`ordered: false,
   maxRetransmits: 0`, posições a 30 Hz, pacote binário de ~60 bytes) e `evento` (confiável e
   em ordem: sala, largada, voltas, chegada, resultado, saída).
3. **STUN público** `stun:stun.cloudflare.com:3478`, grátis e sem conta. **Sem TURN** por
   enquanto. (Desde 23/12 o TURN entra pelo [ADR 0018](0018-autodash-v4-turn.md).)
4. **Sinalização pela API que já existe** (Netlify Function + Neon, migração v10): sala por
   código de 4 letras, oferta e resposta inteiras (**sem trickle ICE**: espera juntar os
   candidatos por até ~3 s), polling de 2 s **só no lobby da sala**, que **para na largada**.
   As ofertas e respostas são apagadas do banco depois de lidas e a sala some ao largar ou
   ao fechar (as descrições levam o IP).
5. **Estrela sem host autoritativo.** Quem cria a sala é o centro: os convidados conectam
   nele, ele repassa as posições, marca a largada (instante no relógio dele e a semente do
   semáforo) e fecha o resultado. **Cada jogador simula o próprio carro**; os remotos são
   extrapolados com `passoCarro` e corrigidos suavemente. Sem determinismo nem lockstep.
6. **Limites da primeira versão:** 2 a 4 jogadores (grade de até 4 carros, decisão C1), sem
   colisão entre jogadores, sem NPC online, sem pausa, sem entrar no meio da prova, sem
   migração de host. O tempo da prova é medido no relógio da sala, não no tempo de simulação
   (aba que engasga não ganha tempo). Aperto de mão confere versão do protocolo, `FISICA` e
   pista; diferente, recusa com mensagem.

## O que fica de fora (e por quê)
- **TURN** (repetidor para quem não conecta direto): pede conta em outro serviço, segredo no
  servidor e cuidado com cobrança. Só entra se a sonda ou o uso mostrarem falha, com **ADR
  próprio**.
- **Host autoritativo**, rollback, lockstep, malha completa: custo alto e volante atrasado
  para os convidados (estudo 06, seção 4).
- **Bibliotecas** (PeerJS, Trystero): dependência nova e servidores de terceiros sem garantia;
  o nativo com a API resolve.
- **Fantasma de amigo** não usa WebRTC: é assíncrono, pela API (migração v9) ou com o
  fantasma dentro do link.

## Consequências
- Parte dos pares não conecta sem TURN (ordem de grandeza 10–25%, fonte fraca; pior em 4G e
  CGNAT). O erro diz "peça para outro criar a sala". A sonda mede isso no grupo do dono.
- Quem conecta vê o IP público do outro. É normal em conexão direta: jogar só com conhecidos.
- Se o host sai, a sala acaba; cada convidado termina a volta sozinho.
- Duas abas no mesmo PC testam o código, não a travessia de NAT.
- Custo: sinalização de um lobby de 5 min é ~150 chamadas (contra ~4.000 de uma corrida 2D
  por polling). Sem custo novo de infraestrutura (ADR 0004).
- As migrações v9 e v10 precisam rodar no Neon (`bun run migrate`) antes do deploy, senão as
  rotas novas respondem 500 (o desafio por link longo continua funcionando).
