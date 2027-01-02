import { useState, useEffect, useRef } from "react"
import { Sun, Moon, Globe, Lock, Save, Check, Mail, AlertCircle, Camera, KeyRound } from "lucide-react"
import { useSettings, type Theme } from "@/context/SettingsContext"
import { useAuth } from "@/context/AuthContext"
import { api } from "@/lib/api/client"
import { enviarImagem, imagemOtimizada, uploadConfigurado } from "@/lib/cloudinary"
import { cn } from "@/lib/utils"

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200",
        checked ? "bg-purple" : "bg-surface-2"
      )}
    >
      <span className={cn(
        "pointer-events-none inline-block size-4 rounded-full bg-white shadow-sm transition-transform duration-200",
        checked ? "translate-x-4" : "translate-x-0"
      )} />
    </button>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-faint-foreground">
        {title}
      </div>
      <div className="overflow-hidden rounded-xl border border-border bg-surface divide-y divide-border">
        {children}
      </div>
    </div>
  )
}

function Row({ label, sub, children }: { label: string; sub?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-3.5">
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-foreground">{label}</p>
        {sub && <p className="mt-0.5 break-words text-[11px] text-muted-foreground">{sub}</p>}
      </div>
      {children}
    </div>
  )
}

function BotaoSalvar({ salvando, salvo, texto = "Salvar alterações" }: { salvando: boolean; salvo: boolean; texto?: string }) {
  return (
    <button
      type="submit"
      disabled={salvando}
      className={cn(
        "flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-[13px] font-semibold transition-colors",
        salvo
          ? "bg-green-bg text-green border border-green/30"
          : "bg-purple text-white hover:opacity-90 disabled:opacity-50"
      )}
    >
      {salvo ? <Check className="size-4" /> : <Save className="size-4" />}
      {salvo ? "Salvo!" : salvando ? "Salvando..." : texto}
    </button>
  )
}

/** Estado de um formulário: salvando → salvo por 2,5s, ou erro. */
function useSalvar() {
  const [salvando, setSalvando] = useState(false)
  const [salvo, setSalvo] = useState(false)
  const [erro, setErro] = useState("")
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  async function executar(acao: () => Promise<void>) {
    setSalvando(true); setErro(""); setSalvo(false)
    try {
      await acao()
      setSalvo(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setSalvo(false), 2500)
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro ao salvar")
    } finally {
      setSalvando(false)
    }
  }
  return { salvando, salvo, erro, setErro, executar }
}

const inputCls = "mt-1.5 w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-[13px] text-foreground placeholder:text-faint-foreground focus:border-purple/50 focus:outline-none"

const THEMES: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: "dark", label: "Escuro", icon: Moon },
  { value: "light", label: "Claro", icon: Sun },
]

