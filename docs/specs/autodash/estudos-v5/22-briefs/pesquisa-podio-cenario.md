# Pesquisa: pódio, champagne e cenário vivo (AutoDash V5, estudo 22)

Pesquisa de referência para o jogo de corrida 3D low-poly em Three.js. Nenhum código foi alterado.

Convenção: o que está marcado como **[fonte]** veio de página consultada nesta pesquisa. O que está marcado como **[conhecimento geral]** não tem fonte consultada e precisa ser validado antes de virar requisito.

---

## 1. Cerimônia pós-corrida real

### 1.1 Ordem dos acontecimentos (F1)

Sequência com base no procedimento pós-corrida da FIA e na matéria da Autosport sobre o pódio de Áustria 2026. **[fonte]** https://www.autosport.com/f1/news/150351/how-f1-podium-procedure-will-work-in-austria

1. **Bandeirada.** Os três primeiros diminuem bastante a velocidade na volta de desaceleração e deixam os outros passarem, para terminar como os últimos três carros na pista.
2. **Pelotão restante (17 pilotos).** Voltam ao parc fermé normalmente, passam pela pesagem da FIA e depois vão à zona de entrevistas (TV pen).
3. **Top 3 estaciona.** Os três primeiros vão até a reta de chegada e param em frente aos painéis de posição. Em 2026 esse procedimento mudou; nas edições anteriores o pódio era montado depois do parc fermé.
4. **Piloto sai do carro.** Só mecânicos da equipe e oficiais da FIA podem entrar na área. A matéria **não** menciona o piloto subindo em cima do carro. Esse gesto (subir no cockpit/no carro e comemorar) é tradição de algumas categorias e aparece em vídeos de GT e Stock Car, mas não foi confirmado nesta pesquisa para F1.
5. **Pesagem da FIA** dos três primeiros.
6. **Entrevista rápida no grid**, conduzida por um apresentador.
7. **Hidratação e equipamento.** Um carrinho controlado remotamente leva água, toalha, máscara e boné a cada piloto. Máscara e boné devem ser usados durante a cerimônia.
8. **Pódio.** Plataformas individuais são colocadas em frente aos três carros. Tocam os hinos nacionais (o do vencedor, depois o da equipe vencedora).
9. **Troféus.** Os três pilotos e um representante da equipe vencedora recebem os troféus. A ordem da entrega começa pelo vencedor.
10. **Espumante/champagne.** Vem depois da entrega dos troféus.

Regra do procedimento: só o vencedor, um representante da equipe vencedora, o segundo e o terceiro podem receber troféu no pódio. **[fonte]** https://www.autosport.com/f1/news/150351/how-f1-podium-procedure-will-work-in-austria e https://www.fia.com/system/files/decision-document/2026_austrian_grand_prix_-_post-race_procedure.pdf (procedimento FIA de 2026, citado nos resultados de busca; o PDF não foi aberto).

Observação: a ordem acima é a da F1 em 2026. GT, Stock Car e outras categorias variam. Não encontrei roteiro cronometrado (quantos segundos cada etapa dura). **[conhecimento geral]** a cerimônia dura entre 5 e 10 minutos na transmissão, mas isso precisa ser confirmado em vídeo.

### 1.2 Champagne: origem, estouro e spray

**[fonte]** https://www.autosport.com/f1/news/how-spraying-champagne-became-a-tradition-on-the-f1-podium/10646556/

- **Origem.** Em 1966, nas 24 Horas de Le Mans, uma magnum que estava ao sol estourou quando foi entregue a Jo Siffert. Em 1967, Dan Gurney (vencedor com A.J. Foyt, Ford) sacudiu deliberadamente uma magnum e borrifou Henry Ford II e Carroll Shelby. Gurney disse depois que foi espontâneo.
- **Na F1.** Primeira premiação com champagne foi em 1950, no GP da França (Fangio). Por muito tempo os pilotos apenas bebiam. O spray virou hábito mais tarde e voltou a ser comum no fim dos anos 2010. Desde 2021 o vinho do pódio é o Ferrari Trento.
- **Como é feito.** O vencedor e os outros do top 3 borrifam depois da entrega dos troféus. As garrafas costumam ser afrouxadas antes, para abrir rápido. Em 1986 (Rio) não estavam afrouxadas e os três pilotos levaram cerca de 20 segundos para abrir.
- **Gesto de sacudir.** Norris é conhecido por bater a magnum contra o degrau do pódio para a bebida explodir. Em 2023 isso derrubou o troféu de Verstappen.
- **Versão sem álcool.** Em Arábia Saudita, Bahrein, Catar e EAU, por restrição de álcool, usa-se um suco espumante de água de rosas com marca Ferrari.

