// AutoDash V4 — o mapa da trilha da abertura: onde cada pancada da música cai no tempo do filme.
//
// Dono, 26/12: "falta a música ter os 'Breaks!' junto com os carros [...] falta você encaixar a
// animação na música, não ao contrário" e "talvez compensa usar só a Metal intro e estender ela".
// A trilha é uma faixa só, "Metal - Metal Music" (JonasBlakewood, Pixabay), remontada a partir dos
// compassos dela mesma no tamanho do filme (tools/som/trilha_abertura.py), com 6,04 s de silêncio
// na frente para o arquivo andar no tempo do filme (o segundo 0 do arquivo é o 0 do filme). Dono,
// depois de ver o filme gravado: "a música poderia começar um pouquinho depois para quando ela entra
// com tudo [...] na hora que eles estão começando o drift na primeira curva" e "a versão estendida
// [...] tá cortando no meio ao invés de uma troca sutil": o filme abre só com os motores, a banda
// entra inteira quando o RAIJIN atravessa e abre o trem do Cruzamento, e as repetições só voltam
// do fim da frase (k19) para k12, que é quase igual ao compasso que viria (tools/som/emendas_abertura.py
// mede cada emenda contra os tempos fortes comuns da original). A 180 BPM, um tempo é 1/3 s e um
// compasso 4/3 s; todo pedaço do arranjo tem compassos inteiros, então a grade é uma só do começo
// ao fim: o tempo `n` cai em `zero + n/3` s (a primeira tomada acaba num tempo; as outras duram
// terços de segundo e cortam nos tempos).
//
// O arranjo, em compassos do filme (compasso 0 = a quebra da intro), medido no arquivo:
//   6,04 s       a subida da intro (a faixa começa)
//   c0  7,83 s   a quebra: a guitarra picotada em colcheias (um compasso)
//   c7  17,16 s  o riser
//   c8  18,49 s  a ENTRADA da banda inteira (a maior pancada da música): o trem do Cruzamento
//   c12, c16, c20  viradas de frase (em c20, a primeira volta para k12, sem emenda que se ouça)
//   c24 39,83 s  a PARADA: uma pancada e o silêncio até o fim do compasso
//   c25 41,16 s  a banda volta de uma vez
//   c29, c33, c37  viradas de frase (em c33, a segunda volta)
//   c41 62,49 s  o último compasso
//   c42 63,83 s  o ACORDE FINAL, soando até ~65,7 s
// E o filme vem atrás (COREOGRAFIA, em abertura.ts): os quatro do Cruzamento, das Lanternas e da
// Estação atravessam um por tempo; o RAIJIN tira o pé na parada (o flutter no silêncio); o nome do
// jogo cai no acorde final.

/** O andamento e o primeiro tempo da grade (s do filme). */
export const GRADE = { bpm: 180, zero: 7.826 }

/** s do filme do tempo `n` da grade (fração: a colcheia, 0,5). */
export const tempo = (n: number) => GRADE.zero + n * 60 / GRADE.bpm
/** s do filme do compasso `c` (4 tempos). */
export const compasso = (c: number) => tempo(4 * c)

/**
 * s do chute do drift (a mão puxada e o volante para o outro lado) até a traseira passar de 25°
 * (medido na corrida do filme: 0,50 a 0,62 s). O que se vê é o carro atravessando, então o chute
 * vem esse tanto antes da pancada (`chuteNo`).
 */
export const ATRAVESSA = 0.55
/** s do chute para o carro atravessar de lado no tempo `n`. */
export const chuteNo = (n: number) => tempo(n) - ATRAVESSA

/** As pancadas da trilha (s do filme). */
export const MAPA = {
  subida: 6.043,
  quebra: compasso(0),
  riser: compasso(7),
  entrada: compasso(8),
  /** As viradas de frase com a banda tocando. */
  frases: [12, 16, 20, 29, 33, 37].map(compasso),
  /** As voltas do arranjo (k19 → k12): o teste da música confere que caem em viradas de frase. */
  voltas: [20, 33].map(compasso),
  parada: compasso(24),
  voltaDaParada: compasso(25),
  ultimo: compasso(41),
  acordeFinal: compasso(42),
  /** O fim do arquivo (o acorde morrendo). */
  fim: 65.73,
} as const
