import { useEffect, useRef, useState } from "react"
import {
  AJUSTE_PADRAO, type AjusteVolante, Calibracao, GRAUS_MAX, GRAUS_MIN, GRAUS_PADRAO, LIMITES_AJUSTE, type Leitura, type MapaVolante, PEDE_CALIBRA, type PassoCalibra,
  ehVolante, lerVolante, mapaSemCalibrar,
} from "@/game/autodash/v4/volante"
import { gravarVolante, lerVolanteSalvo } from "@/game/autodash/v4/salvos"
import { registroControle } from "@/game/autodash/v4/registro-controle"
import { forcaVolante } from "@/game/autodash/v4/forca-volante"

/** Os ajustes do menu, na ordem, com o nome, como mostrar o valor e o que cada um faz. */
const AJUSTES: { k: keyof AjusteVolante; nome: string; valor: (v: number) => string; ajuda: string }[] = [
  { k: "sensibilidade", nome: "Sensibilidade", valor: (v) => `${v.toFixed(2)}×`, ajuda: "1× é 1:1 (o carro vira o mesmo que a sua mão). Mais que 1 para volante de pouco giro ou para virar menos o braço." },
  { k: "linearidade", nome: "Resposta (linearidade)", valor: (v) => v.toFixed(2), ajuda: "1 é linear. Acima de 1 fica mais manso perto do centro e mais forte no fim; abaixo, o contrário." },
  { k: "zonaMorta", nome: "Zona morta do centro", valor: (v) => `${(v * 100).toFixed(1)}%`, ajuda: "0 no volante. Suba só se o volante reto ficar puxando o carro." },
  { k: "suavizacao", nome: "Suavização", valor: (v) => (v ? `${Math.round(v * 80)} ms` : "desligada"), ajuda: "Filtra a tremida do sensor, com um pequeno atraso. Desligada é o mais direto." },
  { k: "reduzEmAlta", nome: "Menos giro em alta", valor: (v) => (v ? `-${Math.round(v * 100)}% a 200 km/h` : "desligado"), ajuda: "Sem force feedback o volante não fica pesado em alta: isto vira menos as rodas com velocidade (o volante da tela segue a mão)." },
  { k: "pedalInicio", nome: "Folga no começo dos pedais", valor: (v) => `${Math.round(v * 100)}%`, ajuda: "O pedal solto que não volta a zero. Suba se o carro acelera ou freia sozinho." },
  { k: "pedalFim", nome: "Folga no fim (saturação)", valor: (v) => `${Math.round(v * 100)}%`, ajuda: "Chega a 100% antes do fundo. Suba se o pedal no fundo não marca 100%." },
  { k: "curvaGas", nome: "Curva do acelerador", valor: (v) => v.toFixed(2), ajuda: "1 é linear. Acima de 1 dá mais curso para dosar o começo (bom em carro forte)." },
  { k: "curvaFreio", nome: "Curva do freio", valor: (v) => v.toFixed(2), ajuda: "1 é linear. 1,3 a 2 ajuda a não travar as rodas no começo da freada." },
]

