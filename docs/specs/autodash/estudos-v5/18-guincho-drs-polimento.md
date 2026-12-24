# Guincho de verdade, abastecimento, DRS, largada e polimento geral

Pedido do dono em 24/12, olhando a bancada e o ZÊNITE batido na tela de proteção:

> "gostei das mudanças, só falta animação abastecendo, o número subindo, acho que também podemos
> polir todas as animações novamente, e melhorar em TUDO esse negócio aí do guincho. Além disso:
> DRS? ... precisaríamos de um botão específico para ativar o motor híbrido e o DRS, porém o DRS
> deveria ser permitido na prova ou escolhido no menu (largada também, às vezes eu queria começar
> sem classificação mas não dá) ... quero que o guincho seja um carro de verdade, realmente tenha
> um lugar para levar a gente, toda a ambientação possível, e quero que ele ande normal ... o
> guincho tem que seguir a vida real."

## Como vai ser feito

- **Quem faz o quê:**
  - **Opus 5.6** (subagentes): guincho, abastecimento, polimento das animações e otimização;
  - **eu** organizo e reviso o que eles fizerem, faço a lógica do DRS, da largada e dos botões, e
    junto tudo;
  - **Haiku 5.5**, no fim: uma auditoria de conformidade. Os problemas que ele achar, eu corrijo.
- **Divisão dos arquivos:** cada subagente só mexe nos arquivos da sua frente, para ninguém
  sobrescrever o outro. Quando dois precisam do mesmo arquivo (por exemplo `jogo.ts`), eles rodam
  um depois do outro.
- **Branch e PR:** segue na branch `feat/autodash-v4-pacote-do-carro`, no PR #86 (regra "um PR
  só"). Cada frente tem o seu commit e os seus testes.
- **Física:** só muda onde a frente pede (o DRS). Ficam como estão o legacy, o motor antigo e as
  migrações.
- **Antes do push:** tsc, lint, build, vitest nas duas metades e bun test na api.
- **Merge:** só com o ok do dono.

## Frentes, na ordem

### 1. Guincho de verdade (Opus 5.6)

Hoje o guincho é só desenho (`guincho3d.ts`): aparece por fora do muro, iça o carro com um braço
e some. No print, o caminhão laranja ficou em cima da câmera.

- **O lugar para levar:** cada pista ganha um **posto do guincho**. É um galpão com portão,
  pátio, placa "SOCORRO", luz e um segundo caminhão parado. Fica perto da saída do box, por fora
  da pista, em lugar que não atrapalha a corrida.
- **Um veículo de verdade:**
  - um caminhão plataforma que anda com a física do jogo (`novoCarro` com a ficha de um
    caminhão: pesado, lento, curva larga);
  - um motorista dentro;
  - o giroflex âmbar piscando, os faróis acesos à noite e o pisca na hora de virar.
- **O caminho:** ele sai do posto pela **faixa de serviço**, um caminho por fora do muro
  calculado da pista, e entra na pista pelos portões de serviço. Com o carro no meio da pista,
  só entra sob bandeira amarela no trecho.
- **Na cena:**
  - encosta de ré ao lado do carro, com o bipe de ré;
  - desce a rampa, o guincho puxa o carro com o cabo (o carro rola rampa acima) e a equipe
    amarra;
  - volta andando para o posto, entra no galpão e o portão fecha.
- **A câmera:** enquanto o guincho trabalha, ela mostra a cena de fora, como na TV, sem entrar
  em nada. O HUD diz "GUINCHO A CAMINHO · 0:12", depois "NO GUINCHO" e "NO POSTO".
- **O som:** diesel, bipe de ré, guincho elétrico, correntes.
- **Depois:**
  - na **classificação e no treino**, o posto devolve o carro no box, consertado;
  - na **corrida**, é abandono, como hoje;
  - na **sala ao vivo**, segue a regra "reviver" da sala.
- **Os rivais** batidos usam o mesmo guincho, com o mesmo roteiro.
- Os números atuais, como os 15 s até o carro sair da prova, só mudam se o roteiro real pedir.
  Se mudarem, o teste diz o novo tempo.
- **Testes:**
  - o caminhão nunca atravessa muro nem carro;
  - ele chega, carrega e volta;
  - o carro sai da prova na hora certa;
  - nada fica preso na pista.

### 2. Abastecimento animado (Opus 5.6)

- Um mecânico com a mangueira vai até a boca do tanque, do lado certo de cada carro, encaixa e
  segura enquanto passa o tempo do abastecimento (`oficina.ts`, o passo "combustivel").
- **No HUD:** "ABASTECENDO" com os litros subindo de verdade (11,4 → 26,2 L) e uma barra.
- **O som:** o borbulhar da gasolina e o clique da mangueira no fim.
- A equipe que troca o pneu continua no seu trabalho ao mesmo tempo.

### 3. Polir todas as animações (Opus 5.6)

Passar uma por uma, vendo cada cena da vitrine do F8:

