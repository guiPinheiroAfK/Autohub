import { useEffect, useState, useCallback, useRef } from "react"
import { imagemOtimizada } from "@/lib/cloudinary"
import { Link } from "react-router-dom"
import { Wrench, TrendingUp, Users, Clock, MessageCircle, Heart, AlertCircle } from "lucide-react"
import { api } from "@/lib/api/client"
import { useAuth } from "@/context/AuthContext"

interface VeiculoFeed {
  id: string
  apelido: string
  marca: string
  modelo: string
  ano_fabricacao: number
  perfil: string
  status: string
  capa_url: string | null
  criado_em: string
  garagem_slug: string
  garagem_nome: string
  dono_nome: string
  dono_avatar: string | null
  total_fases: number
  total_itens: number
  itens_concluidos: number
  total_comentarios: number
  total_curtidas: number
}

const POR_PAGINA = 12

const PERFIL_LABEL: Record<string, string> = {
  daily: "Daily", street_build: "Street Build", restomod: "Restomod",
  track: "Track", project: "Project Car",
}

const STATUS_COLOR: Record<string, string> = {
  planejamento: "text-faint-foreground border-border",
  em_andamento: "text-amber border-amber/30 bg-amber-bg",
  concluido: "text-green border-green/30 bg-green-bg",
  pausado: "text-red border-red/20",
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const d = Math.floor(diff / 86400000)
  if (d <= 0) return "hoje" // relógio do servidor um pouco à frente dava "-1 dias"
  if (d === 1) return "ontem"
  if (d < 7) return `${d} dias atrás`
  if (d < 30) return `${Math.floor(d / 7)} sem. atrás`
  if (d < 365) { const m = Math.floor(d / 30); return m === 1 ? "1 mês atrás" : `${m} meses atrás` }
  const a = Math.floor(d / 365)
  return a === 1 ? "1 ano atrás" : `${a} anos atrás`
}