/** Baixa um texto como arquivo (no próprio navegador, sem servidor). */
function baixar(nome: string, texto: string) {
  const url = URL.createObjectURL(new Blob([texto], { type: "application/json" }))
  const a = document.createElement("a"); a.href = url; a.download = nome; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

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
  const [eixos, setEixos] = useState<readonly number[]>([])
  const [resumo, setResumo] = useState(() => registroControle.resumo())
  const [copiou, setCopiou] = useState(false)
  const mapaRef = useRef(mapa)
  mapaRef.current = mapa

  useEffect(() => {
    let raf = 0, quadros = 0
    const ler = () => {
      const p = acharVolante(mapaRef.current)
      setId(p?.id ?? null)
      if (p) {
        const c = cal.current
        if (c) {
          c.ver(p.axes)
          setPasso(c.passo)
          if (c.passo === "pronto") { gravarVolante(c.resultado); setMapa(c.resultado); cal.current = null; registroControle.evento("calibração: pronta", c.resultado) }
        }
        const m = mapaRef.current?.id === p.id ? mapaRef.current : mapaSemCalibrar(p.id)
        const l = lerVolante(p.axes, m)
        setLeitura(l); setEixos(p.axes)
        registroControle.ver(p, m.gas ? "volante" : "volante-sem-calibrar", l)
      } else { setLeitura(null); registroControle.ver(Array.from(navigator.getGamepads?.() ?? []).find((g) => g?.connected) ?? null, "controle") }
      if (++quadros % 15 === 0) setResumo(registroControle.resumo())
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
  const ajuste = mapa?.id === id ? mapa?.ajuste ?? AJUSTE_PADRAO : AJUSTE_PADRAO
  const mudarAjuste = (k: keyof AjusteVolante, v: number) => {
    if (!id || !Number.isFinite(v)) return
    const L = LIMITES_AJUSTE[k], base = mapa?.id === id ? mapa : mapaSemCalibrar(id)
    const n = { ...base, ajuste: { ...(base.ajuste ?? AJUSTE_PADRAO), [k]: Math.max(L.min, Math.min(L.max, v)) } }
    gravarVolante(n); setMapa(n); registroControle.evento("ajuste", { [k]: n.ajuste[k] })
  }
  const centrar = () => { const m = mapa?.id === id ? mapa : null; if (m && eixos[m.eixo] !== undefined) mudarAjuste("centro", eixos[m.eixo]) }
  const padrao = () => {
    if (!id) return
    const base = mapa?.id === id ? mapa : mapaSemCalibrar(id), n = { ...base, ajuste: { ...AJUSTE_PADRAO, centro: base.ajuste?.centro ?? 0 } }
    gravarVolante(n); setMapa(n); registroControle.evento("ajuste: padrão")
  }
  const logs = () => JSON.stringify(registroControle.exportar(mapa), null, 1)
  const comecar = () => { if (id) { cal.current = new Calibracao(id, graus, mapa?.id === id ? mapa.ajuste : undefined); setPasso("centro"); registroControle.evento("calibração: começou") } }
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
          <p className="text-[11px] text-muted-foreground">Sem force feedback: o volante não puxa nem trava no batente do carro. As borboletas e os botões do volante se escolhem na tabela acima (coluna Controle). Para o volante voltar ao centro sozinho, ligue a mola de centro no G HUB ou no Pit House.</p>

          <details className="rounded-lg border border-border p-2" open={!!calibrado}>
            <summary className="cursor-pointer text-[13px] font-semibold">Ajuste fino</summary>
            <div className="mt-2 space-y-2.5">
              {AJUSTES.map((a) => {
                const L = LIMITES_AJUSTE[a.k], v = ajuste[a.k]
                return (
                  <label key={a.k} className="block text-[12px]">
                    <span className="flex justify-between"><span>{a.nome}</span><span className="font-mono">{a.valor(v)}</span></span>
                    <input type="range" min={L.min} max={L.max} step={L.passo} value={v} onChange={(e) => mudarAjuste(a.k, +e.target.value)} className="w-full accent-red-500" />
                    <span className="block text-[11px] text-muted-foreground">{a.ajuda}</span>
                  </label>
                )
              })}
              <div className="flex flex-wrap items-center gap-2 text-[12px]">
                <button type="button" onClick={centrar} disabled={!calibrado} className="rounded border border-border px-2 py-1 disabled:opacity-50">Centrar agora (volante reto)</button>
                <span className="font-mono text-muted-foreground">centro {ajuste.centro.toFixed(3)}</span>
                <button type="button" onClick={padrao} className="ml-auto rounded border border-border px-2 py-1 text-muted-foreground">Ajustes padrão</button>
              </div>
            </div>
          </details>
        </>
      )}

      <ForcaNoVolante />

      <details className="rounded-lg border border-border p-2">
        <summary className="cursor-pointer text-[13px] font-semibold">Logs do controle</summary>
        <div className="mt-2 space-y-2 text-[12px]">
          <p className="text-muted-foreground">
            Fica tudo neste navegador. Com um volante ligado, o jogo anota as leituras cruas dos eixos e o que fez com elas (20 por segundo, os últimos 3 minutos, no menu e na corrida), os botões, a calibração e os ajustes. Baixe e mande para quem for ajudar.
          </p>
          <p>
            <span className="text-muted-foreground">Ligado: </span>
            {resumo.dispositivo ? <span className="font-mono">{resumo.dispositivo.id}</span> : "nada"}
            {resumo.tipo && <span className="text-muted-foreground"> · {resumo.tipo === "controle" ? "controle (gamepad)" : resumo.tipo === "volante" ? "volante calibrado" : "volante sem calibrar"}</span>}
          </p>
          {resumo.dispositivo && (
            <p className="text-muted-foreground">
              mapeamento {resumo.dispositivo.mapping} · {resumo.dispositivo.eixos} eixos · {resumo.dispositivo.botoes} botões{resumo.hz ? ` · o navegador atualiza ${resumo.hz} vezes/s` : ""} · {resumo.amostras} amostras, {resumo.eventos} eventos
            </p>
          )}
          {resumo.eixos.length > 0 && (
            <div className="grid grid-cols-[auto_1fr_1fr_1fr] gap-x-3 font-mono text-[11px]">
              <span className="text-muted-foreground">eixo</span><span className="text-muted-foreground">mín</span><span className="text-muted-foreground">máx</span><span className="text-muted-foreground">agora</span>
              {resumo.eixos.map((e) => (
                <div key={e.i} className="contents"><span>{e.i}</span><span>{e.min}</span><span>{e.max}</span><span>{e.agora}</span></div>
              ))}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => baixar(`autodash-controle-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.json`, logs())} className="rounded border border-border px-2 py-1">Baixar logs (.json)</button>
            <button type="button" onClick={() => { void navigator.clipboard?.writeText(logs()).then(() => { setCopiou(true); setTimeout(() => setCopiou(false), 1500) }) }} className="rounded border border-border px-2 py-1">{copiou ? "Copiado!" : "Copiar"}</button>
            <button type="button" onClick={() => { registroControle.limpar(); setResumo(registroControle.resumo()) }} className="rounded border border-border px-2 py-1 text-muted-foreground">Limpar</button>
          </div>
        </div>
      </details>
    </div>
  )
}

/** Força no volante (experimental, WebHID): ligar, quanto e o sentido. */
function ForcaNoVolante() {
  const [, render] = useState(0)
  const f = forcaVolante, a = f.ajuste
  const mudar = (m: Parameters<typeof f.mudar>[0]) => { f.mudar(m); render((n) => n + 1) }
  const ligar = async () => {
    const ok = f.nome ? true : await f.escolher()
    if (ok) f.mudar({ ligada: true })
    render((n) => n + 1)
  }
  return (
    <details className="rounded-lg border border-border p-2">
      <summary className="cursor-pointer text-[13px] font-semibold">Força no volante (experimental)</summary>
      <div className="mt-2 space-y-2 text-[12px]">
        <p className="text-muted-foreground">
          Para Logitech G29, G27, G25 e Driving Force GT, no Chrome ou no Edge do computador. O navegador pede para escolher o volante uma vez. O volante puxa para o centro com a força das rodas e fica leve quando a frente escorrega. Feito sem um volante para testar: se puxar para o lado errado, marque Inverter.
        </p>
        {!f.possivel ? <p className="text-amber-300">Este navegador não fala com volantes (use Chrome ou Edge no computador).</p> : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              {a.ligada && f.nome
                ? <button type="button" onClick={() => mudar({ ligada: false })} className="rounded border border-border px-2 py-1">Desligar força ({f.nome})</button>
                : <button type="button" onClick={() => void ligar()} className="rounded bg-red-600 px-2 py-1 text-white">Ligar força no volante</button>}
              <label className="flex items-center gap-1"><input type="checkbox" checked={a.inverte} onChange={(e) => mudar({ inverte: e.target.checked })} /> Inverter</label>
            </div>
            <label className="flex items-center gap-2">
              <span className="w-20 text-muted-foreground">Força</span>
              <input type="range" min={0} max={1} step={0.05} value={a.forca} onChange={(e) => mudar({ forca: Number(e.target.value) })} className="flex-1 accent-red-600" aria-label="Força no volante" />
              <span className="w-10 text-right font-mono">{Math.round(a.forca * 100)}%</span>
            </label>
          </>
        )}
        {f.erro && <p className="text-amber-300">{f.erro}</p>}
      </div>
    </details>
  )
}
