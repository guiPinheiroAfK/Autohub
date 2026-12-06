# Frente 6 — Corrida online com o PC de um jogador como servidor

Status: concluído (estudo; nada foi implementado nem testado em rede real)

## Propósito e veredito (vale a pena? o quê, sim; o quê, não)

**Para que serve:** correr contra amigos na V4, entrando na sala de um deles, sem pagar servidor.

**Veredito: vale em partes, e não é a primeira coisa a fazer no online.**

| Item | Vale? | Por quê |
|---|---|---|
| **Fantasma de amigo** (assíncrono, por código ou link) | **Sim, primeiro** | O fantasma, o delta e as medalhas já existem. Não depende de NAT nem de os dois estarem ligados. Estimativa: 1 sessão |
| **Sonda de conexão** (os amigos testam se conectam direto) | **Sim, antes da corrida ao vivo** | É o único jeito de saber quantos amigos *deste* grupo falham sem TURN. Os números públicos não respondem |
| **Corrida ao vivo, 2 a 4, WebRTC, sem colisão** | Sim, depois | Dá a disputa que o fantasma não dá. Estimativa: 2 a 3 sessões e playtest com gente de verdade |
| TURN (repetidor) | Só se a sonda mostrar falha | No volume do jogo deve caber no grátis, mas pede conta em outro serviço, segredo no servidor e ADR |
| Colisão entre jogadores | Depois, e opcional | Com latência, os dois não veem a mesma batida |
| **Host autoritativo** (o host simula todos) | **Não** | Atraso no volante dos convidados ou predição com ressimulação; vantagem do host; a prova congela se a aba do host for para trás |
| Migração de host, entrar no meio da prova, anti-trapaça, matchmaking com estranhos | Não | Muito trabalho para um jogo entre amigos |

"O PC do jogador é o servidor" funciona no sentido de **centro da sala e juiz**: os convidados
conectam no host, o host repassa as posições, marca a largada e fecha o resultado. Cada um
**simula o próprio carro**.

**O que não vem de graça:**
1. Um servidor de **sinalização** continua necessário para os dois se acharem (a API que já
   existe resolve).
2. **STUN é grátis, mas não conecta todo mundo.** Sem TURN, uma parte dos pares nunca conecta.
3. O host **expõe o IP público** aos convidados, e vice-versa. É normal em conexão direta.

## O que já temos (arquivo:linha)

Caminhos a partir de `web-garagem/src/game/autodash/`. Linhas conferidas no commit `a2cee5a`.

**Rede do 2D (ADR 0009: polling pela API)**

| O quê | Onde | Serve para a V4? |
|---|---|---|
| `req`/`postJson` com timeout de 5 s | `net-http.ts` (inteiro, 22 linhas) | **Sim**, para a sinalização |
| Duelo 1v1: telemetria `{d, s, v, x, c}` | `net.ts:4` | Não. É posição em faixa, sem planta nem direção |
| Id do piloto **por aba** (duas abas = dois pilotos) | `race/net.ts:26` | **Sim** |
| Envio a cada 0,3 s, dead reckoning e correção suave com teto | `race/net.ts:18`, `race/net.ts:66` | A **ideia** sim (puxar sem teleportar); o código não |
| Some quem fica 6 s sem notícia | `race/net.ts:19` | **Sim**, a mesma regra |
| "Rivais sólidos" resolvidos em cada cliente | comentário no topo de `race/net.ts` | Precedente da colisão local |
| Salas por código, até 4 pilotos, largada do dono, limpeza após 2 h | `api/src/routes/autodash.ts:205`, `:227`, `:257`, `:308`, `:234` | O **padrão** sim; as tabelas não (campos da V4 seriam descartados: `:327`) |

**V4**