**Jato e espuma (movimento).** Não encontrei medição de tempo do jato. **[conhecimento geral]** O movimento típico: o piloto segura a garrafa com as duas mãos, puxa a rolha (ou deixa o gás soltar), sacode para cima e para os lados, e o jato sai em arco de cima para baixo, com espuma que cai em cascata. Para o jogo, a leitura prática é: 1) fase de preparação (1 a 2 s, o piloto mira); 2) sacudida (0,3 a 0,6 s, aceleração do braço); 3) jato em arco durante 1 a 2 s; 4) espuma que cai e escorre.

### 1.3 Como os jogos animam o pódio

- **F1 (Codemasters / EA Sports F1 25).** Não consegui confirmar, com as fontes buscadas, se o F1 25 tem cutscene de pódio com champagne. A página de Season 5 da EA fala de cenários de corrida, não de animação de pódio. Para confirmar: vídeo de gameplay ou patch notes. **[fonte da busca]** https://www.ea.com/games/f1/f1-25/news/f1-25-season-five
- **Gran Turismo 7.** Não encontrei fonte que confirme um pódio com champagne no jogo. A busca retornou apenas transmissões de campeonato e um pedido de fãs para Forza. Para confirmar: vídeo de replay de pódio no GT7. **[fonte da busca]** https://blog.playstation.com/2025/06/11/gran-turismo-world-series-2025-round-1-recap-great-racing-in-london/
- **Fã-pedido em Forza.** Um tópico de fórum pede que o terceiro colocado borrife champagne em si mesmo: isso indica que o pedido existe, mas não que foi implementado. https://forums.forza.net/t/more-podium-scenes/716830

Conclusão: não há referência confirmada de jogo para usar como modelo de pódio com champagne. Use a sequência real acima como roteiro.

---

## 2. Partículas baratas para jato de líquido e espuma

### 2.1 Pontos de referência

- **Instanced mesh + material barato.** Um demo de cachoeira usa `THREE.InstancedMesh` com `MeshBasicMaterial` e um shader de dissolve simples. **[fonte]** https://discourse.threejs.org/t/unlit-water-shader-with-foam/11641/7
- **Movimento analítico no vertex shader.** A posição de cada partícula é calculada a partir de spawn, tempo e idade, sem atualizar buffer por frame. Um guia de skill para Three.js recomenda evitar ler a contagem da GPU de volta no loop para ajustar `mesh.count`. **[fonte]** https://raw.githubusercontent.com/linegel/threejs-complete-set-of-skill/main/threejs-particles-trails-and-effects/SKILL.md
- **Sub-emissor de espuma na GPU.** Gotas que morrem geram um evento (posição + contador) num buffer; o emissor filho cria um anel de espuma no ponto de impacto. A técnica evita ler dados de volta para a CPU, que travaria a GPU a cada frame. **[fonte]** https://tympanus.net/codrops/2026/12/22/the-spark
- **Bibliotecas.** `three-vfx` (instancing, uma draw call por efeito) **[fonte]** https://cdn.jsdelivr.net/npm/core-vfx@0.5.0/README.md ; `@newkrok/three-particles` (simulação em compute com WebGPU, com fallback para CPU; colisão com planos, útil para bater em superfície de água) **[fonte]** https://newkrok.github.io/three-particles/api/
- **Limite de CPU.** Um guia cita cerca de 10 mil partículas como teto prático na CPU, com upload do buffer a cada frame. Para jato de champagne, algumas centenas a poucos milhares bastam. **[fonte]** resultado de busca, sem página aberta.

### 2.2 Receita sugerida (para validar no jogo)

1. Jato principal: 150 a 400 partículas em um `InstancedMesh` (ou `Points` com sprite), com gravidade e velocidade inicial em cone. Movimento calculado na CPU ou no vertex shader, sem compute.
2. Espuma: quando a partícula toca o "chão" (altura da pista ou da plataforma), dispara um anel de 4 a 8 partículas brancas com vida curta e escala crescendo.
3. Tempo: a sacudida dispara o jato; após 1,5 a 2 s o emissor para e as partículas morrem em 1 s.
4. Não faça simulação de fluido. Estudos encontrados mostram que fluido completo é muito caro.
5. Benchmark não encontrado para esta combinação exata. **Medir no próprio jogo** antes de decidir.

---

## 3. Cenário vivo que conta a história do lugar

### 3.1 Técnicas de baixo custo

