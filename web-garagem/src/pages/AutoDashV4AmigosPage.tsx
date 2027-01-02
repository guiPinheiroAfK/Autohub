import { useEffect, useMemo, useState } from "react"
import { PortaoDev } from "./autodash-v4/BloqueioDev"
import { Link, useNavigate } from "react-router-dom"
import { ArrowLeft, Copy, Flag, Radio, Send, Users } from "lucide-react"
import { CARROS } from "@/game/autodash/v4/carros"
import { formatar } from "@/game/autodash/v4/hud"
import { type Publicado, abrir, gravarNome, lerNome, publicar } from "@/game/autodash/v4/online/fantasma-amigo"
import { nomeDaConta, useContaDoJogo } from "./autodash-v4/ContaNoLobby"
import { PISTAS } from "@/game/autodash/v4/pista"
import { chaveFantasma, lerFantasmaSalvo } from "@/game/autodash/v4/salvos"

/** Cada física com recorde próprio: cada carro em cada asa. */
const FISICAS = CARROS.flatMap((c) => c.acertos.map((a, k) => ({ id: a.def.id, nome: k ? `${c.nome} · ${a.nome}` : c.nome })))

const botao = "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-red-500 disabled:opacity-50"

/**
 * Amigos da V4 (fase E; decisão C5: o link de desafio é desta tela). Publicar a melhor volta
 * como desafio, abrir o desafio de alguém, testar a conexão (sonda) e a sala ao vivo. Sem
 * Three.js: lê os fantasmas salvos direto do navegador.
 */
export default function AutoDashV4AmigosPage() {
  return <PortaoDev precisa="desligado"><Pagina /></PortaoDev>
}