export default function ConfiguracaoPage() {
  const { theme, setTheme, validarOrcamentoFase, setValidarOrcamentoFase } = useSettings()
  const { user, logout, refreshUser } = useAuth()

  // ── Perfil ──
  const [nome, setNome] = useState(user?.nome ?? "")
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl ?? "")
  const [enviandoAvatar, setEnviandoAvatar] = useState(false)
  const perfil = useSalvar()

  // ── Garagem ── (os dados já vêm do /me do AuthContext: nada de pedir de novo)
  const [nomeGaragem, setNomeGaragem] = useState(user?.garagem?.nome ?? "")
  const [bio, setBio] = useState(user?.garagem?.bio ?? "")
  const [publica, setPublica] = useState(user?.garagem?.publica ?? false)
  const garagem = useSalvar()

  // ── Senha ──
  const [senhaAtual, setSenhaAtual] = useState("")
  const [novaSenha, setNovaSenha] = useState("")
  const [confirmacao, setConfirmacao] = useState("")
  const senha = useSalvar()

  const [reenviando, setReenviando] = useState(false)
  const [reenviado, setReenviado] = useState(false)
  const [erroReenvio, setErroReenvio] = useState("")

  // Quando o usuário chega depois do primeiro render (recarregou a página aqui), preenche
  const carregou = useRef(false)
  useEffect(() => {
    if (!user || carregou.current) return
    carregou.current = true
    setNome(user.nome ?? "")
    setAvatarUrl(user.avatarUrl ?? "")
    setNomeGaragem(user.garagem?.nome ?? "")
    setBio(user.garagem?.bio ?? "")
    setPublica(user.garagem?.publica ?? false)
  }, [user])

  async function trocarAvatar(file: File) {
    if (file.size > 2 * 1024 * 1024) { perfil.setErro("A imagem não pode passar de 2 MB."); return }
    setEnviandoAvatar(true); perfil.setErro("")
    try {
      setAvatarUrl(await enviarImagem(file, "autohub/avatars"))
    } catch (e) {
      perfil.setErro(e instanceof Error ? e.message : "Erro ao enviar a imagem")
    } finally {
      setEnviandoAvatar(false)
    }
  }

  function salvarPerfil(e: React.FormEvent) {
    e.preventDefault()
    if (nome.trim().length < 2) { perfil.setErro("O nome precisa de pelo menos 2 caracteres."); return }
    perfil.executar(async () => {
      await api.patch("/api/auth/perfil", { nome: nome.trim(), avatar_url: avatarUrl || null })
      await refreshUser()
    })
  }

  function salvarGaragem(e: React.FormEvent) {
    e.preventDefault()
    if (nomeGaragem.trim().length < 2) { garagem.setErro("O nome da garagem precisa de pelo menos 2 caracteres."); return }
    garagem.executar(async () => {
      await api.patch("/api/auth/garagem", { nome: nomeGaragem.trim(), bio: bio.trim() || null, publica })
      // o cabeçalho e o link da garagem leem do AuthContext
      await refreshUser()
    })
  }

  function salvarSenha(e: React.FormEvent) {
    e.preventDefault()
    if (novaSenha.length < 8) { senha.setErro("A nova senha precisa de pelo menos 8 caracteres."); return }
    if (novaSenha !== confirmacao) { senha.setErro("A confirmação não confere com a nova senha."); return }
    senha.executar(async () => {
      await api.patch("/api/auth/senha", {
        senha_atual: user?.temSenha === false ? undefined : senhaAtual,
        nova_senha: novaSenha,
      })
      setSenhaAtual(""); setNovaSenha(""); setConfirmacao("")
      if (user?.temSenha === false) await refreshUser()
    })
  }

  async function reenviarVerificacao() {
    if (!user?.email) return
    setReenviando(true); setErroReenvio("")
    try {
      await api.post("/auth/reenviar-verificacao", { email: user.email })
      setReenviado(true)
    } catch (e) {
      setErroReenvio(e instanceof Error ? e.message : "Não foi possível enviar agora")
    } finally {
      setReenviando(false)
    }
  }

  const semSenha = user?.temSenha === false

  return (
    <div className="flex flex-col gap-8 max-w-[520px]">
      <div>
        <div className="mb-2 text-[11px] font-medium uppercase tracking-[0.12em] text-faint-foreground">
          Configurações
        </div>
        <h1 className="font-display text-[26px] font-semibold leading-tight text-foreground">
          Preferências
        </h1>
      </div>

      {/* ── Perfil ────────────────────────────────────────────────────────── */}
      <Section title="Perfil">
        <form onSubmit={salvarPerfil} className="flex flex-col gap-4 px-5 py-4">
          <div className="flex items-center gap-4">
            <div className="relative size-16 shrink-0 overflow-hidden rounded-full border border-border bg-surface-2">
              {avatarUrl
                ? <img src={imagemOtimizada(avatarUrl, 128)} alt="Sua foto" width={64} height={64} className="size-full object-cover" referrerPolicy="no-referrer" />
                : <div className="flex size-full items-center justify-center font-display text-xl text-faint-foreground">
                    {(nome || user?.nome || "?").charAt(0).toUpperCase()}
                  </div>}
            </div>
            <div className="flex flex-col gap-1.5">
              {uploadConfigurado() ? (
                <label className="flex cursor-pointer items-center gap-1.5 text-[12px] font-medium text-purple hover:underline">
                  <Camera className="size-3.5" />
                  {enviandoAvatar ? "Enviando..." : "Trocar foto"}
                  <input
                    type="file" accept="image/*" className="sr-only" disabled={enviandoAvatar}
                    onChange={e => { const f = e.target.files?.[0]; if (f) trocarAvatar(f); e.target.value = "" }}
                  />
                </label>
              ) : (
                <span className="text-[11px] text-faint-foreground">Envio de foto indisponível neste ambiente</span>
              )}
              {avatarUrl && (
                <button type="button" onClick={() => setAvatarUrl("")} className="text-left text-[12px] text-muted-foreground hover:text-red">
                  Remover foto
                </button>
              )}
            </div>
          </div>
          <div>
            <label htmlFor="cfg-nome" className="text-[12px] font-medium text-foreground">Nome</label>
            <input id="cfg-nome" value={nome} onChange={e => setNome(e.target.value)} maxLength={120} autoComplete="name" className={inputCls} />
          </div>
          {perfil.erro && <p className="text-[12px] text-red">{perfil.erro}</p>}
          <BotaoSalvar salvando={perfil.salvando || enviandoAvatar} salvo={perfil.salvo} texto="Salvar perfil" />
        </form>
      </Section>

      {/* ── Conta ─────────────────────────────────────────────────────────── */}
      <Section title="Conta">
        <Row label="E-mail" sub={user?.email}>
          {user?.emailVerificado === false ? (
            <div className="flex shrink-0 items-center gap-1.5">
              <AlertCircle className="size-3.5 text-amber" />
              <span className="text-[11px] text-amber">não verificado</span>
            </div>
          ) : user?.emailVerificado ? (
            <span className="flex shrink-0 items-center gap-1 text-[11px] text-green"><Check className="size-3.5" /> verificado</span>
          ) : null}
        </Row>
        {user?.emailVerificado === false && (
          <div className="px-5 py-3">
            {reenviado ? (
              <p className="text-[12px] text-green flex items-center gap-1.5">
                <Check className="size-3.5" /> E-mail de verificação enviado!
              </p>
            ) : (
              <>
                <button
                  onClick={reenviarVerificacao}
                  disabled={reenviando}
                  className="flex items-center gap-1.5 text-[12px] text-purple hover:underline disabled:opacity-50"
                >
                  <Mail className="size-3.5" />
                  {reenviando ? "Enviando..." : "Reenviar e-mail de verificação"}
                </button>
                {erroReenvio && <p className="mt-1.5 text-[12px] text-red">{erroReenvio}</p>}
              </>
            )}
          </div>
        )}
        <Row label="Endereço da garagem" sub={user?.garagem?.slug ? `autohub.app/g/${user.garagem.slug}` : undefined}>
          <span className="shrink-0 text-[11px] text-faint-foreground">fixo</span>
        </Row>
      </Section>

      {/* ── Garagem ───────────────────────────────────────────────────────── */}
      <Section title="Garagem">
        <form onSubmit={salvarGaragem}>
          <div className="flex flex-col gap-3 px-5 py-4">
            <div>
              <label htmlFor="cfg-garagem" className="text-[12px] font-medium text-foreground">Nome da garagem</label>
              <input id="cfg-garagem" value={nomeGaragem} onChange={e => setNomeGaragem(e.target.value)} maxLength={80} className={inputCls} placeholder="Minha Garagem" />
            </div>
            <div>
              <label htmlFor="cfg-bio" className="text-[12px] font-medium text-foreground">Bio</label>
              <textarea id="cfg-bio"
                value={bio}
                onChange={e => setBio(e.target.value)}
                rows={2}
                maxLength={300}
                className={cn(inputCls, "resize-none")}
                placeholder="Conte sobre seus projetos, estilos e inspirações..."
              />
              <p className="mt-0.5 text-right text-[10px] text-faint-foreground">{bio.length}/300</p>
            </div>
          </div>

          <div className="border-t border-border">
            <Row
              label="Garagem pública"
              sub={publica
                ? "Sua garagem aparece no feed e é acessível por link"
                : "Apenas você vê sua garagem"
              }
            >
              <div className="flex shrink-0 items-center gap-2">
                {publica
                  ? <Globe className="size-3.5 text-purple" />
                  : <Lock className="size-3.5 text-faint-foreground" />
                }
                <Toggle checked={publica} onChange={setPublica} label="Garagem pública" />
              </div>
            </Row>
          </div>

          <div className="flex flex-col gap-2 border-t border-border px-5 py-3">
            {garagem.erro && <p className="text-[12px] text-red">{garagem.erro}</p>}
            <BotaoSalvar salvando={garagem.salvando} salvo={garagem.salvo} />
          </div>
        </form>
      </Section>

      {/* ── Senha ─────────────────────────────────────────────────────────── */}
      <Section title="Senha">
        <form onSubmit={salvarSenha} className="flex flex-col gap-3 px-5 py-4">
          {semSenha ? (
            <p className="flex items-start gap-1.5 text-[12px] text-muted-foreground">
              <KeyRound className="mt-0.5 size-3.5 shrink-0" />
              Sua conta entra pelo Google. Crie uma senha para também entrar com e-mail.
            </p>
          ) : (
            <div>
              <label htmlFor="cfg-senha-atual" className="text-[12px] font-medium text-foreground">Senha atual</label>
              <input id="cfg-senha-atual" type="password" value={senhaAtual} onChange={e => setSenhaAtual(e.target.value)} autoComplete="current-password" className={inputCls} />
            </div>
          )}
          <div>
            <label htmlFor="cfg-senha-nova" className="text-[12px] font-medium text-foreground">Nova senha</label>
            <input id="cfg-senha-nova" type="password" value={novaSenha} onChange={e => setNovaSenha(e.target.value)} autoComplete="new-password" minLength={8} className={inputCls} placeholder="Mínimo de 8 caracteres" />
          </div>
          <div>
            <label htmlFor="cfg-senha-conf" className="text-[12px] font-medium text-foreground">Confirmar nova senha</label>
            <input id="cfg-senha-conf" type="password" value={confirmacao} onChange={e => setConfirmacao(e.target.value)} autoComplete="new-password" className={inputCls} />
          </div>
          {senha.erro && <p className="text-[12px] text-red">{senha.erro}</p>}
          <BotaoSalvar salvando={senha.salvando} salvo={senha.salvo} texto={semSenha ? "Criar senha" : "Trocar senha"} />
        </form>
      </Section>

      {/* ── Aparência ─────────────────────────────────────────────────────── */}
      <Section title="Aparência">
        <Row label="Tema" sub="Alterna entre escuro e claro">
          <div className="flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-surface-2 p-1">
            {THEMES.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                onClick={() => setTheme(value)}
                aria-pressed={theme === value}
                className={cn(
                  "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors",
                  theme === value
                    ? "bg-surface text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className="size-3.5" />
                {label}
              </button>
            ))}
          </div>
        </Row>
      </Section>

      {/* ── Build ─────────────────────────────────────────────────────────── */}
      <Section title="Build">
        <Row
          label="Validar orçamento da fase"
          sub="Avisa quando a soma dos itens ultrapassa o orçamento definido"
        >
          <Toggle checked={validarOrcamentoFase} onChange={setValidarOrcamentoFase} label="Validar orçamento da fase" />
        </Row>
      </Section>

      {/* ── Sessão ────────────────────────────────────────────────────────── */}
      <Section title="Sessão">
        <Row label="Sair da conta" sub="Encerra a sessão neste dispositivo">
          <button
            onClick={logout}
            className="shrink-0 rounded-lg border border-red/30 bg-red-bg px-3 py-1.5 text-[12px] font-medium text-red transition-colors hover:bg-red/20"
          >
            Sair
          </button>
        </Row>
      </Section>
    </div>
  )
}
