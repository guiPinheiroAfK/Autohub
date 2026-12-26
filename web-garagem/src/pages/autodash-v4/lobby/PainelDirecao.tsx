import { CAMERAS } from "@/game/autodash/v4/salvos"
import { OPCAO_COMPACTA, Seletor } from "../Seletor"
import type { DoLobby } from "./modos"

const LIGADO = [{ valor: true, rotulo: "Ligado" }, { valor: false, rotulo: "Desligado" }]

/** Como se dirige: câmera, câmbio e as ajudas. */
export function PainelDirecao({ e, mudar }: Pick<DoLobby, "e" | "mudar">) {
  return (
    <>
      <Seletor
        nome="Câmera" valor={e.camera} aoMudar={(v) => mudar({ camera: v })} classeOpcao={OPCAO_COMPACTA}
        opcoes={CAMERAS.map((c, i) => ({ valor: i, rotulo: c }))}
        dica="De onde você vê o carro. No jogo, a tecla C (ou X no controle) troca."
      />
      <Seletor
        nome="Câmbio" valor={e.embreagem ? "embreagem" : e.sequencial ? "sequencial" : "automatico"} classeOpcao={OPCAO_COMPACTA}
        aoMudar={(v) => mudar({ sequencial: v !== "automatico", embreagem: v === "embreagem" })}
        opcoes={[{ valor: "automatico", rotulo: "Automático" }, { valor: "sequencial", rotulo: "Sequencial" }, { valor: "embreagem", rotulo: "Embreagem" }]}
        dica={e.embreagem ? "Você troca e pisa na embreagem a cada marcha: o mais difícil." : e.sequencial ? "Você sobe e reduz as marchas (a roda do mouse também troca)." : "As marchas trocam sozinhas: bom para começar."}
      />
      <Seletor
        nome="Controle de tração" valor={e.tc} aoMudar={(v) => mudar({ tc: v })} classeOpcao={OPCAO_COMPACTA}
        opcoes={[{ valor: "forte" as const, rotulo: "Forte" }, { valor: "leve" as const, rotulo: "Leve" }, { valor: "desligado" as const, rotulo: "Desligado" }]}
        dica={e.tc === "forte" ? "Segura a roda que patina e corta o motor se a traseira sair."
          : e.tc === "leve" ? "Só segura a roda que patina: a traseira mexe no gás."
          : "Tudo com o seu pé. No jogo, a tecla T troca o nível."}
      />
      <Seletor
        nome="Freio ABS" valor={e.abs} aoMudar={(v) => mudar({ abs: v })} classeOpcao={OPCAO_COMPACTA} opcoes={LIGADO}
        dica={e.abs ? "Freia sem travar e deixa virar freando." : "Freou demais, a roda trava e o carro vai reto."}
      />
      <Seletor
        nome="Auxílio de direção" valor={e.contra} aoMudar={(v) => mudar({ contra: v })} classeOpcao={OPCAO_COMPACTA} opcoes={LIGADO}
        dica={e.contra ? "Segura o contra-esterço quando a traseira sai." : "O contra-esterço é com você."}
      />
      <Seletor
        nome="Híbrido" valor={e.hibridoManual} aoMudar={(v) => mudar({ hibridoManual: v })} classeOpcao={OPCAO_COMPACTA}
        opcoes={[{ valor: false, rotulo: "Automático" }, { valor: true, rotulo: "Só na tecla" }]}
        dica={e.hibridoManual ? "O motor elétrico só com a tecla 7 (ou o botão do controle)." : "Com a peça Híbrido: o elétrico ajuda sozinho no gás cheio, da 3ª para cima. A tecla 7 força."}
      />
    </>
  )
}
