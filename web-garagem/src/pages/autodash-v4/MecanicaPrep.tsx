// A aba Mecânica (estudo 19, frente 4, etapa 2): o efeito medido de cada peça e o dinamômetro.
// Reaproveitável na loja da carreira com `SECOES_MECANICA`/`grupoDe` (medir-pecas.ts).
import { useEffect, useMemo, useSyncExternalStore } from "react"
import { type CarroDef } from "@/game/autodash/v4/carro"
import { medirDino } from "@/game/autodash/v4/bancada"
import { assinarMedidas, efeitoGuardado, pedirMedidas, soComAPeca, todasAsPecas, versaoDasMedidas, voltaGuardada } from "@/game/autodash/v4/medir-pecas"
import { type GrupoPrep, duracaoDaPeca } from "@/game/autodash/v4/preparacao"
import { cn } from "@/lib/utils"

const virgula = (n: number, casas: number) => n.toFixed(casas).replace(".", ",").replace("-", "−")
const pct = (f: number) => (Math.abs(f) < 0.005 ? null : `${f > 0 ? "+" : ""}${virgula(f * 100, 0)}%`)
const seg = (s: number, casas = 2) => (Math.abs(s) < 10 ** -casas / 2 ? "±0" : `${s > 0 ? "+" : ""}${virgula(s, casas)} s`)
const metros = (m: number) => `${m > 0 ? "+" : "−"}${virgula(Math.abs(m), 1)} m`

// as outras peças do carro, para medir de fundo ao abrir a aba (uma lista por carro de fábrica)
const outrasDe = new WeakMap<CarroDef, CarroDef[]>()
const outras = (base: CarroDef) => { let l = outrasDe.get(base); if (!l) { l = todasAsPecas(base); outrasDe.set(base, l) } return l }

/**
 * O efeito da peça sozinha no carro de fábrica (medir-pecas.ts): torque, 0–100, máxima e
 * frenagens, e a volta do piloto no Autódromo de Teste. Nada é medido no clique (estudo 20,
 * frente D): a tela pede e mostra "medindo…" enquanto a conta roda em fatias nos intervalos do
 * navegador; ao abrir a aba, as outras peças do carro também vão sendo medidas, e a troca já sai
 * com o número. Verde é melhor, laranja é pior. Por último, quanto a peça dura com o dano ligado
 * (estudo 22, `duracaoDaPeca`: "freia +18% · freio forte por ~3 voltas").
 */
export function EfeitoDaPeca({ base, grupo, k }: { base: CarroDef; grupo: GrupoPrep; k: number }) {
  // a cada medida pronta a versão muda e o componente lê de novo o que está guardado
  useSyncExternalStore(assinarMedidas, versaoDasMedidas)
  const com = useMemo(() => (k ? soComAPeca(base, grupo, k) : null), [base, grupo, k])
  useEffect(() => { pedirMedidas(base, com ? [com] : [], !!com, outras(base)) }, [base, com])
  if (!com) return null
  const dura = duracaoDaPeca(grupo, k)
  const e = efeitoGuardado(base, com)
  const va = voltaGuardada(base), vb = voltaGuardada(com)
  const volta = va === undefined || vb === undefined ? undefined : va === null || vb === null ? null : vb - va
  const itens: { t: string; bom: boolean | null }[] = []
  if (e) {
    const tq = pct(e.torque), cv = pct(e.cv)
    if (tq) itens.push({ t: `torque ${tq}`, bom: e.torque > 0 })
    if (cv && cv !== tq) itens.push({ t: `potência ${cv}`, bom: e.cv > 0 })
    if (Math.abs(e.zeroCem) >= 0.005) itens.push({ t: `0–100 ${seg(e.zeroCem)}`, bom: e.zeroCem < 0 })
    if (Math.abs(e.maxima) >= 0.5) itens.push({ t: `máxima ${e.maxima > 0 ? "+" : "−"}${Math.round(Math.abs(e.maxima))} km/h`, bom: e.maxima > 0 })
    if (Math.abs(e.freio) >= 0.1) itens.push({ t: `frenagem 100–0 ${metros(e.freio)}`, bom: e.freio < 0 })
    if (Math.abs(e.freioAlto) >= 0.1) itens.push({ t: `frenagem 200–80 ${metros(e.freioAlto)}`, bom: e.freioAlto < 0 })
  }
  return (
    <span className="mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5 text-[11px] tabular-nums">
      {e ? itens.map((i) => <span key={i.t} className={cn(i.bom ? "text-green" : "text-amber")}>{i.t}</span>) : <span className="text-muted-foreground">medindo…</span>}
      {e && (
        <span className={cn(volta === undefined || volta === null || Math.abs(volta) < 0.005 ? "text-muted-foreground" : volta < 0 ? "text-green" : "text-amber")}>
          volta {volta === undefined ? "medindo…" : volta === null ? "—" : seg(volta)}
        </span>
      )}
      {dura && <span className={cn(dura.bom ? "text-green" : "text-amber")} title="Com o dano ligado na corrida (as peças gastam)">· {dura.t}</span>}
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
