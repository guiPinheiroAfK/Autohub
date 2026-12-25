// A aba Mecânica (estudo 19, frente 4, etapa 2): o efeito medido de cada peça e o dinamômetro.
// Reaproveitável na loja da carreira com `SECOES_MECANICA`/`grupoDe` (medir-pecas.ts).
import { useEffect, useMemo, useState } from "react"
import { type CarroDef } from "@/game/autodash/v4/carro"
import { medirDino } from "@/game/autodash/v4/bancada"
import { efeitoDaPeca, medirVolta, soComAPeca, voltaGuardada } from "@/game/autodash/v4/medir-pecas"
import { type GrupoPrep } from "@/game/autodash/v4/preparacao"
import { cn } from "@/lib/utils"

const virgula = (n: number, casas: number) => n.toFixed(casas).replace(".", ",").replace("-", "−")
const pct = (f: number) => (Math.abs(f) < 0.005 ? null : `${f > 0 ? "+" : ""}${virgula(f * 100, 0)}%`)
const seg = (s: number, casas = 2) => (Math.abs(s) < 10 ** -casas / 2 ? "±0" : `${s > 0 ? "+" : ""}${virgula(s, casas)} s`)

/**
 * O efeito da peça sozinha no carro de fábrica (medir-pecas.ts): torque, 0–100, máxima e frenagem
 * na hora; a volta do piloto no Autódromo de Teste logo depois (uns décimos de segundo, sem travar
 * a tela). Verde é melhor, laranja é pior.
 */
export function EfeitoDaPeca({ base, grupo, k }: { base: CarroDef; grupo: GrupoPrep; k: number }) {
  const e = useMemo(() => (k ? efeitoDaPeca(base, grupo, k) : null), [base, grupo, k])
  const [volta, setVolta] = useState<number | null | undefined>(undefined)
  useEffect(() => {
    if (!k) return
    const com = soComAPeca(base, grupo, k), ja = voltaGuardada(base), jb = voltaGuardada(com)
    if (ja !== undefined && jb !== undefined) { setVolta(ja === null || jb === null ? null : jb - ja); return }
    setVolta(undefined)
    // fora do quadro do clique: a volta medida leva uns décimos (só a primeira vez de cada peça)
    const h = setTimeout(() => { const a = medirVolta(base), b = medirVolta(com); setVolta(a === null || b === null ? null : b - a) }, 60)
    return () => clearTimeout(h)
  }, [base, grupo, k])
  if (!e) return null
  const itens: { t: string; bom: boolean | null }[] = []
  const tq = pct(e.torque), cv = pct(e.cv)
  if (tq) itens.push({ t: `torque ${tq}`, bom: e.torque > 0 })
  if (cv && cv !== tq) itens.push({ t: `potência ${cv}`, bom: e.cv > 0 })
  if (Math.abs(e.zeroCem) >= 0.005) itens.push({ t: `0–100 ${seg(e.zeroCem)}`, bom: e.zeroCem < 0 })
  if (Math.abs(e.maxima) >= 0.5) itens.push({ t: `máxima ${e.maxima > 0 ? "+" : "−"}${Math.round(Math.abs(e.maxima))} km/h`, bom: e.maxima > 0 })
  if (Math.abs(e.freio) >= 0.1) itens.push({ t: `frenagem ${e.freio > 0 ? "+" : "−"}${virgula(Math.abs(e.freio), 1)} m`, bom: e.freio < 0 })
  return (
    <span className="mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5 text-[11px] tabular-nums">
      {itens.map((i) => <span key={i.t} className={cn(i.bom ? "text-green" : "text-amber")}>{i.t}</span>)}
      <span className={cn(volta === undefined || volta === null || Math.abs(volta) < 0.005 ? "text-muted-foreground" : volta < 0 ? "text-green" : "text-amber")}>
        volta {volta === undefined ? "medindo…" : volta === null ? "—" : seg(volta)}
      </span>
    </span>
  )
}

/**
 * O dinamômetro pequeno da aba: torque (laranja) e potência (azul), de fábrica tracejado e o de
 * agora cheio, como o da bancada (F7), com os picos.
 */
export function MiniDino({ fabrica, agora }: { fabrica: CarroDef; agora: CarroDef }) {
  const [a, b] = useMemo(() => [medirDino(fabrica.motor, 32), medirDino(agora.motor, 32)], [fabrica.motor, agora.motor])
  const W = 320, H = 120, x0 = 6, y0 = 6, gl = W - 12, ga = H - 22
  const r0 = Math.min(a.rpm[0], b.rpm[0]), r1 = Math.max(a.rpm[a.rpm.length - 1], b.rpm[b.rpm.length - 1])
  const mN = Math.max(a.maxNm, b.maxNm) * 1.08, mC = Math.max(a.maxCv, b.maxCv) * 1.08
  const caminho = (d: typeof a, v: number[], m: number) => d.rpm.map((r, i) => `${i ? "L" : "M"}${(x0 + gl * (r - r0) / Math.max(1, r1 - r0)).toFixed(1)},${(y0 + ga - ga * v[i] / m).toFixed(1)}`).join("")
  const dif = (x: number, y: number) => { const p = Math.round((y / x - 1) * 100); return p ? ` (${p > 0 ? "+" : ""}${p}%)` : "" }
  return (
    <div className="rounded-xl bg-surface-2 p-3 ring-1 ring-inset ring-border">
      <div className="flex flex-wrap items-baseline gap-x-3 text-[12px] tabular-nums">
        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-faint-foreground">Dinamômetro</span>
        <span className="text-orange-400">{Math.round(b.maxNm)} N·m{dif(a.maxNm, b.maxNm)}</span>
        <span className="text-sky-400">{Math.round(b.maxCv)} cv a {Math.round(b.rpmCv / 100) * 100} rpm{dif(a.maxCv, b.maxCv)}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-1 w-full" role="img" aria-label={`Curvas de torque e potência: ${Math.round(a.maxNm)} para ${Math.round(b.maxNm)} N·m, ${Math.round(a.maxCv)} para ${Math.round(b.maxCv)} cv`}>
        <rect x={x0} y={y0} width={gl} height={ga} fill="none" stroke="currentColor" strokeOpacity={0.15} />
        <path d={caminho(a, a.nm, mN)} fill="none" stroke="#fb923c" strokeOpacity={0.55} strokeDasharray="3 3" />
        <path d={caminho(a, a.cv, mC)} fill="none" stroke="#60a5fa" strokeOpacity={0.55} strokeDasharray="3 3" />
        <path d={caminho(b, b.nm, mN)} fill="none" stroke="#fb923c" strokeWidth={1.8} />
        <path d={caminho(b, b.cv, mC)} fill="none" stroke="#60a5fa" strokeWidth={1.8} />
        <text x={x0} y={H - 3} fontSize={9} fill="currentColor" fillOpacity={0.6}>{Math.round(r0)}</text>
        <text x={x0 + gl} y={H - 3} fontSize={9} fill="currentColor" fillOpacity={0.6} textAnchor="end">{Math.round(r1)} rpm · tracejado: de fábrica</text>
      </svg>
    </div>
  )
}
