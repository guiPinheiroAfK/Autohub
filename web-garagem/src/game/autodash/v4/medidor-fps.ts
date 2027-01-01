// AutoDash V4 — o medidor de FPS (30/12). O dono: "analisar os FPS em cada mudança que foi feita,
// e realmente entender o que está dando gargalo. Depois medir o quanto isso realmente influenciou".
//
// F4 (só no deploy preview e no dev): o jogo segue rodando e o medidor liga e desliga, uma de cada
// vez, cada parte do desenho (o nível inteiro, o acabamento, a oclusão, o antisserrilhado, as
// sombras, a resolução, o espelho da chuva, o retrovisor, o HUD, grupos do cenário...). Entre um
// caso e outro mede de novo a base, e cada caso é comparado com a média das bases vizinhas (o
// notebook esquenta e o número anda sozinho).
//
// Por que não o fps da tela: com o vsync de 144 Hz, um quadro de 7 a 13,9 ms dá o mesmo intervalo
// (dois toques do monitor), e uma melhora de 2 ms some. Por isso cada quadro medido termina
// esperando a placa (`readPixels` de 1 pixel) e o medidor guarda três tempos:
// - cpu: o trabalho do jogo e dos comandos (até antes de esperar a placa);
// - placa: o que a placa ainda tinha para fazer depois disso (o total menos a cpu);
// - total: os dois em fila. Sem vsync, o jogo roda perto do maior dos dois (cpu e placa correm juntas).
// No fim, a tabela fica na tela com um botão para copiar.
// A guia saiu da tela (o dono troca de guia no serviço): o navegador para o jogo, o medidor pausa
// e, na volta, refaz do começo (com o aquecimento) só a medida que foi cortada.
import { type Object3D, Vector2 } from "three"
import { NIVEIS, type ConfigGrafica, type NivelGrafico } from "./graficos"
import type { Cena3D } from "./render3d"

/** Quanto cada medida dura (ms): o aquecimento (shaders, texturas, o clima) não entra. */
export const MEDIDOR = { aquece: 900, mede: 1400, rodadas: 2 }

/** O que o medidor mexe no jogo (jogo.ts monta, com os privados dele). */
export interface AlvoDoMedidor {
  cena: Cena3D
  nivel(): NivelGrafico
  trocarNivel(n: NivelGrafico): void
  ajustar(): void
  semHud(v: boolean): void
  semDesenho(v: boolean): void
  toque: boolean
  /** Os buracos do som até agora (som.ts `buracos`); null sem a conta do navegador. */
  buracos(): number | null
}

export interface CasoDoMedidor { nome: string; liga(): void; desliga(): void }

interface Medida { cpu: number; placa: number; total: number; chamadas: number; buracos: number }
export interface LinhaDoMedidor { nome: string; cpu: number; placa: number; total: number; chamadas: number; buracos: number; ganho: number }

/** Mediana (a média estoura com um quadro que pegou a coleta de lixo). */
function mediana(v: number[]) {
  if (!v.length) return 0
  const s = [...v].sort((a, b) => a - b)
  return s[s.length >> 1]
}

/** Os grupos da cena para esconder (as peças de carro ficam de fora: o jogador é o mesmo em todo caso). */
export function gruposDaCena(cena: Cena3D) {
  const instancias: Object3D[] = [], transparentes: Object3D[] = [], grandes: Object3D[] = [], ceu: Object3D[] = []
  const carros = new Set<Object3D>([...cena.carrosRivais])
  for (const o of cena.scene.children) {
    if (carros.has(o) || o.userData.raioRoda !== undefined) continue
    o.traverse((m) => {
      const malha = m as Object3D & { isMesh?: boolean; isInstancedMesh?: boolean; material?: { transparent?: boolean; side?: number } | { transparent?: boolean; side?: number }[]; geometry?: { boundingSphere: { radius: number } | null; computeBoundingSphere(): void } }
      if (!malha.isMesh || !malha.visible) return
      const mat = Array.isArray(malha.material) ? malha.material[0] : malha.material
      if (mat?.side === 1 && /c[eé]u|sky/i.test(m.name + (m.parent?.name ?? ""))) { ceu.push(m); return }
      if (mat?.transparent) { transparentes.push(m); return }
      if (malha.isInstancedMesh) { instancias.push(m); return }
      const g = malha.geometry
      if (g && !g.boundingSphere) g.computeBoundingSphere()
      if ((g?.boundingSphere?.radius ?? 0) > 150) grandes.push(m)
    })
  }
  return { instancias, transparentes, grandes, ceu }
}

