# Estado atual do Autohub

Atualizado em 2026-12-12 (só o AutoDash 3D; o resto é de 2026-11-13), a partir da memória de sessões anteriores e do código em `master`. Itens marcados **(verificar)** não foram conferidos no código nesta revisão.

## Stack
- **Front:** React 19, Vite, Tailwind v4, react-router, Leaflet e MapLibre (mapas), Lucide. Pasta `web-garagem/`.
- **API:** Bun + Hono, Zod, JWT (`jose`), bcryptjs, Resend (e-mail), webhook do Discord. Pasta `api/`.
- **Banco:** Neon Postgres via `@neondatabase/serverless` (HTTP).
- **Deploy:** Netlify (front estático + Netlify Functions para a API). Produção: `autohubbr.netlify.app`.
- **Imagens:** Cloudinary (upload unsigned).

## Funcionalidades
- **Auth:** e-mail/senha com JWT, verificação de e-mail, reset de senha, OAuth Google. Em Configurações (02/01/2027): nome e foto editáveis e troca de senha logado (`PATCH /api/auth/senha`; conta só-Google cria a primeira).
- **Garagem:** veículos por usuário, perfis (daily, street_build, restomod, track, project), colaboração em veículos, follows.
- **Builds:** fases com orçamento mínimo/máximo por moeda (BRL, USD, PYG), itens com cascata de status, catálogo de ~185 sugestões de peças com busca.
- **Fotos:** galeria no IndexedDB (local ao aparelho, não sincroniza). Upload para Cloudinary (ver ADR 0005).
- **Feed público** (ordem "Em alta" ou "Recentes"), curtidas e comentários em builds públicos.
- **Tracks:** rotas com GPS, runs, telemetria e badges (**verificar** estado atual da tela de Run).
- **Eventos e calendário.**
- **Notificações**, incluindo Web Push (**verificar**).
- **Marketplace:** listagem pública, busca e filtros, interesse, patrocínio, CRUD de anúncios (o dono edita e exclui pelo card). Minha Loja com preview ao vivo.
- **Links e imagens vindos do usuário** (site da loja, link de compra, eventos, avatar, capa) só aceitam `http(s)`: `urlHttp()` em `api/src/lib/validacao.ts` e `linkSeguro()` no front.
- **AutoDash** (`/autodash`): minigame de corrida em Canvas, com leaderboard global, duelo 1v1 online e modo corrida de até 4 pilotos. Ver [specs/autodash](specs/autodash/README.md).
- **AutoDash 3D** (`/autodash/v4`, Beta, com botão no menu do 2D): física própria e Three.js, em `game/autodash/v4/`. Corrida, contra o relógio, drift, trânsito, arrancada, tutorial, campeonato, desafio do dia, replay e salas ao vivo entre navegadores (ADR 0016 e 0017). Dez pistas: o Circuito do Sertão é de 19/12 ([estudo 15](specs/autodash/estudos-v5/15-sertao.md)); o Circuito do Centro (rua à noite), o Autorama do Quarto e a Garagem do Subsolo, de 25/12, junto com a carreira por temporadas, a estética e a mecânica novas (turbo, nitro) e as animações de piloto e box ([estudo 19](specs/autodash/estudos-v5/19-outro-nivel.md)). As migrações v9 e v10 já rodaram no Neon (18/12); a sala ao vivo foi testada no preview do Netlify com dois navegadores e bots. O que está aberto: [ABERTO.md](specs/autodash/estudos-v5/ABERTO.md).

## Reorganização (branch `chore/reorganizacao`, ainda não está na master)
- Plano em [plano-reorganizacao.md](plano-reorganizacao.md). Fases 0, 1, 2 (testes), 4 (páginas) e 5 (API) concluídas.
- **AutoDash:** o engine foi dividido em módulos (`game/autodash/`). `engine.ts` ficou com ~660 linhas (campos, render, bind). Ponto de entrada público: `game/autodash/index.ts`.
- **Testes:** `npm test` em `web-garagem/` roda vitest. O golden master (`__tests__/`) replica partida solo, corrida com bots, corrida por clique e lobby do duelo, e compara o hash de tudo que o canvas desenha. Os snapshots foram gerados no código original.
- **Pendente na refatoração:**
  - Teclas de debug do AutoDash (`O L B V J K I U`) ficam ativas de propósito: são ferramenta de teste do dono do projeto.
  - Unificar os dois módulos de rede (`game/autodash/net.ts` e `race/net.ts`). Não coberto pelo golden, porque a rede não roda no teste.
  - Checagem de tipos da API: não há `typescript` no `api/`. Só foi validado com `bun build`.
  - Migrations: o SQL foi conferido e é idêntico ao original, mas a API não foi executada contra o Neon.
- Port do AutoDash para Roblox (projeto separado, fora deste repo). Spec em [specs/autodash-roblox](specs/autodash-roblox/autodash-roblox-spec.md). Marco 3 implementado, aguardando playtest.

## Próximos passos já planejados
- Página pública de loja (`/loja/:slug`) pode precisar de polimento.
- AutoDash: validar perseguição e blitz, depois decidir sobre as teclas de debug.
- Integrar carros do AutoDash com os veículos reais do usuário.
