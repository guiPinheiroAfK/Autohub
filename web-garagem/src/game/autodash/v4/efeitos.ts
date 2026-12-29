// AutoDash V4 — os efeitos do vídeo dos 12 termos (dono, 28/12: "pode fazer os 6"), cada um com a
// sua chave. O jogo liga todos; a cena de comparação (pages/AutoDashV4GraficosPage) desliga um por
// um para mostrar o antes e o depois. As chaves valem na montagem da cena: quem muda uma remonta.
export const EFEITOS = {
  /** O longe puxa para o azul do céu antes de sumir na neblina (rayleigh.ts). */
  rayleigh: true,
  /** A encosta íngreme vira rocha; o plano fica grama, terra ou neve (encostas.ts). */
  encostas: true,
  /** Uma sala atrás de cada janela acesa (interiores.ts). */
  interiores: true,
  /** Fachos de sol entrando pela janela do Quarto e no pôr do sol (raios3d.ts). */
  raios: true,
  /** Os losangos de luz no fogo do nitro (diamantes no escape3d / render3d). */
  diamantes: true,
  /** As fitas de ar nas pontas da asa em alta velocidade na chuva (fitas3d.ts). */
  fitas: true,
  /** Gotas na lente da câmera de fora, na chuva (acabamento.ts `GOTAS`; dono, 28/12, do vídeo dos 12 termos). */
  gotas: true,
  /** O asfalto molhado espelhando carros, postes e árvores (espelho3d.ts, só no Alto). */
  espelho: true,
  /** O céu carregado: o teto de nuvens baixo e cinza na chuva e na neve (nuvens3d.ts). */
  nuvens: true,
  /** O cone de luz dos refletores no ar, de noite (refletores3d.ts). */
  refletores: true,
  /** O sol no céu: o disco, o halo e o horizonte claro do lado dele (cenario-ceu.ts). */
  sol: true,
  /** As nuvens de longe iluminadas pelo sol e andando com o vento (cenario-ceu.ts). */
  nuvensLonge: true,
  /** As montanhas de relevo: cristas, vales, cor por altura, neve e luz do sol (cenario-ceu.ts). */
  montanhas: true,
  /** A mata: espécies, bosques com clareira, arbustos e mais densa no Médio/Alto (mata3d.ts). */
  mata: true,
  /** A beira da pista: guard-rail nas curvas, placas de freada 300/200/100, e na Serra muretas, arrimo e mirante (beira3d.ts). */
  beira: true,
  /** A estação e o tempo em tudo: neve na mata e na brita, guard-rail e pedra molhados, neve no guard-rail e nas muretas (melhoria 5). */
  estacoes: true,
}

export type Efeito = keyof typeof EFEITOS

export const NOME_EFEITO: Record<Efeito, string> = {
  rayleigh: "Azul da distância",
  encostas: "Rocha nas encostas",
  interiores: "Salas atrás das janelas",
  raios: "Raios de sol",
  diamantes: "Diamantes no nitro",
  fitas: "Fitas de ar na asa",
  gotas: "Gotas na lente",
  espelho: "Asfalto espelho",
  nuvens: "Céu carregado",
  refletores: "Facho dos refletores",
  sol: "Sol no céu",
  nuvensLonge: "Nuvens com luz e vento",
  montanhas: "Montanhas de relevo",
  mata: "Mata densa e variada",
  beira: "Guard-rail, placas e muretas",
  estacoes: "Estação e clima em tudo",
}

// para fotografar o antes: "autodash-v4-sem-efeitos" no localStorage com os nomes separados por vírgula
try {
  const sem = globalThis.localStorage?.getItem("autodash-v4-sem-efeitos")
  if (sem) for (const k of sem.split(",")) if (k in EFEITOS) EFEITOS[k as Efeito] = false
} catch { /* sem localStorage (testes) */ }