/** Os casos que valem no nível de agora (o que já está desligado nele não entra). */
export function casosDoMedidor(a: AlvoDoMedidor): CasoDoMedidor[] {
  const casos: CasoDoMedidor[] = [], n0 = a.nivel(), lado = a.toque ? "toque" : "mesa"
  const outro: NivelGrafico = n0 === "medio" ? "alto" : "medio"
  // uma chave do nível: muda a tabela e passa por outro nível para o Three refazer tudo
  const chave = (nome: string, muda: Partial<ConfigGrafica>) => {
    const cfg = NIVEIS[n0], antes: Partial<ConfigGrafica> = {}
    for (const k of Object.keys(muda) as (keyof ConfigGrafica)[]) (antes as Record<string, unknown>)[k] = cfg[k]
    const aplicar = (v: Partial<ConfigGrafica>) => { Object.assign(cfg, v); a.trocarNivel(outro); a.trocarNivel(n0) }
    casos.push({ nome, liga: () => aplicar(muda), desliga: () => aplicar(antes) })
  }
  const cfg = NIVEIS[n0]
  if (n0 !== "baixo") {
    for (const n of ["baixo", "medio"] as const) if (n !== n0) casos.push({ nome: `nível ${n === "baixo" ? "Baixo" : "Médio"} inteiro`, liga: () => a.trocarNivel(n), desliga: () => a.trocarNivel(n0) })
    if (cfg.posProcesso) chave("sem acabamento (pós-processo)", { posProcesso: false })
    if (cfg.ao) chave("sem oclusão (AO)", { ao: false })
    if (cfg.bloom) chave("sem brilho (bloom)", { bloom: false })
    if (cfg.borrao) chave("sem borrão de velocidade", { borrao: false })
    if (cfg.sombras) chave("sem sombras reais", { sombras: false })
    if (cfg.amostras[lado] > 2) chave("antisserrilhado 2×", { amostras: { ...cfg.amostras, [lado]: 2 } })
    if (cfg.amostras[lado] > 0) chave("sem antisserrilhado", { amostras: { ...cfg.amostras, [lado]: 0 } })
    if (cfg.farolVivo) chave("sem facho vivo dos faróis", { farolVivo: false })
    // os pequenos juntos (dono, 30/12: "juntar várias delas pra ver se realmente tem algum efeito")
    const pequenos: Partial<ConfigGrafica> = {}
    if (cfg.sombras) pequenos.sombras = false
    if (cfg.bloom) pequenos.bloom = false
    if (cfg.farolVivo) pequenos.farolVivo = false
    if (Object.keys(pequenos).length > 1) chave("pacote de pequenas: sem sombras, brilho e facho", pequenos)
  }
  if ((window.devicePixelRatio || 1) > 1 && cfg.pixel[lado] > 1) chave(`1 pixel por pixel (tela em ${window.devicePixelRatio}×)`, { pixel: { ...cfg.pixel, [lado]: 1 } })
  for (const e of [0.85, 0.7, 0.5]) {
    let antes = 1
    casos.push({ nome: `resolução ${Math.round(e * 100)}%`, liga: () => { antes = a.cena.escala; a.cena.escala = e; a.ajustar() }, desliga: () => { a.cena.escala = antes; a.ajustar() } })
  }
  if (a.cena.temEspelho) casos.push({ nome: "sem espelho da chuva", liga: () => { a.cena.espelhoLigado = false }, desliga: () => { a.cena.espelhoLigado = true } })
  if (a.cena.retrovisorLigado) casos.push({ nome: "sem retrovisor", liga: () => { a.cena.retrovisorLigado = false }, desliga: () => { a.cena.retrovisorLigado = true } })
  casos.push({ nome: "sem HUD", liga: () => a.semHud(true), desliga: () => a.semHud(false) })
  const g = gruposDaCena(a.cena), esconde = (nome: string, lista: readonly Object3D[]) => {
    if (lista.length) casos.push({ nome: `${nome} (${lista.length})`, liga: () => { a.cena.ocultos = lista }, desliga: () => { a.cena.ocultos = [] } })
  }
  esconde("sem rivais", a.cena.carrosRivais)
  esconde("sem instâncias: árvores, torcida, postes...", g.instancias)
  esconde("sem transparentes: alambrado, faixas, vidro...", g.transparentes)
  esconde("sem cenário grande: terreno, morros, prédios", g.grandes)
  esconde("sem céu", g.ceu)
  casos.push({ nome: "sem desenhar nada (só o jogo)", liga: () => a.semDesenho(true), desliga: () => a.semDesenho(false) })
  return casos
}