function Pagina() {
  const nav = useNavigate()
  const [nome, setNome] = useState(lerNome)
  // sem nome ainda, o da conta do AutoHub (ContaNoLobby.tsx); dá para trocar
  const { user } = useContaDoJogo()
  useEffect(() => { if (user) setNome((n) => n || nomeDaConta(user.nome)) }, [user])
  const [publicado, setPublicado] = useState<Record<string, Publicado | "publicando" | "erro">>({})
  const [entrada, setEntrada] = useState("")
  const [erroAbrir, setErroAbrir] = useState<string | null>(null)
  const [copiado, setCopiado] = useState<string | null>(null)

  const meus = useMemo(() => PISTAS.flatMap((p) => FISICAS.map((f) => {
    const fantasma = lerFantasmaSalvo(chaveFantasma(p.id, f.id))
    return fantasma ? { chave: `${p.id}:${f.id}`, pista: p, fisica: f, fantasma } : null
  }).filter((x) => x !== null)), [])

  const pub = async (m: (typeof meus)[number]) => {
    gravarNome(nome)
    setPublicado((a) => ({ ...a, [m.chave]: "publicando" }))
    try {
      const p = await publicar(m.fantasma, { nome: nome || "PILOTO", pista: m.pista.id, idFisica: m.fisica.id })
      setPublicado((a) => ({ ...a, [m.chave]: p }))
    } catch {
      setPublicado((a) => ({ ...a, [m.chave]: "erro" }))
    }
  }
  const copiar = async (link: string) => {
    try { await navigator.clipboard.writeText(link); setCopiado(link) } catch { setCopiado(null) }
  }
  const compartilhar = (link: string) => { void navigator.share?.({ title: "Desafio no AutoDash", url: link }).catch(() => {}) }

  const abrirDesafio = async () => {
    setErroAbrir(null)
    const t = entrada.trim()
    const r = await abrir(t)
    if (!r.ok) { setErroAbrir(r.erro); return }
    void nav(r.desafio.codigo ? `/autodash/v4?desafio=${r.desafio.codigo}` : `/autodash/v4#d=${t.includes("#d=") ? t.split("#d=")[1] : t}`)
  }

  return (
    <div className="sempre-escuro min-h-dvh bg-background px-4 py-6 text-foreground">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="flex items-center gap-2 font-display text-2xl font-bold"><Users className="size-6" /> Amigos</h1>
          <Link to="/autodash/v4" className={`${botao} text-muted-foreground hover:bg-surface-2`}><ArrowLeft className="size-4" /> Lobby</Link>
        </div>

        <section className="space-y-3 rounded-2xl border border-border-strong bg-surface p-4">
          <h2 className="font-display text-lg font-bold">Desafiar um amigo</h2>
          <p className="text-sm text-muted-foreground">Publique a sua melhor volta e mande o link: o amigo corre contra o seu fantasma, na hora que quiser.</p>
          <label className="flex items-center gap-2 text-sm">Seu apelido
            <input value={nome} maxLength={12} onChange={(e) => setNome(e.target.value)} onBlur={() => gravarNome(nome)}
              className="w-40 rounded-lg border border-border-strong bg-background px-2 py-1 outline-none focus-visible:ring-2 focus-visible:ring-red-500" placeholder="PILOTO" />
          </label>
          {meus.length === 0 && <p className="text-sm">Você ainda não tem volta válida salva. Feche uma volta no jogo e volte aqui.</p>}
          <ul className="space-y-2">
            {meus.map((m) => {
              const p = publicado[m.chave]
              return (
                <li key={m.chave} className="rounded-xl bg-surface-2 p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span><b>{m.pista.nome}</b> · {m.fisica.nome} · <span className="font-mono">{formatar(m.fantasma.tempo)}</span></span>
                    <button type="button" disabled={p === "publicando"} onClick={() => void pub(m)} className={`${botao} bg-red-600 text-white hover:bg-red-500`}>
                      <Send className="size-4" /> {p === "publicando" ? "Publicando…" : "Publicar"}
                    </button>
                  </div>
                  {p === "erro" && <p className="mt-2 text-red-400">Não deu para publicar.</p>}
                  {p && typeof p === "object" && (
                    <div className="mt-2 space-y-1">
                      <p>{p.codigo ? <>Código <b className="font-mono">{p.codigo}</b></> : "Sem servidor agora: o link leva o fantasma dentro (é longo)."}</p>
                      <div className="flex items-center gap-2">
                        <input readOnly value={p.link} className="min-w-0 flex-1 rounded-lg border border-border-strong bg-background px-2 py-1 font-mono text-[12px]" onFocus={(e) => e.currentTarget.select()} />
                        <button type="button" onClick={() => void copiar(p.link)} className={`${botao} bg-surface hover:bg-background`}><Copy className="size-4" /> {copiado === p.link ? "Copiado" : "Copiar link"}</button>
                        {"share" in navigator && <button type="button" onClick={() => compartilhar(p.link)} className={`${botao} bg-surface hover:bg-background`}>Enviar</button>}
                      </div>
                      {!p.codigo && <p className="text-[12px] text-muted-foreground">{p.link.length} caracteres.</p>}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </section>

        <section className="space-y-3 rounded-2xl border border-border-strong bg-surface p-4">
          <h2 className="font-display text-lg font-bold">Abrir um desafio</h2>
          <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); void abrirDesafio() }}>
            <input value={entrada} onChange={(e) => setEntrada(e.target.value)} placeholder="Código (6 letras) ou link"
              className="min-w-0 flex-1 rounded-lg border border-border-strong bg-background px-2 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-red-500" />
            <button type="submit" className={`${botao} bg-red-600 text-white hover:bg-red-500`}>Abrir</button>
          </form>
          {erroAbrir && <p className="text-sm text-red-400">{erroAbrir}</p>}
        </section>

        <section className="space-y-2 rounded-2xl border border-border-strong bg-surface p-4">
          <h2 className="font-display text-lg font-bold">Correr junto</h2>
          <p className="text-sm text-muted-foreground">Sala ao vivo de até 12 carros, com bots e classificação, sem batida entre amigos. Antes, a sonda diz se o seu PC e o do amigo conectam direto.</p>
          <div className="flex flex-wrap gap-2">
            <Link to="/autodash/v4/sala" className={`${botao} bg-red-600 text-white hover:bg-red-500`}><Flag className="size-4" /> Criar sala</Link>
            <Link to="/autodash/v4/sonda" className={`${botao} bg-surface-2 hover:bg-background`}><Radio className="size-4" /> Sonda de conexão</Link>
          </div>
        </section>
      </div>
    </div>
  )
}
