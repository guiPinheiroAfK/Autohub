# Estética dos carros: o que cada disciplina tem e o que entra na garagem
Status: concluído (16/12)

Pedido do dono (16/12): levantar carros de rali, drift, Le Mans etc., eventos com equipes e
customizações bem aprofundadas, fazer a estética e dar uma leve mudada na tela de
customização, "pq ela fica um pouco confusa".

Regra que continua: **só desenho**. Nada daqui muda a física (decisão C2), e todas as marcas
são inventadas.

## O que identifica cada disciplina (o que o olho reconhece de longe)

**Endurance / Le Mans**
- **Painel do número na cor da categoria.** É o ACO desde 2010: o fundo vermelho é da
  Hypercar, o azul do LMP2 e o laranja do LMGT3, sempre com o número em branco. O número é livre
  (1 a 999) e a fonte é da equipe.
  ([24h Le Mans, como reconhecer](https://www.24h-lemans.com/en/news/24-hours-of-le-mans-how-to-recognise-the-hypercars-57555),
  [como reconhecer da arquibancada](https://24h-lemans.com/en/news/how-can-fans-recognise-the-different-cars-in-the-24-hours-of-le-mans-from-trackside-49532))
- **Faróis amarelos** nos GT (tradição francesa) e a **barbatana** em cima da tampa do motor nos
  protótipos.
- **Pintura livre.** O que fica parecido entre os carros é o painel; a pintura varia muito, como
  as 15 faixas da Porsche em 2023
  ([Porsche 963](https://newsroom.porsche.com/en/2023/motorsports/porsche-963-special-livery-24-hours-le-mans-32172.html)).

**GT / Super GT / DTM**
- **Faixa no alto do para-brisa.** No Super GT ela vem com os faróis e o painel do número,
  brancos no GT500 e amarelos no GT300
  ([Super GT](https://Www.wikipedia.org/wiki/SuperGT)).
- **Aero agressivo:** lábio, canards e asa grande.

**Rali (WRC e regionais)**
- **Placas de porta.** O regulamento prevê o número e a publicidade na porta da frente, no vidro
  de trás, nos vidros laterais, no teto e na placa da frente
  ([FIA WRC 2019](https://www.fia.com/sites/default/files/2019_wrc_sporting_regulations_12122018.pdf),
  [placas e números](https://autorally.lv/files/r145/Numbers-advertising_ex-en-v3.pdf)).
- **Faixa no para-brisa** e **número no teto.**
- **Peças:** lameiros atrás das rodas, a cápsula de faróis auxiliares na frente (a noite e as
  especiais longas) e a tomada de ar no teto.
- **Carro mais alto,** com folga entre o pneu e o para-lama. As rodas costumam ser brancas ou
  douradas, e os raios abertos.

**Drift (Formula Drift e afins)**
- **Stance:** carro baixo, cambagem negativa e a roda saindo do para-lama
  ([10 mods do drift profissional](https://news.formulad.com/2019/fd-news/10-car-mods-used-for-professional-drifting/)).
- **Widebody e asa alta.**
- **Pintura muito marcada,** porque o visual pesa para os juízes. Até o itasha (desenhos)
  aparece. Sem a pintura, muitos carros de drift ficam iguais
  ([Speedhunters](https://www.speedhunters.com/?p=550740)).
- **Ganchos de reboque coloridos,** letras brancas no pneu e chamas no escapamento.

**Stock car / NASCAR**
- **O número enorme na porta,** sem placa, contornado.
- **O número no teto,** para a câmera do helicóptero.
- **Adesivos de patrocinador** em toda a lateral.

**Time attack**
- **Asa enorme em pescoço alto, lábio grande, canards e ganchos.**

## Como os jogos organizam a customização (e por que a nossa confunde)

- **Forza:** o menu do carro separa as categorias numa barra no alto, e no editor as camadas
  ficam numa pilha à esquerda. Cada mudança mostra a peça na prévia
  ([GTPlanet, FH5](https://gtplanet.net/forza-horizon-5s-new-livery-editor-revealed)).
- **Need for Speed Unbound:** o estilo fica separado do desempenho, e o estilo se divide em
  carroceria, rodas, adesivos e efeitos
  ([EA](https://ea.com/games/need-for-speed/need-for-speed-unbound/about/customization),
  [autoevolution](https://www.autoevolution.com/news/everything-you-can-customize-in-need-for-speed-unbound-202404.html)).

**O que confundia na nossa garagem (Garagem.tsx, até 16/12)**
1. **"Prontos" e "Equipe" ficavam dentro da aba Pintura.** Escolher um pronto mudava as rodas, a
   asa e o adesivo, coisas de outras abas, sem avisar.
2. **A equipe sumia sem aviso.** Escolher uma cor tirava a pintura de equipe; só a dica, em
   letra pequena, dizia que a equipe mandava nas cores.
3. **Não tinha volta.** Não havia desfazer nem "voltar ao de fábrica": um pronto clicado sem
   querer apagava a receita.
4. **A aba Adesivos misturava o desenho com o número,** e o número não tinha estilo.

## O que entra (VisualCarro, campos novos, todos com padrão)

| Campo | Opções | Aba |
|---|---|---|
| `painel` | Círculo · Hypercar (vermelho) · Protótipo (azul) · GT (laranja) · Rali (placa de porta) · Stock (número grande e no teto) | Decoração |
| `parabrisa` | Sem · Branca · Preta · Na cor do detalhe | Decoração |
| `farol` | Branco · Amarelo · Xenônio | Decoração |
| `extras` (vários) | Lameiros · Faroletes de rali · Tomada no teto · Barbatana · Ganchos | Peças |
| `altura` | De fábrica · Rebaixado · Stance (baixo e com cambagem) · Rali (alto) | Rodas |
| `letraPneu` | Sem · Branca · Amarela | Rodas |
| `vidro` | De fábrica · Fumê · Claro · Espelhado | Pintura |

**Estilos prontos por disciplina** (a aba nova "Estilo", a primeira): Le Mans Hypercar, GT
Endurance, Rali, Drift, Stock, Time attack, mais os prontos de antes (Clássico, Furtivo...). Cada
um é uma receita completa. A equipe fica na mesma aba, com um aviso claro de que ela manda nas
cores e um botão para tirá-la.

**Na tela:** cinco abas (Estilo · Pintura · Rodas · Peças · Decoração), os botões **Desfazer**
e **De fábrica** no alto, e um resumo do estilo atual.

**Custo:** o número no teto é uma placa com textura (1 chamada) e as faixas e as peças novas
entram nas malhas que já existem. O carro continua bem abaixo de 5000 triângulos.