/**
 * Passa pela fila base, caso 1, base, caso 2, ..., base, em `MEDIDOR.rodadas` rodadas (a segunda
 * de trás para a frente, para o aquecimento do notebook não pender para um lado). `quadro` é chamado pelo jogo no fim de
 * cada quadro já esperado pela placa; devolve false quando acabou.
 */
export class MedidorFps {
  readonly casos: CasoDoMedidor[]
  /** A ordem das medidas: o índice do caso em cada etapa. */
  private readonly fila: number[]
  private etapa = 0
  private desde = performance.now()
  private amostras = { cpu: [] as number[], total: [] as number[], chamadas: [] as number[] }
  private bases: Medida[] = []
  private medidas: Medida[] = []
  private naBase = true
  readonly painel: HTMLDivElement
  linhas: LinhaDoMedidor[] | null = null
  private readonly cabecalho: string
  private readonly escalaAntes: number
  private readonly alvo: AlvoDoMedidor
  private buracosEm = 0

  /** `rodadas`: quantas vezes passa por todos (a abertura usa mais: cada tomada pesa diferente). */
  constructor(alvo: AlvoDoMedidor, casos?: CasoDoMedidor[], rodadas = MEDIDOR.rodadas) {
    this.alvo = alvo
    this.casos = casos ?? casosDoMedidor(alvo)
    const ida = this.casos.map((_, i) => i)
    this.fila = Array.from({ length: rodadas }, (_, r) => r % 2 ? [...ida].reverse() : ida).flat()
    // a resolução inteira durante a medida (a escala automática fica parada; jogo.ts)
    this.escalaAntes = alvo.cena.escala
    alvo.cena.escala = 1; alvo.ajustar()
    const r = alvo.cena.renderer, gl = r.getContext(), info = gl.getExtension("WEBGL_debug_renderer_info")
    const placa = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "?"
    const tam = r.getDrawingBufferSize(new Vector2())
    this.cabecalho = `AutoDash V4 · medidor de FPS · ${new Date().toLocaleString("pt-BR")}\nplaca: ${placa}\nnível ${alvo.nivel()} · tela ${tam.x}×${tam.y} px (${window.devicePixelRatio}× do Windows) · ${navigator.hardwareConcurrency} núcleos`
    document.getElementById("medidor-fps")?.remove() // a tabela da medida anterior
    this.painel = document.createElement("div")
    this.painel.id = "medidor-fps"
    Object.assign(this.painel.style, {
      position: "fixed", right: "12px", top: "12px", zIndex: "9999", maxWidth: "min(720px, 96vw)", maxHeight: "92vh", overflow: "auto",
      background: "rgba(8,10,14,0.92)", color: "#d9f99d", font: "12px/1.45 ui-monospace, Consolas, monospace", padding: "10px 12px",
      borderRadius: "8px", whiteSpace: "pre", pointerEvents: "auto",
    } satisfies Partial<CSSStyleDeclaration>)
    document.body.appendChild(this.painel)
    document.addEventListener("visibilitychange", this.aoMudarGuia)
    this.escrever()
  }