| O quê | Onde |
|---|---|
| Física em passo fixo de 240 Hz, estado do carro pequeno e separado do desenho | `v4/carro.ts:12`, `:74` (comando), `:85` (carro), `:181` (`passoCarro`) |
| Rival = carro + projeção + nome + pintura; colisão carro a carro por impulso | `v4/rivais.ts:18`, `:98` |
| Desenho de rivais | `v4/render3d.ts:564`, `:575`; chamado em `v4/jogo.ts:377`, `:516` |
| Largada com semáforo e sorteio injetável (`novaLargada(sorte)`) | `v4/largada.ts:32`, `:41` |
| Fantasma a 20 Hz `{tempo, x, y, psi, s}`, pose e delta | `v4/mundo.ts:7`, `:9`, `:222`, `:232` |
| Fantasma salvo por **física + pista + acerto** | `v4/jogo.ts:23-24` (`FISICA = 6`) |

**Armadilhas no laço atual, que o online precisa tratar** (`v4/jogo.ts`):
- `:212` — Esc/P **pausa o mundo**. Online não pode pausar.
- `:103` e `:547-550` — quadro lento ou aba escondida **descarta** tempo de simulação (teto de
  0,25 s por quadro). Online, o relógio da prova tem de ser o relógio compartilhado, não `w.t`;
  senão quem engasgou "ganha" tempo.

**Medido nesta máquina** (Node 24, física empacotada fora do repo, 05/12/2026):
- `passoMundo` de um carro (física, projeção, muro): **~1,1 µs** por passo. Ressimular 200 ms
  de 3 carros (144 passos) custaria ~0,16 ms. CPU não é problema.
- Estado de um carro em JSON, sem a definição: **486 bytes**. Em binário, só o necessário
  cabe em ~32 bytes (estimativa).

## Estudo (com fontes: link de cada referência externa)

### 1. Transporte: WebRTC DataChannel

Único caminho do navegador para falar direto com outro navegador. Não precisa de dependência:
`RTCPeerConnection` é nativo. Dois canais por convidado:

| Canal | Opções | Leva |
|---|---|---|
| `estado` | `ordered: false, maxRetransmits: 0` | posições, 30 Hz. Pacote velho não interessa |
| `evento` | padrão (confiável, em ordem) | sala, largada, voltas, chegada, saída |