function BuildCard({ v, curtidoInicial }: { v: VeiculoFeed; curtidoInicial: boolean }) {
  const { user } = useAuth()
  const [curtido, setCurtido] = useState(curtidoInicial)
  const [curtidas, setCurtidas] = useState(v.total_curtidas)
  const [curtindoLoading, setCurtindoLoading] = useState(false)
  // A lista do que o usuário curtiu chega depois dos cards: sem isto o coração ficava
  // sempre vazio e um clique tentava curtir de novo.
  useEffect(() => { setCurtido(curtidoInicial) }, [curtidoInicial])

  const progresso = v.total_itens > 0
    ? Math.round((v.itens_concluidos / v.total_itens) * 100)
    : 0

  async function toggleCurtir(e: React.MouseEvent) {
    e.preventDefault()
    if (!user || curtindoLoading) return
    setCurtindoLoading(true)
    // Otimista: o coração muda na hora e volta se a api falhar.
    const antes = { curtido, curtidas }
    setCurtido(!curtido)
    setCurtidas(c => Math.max(0, c + (curtido ? -1 : 1)))
    try {
      const r = curtido
        ? await api.delete<{ total: number }>(`/api/social/curtidas/${v.id}`)
        : await api.post<{ total: number }>(`/api/social/curtidas/${v.id}`, {})
      setCurtidas(r.total)
    } catch {
      setCurtido(antes.curtido)
      setCurtidas(antes.curtidas)
    } finally {
      setCurtindoLoading(false)
    }
  }

  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-surface transition-all hover:border-border-strong hover:shadow-md">
      {/* Imagem clicável → build do carro */}
      <Link to={`/g/${v.garagem_slug}/${v.id}`} className="block overflow-hidden">
        {v.capa_url ? (
          <img
            src={imagemOtimizada(v.capa_url, 720)}
            alt={v.apelido}
            className="h-44 w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="flex h-44 items-center justify-center bg-surface-2 text-5xl transition-transform duration-300 group-hover:scale-[1.03]">
            🚗
          </div>
        )}
      </Link>

      <div className="flex flex-col gap-3 p-4">
        {/* Nome + status — clicável → build */}
        <Link to={`/g/${v.garagem_slug}/${v.id}`} className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-[15px] font-bold text-foreground group-hover:text-purple transition-colors">
              {v.apelido}
            </h3>
            <p className="text-[12px] text-muted-foreground">{v.marca} {v.modelo} · {v.ano_fabricacao}</p>
          </div>
          <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide ${STATUS_COLOR[v.status]}`}>
            {v.status.replace("_", " ")}
          </span>
        </Link>

        <div className="flex items-center justify-between text-[10px] text-faint-foreground">
          <span>{progresso}% concluído · {v.total_fases} fases</span>
          <span className="rounded-full border border-border px-1.5 py-0.5 text-[9px]">
            {PERFIL_LABEL[v.perfil] ?? v.perfil}
          </span>
        </div>

        <div className="h-1 w-full rounded-full bg-surface-2">
          <div className="h-full rounded-full bg-purple transition-all" style={{ width: `${progresso}%` }} />
        </div>

        {/* Footer: dono (→ garagem) + curtidas + comentários + tempo */}
        <div className="flex items-center justify-between border-t border-border pt-2">
          {/* Dono → garagem pública */}
          <Link
            to={`/g/${v.garagem_slug}`}
            className="flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-purple transition-colors"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex size-5 items-center justify-center rounded-full bg-purple-bg text-[9px] font-bold text-purple overflow-hidden">
              {v.dono_avatar
                ? <img src={imagemOtimizada(v.dono_avatar, 64)} className="size-full object-cover" alt="" loading="lazy" decoding="async" />
                : (v.dono_nome?.[0] ?? "?").toUpperCase()
              }
            </div>
            {v.dono_nome}
          </Link>

          <div className="flex items-center gap-2.5 text-[10px] text-faint-foreground">
            {/* Curtir */}
            <button
              onClick={toggleCurtir}
              disabled={!user || curtindoLoading}
              className={`flex items-center gap-1 transition-colors ${
                curtido
                  ? "text-red"
                  : "hover:text-red disabled:opacity-40"
              }`}
              title={user ? (curtido ? "Descurtir" : "Curtir") : "Entre para curtir"}
              aria-label={curtido ? `Descurtir ${v.apelido}` : `Curtir ${v.apelido}`}
              aria-pressed={curtido}
            >
              <Heart
                className={`size-3.5 transition-all ${curtido ? "fill-red" : ""} ${curtindoLoading ? "animate-pulse" : ""}`}
              />
              {curtidas > 0 && <span>{curtidas}</span>}
            </button>

            {v.total_comentarios > 0 && (
              <Link
                to={`/g/${v.garagem_slug}/${v.id}`}
                className="flex items-center gap-1 hover:text-purple transition-colors"
                onClick={e => e.stopPropagation()}
              >
                <MessageCircle className="size-3" />
                {v.total_comentarios}
              </Link>
            )}
            <span className="flex items-center gap-1">
              <Clock className="size-3" />
              {timeAgo(v.criado_em)}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function FeedPage() {
  const { user } = useAuth()
  const [veiculos, setVeiculos] = useState<VeiculoFeed[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [offset, setOffset] = useState(0)
  const [hasMore, setHasMore] = useState(true)
  const [mesCurtidas, setMeusCurtidas] = useState<Set<string>>(new Set())
  const [sort, setSort] = useState<"relevante" | "recentes">("relevante")
  const [erro, setErro] = useState<string | null>(null)

  // trocar a ordem no meio de um carregamento: a resposta da ordem antiga é descartada
  const pedido = useRef(0)

  const load = useCallback(async (off: number) => {
    const meu = ++pedido.current
    const setter = off === 0 ? setLoading : setLoadingMore
    setter(true)
    setErro(null)
    try {
      const r = await api.get<{ veiculos: VeiculoFeed[] }>(`/api/feed?limit=${POR_PAGINA}&offset=${off}&sort=${sort}`)
      if (meu !== pedido.current) return
      const lista = r.veiculos ?? []
      // o ranking "em alta" muda com o tempo: um build pode reaparecer na página seguinte
      setVeiculos(prev => {
        if (off === 0) return lista
        const ja = new Set(prev.map(v => v.id))
        return [...prev, ...lista.filter(v => !ja.has(v.id))]
      })
      setHasMore(lista.length === POR_PAGINA)
      setOffset(off + lista.length)
    } catch (e) {
      // antes o erro sumia e a tela dizia "Nenhum build público ainda"
      if (meu === pedido.current) setErro(e instanceof Error ? e.message : "Não foi possível carregar o feed")
    } finally {
      if (meu === pedido.current) { setLoading(false); setLoadingMore(false) }
    }
  }, [sort])

  useEffect(() => { load(0) }, [load])

  useEffect(() => {
    if (!user) return
    api.get<{ curtidas: string[] }>("/api/social/curtidas")
      .then(r => setMeusCurtidas(new Set(r.curtidas)))
      .catch(() => {})
  }, [user])

  return (
    <div className="flex flex-col gap-8">

      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-2xl border border-border bg-surface p-6">
        <div className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-purple/5 blur-3xl" />
        <div className="relative">
          <div className="mb-2 flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-lg bg-purple-bg">
              <TrendingUp className="size-4 text-purple" />
            </div>
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-faint-foreground">
              Comunidade
            </span>
          </div>
          <h1 className="font-display text-[26px] font-bold text-foreground">Feed de Builds</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Builds públicos da comunidade AutoHub — inspire-se e acompanhe projetos reais.
          </p>
        </div>
      </div>

      {/* ── Ordem ────────────────────────────────────────────────────── */}
      <div className="flex rounded-lg border border-border bg-surface p-1 self-start" role="group" aria-label="Ordem do feed">
        {([["relevante", "Em alta"], ["recentes", "Recentes"]] as const).map(([k, rotulo]) => (
          <button
            key={k}
            type="button"
            onClick={() => setSort(k)}
            aria-pressed={sort === k}
            className={`rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors ${
              sort === k ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {rotulo}
          </button>
        ))}
      </div>

      {/* ── Grid ─────────────────────────────────────────────────────── */}
      {erro && veiculos.length === 0 && !loading ? (
        <div className="flex flex-col items-center gap-3 py-24 text-center" role="alert">
          <AlertCircle className="size-10 text-red" />
          <p className="font-semibold text-foreground">Não foi possível carregar o feed</p>
          <p className="text-sm text-muted-foreground">{erro}</p>
          <button onClick={() => load(0)} className="text-sm text-purple hover:underline">Tentar de novo</button>
        </div>
      ) : loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1,2,3,4,5,6].map(i => (
            <div key={i} className="h-[320px] animate-pulse rounded-2xl border border-border bg-surface" />
          ))}
        </div>
      ) : veiculos.length === 0 ? (
        <div className="flex flex-col items-center gap-4 py-24 text-center">
          <Users className="size-10 text-faint-foreground" />
          <div>
            <p className="font-semibold text-foreground">Nenhum build público ainda</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Torne sua garagem pública nas configurações para aparecer aqui.
            </p>
          </div>
          <Link to="/configuracoes" className="text-sm text-purple hover:underline">
            Configurações da garagem
          </Link>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {veiculos.map(v => (
              <BuildCard key={v.id} v={v} curtidoInicial={mesCurtidas.has(v.id)} />
            ))}
          </div>

          {erro && (
            <p className="text-center text-sm text-red" role="alert">{erro}</p>
          )}
          {hasMore && (
            <button
              onClick={() => load(offset)}
              disabled={loadingMore}
              className="mx-auto flex items-center gap-2 rounded-xl border border-border bg-surface px-6 py-2.5 text-[13px] font-medium text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground"
            >
              <Wrench className={`size-4 ${loadingMore ? "animate-spin" : ""}`} />
              {loadingMore ? "Carregando..." : "Carregar mais"}
            </button>
          )}
        </>
      )}
    </div>
  )
}