  /** Quantas vezes a guia saiu da tela no meio (cada uma refaz a medida cortada). */
  private pausas = 0
  private pausado = typeof document !== "undefined" && document.hidden
  private readonly aoMudarGuia = () => {
    if (document.hidden) { if (!this.pausado && !this.linhas) this.pausas++; this.pausado = true; return }
    if (!this.pausado) return
    // de volta: a medida cortada começa de novo, com o caso (ou a base) que já estava ligado
    this.pausado = false
    this.amostras = { cpu: [], total: [], chamadas: [] }
    this.desde = performance.now()
    this.escrever()
  }

  /** Um quadro medido (ms): cpu até antes de esperar a placa, total depois da espera; e as chamadas de desenho. */
  quadro(cpu: number, total: number, chamadas: number): boolean {
    if (this.linhas) return false
    if (this.pausado) return true
    const t = performance.now() - this.desde
    if (t >= MEDIDOR.aquece && !this.amostras.cpu.length) this.buracosEm = this.alvo.buracos() ?? 0
    if (t >= MEDIDOR.aquece) { this.amostras.cpu.push(cpu); this.amostras.total.push(total); this.amostras.chamadas.push(chamadas) }
    if (t < MEDIDOR.aquece + MEDIDOR.mede) return true
    const c = mediana(this.amostras.cpu), tt = mediana(this.amostras.total)
    const m: Medida = { cpu: c, total: tt, placa: Math.max(0, tt - c), chamadas: mediana(this.amostras.chamadas), buracos: (this.alvo.buracos() ?? 0) - this.buracosEm }
    this.amostras = { cpu: [], total: [], chamadas: [] }
    if (this.naBase) {
      this.bases.push(m)
      if (this.etapa >= this.fila.length) { this.fechar(); return false }
      this.casos[this.fila[this.etapa]].liga(); this.naBase = false
    } else {
      this.medidas.push(m)
      this.casos[this.fila[this.etapa]].desliga(); this.etapa++; this.naBase = true
    }
    this.desde = performance.now()
    this.escrever()
    return true
  }

  /** Para no meio (F4 de novo): desfaz o caso que estava ligado. */
  parar() {
    document.removeEventListener("visibilitychange", this.aoMudarGuia)
    if (!this.naBase && this.etapa < this.fila.length) this.casos[this.fila[this.etapa]].desliga()
    this.devolverEscala()
    this.painel.remove()
  }

  private devolverEscala() { this.alvo.cena.escala = this.escalaAntes; this.alvo.ajustar() }

  private fechar() {
    document.removeEventListener("visibilitychange", this.aoMudarGuia)
    this.devolverEscala()
    const b = this.bases, junta = this.casos.map(() => [] as (Medida & { ganho: number })[])
    this.medidas.forEach((m, k) => junta[this.fila[k]].push({ ...m, ganho: (b[k].total + b[k + 1].total) / 2 - m.total }))
    const media = (v: number[]) => v.reduce((s, x) => s + x, 0) / Math.max(1, v.length)
    this.linhas = this.casos.map((c, i) => {
      const v = junta[i]
      return { nome: c.nome, cpu: media(v.map((x) => x.cpu)), placa: media(v.map((x) => x.placa)), total: media(v.map((x) => x.total)), chamadas: media(v.map((x) => x.chamadas)), buracos: v.reduce((s, x) => s + x.buracos, 0), ganho: media(v.map((x) => x.ganho)) }
    })
    this.escrever()
  }

