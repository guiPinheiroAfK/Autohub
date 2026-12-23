# ADR 0018 — AutoDash V4: TURN do Cloudflare para a sala ao vivo

**Status:** Aceito em 2026-12-23, a pedido do dono ("salas diferentes tb"). O código está pronto,
mas o TURN só liga quando a chave do Cloudflare estiver no ambiente da API (abaixo). Ainda não
foi testado com duas redes de verdade.

## Contexto
O [ADR 0017](0017-autodash-v4-webrtc.md) deixou a sala só com STUN e disse que o TURN entraria
com ADR próprio, se o uso mostrasse falha. Com STUN, quem está atrás de NAT simétrico (4G,
CGNAT, alguns roteadores) não conecta direto. A estimativa do 0017 é que 10 a 25% dos pares
ficam de fora. O dono pediu para jogar com amigos em redes diferentes.

## Decisão
1. **TURN do Cloudflare (Realtime TURN).** A credencial é curta (2 h, a vida da sala) e é
   pedida por `POST https://rtc.live.cloudflare.com/v1/turn/keys/{id}/credentials/generate-ice-servers`.
   A chave fica só no servidor, em `CLOUDFLARE_TURN_KEY_ID` e `CLOUDFLARE_TURN_KEY_TOKEN`.
2. **Rota `GET /api/autodash/v4/sala/:code/turn`** (`api/src/lib/autodash-v4-turn.ts`). Só
   responde para uma sala que existe, para quem não tem código não gastar a cota. A resposta é
   limpa: só `urls` de stun/turn, `username` e `credential`.
3. **No jogo, `configDaSala`** (`online/rtc.ts`). O dono pede depois de criar a sala, e o
   convidado antes da oferta. O STUN de sempre vai junto e o navegador escolhe o caminho direto
   quando dá. O TURN só repassa quando o direto falha.
4. **Sem a chave, com a API fora ou com o Cloudflare fora:** lista vazia, e a sala volta a ser
   só STUN, como era. O copiar e colar sem API também segue só com STUN.

## Consequências
- **Para ligar:** o dono cria a chave no painel do Cloudflare (Realtime > TURN Server). A página
  da chave dá o ID e o segredo, que aparece uma vez só. Os dois vão para as variáveis de
  ambiente do site do Netlify onde a API roda, seguidas de um deploy.
- **Custo:** o tráfego repassado conta na conta do Cloudflare. Uma sala gasta pouco, ~60 bytes
  a 30 Hz por jogador. Pela tabela do Cloudflare que eu conheço, o TURN é grátis até 1 TB por
  mês, mas a página das credenciais não fala de preço: o dono confere no painel.
- **Privacidade:** pelo repasse, o outro jogador vê o IP do Cloudflare, não o seu. No caminho
  direto, segue como no 0017.
- **Abuso:** qualquer um com o código de uma sala aberta consegue uma credencial de 2 h. O
  código vale enquanto a sala está aberta, e a sala some em até 2 h.