- **Silhuetas em camadas.** Faixas de montanha ou prédio em 2 a 3 planos com fog. Custo de geometria quase zero.
- **Impostores e billboards.** Billboards são quads que sempre olham para a câmera; impostor é um billboard de um objeto 3D pré-renderizado. Para árvores e prédios distantes, um tronco de textura de 64x64 já funciona porque o objeto ocupa poucos pixels. **[fonte]** https://threejs.org/manual/pages/billboards.html
- **Ganho medido de impostores.** Um teste de floresta com impostores octaédricos caiu de cerca de 6.500 render calls e 45 milhões de triângulos para cerca de 200 render calls e 150 mil triângulos. **[fonte]** https://discourse.threejs.org/t/a-forest-of-octahedral-impostors/85735
- **Armadilhas.** Um quad com bounding sphere mal ajustada pode fazer o frustum culling remover a floresta inteira quando a câmera olha para longe da origem. Mistura entre dois frames de impostor pode ficar errada se as silhuetas forem muito diferentes. **[fonte]** mesma página acima.
- **Vida ambiente com InstancedMesh.** Pássaros, fumaça e pessoas como instâncias de poucos triângulos, com animação por shader ou por tempo. Um objeto animado por instância custa pouco mais que um estático.

### 3.2 Como os jogos de mundo aberto fazem isso

- A Playground Games (Forza Horizon) grava som ambiente por bioma, com uma trilha ambiente específica por região. **[fonte]** https://www.ibtimes.co.uk/forza-horizon-ralph-fulton-interview-playground-360-386298 e https://www.gameshub.com/news/features/forza-horizon-5-lead-audio-designer-fraser-strachan-7360/
- O diretor criativo do Forza Horizon 5 cita as estradas do México como carregadas de história, e pede detalhes locais para o mundo não virar caricatura. **[fonte]** https://www.gameshub.com/news/features/forza-horizon-5-lead-audio-designer-fraser-strachan-7360/ (trecho de entrevista; ver a matéria completa).
- Para Horizon 6 (Japão), a equipe diz querer "mais que um cenário de cartão postal". **[fonte]** https://www.pcgamer.com/games/racing/the-team-wanted-to-present-more-than-a-postcard-or-a-backdrop-forza-horizon-6-devs-credit-road-trips-and-hot-wheels-dlc-for-upcoming-racer

