import { useEffect, useRef, useState } from "react"
import {
  Calibracao, GRAUS_MAX, GRAUS_MIN, GRAUS_PADRAO, type Leitura, type MapaVolante, PEDE_CALIBRA, type PassoCalibra,
  ehVolante, lerVolante, mapaSemCalibrar,
} from "@/game/autodash/v4/volante"
import { gravarVolante, lerVolanteSalvo } from "@/game/autodash/v4/salvos"

/** O volante ligado agora (o calibrado primeiro, depois o que tem nome de volante). */
function acharVolante(mapa: MapaVolante | null): Gamepad | null {
  const ligados = Array.from(navigator.getGamepads?.() ?? []).filter((g): g is Gamepad => !!g && g.connected)
  return ligados.find((g) => g.id === mapa?.id) ?? ligados.find((g) => ehVolante(g.id)) ?? null
}

const Barra = ({ nome, v }: { nome: string; v: number }) => (
  <div className="flex items-center gap-2 text-[12px]">
    <span className="w-20 text-muted-foreground">{nome}</span>
    <div className="h-2 flex-1 overflow-hidden rounded bg-surface-2"><div className="h-full bg-red-500" style={{ width: `${Math.round(v * 100)}%` }} /></div>
    <span className="w-10 text-right font-mono">{Math.round(v * 100)}%</span>
  </div>
)

/**
 * Volante de verdade (volante.ts): mostra o volante ligado, lê ao vivo o giro e os pedais e
 * calibra (vira o volante, pisa cada pedal). Os graus são os do G HUB / Pit House.
 */
export function Volante() {
  const [mapa, setMapa] = useState<MapaVolante | null>(lerVolanteSalvo)
  const [id, setId] = useState<string | null>(null)
  const [leitura, setLeitura] = useState<Leitura | null>(null)
  const [passo, setPasso] = useState<PassoCalibra | null>(null)
  const cal = useRef<Calibracao | null>(null)
  const mapaRef = useRef(mapa)
  mapaRef.current = mapa

  useEffect(() => {
    let raf = 0
    const ler = () => {
      const p = acharVolante(mapaRef.current)
      setId(p?.id ?? null)
      if (p) {
        const c = cal.current
        if (c) {
          c.ver(p.axes)
          setPasso(c.passo)
          if (c.passo === "pronto") { gravarVolante(c.resultado); setMapa(c.resultado); cal.current = null }
        }
        const m = mapaRef.current?.id === p.id ? mapaRef.current : mapaSemCalibrar(p.id)
        setLeitura(lerVolante(p.axes, m))
      } else setLeitura(null)
      raf = requestAnimationFrame(ler)
    }
    raf = requestAnimationFrame(ler)
    return () => cancelAnimationFrame(raf)
  }, [])

  const calibrado = !!mapa && mapa.id === id && !!mapa.gas
  const graus = mapa?.graus ?? GRAUS_PADRAO
  const mudarGraus = (g: number) => {
    if (!id || !Number.isFinite(g)) return
    const n = { ...(mapa?.id === id ? mapa : mapaSemCalibrar(id)), graus: Math.max(GRAUS_MIN, Math.min(GRAUS_MAX, Math.round(g))) }
    gravarVolante(n); setMapa(n)
  }
  const comecar = () => { if (id) { cal.current = new Calibracao(id, graus); setPasso("centro") } }
  const seguir = () => { const p = acharVolante(mapaRef.current); if (p && cal.current) { cal.current.seguir(p.axes); setPasso(cal.current.passo); if (cal.current.passo === "pronto") { gravarVolante(cal.current.resultado); setMapa(cal.current.resultado); cal.current = null } } }

  return (
    <div className="space-y-2 rounded-xl border border-border p-3">
      <p className="text-[13px] font-semibold">Volante (G29, MOZA R3 e outros)</p>
      {!id ? (
        <p className="text-[12px] text-muted-foreground">Nenhum volante ligado. Ligue o volante e mexa nele (o navegador só mostra depois do primeiro toque).</p>
      ) : (
        <>
          <p className="truncate text-[12px] text-muted-foreground" title={id}>{id}</p>
          <p className={`text-[12px] ${calibrado ? "text-emerald-400" : "text-amber-300"}`}>
            {calibrado ? "Calibrado: direção 1:1 e pedais valendo." : "Sem calibrar: só o volante vira, os pedais não valem. Calibre abaixo."}
          </p>
          {leitura && (
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[12px]">
                <span className="w-20 text-muted-foreground">Volante</span>
                <span className="font-mono">{Math.round(leitura.giro * 180 / Math.PI)}°</span>
              </div>
              <Barra nome="Acelerador" v={leitura.gas} />
              <Barra nome="Freio" v={leitura.freio} />
              <Barra nome="Embreagem" v={leitura.embreagem} />
            </div>
          )}
          <label className="flex items-center gap-2 text-[12px]">
            <span className="text-muted-foreground">Graus do seu volante (batente a batente)</span>
            <input
              type="number" min={GRAUS_MIN} max={GRAUS_MAX} step={10} value={graus}
              onChange={(e) => mudarGraus(+e.target.value)}
              className="w-20 rounded border border-border bg-surface-2 px-2 py-1 font-mono"
            />
          </label>
          <p className="text-[11px] text-muted-foreground">O mesmo número do G HUB (G29: 900°) ou do Pit House (MOZA). O volante do carro gira o mesmo que o seu: carro de rua 900°, GT 540°, protótipo 360°.</p>
          {passo && passo !== "pronto" ? (
            <div className="flex items-center gap-2 rounded-lg bg-amber-400/10 p-2 text-[12px] text-amber-200">
              <span className="flex-1">{PEDE_CALIBRA[passo]}</span>
              {(passo === "centro" || passo === "embreagem") && (
                <button type="button" onClick={seguir} className="rounded border border-amber-400/50 px-2 py-1">{passo === "centro" ? "Seguir" : "Pular"}</button>
              )}
              <button type="button" onClick={() => { cal.current = null; setPasso(null) }} className="rounded px-2 py-1 text-muted-foreground">Cancelar</button>
            </div>
          ) : (
            <button type="button" onClick={comecar} className="rounded-lg border border-border px-3 py-1.5 text-[13px] hover:border-border-strong">
              {passo === "pronto" ? "Calibrado! Calibrar de novo" : "Calibrar volante e pedais"}
            </button>
          )}
          <p className="text-[11px] text-muted-foreground">Sem force feedback: o volante não puxa nem trava no batente do carro. As borboletas e os botões do volante se escolhem na tabela acima (coluna Controle).</p>
        </>
      )}
    </div>
  )
}