  /** A tabela em texto (o que o botão copia). */
  texto() {
    const f = (x: number) => x.toFixed(2).padStart(6)
    const b = this.bases, base = b.length ? { cpu: mediana(b.map((x) => x.cpu)), placa: mediana(b.map((x) => x.placa)), total: mediana(b.map((x) => x.total)) } : null
    const linhas = [this.cabecalho, ""]
    if (this.pausas) linhas.splice(1, 0, `a guia saiu da tela ${this.pausas}× no meio; cada medida cortada foi refeita`)
    if (base) {
      const lim = Math.max(base.cpu, base.placa)
      linhas.push(`BASE        cpu ${f(base.cpu)} ms · placa ${f(base.placa)} ms · em fila ${f(base.total)} ms · ${Math.round(mediana(b.map((x) => x.chamadas)))} chamadas · som: ${b.reduce((s, x) => s + x.buracos, 0)} buracos nas bases`)
      linhas.push(`            sem vsync daria ~${Math.round(1000 / lim)} fps; o gargalo é a ${base.cpu >= base.placa ? "CPU" : "PLACA"}`)
      linhas.push(`            bases: ${b.map((x) => x.total.toFixed(1)).join(" ")}`, "")
    }
    if (this.linhas) {
      linhas.push("ganho (ms)   cpu   placa  total  chamadas  buracos  caso")
      for (const l of [...this.linhas].sort((x, y) => y.ganho - x.ganho)) linhas.push(`${f(l.ganho)}  ${f(l.cpu)} ${f(l.placa)} ${f(l.total)}  ${String(Math.round(l.chamadas)).padStart(6)}  ${String(l.buracos).padStart(7)}   ${l.nome}`)
      linhas.push("", "ganho: quanto o quadro em fila (cpu + placa) caiu contra as bases vizinhas;")
      linhas.push("abaixo de ~0,3 ms é ruído. buracos: as vezes que o som atrasou (o estalo).")
      linhas.push("Copie e mande para o Claude.")
    } else {
      const atual = this.etapa < this.fila.length ? this.casos[this.fila[this.etapa]].nome : "a última base"
      if (this.pausado) linhas.push("PAUSADO: a guia saiu da tela. Volte para ela e a medida recomeça sozinha.")
      linhas.push(`medindo ${this.naBase ? "a base" : atual} (${this.etapa + 1}/${this.fila.length}) — não mexa;`)
      linhas.push(`faltam ~${Math.ceil(((this.fila.length - this.etapa) * 2 + 1) * (MEDIDOR.aquece + MEDIDOR.mede) / 1000)} s. F4 para parar.`)
    }
    return linhas.join("\n")
  }

  private escrever() {
    this.painel.textContent = this.texto()
    if (!this.linhas) return
    const copiar = document.createElement("button")
    copiar.textContent = "Copiar o resultado"
    Object.assign(copiar.style, { display: "block", marginTop: "8px", padding: "6px 10px", background: "#65a30d", color: "#0b0f14", border: "0", borderRadius: "6px", font: "bold 12px sans-serif", cursor: "pointer" })
    copiar.onclick = () => { void navigator.clipboard?.writeText(this.texto()).then(() => { copiar.textContent = "Copiado!" }, () => { copiar.textContent = "Não deu: selecione o texto e copie" }) }
    const fechar = document.createElement("button")
    fechar.textContent = "Fechar (F4)"
    Object.assign(fechar.style, { display: "block", marginTop: "6px", padding: "4px 10px", background: "transparent", color: "#d9f99d", border: "1px solid #3f6212", borderRadius: "6px", font: "12px sans-serif", cursor: "pointer" })
    fechar.onclick = () => this.painel.remove()
    this.painel.append(copiar, fechar)
  }
}
