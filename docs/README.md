# Documentação do Autohub

Índice. Comece pelo [CLAUDE.md](../CLAUDE.md) na raiz.

## Estado e planejamento
- [status.md](status.md) — o que está pronto, stack e próximos passos.
- [plano-reorganizacao.md](plano-reorganizacao.md) — plano de refatoração em commits (em andamento).

## Decisões de arquitetura (ADR)
| # | Decisão |
|---|---|
| [0001](adr/0001-monorepo-sem-renomear-pastas.md) | Monorepo com `api/` e `web-garagem/`, sem renomear pastas |
| [0002](adr/0002-neon-http-driver.md) | Banco Neon via driver HTTP |
| [0003](adr/0003-netlify-functions-e-proxy-vite.md) | Netlify Functions em produção, proxy do Vite em dev |
| [0004](adr/0004-custo-zero-de-infra.md) | Custo zero de infraestrutura |
| [0005](adr/0005-cloudinary-unsigned-upload.md) | Imagens via Cloudinary com upload unsigned |
| [0006](adr/0006-fotos-indexeddb-local.md) | Galeria de fotos local no IndexedDB |
| [0007](adr/0007-autodash-canvas-sem-libs.md) | AutoDash em Canvas 2D e áudio WebAudio, sem bibliotecas |
| [0008](adr/0008-autodash-strategy-para-trafego.md) | Tráfego do AutoDash com padrão strategy |
| [0009](adr/0009-duelo-por-polling.md) | Multiplayer do AutoDash por polling |
| [0010](adr/0010-autodash-roblox-spec-driven.md) | Port do AutoDash para Roblox guiado por spec |
| [0011](adr/0011-autodash-biomas-e-camadas.md) | AutoDash v2: biomas como dados e camadas de cenário |
| [0012](adr/0012-autodash-modelo-de-fisica.md) | AutoDash v2: tração, pneus, câmbio e clima na física |
| [0013](adr/0013-autodash-relogio-em-ticks.md) | AutoDash v2: relógio em ticks e clima (aceito, Fase 4) |
| [0014](adr/0014-autodash-circuitos-e-ramais.md) | AutoDash v2: circuitos fixos, ramais (atalhos) e reconhecimento de percurso |
| [0015](adr/0015-autodash-modos-de-corrida.md) | AutoDash v3: modos de corrida como registro |
| [0016](adr/0016-autodash-v4-pista-fisica-e-3d.md) | AutoDash V4: pista real, física nova e desenho em 3D (opção B escolhida; protótipo aguardando playtest) |
| [0017](adr/0017-autodash-v4-webrtc.md) | AutoDash V4: salas ao vivo por WebRTC (STUN, sinalização pela API, estrela sem host autoritativo; 0009 segue no 2D) |
| [0018](adr/0018-autodash-v4-turn.md) | AutoDash V4: TURN do Cloudflare para a sala entre redes diferentes (credencial curta pela API; sem a chave, só STUN) |

## Specs
- [autodash/](specs/autodash/README.md) — minigame web (descrição do que o código faz hoje).
- [autodash/GUIA-V2.md](specs/autodash/GUIA-V2.md) — **guia vivo da v2 (mini Most Wanted)**: decisões, fases, status e log. Quem trabalhar no AutoDash lê este arquivo primeiro.
- [autodash/v2-mostwanted.md](specs/autodash/v2-mostwanted.md) — escopo, fases e critérios da v2.
- [autodash/PROMPT-V3.md](specs/autodash/PROMPT-V3.md) — prompt mestre do ciclo v3 (desempenho, mundo vivo, cenário e modos novos), fases 9 a 19.
- [autodash/PROMPT-V4-ENGENHARIA.md](specs/autodash/PROMPT-V4-ENGENHARIA.md) e [autodash/DIAGNOSTICO-V4.md](specs/autodash/DIAGNOSTICO-V4.md) — pedido e medidas da V4; [autodash/PROTOTIPO-V4.md](specs/autodash/PROTOTIPO-V4.md) — como jogar o protótipo e o que foi medido.
- [autodash/BACKLOG.md](specs/autodash/BACKLOG.md) — lista viva do que vem depois (modos, mundo, cenário, som, dívida e decisões em aberto).
- [autodash-roblox/](specs/autodash-roblox/autodash-roblox-spec.md) — spec completa do port para Roblox (fonte da verdade do port).

## Pesquisas
- [pesquisa/som-motor.md](pesquisa/som-motor.md) — som de motor: ordem de ignição por arquitetura (I3 a W16, rotativo), escape, turbo, compressor, mixagem de jogo e amostras com licença.
- [pesquisa/visual-e-desafio.md](pesquisa/visual-e-desafio.md) — cor (hierarquia de valor, paletas por bioma × horário × clima, daltonismo, grading), cenário e 15 eventos de desafio priorizados.

## Como adicionar um ADR
Copie o formato de um ADR existente (Status, Contexto, Decisão, Consequências). Número sequencial, nome `NNNN-slug.md`. ADR não é apagado: se a decisão mudar, o novo ADR marca o antigo como "Substituído por NNNN".