Fontes: [MDN RTCDataChannel](https://developer.mozilla.org/docs/Web/API/RTCDataChannel),
[maxRetransmits](https://developer.mozilla.org/docs/Web/API/RTCDataChannel/maxRetransmits).
Há um relato antigo do Firefox em que `maxRetransmits: 0` criava canal confiável
([bug 1464917](https://bugzilla.mozilla.org/show_bug.cgi?id=1464917), estado atual não
conferido): ler o valor de volta no teste.

### 2. Sinalização (como os jogadores se acham)

Antes de conectar, os dois precisam trocar uma "oferta" e uma "resposta".

| Opção | Custo | Prós | Contras |
|---|---|---|---|
| **API própria (Netlify Function + Neon)** | grátis, já existe | Sala por código de 4 letras como hoje; sem dependência | Migração nova (v9) e deploy |
| Copiar e colar o código SDP | zero | Sem servidor; ótimo para a sonda | Texto enorme, ida e volta à mão. Ruim para jogar |
| [PeerJS Cloud](https://peerjs.com/peerserver.html) | grátis | Fácil | Dependência (ADR) e servidor comunitário de terceiros, sem garantia |
| [Trystero](https://github.com/dmotz/trystero) (relés Nostr, BitTorrent etc.) | grátis | Sem servidor próprio | Dependência (ADR) e relés públicos sem compromisso de disponibilidade |

**Escolha: API própria, sem trickle ICE** (espera juntar os candidatos, com limite de ~3 s, e
manda tudo de uma vez). O polling só existe no lobby (a cada 2 s) e **para na largada**.

**Custo, e um achado sobre o jogo de hoje.** No plano por créditos do Netlify: 300 créditos
por mês no Free, com limite rígido; 2 créditos por 10 mil requisições; 10 créditos por GB-hora
de computação; esgotou, **os sites do projeto pausam**
([como os créditos funcionam](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/how-credits-work/)).
Contas criadas antes de 04/09/2025 ficam no plano antigo, cujo limite não conferi.
Estimativas (supondo 1 GB e ~100 ms por chamada, não medido):

| Cenário | Requisições | Créditos |
|---|---|---|
| Corrida 2D atual, 4 pilotos, 5 min (um POST a cada 0,3 s por piloto) | ~4.000 | **~2** |
| Sinalização P2P, lobby de 5 min | ~150 | ~0,1 |

Ou seja: a corrida por polling que já está no ar pode, com ~150 provas por mês (menos, porque
deploys também gastam, 15 cada), derrubar o AutoHub inteiro **se** a conta for do plano novo.
O P2P gasta cerca de 20 vezes menos. Vale o dono conferir o plano.

### 3. NAT: STUN, TURN e quantos falham

- **STUN** só diz a cada um qual é seu endereço público. Grátis:
  `stun.cloudflare.com:3478` ([FAQ](https://developers.cloudflare.com/realtime/turn/faq/)).
- A conexão direta falha com NAT "difícil" (o mapeamento muda conforme o destino) ou rede que
  bloqueia UDP. Em roteador de casa costuma funcionar
  ([Tailscale, como a travessia de NAT funciona](https://tailscale.com/blog/how-nat-traversal-works);
  o "mais de 90%" de lá é estimativa do autor e supõe técnicas que o navegador não faz todas).
- **Fração que precisa de TURN: de 10% a 25% dos pares, como ordem de grandeza.** Fonte fraca:
  vem de blogs de fornecedores e de telemetria citada de segunda mão
  ([exemplo](https://antmedia.io/how-to-create-webrtc-peer-to-peer-communication/),
  [exemplo](https://webrtcbuilders.com/blog/turn-server-sizing-production)). Uma medição
  grande com outra pilha (libp2p, não WebRTC) achou ~70% de sucesso no furo de NAT
  ([arXiv 2510.27500](https://arxiv.org/abs/2510.27500)); não é comparável, mas avisa que o
  otimismo tem limite.
- **No Brasil (estimativa, sem fonte medida):** CGNAT é comum, e quase certo no 4G/5G
  ([panorama](https://qual-meu-ip.com/blog/cgnat-o-que-e)). CGNAT não implica falha, mas
  aumenta a chance. Espere o topo da faixa se alguém jogar por rede de celular, de empresa ou
  de faculdade.

**Por sala** (3 convidados, falhas independentes, o que é só aproximação):

| Falha por par | Chance de ao menos 1 amigo não entrar |
|---|---|
| 10% | 27% |
| 15% | 39% |
| 25% | 58% |

Não são independentes: se o **host** for o do NAT difícil, falham vários de uma vez. A saída
grátis é outro amigo criar a sala. A tela de erro deve dizer isso.

**TURN, quando falha**

| Serviço | Grátis | Depois | Pede |
|---|---|---|---|
| [Cloudflare Realtime TURN](https://developers.cloudflare.com/realtime/turn/) | 1.000 GB/mês ([FAQ](https://developers.cloudflare.com/realtime/turn/faq/)) | US$ 0,05/GB | Conta, rota na API que gera credencial temporária (até 48 h). Se exige cartão: **não confirmado** |
| [Open Relay (Metered)](https://www.metered.ca/tools/openrelay/) | 20 GB/mês | pago | Conta e chave de API |
| coturn próprio | — | precisa de VPS | Fora (custo e manutenção) |

Tráfego do jogo (estimativa): cada convidado recebe ~5 kB/s e o host envia ~16 kB/s com 4
jogadores. Um par repetido gasta algumas dezenas de MB por hora, então **o dinheiro não é o
problema**; o problema é mais uma conta, um segredo e uma dependência externa. Passou do
grátis em serviço com cartão, há cobrança: o ADR precisa dizer como se evita.

### 4. Host autoritativo ou cada um simula o seu

| | Host simula todos | **Cada um simula o seu** (escolha) |
|---|---|---|
| Volante do convidado | atraso de ida e volta, ou predição + ressimulação | **imediato**, igual ao solo |
| Vantagem do host | grande | quase nenhuma |
| Aba do host escondida | **a prova congela** | só o carro do host para; o repasse segue |
| Trapaça | difícil para convidado, livre para o host | livre para todos (entre amigos, aceitável) |
| Colisão | uma verdade só | cada um decide a sua |
| Código | alto | baixo: rivais remotos usam o desenho que já existe |

Determinismo não é necessário em nenhum dos dois porque viaja **estado**, não só comando.
Lockstep exigiria física idêntica bit a bit entre máquinas
([Fiedler, ponto flutuante](https://gafferongames.com/post/floating_point_determinism)); não
vale o risco.

**Aba em segundo plano:** o Chrome para o `requestAnimationFrame` e reduz temporizadores
([abas em segundo plano](https://developer.chrome.com/blog/background_tabs)). Página com
DataChannel aberto fica fora do estrangulamento *intensivo*, não dos outros
([Chrome 88](https://developer.chrome.com/blog/timer-throttling-in-chrome-88)). Como o repasse
reage a `onmessage` e não a temporizador, deve continuar; **testar**, não presumir. Celular com
tela bloqueada derruba tudo: **host só no computador**.

### 5. Sincronia a 240 Hz, interpolação e latência

A rede **não** anda a 240 Hz. A física local segue a 240; o estado sai a **30 Hz**.

- **Relógio:** convidado mede o desvio em relação ao host com 8 trocas de ping e fica com a de
  menor ida e volta. O host anuncia "largada em T" e a semente do semáforo; cada um roda
  `novaLargada(sorte)` no seu relógio.
- **Pacote de estado:** número de sequência, instante (relógio da sala), `x, y, psi, vx, vy, r,
  delta`, gás, freio, marcha, giro, volta, `s`.
- **Carro remoto: extrapolar até o "agora"** rodando `passoCarro` com o último estado e comando
  (barato, ver medição) e **corrigir suave** quando chega pacote novo, com teto como em
  `race/net.ts:66`. Limite de 250 ms sem pacote: o carro desacelera e fica translúcido.
- Interpolar no passado (100 ms de folga) é mais liso, mas põe o rival atrasado
  ([Fiedler, interpolação](https://gafferongames.com/post/snapshot_interpolation)): a 200 km/h,
  100 ms são **5,6 m**, mais que um carro. Disputa lado a lado ficaria errada.

| Latência de ida, entre dois jogadores (passando pelo host) | Esperado (estimativa, validar no playtest) |
|---|---|
| até 60 ms | rival firme; colisão plausível |
| 60 a 120 ms | bom para correr; pequenos acertos de posição em freada |
| 120 a 200 ms | jogável sem colisão; rival "nada" nas curvas |
| acima de 200 ms | avisar na sala; sem colisão |

Entre convidados a latência é a **soma** das duas pernas. Amigos em cidades próximas devem
ficar na primeira ou segunda linha (estimativa).

### 6. Colisões

- **v1: sem colisão** (carros remotos atravessam). Corrida limpa, nada a conciliar.
- **v2:** cada cliente resolve **só o próprio carro** contra a cópia local do remoto:
  chamar `colidir(meu, copiaDoRemoto)` e jogar fora o que mudou na cópia (`v4/rivais.ts:98`).
  O dono do outro carro faz o mesmo do lado dele.
- **O que dá errado:** um pode sentir o toque e o outro não; a força não bate entre os dois;
  com muita latência, aparece "batida no vento". Desligar acima de ~120 ms e nos primeiros
  segundos da largada.

### 7. Quando alguém sai

- **Convidado:** o carro some após 6 s; a prova segue. Sem reentrada na v1.
- **Host:** a sala acaba. Cada um **termina a volta sozinho**, com o tempo local valendo para o
  fantasma, e aparece "o dono da sala saiu". Migrar o host exigiria nova sinalização no meio da
  prova (a estrela não tem ligação entre convidados): não fazer.

### 8. Fantasma assíncrono: quanto da graça por quanto do custo

| | Fantasma de amigo | Corrida ao vivo |
|---|---|---|
| Bater o tempo do amigo, ver onde se perde | **sim**, com delta | sim |
| Roda com roda, pressão, rir junto | não | sim |
| Precisa dos dois ao mesmo tempo | não | sim |
| NAT, latência, host que sai | não existe | tudo isso |
| Trabalho (estimativa) | 1 sessão | 2 a 3, mais playtest |

Minha avaliação (opinião, não medida): num jogo de volta rápida o fantasma entrega **boa parte
da competição**, mas **quase nada do social**. Tamanho: uma volta de 100 s tem ~2.000 amostras
a 20 Hz; em inteiros de 16 bits são ~16 KB por fantasma (estimativa), pouco para o Neon.

### Arquitetura

```
              SINALIZAÇÃO (só até a largada)
        Netlify Function /api/autodash/p2p/* ── Neon (oferta/resposta por código)
             ▲  HTTPS, polling 2 s          ▲
             │                              │
   ┌─────────┴──────────┐          ┌────────┴───────────┐
   │ HOST (navegador)   │          │ CONVIDADO 1..3     │
   │ física do SEU carro│◄════════►│ física do SEU carro│
   │ 240 Hz             │ WebRTC   │ 240 Hz             │
   │ repassa estados    │ "estado" │ extrapola remotos  │
   │ largada, voltas,   │ 30 Hz    │ manda o seu estado │
   │ resultado (juiz)   │ "evento" │                    │
   └─────────▲──────────┘          └────────▲───────────┘
             │   STUN (descobre o endereço) │
             └────── stun.cloudflare.com ───┘
             (TURN só numa fase posterior, se a sonda pedir)

   Estrela: convidado nunca fala direto com convidado; o host repassa.

   v4/online/
     transporte.ts  interface { enviar, aoReceber, fechar }
                    ├─ WebRTC (jogo)
                    └─ falso com atraso/perda (Vitest)
     sinal.ts       oferta/resposta pela API (usa net-http.ts)
     protocolo.ts   mensagens, versão, validação, codificação
     sala.ts        host e convidado, relógio, largada, resultado
     remoto.ts      extrapolação e correção → objeto Rival para o desenho
```

Aperto de mão obrigatório: versão do protocolo, `FISICA`, pista. Diferente = recusa com "o
outro está numa versão antiga, recarregue". O **acerto** (U) pode variar por jogador, desde que
o id vá junto; decisão de regra é do dono.

## O que é ruim, caro ou desnecessário

**Ruim e sem solução barata**
- Parte dos amigos não vai conectar sem TURN, e o erro parece defeito do jogo.
- Qualquer queda do host acaba com a sala.
- Colisão entre jogadores nunca será tão boa quanto contra os bots locais.
- Duas abas na mesma janela não servem de teste: a escondida para de rodar. **Usar duas janelas
  visíveis.** E duas abas no mesmo PC não provam nada sobre NAT.
- Não dá para validar a travessia de NAT sozinho: precisa de um amigo em outra rede.
- Quem conecta vê o IP público do outro (nomes `.local` escondem em geral só o da rede interna).
  Só jogar com conhecidos; apagar as ofertas do banco depois de usadas.

**Desnecessário agora**
- Host autoritativo, rollback, lockstep, migração de host, malha completa.
- Biblioteca de rede (PeerJS, Trystero): o nativo resolve com a API que já existe.
- Compressão sofisticada: o tráfego é minúsculo.
- Mais de 4 jogadores: o desenho e o upload do host crescem, e ninguém pediu.
- Ranking confiável ou anti-trapaça.

**Riscos**

| Risco | Chance | O que fazer |
|---|---|---|
| Falha de NAT em amigo importante | média (estimativa) | Sonda antes; trocar o host; TURN na fase seguinte |
| Online quebra o que o dono já aprovou no solo | média | Tudo em `v4/online/`; sem rede o laço não muda; testes atuais seguem passando |
| Relógio e pausa distorcem o resultado | alta se ignorado | Tempo da prova pelo relógio da sala; sem pausa online |
| Versões diferentes na mesma sala | alta após deploy | Recusar no aperto de mão |
| Pacote malformado de um par quebra o jogo | baixa | Validar tamanho, números finitos e limites |
| Esforço sem uso (ninguém online na mesma hora) | média | Fantasma primeiro |
| Conflito com a sessão que edita `v4/` | alta hoje | Implementar só depois que o trabalho em curso estiver commitado |

## Fronteiras com as outras frentes

Ao escrever (05/12/2026), os arquivos 03, 04, 08 e 09 ainda não existiam; o `COORDENACAO.md` não
tinha decisão. O que esta frente **propõe** a elas:

- **8 (NPCs):** **sem NPC no online na primeira versão.** Se vier depois, só o host simula os
  bots e manda como mais um carro; eles congelam se a aba do host sumir. Cada cliente simular os
  seus daria posições diferentes. O bot atual já nasce lançado (`v4/rivais.ts:38`), o que não
  serve para largada de grid.
- **3 (lobby):** a sala precisa de: criar/entrar por código (e link `?sala=ABCD`), lista com
  nome, pintura e estado da conexão (conectando, ok, falhou, ping), pista travada pelo host,
  botão "largar" só do host e a mensagem de falha com "peça para outro criar a sala". A frente 3
  desenha; a 6 fornece os dados.
- **9 (batida):** online, a batida aplica efeito **só no carro local**, com o remoto como obstáculo
  extrapolado. Se a 9 criar dano ou peças, o estado de dano entra no pacote como campo próprio,
  decidido por quem é dono do carro. Massa e medidas vêm do acerto do remoto.
- **4 (custo e leveza):** nenhuma dependência nova nem biblioteca no bundle; CPU de rede
  desprezível (estimativa); o custo de desenho é o de até 3 rivais, que já existe. Para a 4 e o
  dono: o consumo de créditos do polling 2D (seção 2).
- **7/2 (veículos e customização):** o pacote de entrada leva só ids (acerto, pintura). Peça
  nova precisa de id curto, não de geometria pela rede.

## Recomendação (em ordem, menor passo útil primeiro)

1. **Fantasma de amigo.** Publicar a melhor volta e receber um código/link; correr contra ele.
2. **Sonda de conexão.** Botão que conecta duas máquinas (copiando e colando o código, sem
   backend) e mostra: conectou?, tipo de candidato, ping, perda. O dono testa com 3 a 5 amigos
   reais, de preferência um no 4G. **Isso decide o TURN.**
3. **ADR 0017 e corrida ao vivo sem colisão**, 2 a 4, STUN, sinalização pela API. O ADR
   registra WebRTC para a V4, que o 0009 continua valendo só para o 2D e o que fica de fora.
4. **TURN**, só se a sonda ou o uso mostrarem falha. ADR próprio (serviço externo, segredo).
5. **Colisão entre jogadores**, depois do playtest do passo 3 e junto com a frente 9.

Parar depois do passo 1 é um resultado aceitável.

## Prompt para a sessão de implementação (pronto para colar; com critérios de "feito")

### Prompt A — fantasma de amigo e sonda (passos 1 e 2)

```
Repo C:\Users\guiva\Downloads\Autohub. Leia docs/specs/autodash/estudos-v5/06-online-host.md,
ADR 0004 e web-garagem/src/game/autodash/v4 (jogo.ts, mundo.ts, hud.ts) e
api/src/routes/autodash.ts. Confira git status: não mexa em alteração que não é sua. Sem
dependência nova. npm apenas. Não faça commit sem pedido.

Parte 1, fantasma de amigo:
- Rota POST /api/autodash/v4/fantasma e GET /api/autodash/v4/fantasma/:codigo, com migração
  nova. Guarda nome, versão da física (FISICA), pista, acerto, tempo e amostras compactas.
  Limite de tamanho e validação de números no servidor.
- No jogo: tecla livre para publicar a melhor volta (mostra e copia o link
  /autodash/v4?desafio=CODIGO); abrir o link carrega pista e acerto e corre contra o fantasma
  recebido, com o delta já existente, sem apagar o fantasma próprio.
- Versão de física diferente: recusar com mensagem clara.

Parte 2, sonda:
- Página de diagnóstico (ex.: /autodash/v4/sonda), WebRTC nativo, STUN stun.cloudflare.com,
  troca de oferta/resposta por copiar e colar. Mostra: conectou ou não (limite 15 s), tipo do
  par de candidatos (getStats), ping mediano e p95 e perda em 30 s a 30 Hz. Botão "copiar
  resultado" sem IPs.

Feito quando:
1. Teste Vitest: codificar e decodificar um fantasma de 100 s erra no máximo 5 cm em posição e
   0,5° em rumo, e o corpo enviado tem até 40 KB.
2. Em duas janelas: publicar numa, abrir o link na outra, ver o fantasma e o delta.
3. Sonda em duas janelas conecta e mostra os quatro números.
4. Testes e build atuais passam; sem o link ?desafio o jogo se comporta como antes.
5. Relatório diz o que não foi testado (em especial: rede real entre duas casas).
```

### Prompt B — corrida ao vivo, 2 a 4, sem colisão (passo 3; só depois dos resultados da sonda)

```
Repo C:\Users\guiva\Downloads\Autohub. Leia docs/specs/autodash/estudos-v5/06-online-host.md
(arquitetura e armadilhas), os estudos 03, 08 e 09 da mesma pasta e os resultados da sonda.
Escreva primeiro o ADR 0017 (WebRTC para salas da V4). Sem dependência nova. npm apenas.

Construa em v4/online/: transporte (interface, WebRTC e um falso com atraso, jitter e perda),
sinal (API própria, sem trickle, polling de 2 s que para na largada), protocolo (versão, FISICA,
pista, validação), sala (host em estrela, relógio, largada com a mesma semente, voltas,
resultado) e remoto (extrapolação com passoCarro e correção suave).
Regras: cada cliente simula o próprio carro; host repassa e julga; 2 a 4 jogadores; sem colisão,
sem NPC, sem pausa; tempo da prova pelo relógio da sala; host saiu = sala encerra e cada um
termina sozinho; convidado sumido por 6 s sai da pista.

Feito quando (medido, com os números no relatório):
1. Vitest com transporte falso, 4 jogadores, 60 ms de ida, 20 ms de jitter, 5% de perda, volta
   completa: erro de posição do carro remoto com p95 até 1,5 m e nenhum salto maior que 3 m
   num quadro.
2. Mesmo teste com 150 ms: a prova termina, os quatro veem a mesma ordem de chegada e os mesmos
   tempos.
3. Instantes de largada diferem no máximo 30 ms entre os clientes (com 60 ms simulados).
4. Duas JANELAS visíveis (não duas abas): criar, entrar por código, largar, 3 voltas, mesmo
   resultado nas duas.
5. Esconder a aba do host por 30 s: os convidados continuam se vendo (teste com 3 janelas).
   Se falhar, relatar e propor, sem contornar com gambiarra.
6. Fechar o host: os convidados recebem o aviso em até 8 s e seguem dirigindo.
7. Zero requisições à API depois da largada (conferir na aba de rede).
8. Upload do host até 25 kB/s com 4 jogadores (getStats).
9. Solo sem mudança: testes atuais e build passam.
10. Playtest com o dono e um amigo em outra casa: registrar tipo de conexão, ping e impressão.
    Sem isso o passo não está pronto.
```

## Registro (data, hora, o que mudou neste arquivo; uma linha por entrada)

- 05/12/2026 · criado e concluído: leitura de `net.ts`, `net-http.ts`, `race/net.ts`, API e V4; pesquisa externa; medição do passo de física; dois prompts.
