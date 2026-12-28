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
}

export type Efeito = keyof typeof EFEITOS

export const NOME_EFEITO: Record<Efeito, string> = {
  rayleigh: "Azul da distância",
  encostas: "Rocha nas encostas",
  interiores: "Salas atrás das janelas",
  raios: "Raios de sol",
  diamantes: "Diamantes no nitro",
  fitas: "Fitas de ar na asa",
}

// para fotografar o antes: "autodash-v4-sem-efeitos" no localStorage com os nomes separados por vírgula
try {
  const sem = globalThis.localStorage?.getItem("autodash-v4-sem-efeitos")
  if (sem) for (const k of sem.split(",")) if (k in EFEITOS) EFEITOS[k as Efeito] = false
} catch { /* sem localStorage (testes) */ }
