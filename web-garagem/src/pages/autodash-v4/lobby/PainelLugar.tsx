import { type ReactNode, useMemo } from "react"
import { Link } from "react-router-dom"
import { LICOES } from "@/game/autodash/v4/drift-tutorial"
import { AULAS, lerNotas } from "@/game/autodash/v4/escola"
import { recordeArrancada, recordeTransito } from "@/game/autodash/v4/lobby"
import { OPCAO_COMPACTA, Seletor } from "../Seletor"
import type { DoLobby } from "./modos"
import { SeletorDano } from "./SeletorDano"

/** O lugar dos modos fora das pistas (a rodovia, a reta da arrancada, o Pátio): nome, uma linha e as regras. */
function Lugar({ titulo, linha, children }: { titulo: string; linha: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-border bg-surface p-3.5">
      <h3 className="font-display text-[16px] font-bold italic">{titulo}</h3>
      <p className="text-[12px] text-muted-foreground">{linha}</p>
      <ul className="mt-2 flex list-disc flex-col gap-1 pl-4 text-[12px] leading-snug text-foreground/75 marker:text-[#ff3fbf]">{children}</ul>
    </div>
  )
}

function LinkSala({ pista, children }: { pista: string; children: ReactNode }) {
  return <Link to={`/autodash/v4/sala?pista=${pista}`} className="font-semibold text-[#ff7ad6] underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[#22e2ff]">{children}</Link>
}

export function PainelTransito({ e, mudar, carro }: DoLobby) {
  const recorde = useMemo(() => recordeTransito(carro.id, e.via, e.dano), [carro.id, e.via, e.dano]), expressa = e.via === "expressa"
  return (
    <>
      <p className="px-1 text-[13px]">
        {recorde !== null
          ? <>Seu recorde com o {carro.nome}: <b className="tabular-nums">{recorde.toLocaleString("pt-BR")}</b> pontos</>
          : <span className="text-muted-foreground">Sem corrida nesta via com o {carro.nome} ainda.</span>}
      </p>
      <Seletor
        nome="Via" valor={e.via} aoMudar={(v) => mudar({ via: v })} classeOpcao={OPCAO_COMPACTA}
        opcoes={[{ valor: "expressa" as const, rotulo: "Expressa" }, { valor: "dupla" as const, rotulo: "Mão dupla" }]}
      />
      <Seletor
        nome="Polícia" valor={e.policia} aoMudar={(v) => mudar({ policia: v })} classeOpcao={OPCAO_COMPACTA}
        opcoes={[{ valor: true, rotulo: "Ligada" }, { valor: false, rotulo: "Desligada" }]}
        dica={e.policia ? "Radar acima de 110 km/h vale uma estrela e uma viatura atrás. Suma da vista dela e ganhe pontos." : "Os radares não multam."}
      />
      <SeletorDano
        valor={e.dano} aoMudar={(v) => mudar({ dano: v })}
        dica={e.dano ? "As batidas amassam o carro; se ele quebrar, a corrida acaba. Recorde separado." : expressa ? "A batida forte zera a rodada." : "A batida forte acaba a corrida."}
      />
      <Lugar titulo={expressa ? "Expressa" : "Rodovia de mão dupla"} linha={`~10 km ${expressa ? "de mão única, quatro faixas" : "com gente vindo de frente"}, sem fim`}>
        <li>Os pontos sobem com a velocidade; passar raspando dá QUASE em combo (até x8), e entre dois vale o dobro.</li>
        {expressa
          ? <li>Toque leve zera o combo; batida forte zera a rodada, e a corrida segue.</li>
          : <li>Na contramão tudo vale o dobro, e quem vem não desvia.</li>}
        <li>O trânsito engrossa com os pontos. Obras fecham uma faixa: as placas avisam 400 m antes.</li>
        <li>Com os amigos, no mesmo trânsito: <LinkSala pista="rodovia">criar sala na rodovia</LinkSala></li>
      </Lugar>
    </>
  )
}

export function PainelArrancada({ carro }: Pick<DoLobby, "carro">) {
  const r = useMemo(() => recordeArrancada(carro.id), [carro.id])
  return (
    <>
      <p className="px-1 text-[13px]">
        {r
          ? <>Seu recorde com o {carro.nome}: <b className="tabular-nums">{r.et.toFixed(3).replace(".", ",")} s</b> a {Math.round(r.v402)} km/h</>
          : <span className="text-muted-foreground">Sem arrancada com o {carro.nome} ainda.</span>}
      </p>
      <Lugar titulo="Reta da Arrancada" linha="402 m, duas faixas, um rival no mesmo carro">
        <li>Saia na verde. Antes dela é queimar: luz vermelha e derrota.</li>
        <li>No automático, freio e gás juntos seguram o giro; solte o freio na verde. No manual é a embreagem.</li>
        <li>Ganha quem cruza primeiro: reação mais o tempo da prova. Passar da linha amarela do meio desclassifica.</li>
        <li>Depois da chegada, o freio de mão abre o paraquedas: pare em 250 m.</li>
        <li>A picape VAQUEIRO, de 1000 cv, está no fim da fila de carros e só corre aqui.</li>
        <li>Contra um amigo, ao vivo: <LinkSala pista="reta-arrancada">criar sala de arrancada</LinkSala></li>
      </Lugar>
    </>
  )
}

export function PainelTutorial() {
  return (
    <Lugar titulo="Pátio de Drift" linha="seis lições que repetem até acertar; a tecla 3 mostra o piloto de teste">
      {LICOES.map((l) => <li key={l.id}>{l.titulo}</li>)}
      <li>O carro anda no acerto de drift, com a traseira escolhida no modo Drift.</li>
    </Lugar>
  )
}

export function PainelEscola() {
  const notas = lerNotas()
  return (
    <Lugar titulo="Autódromo de Teste" linha="seis lições de corrida que repetem até passar, de 1 a 3 estrelas">
      {AULAS.map((a) => <li key={a.id}>{a.titulo} <span className="text-amber-300">{"★".repeat(notas[a.id] ?? 0)}</span></li>)}
      <li>No carro escolhido, sem rivais e no seco.</li>
    </Lugar>
  )
}
