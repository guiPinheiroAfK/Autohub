import { useEffect, useState } from "react"
import { X } from "lucide-react"
import {
  ACOES, type AcaoControle, CONTROLES_PADRAO, type Controles as Mapa, NOME_ACAO, RESERVADAS,
  atribuirBotao, atribuirTecla, limparTecla, nomeBotao, nomeTecla, sombras, sombrasBotoes,
} from "@/game/autodash/v4/controles"
import { gravarControles, lerControlesSalvos } from "@/game/autodash/v4/salvos"
import { Volante } from "./Volante"

/** O que está esperando: a vaga de tecla (0 ou 1) de uma ação, ou o botão do controle. */
type Esperando = { acao: AcaoControle; onde: 0 | 1 | "pad" } | null

/**
 * Controles personalizados (dono, 07/12): cada ação de dirigir com até duas teclas e um botão
 * do controle. Clica na vaga e aperta a tecla (ou o botão); Esc cancela. Salva na hora.
 */
export function Controles() {
  const [c, setC] = useState<Mapa>(lerControlesSalvos)
  const [esperando, setEsperando] = useState<Esperando>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  const mudar = (n: Mapa) => { setC(n); gravarControles(n) }

  // tecla: escuta antes de todo mundo (o Esc não fecha a janela, só cancela)
  useEffect(() => {
    if (!esperando || esperando.onde === "pad") return
    const vaga = esperando.onde, acao = esperando.acao
    const tecla = (e: KeyboardEvent) => {
      e.preventDefault(); e.stopPropagation()
      const k = e.key.toLowerCase()
      if (k === "escape") { setEsperando(null); return }
      if (!k || k === "unidentified" || k === "dead" || e.repeat) return // tecla sem nome (ou acento): espera outra
      const n = atribuirTecla(c, acao, vaga, k)
      if (!n) { setAviso(`${nomeTecla(k)} não pode: ${RESERVADAS[k]}.`); return }
      setAviso(null); mudar(n); setEsperando(null)
    }
    addEventListener("keydown", tecla, true)
    return () => removeEventListener("keydown", tecla, true)
  }, [esperando, c])

  // botão do controle: o primeiro que for apertado agora (os já apertados não contam)
  useEffect(() => {
    if (!esperando || esperando.onde !== "pad") return
    const acao = esperando.acao
    let antes: boolean[] | null = null, id = 0
    const ler = () => {
      const p = Array.from(navigator.getGamepads?.() ?? []).find((g) => g && g.connected)
      if (p) {
        const agora = p.buttons.map((b) => b.pressed || b.value > 0.5)
        const novo = antes ? agora.findIndex((v, i) => v && !antes![i]) : -1
        if (novo >= 0) { mudar(atribuirBotao(c, acao, novo)); setEsperando(null); return }
        antes = agora
      }
      id = requestAnimationFrame(ler)
    }
    id = requestAnimationFrame(ler)
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setEsperando(null) } }
    addEventListener("keydown", esc, true)
    return () => { cancelAnimationFrame(id); removeEventListener("keydown", esc, true) }
  }, [esperando, c])

  const s = sombras(c), sb = sombrasBotoes(c)
  const vaga = (acao: AcaoControle, onde: 0 | 1 | "pad", rotulo: string, limpar?: () => void) => {
    const ativo = esperando?.acao === acao && esperando.onde === onde
    return (
      <div className="flex items-center gap-1">
        <button
          type="button"
          // sem foco no botão: o Espaço ou o Enter apertados para escolher não clicam nele de novo
          onClick={(ev) => { ev.currentTarget.blur(); setAviso(null); setEsperando(ativo ? null : { acao, onde }) }}
          className={`min-w-24 rounded-lg border px-2.5 py-1.5 font-mono text-[12px] outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${ativo ? "animate-pulse border-amber-400 bg-amber-400/15 text-amber-200" : "border-border bg-surface-2 text-foreground hover:border-border-strong"}`}
        >
          {ativo ? (onde === "pad" ? "aperte um botão" : "aperte uma tecla") : rotulo}
        </button>
        {limpar && rotulo !== "—" && !ativo && (
          <button type="button" onClick={limpar} aria-label="Tirar a tecla" className="rounded p-1 text-muted-foreground hover:text-foreground">
            <X className="size-3.5" />
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <p className="text-[13px] text-muted-foreground">
        Clique na vaga e aperte a tecla ou o botão (<kbd className="font-mono">Esc</kbd> cancela). Cada ação aceita duas teclas e um botão; o volante do controle é sempre o analógico (a cruz também vira, no padrão). Salva na hora.
      </p>
      <div className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-x-3 gap-y-1.5 text-[13px]">
        <span className="text-[11px] uppercase tracking-wide text-muted-foreground">Ação</span>
        <span className="text-[11px] uppercase tracking-wide text-muted-foreground">Tecla</span>
        <span className="text-[11px] uppercase tracking-wide text-muted-foreground">Outra tecla</span>
        <span className="text-[11px] uppercase tracking-wide text-muted-foreground">Controle</span>
        {ACOES.map((a) => (
          <div key={a} className="contents">
            <span>{NOME_ACAO[a]}</span>
            {vaga(a, 0, c.teclas[a][0] !== undefined ? nomeTecla(c.teclas[a][0]) : "—", () => mudar(limparTecla(c, a, 0)))}
            {vaga(a, 1, c.teclas[a][1] !== undefined ? nomeTecla(c.teclas[a][1]) : "—", () => mudar(limparTecla(c, a, 1)))}
            {vaga(a, "pad", nomeBotao(c.botoes[a]), () => mudar(atribuirBotao(c, a, null)))}
          </div>
        ))}
      </div>
      {aviso && <p role="alert" className="text-[13px] text-red-400">{aviso}</p>}
      {s.length > 0 && (
        <p className="text-[12px] text-amber-300/90">
          {s.map((x) => `${nomeTecla(x.tecla)} deixa de ser ${x.funcao}`).join(" · ")} (a tecla de dirigir manda).
        </p>
      )}
      {sb.length > 0 && (
        <p className="text-[12px] text-amber-300/90">
          {sb.map((x) => `${nomeBotao(x.botao)} deixa de ser ${x.funcao}`).join(" · ")} no controle (o botão de dirigir manda; Esc segue pausando).
        </p>
      )}
      <p className="text-[12px] text-muted-foreground">Ctrl, Alt, Esc, P, Enter e Tab ficam de fora: Ctrl + W fecha a aba do navegador, e as outras já são do jogo (pausa, recomeçar, olhar para trás).</p>
      <button
        type="button"
        onClick={() => { setEsperando(null); setAviso(null); mudar(lerControlesSalvosPadrao()) }}
        className="rounded-lg border border-border px-3 py-1.5 text-[13px] text-muted-foreground hover:border-border-strong hover:text-foreground"
      >
        Voltar ao padrão
      </button>
      <Volante />
    </div>
  )
}

const lerControlesSalvosPadrao = (): Mapa => JSON.parse(JSON.stringify(CONTROLES_PADRAO)) as Mapa