Princípio que sai daqui: a história vem de **pequenos objetos que se repetem com variação** (roupa no varal, placa, lixo, caixa d'água), não de geometria grande.

### 3.3 Elementos por tipo de cenário

Os itens abaixo são de **[conhecimento geral]** sobre o Brasil. A pesquisa na web não trouxe lista de elementos de cenário brasileiros. A busca sobre sertão trouxe apenas trabalhos acadêmicos sobre casa de taipa e a relação da casa com a paisagem (ex.: UFPE, tese sobre genius loci sertanejo; artigo sobre Cedro Novo, Quixadá-CE, de 2026). Esses trabalhos são bons para checar detalhes. **[fonte]** https://repositorio.ufpe.br/jspui/bitstream/123456789/32968/1/TESE%20Ana%20Paula%20Sales%20Camur%c3%a7a%20Pinheiro.pdf

**Serra / montanha**
1. Casas de alvenaria com telhado de cerâmica e caixa d'água azul no alto do terraço.
2. Plantação em socalco (café, banana, bananeiras com folhas rasgadas pelo vento).
3. Estrada de terra com valetas e lama, cercada de vegetação densa.
4. Ponto de ônibus escolar amarelo e uma criança esperando.
5. Igreja matriz pequena com sino e torre branca no ponto mais alto.
6. Cerca de arame farpado com um cavalo ou vaca.
7. Fumaça de lenha saindo de uma casa, e fumaça de queimada ao longe.
8. Placa pintada à mão ("Bar do Zé", "Venda", "Café colonial").
9. Névoa baixa nas copas e cachoeira pequena ao fundo.
10. Antena de rádio e um poste de energia com fios puxados em diagonal.

**Porto**
1. Guindastes e pórticos com contêineres empilhados (cores diferentes, nomes de armadores).
2. Barcos de pesca de madeira com redes secando nas laterais.
3. Caminhões fazendo fila com motorista fumando encostado na cabine.
4. Armazéns antigos com pintura desbotada e portas de enrolar.
5. Trapiche com pescadores e caixas de isopor.
6. Farol ou sinal luminoso de entrada do porto piscando.
7. Pilha de sacas e paletes, e uma empilhadeira.
8. Peixaria com gelo e placa escrita à mão.
9. Gaivotas e cheiro de maresia (visual: gaivotas em revoada).
10. Bar de porto com mesa na calçada e cerveja em garrafa.

**Litoral / praia**
1. Barraca de coco verde com toldo listrado e placa de preço.
2. Bandeira de salva-vidas (vermelha e amarela) e torre de vigia.
3. Calçadão com postes de luz e cadeiras de praia alugadas.
4. Surfistas com prancha de isopor e um carro com rack de prancha.
5. Ambulantes com carrinho de milho ou de queijo coalho na brasa.
6. Barracas de praia com guarda-sol de palha e cadeiras de plástico.
7. Bar de quiosque com caixa de som e bandeira de time.
8. Varal de biquínis e toalhas em cima de uma casa de dois andares.
9. Barco de pesca na areia e rede de pesca estendida.
10. Pichação e grafite com "Praia" e nome local, e um poste com fiação aérea.

**Sertão brasileiro**
1. Casa de taipa caiada, com porta de madeira e janela pequena.
2. Cacto mandacaru e xique-xique no caminho, e cerca de galhos secos.
3. Açude ou barragem seco, com rachaduras na terra e marca da cota da água.
4. Caminhão-pipa parado perto de uma cisterna de placas de cimento.
5. Cabras e bodes soltos perto da casa.
6. Carro de som ou moto com alto-falante anunciando feira.
7. Feira de rua com barraca de couro, chapéu de palha e cordel pendurado.
8. Igreja de pedra ou capela pequena com cruzeiro.
9. Roupa estendida em arame no quintal, com varal de corda e balde de plástico.
10. Árvore de umbu ou juazeiro sozinha no horizonte, e poeira em redemoinho.

**Cidade à noite**
1. Letreiro de neon em fachada de bar, com uma letra piscando.
2. Janelas acesas com silhueta de pessoas e TV ligada.
3. Varal de roupa em sacada, com lençol balançando.
4. Ambulantes com carrinho de pastel e isopor com gelo.
5. Moto de entrega parada no semáforo, com baú colorido.
6. Outdoor de cerveja, eleitoral ou de loja com luz forte.
7. Ponto de ônibus lotado e placa com número de linha.
8. Viatura com giroflex passando ao longe (luz vermelha e azul no asfalto molhado).
9. Pichação em muro e portão de ferro com grade.
10. Poças de chuva refletindo os neons (ver efeito de água na pista, abaixo).

**Rodovia**
1. Placa de km e de cidade com seta, e placa de "pedágio à frente".
2. Posto de combustível com bandeira, loja de conveniência e caminhoneiros estacionados.
3. Caminhão-tanque, carreta de grãos e ônibus interestadual com nome de empresa.
4. Barraca de beira de estrada com garrafa térmica e cadeira de plástico.
5. Ponte pequena com guarda-corpo de concreto e rio abaixo.
6. Trevo com placa de cidade e um carro parado no acostamento com capô aberto.
7. Balança rodoviária com placa "Pare".
8. Viaduto com outdoor e grafite de caminhoneiro.
9. Barreiras de chuva e acostamento com lama e pneus gastos.
10. Caminhão de guincho e um carro fora da pista com triângulo sinalizador.

---

## 4. Recomendações (lista curta)

1. **Pódio:** usar o roteiro real de 1.1 (retorno ao parc fermé, saída do carro, pesagem, troféus, hinos, champagne) como sequência de câmera e estado de jogo. A animação do jato é um emissor de 150 a 400 partículas com sacudida de 0,3 a 0,6 s e espuma por evento de impacto, sem fluido.
2. **Espuma:** fazer o anel de espuma com sub-emissor disparado no impacto. Não ler dados de volta da GPU a cada frame.
3. **Mundo distante:** camadas de silhueta com fog e impostores para árvores e prédios, medindo draw calls antes e depois.
4. **Vida ambiente:** colocar 10 elementos por bioma (lista da seção 3.3) como InstancedMesh com poucos triângulos. Repetição com variação de cor e posição.
5. **Pendências antes de implementar:** confirmar em vídeo se F1 25 e GT7 têm pódio com champagne; medir o custo de cada elemento em um navegador comum; e validar a lista brasileira com fotos de referência.

---

## Fontes principais consultadas
- https://www.autosport.com/f1/news/how-spraying-champagne-became-a-tradition-on-the-f1-podium/10646556/
- https://www.autosport.com/f1/news/150351/how-f1-podium-procedure-will-work-in-austria
- https://www.fia.com/system/files/decision-document/2026_austrian_grand_prix_-_post-race_procedure.pdf (citado em busca, não aberto)
- https://tympanus.net/codrops/2026/12/22/the-spark
- https://threejs.org/manual/pages/billboards.html
- https://discourse.threejs.org/t/a-forest-of-octahedral-impostors/85735
- https://discourse.threejs.org/t/unlit-water-shader-with-foam/11641/7
- https://newkrok.github.io/three-particles/api/
- https://www.ibtimes.co.uk/forza-horizon-ralph-fulton-interview-playground-360-386298
- https://www.gameshub.com/news/features/forza-horizon-5-lead-audio-designer-fraser-strachan-7360/
- https://repositorio.ufpe.br/jspui/bitstream/123456789/32968/1/TESE%20Ana%20Paula%20Sales%20Camur%c3%a7a%20Pinheiro.pdf