- a equipe do box (macaco, rodas, asa);
- a asa do DRS;
- a chama no escape;
- a fumaça do burnout;
- a capotagem;
- o pódio;
- os braços do piloto;
- as bandeiras;
- o safety car;
- o guincho novo e o abastecimento.

O critério:

- sem pulo nem tremida;
- sem atravessar nada;
- tempo natural;
- câmera que não entra em objeto. No print, a câmera estava dentro da tela de proteção.

Cada cena nova entra na vitrine do F8.

### 4. DRS de verdade (eu)

Hoje a asa só abre no desenho e no som: a física não tem DRS.

- **Na física:** asa aberta é menos arrasto e um pouco menos de pressão atrás. Só abre na zona, e
  fecha no freio ou no fim da reta.
- **A regra, escolhida no lobby e na sala:**
  - **Desligado.**
  - **Livre:** abre em qualquer volta, na zona.
  - **Regra da F1:** a partir da 3ª volta da corrida, só com até 1 s do carro da frente no ponto
    de detecção. Sem DRS com bandeira amarela ou safety car.
- **O botão:** tecla e botão do controle próprios, que se mudam em Controles. Com o DRS
  liberado, o HUD acende "DRS" em verde, e apertando a asa abre. Os rivais também usam.
- **As tabelas e medalhas** não mudam: o tempo de referência é sem DRS.

### 5. Botões do híbrido e do DRS (eu)

- O híbrido já tem a tecla 7 e o botão 2. Os dois botões ficam na tela de Controles, com o nome
  e para trocar.
- **No celular:** dois botões na tela, ⚡ e DRS, que só aparecem quando valem.

### 6. Largada sem classificação (eu)

- Opção nova no lobby: "Classificação: com / sem". Sem, a prova começa direto no grid, na
  posição escolhida em Largada (sorteio, pole, meio ou último).
- A carreira e o Campeonato seguem com classificação.

### 7. Otimização geral (Opus 5.6)

Medir antes e depois, com os mesmos números do PR #86 (heap, geometria, textura, programas de
shader, quadros por segundo):

- **o laço da física, a 240 Hz:** objetos criados a cada passo;
- **o desenho:**
  - quantas chamadas;
  - os 70 programas de shader (materiais iguais repetidos);
  - geometrias e texturas que podem ser compartilhadas;
- **o som:** os bancos dos motores que não estão na corrida saem da memória;
- **o lobby e a Garagem:** desenhar só quando algo muda.

O critério: nenhuma mudança de comportamento, e todos os testes passando.

### 8. Conformidade (Haiku 5.5)

Uma revisão de tudo o que foi feito, com uma lista para conferir:

- textos e comentários em português;
- marcas fictícias;
- nenhum segredo, e nada de `VITE_API_URL` no pacote;
- nada mexido em legacy, no motor antigo ou nas migrações;
- o limite de desenho de cada carro (jogador ≤15 chamadas e ≤5000 triângulos, rival ≤7);
- o celular sem botão cortado;
- testes para cada frente;
- a documentação atualizada.

Ele só aponta. Quem corrige sou eu.

## O que mais eu lembrei (entra junto)

- **A janela do pneu por classe:** no print, o ZÊNITE andava a 103–107 °C, no limite da janela
  boa. Carro com muita pressão aerodinâmica trabalha mais o pneu. A janela do protótipo e do GT
  fica um pouco mais alta, para ele não andar sempre no limite.
- **A bancada também no menu de pausa:** assim funciona no celular. O 4 da bancada passa a ser
  outro número, para não brigar com o box.
- **O painel da bancada** passa a mostrar a aderência roda por roda (hoje é a média).
- **Documentação:** ABERTO.md com "Feito em …" e "Falta o dono ver".

## O que só o dono vê

A sensação do DRS, o guincho na tela (se parece real), o som do abastecimento e do guincho, o
celular e o gerenciador de tarefas depois da otimização.

## Ordem de execução

As instruções de cada subagente estão em `18-briefs/`, com os arquivos de cada um.

1. **Ao mesmo tempo:**
   - guincho (Opus, `A-guincho-opus.md`);
   - abastecimento (Opus, `B-abastecimento-opus.md`);
   - eu: o DRS e os botões do híbrido e do DRS.

   Os arquivos de cada um não se cruzam.
2. **Depois:**
   - eu: a largada sem classificação (mexe em `jogo-corrida.ts`, que o guincho também toca);
   - a janela do pneu por classe e a bancada no menu de pausa;
   - o polimento das animações (Opus, `C-polir-animacoes-opus.md`).
3. **Por último:** a otimização (Opus, `D-otimizacao-opus.md`). Ela mexe em tudo, então roda
   sozinha.
4. **No fim:**
   - a conformidade (Haiku, `E-conformidade-haiku.md`) e as correções;
   - a checagem completa;
   - a conferência na tela;
   - o push no PR #86 e o relatório ao dono.

Cada frente só entra depois que eu reviso o que o subagente fez. Ela entra num commit próprio,
com os testes dela passando.
