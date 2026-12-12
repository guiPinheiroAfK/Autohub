import { OPCAO_COMPACTA, Seletor } from "../Seletor"

/** Dano é opção, desligada de fábrica (dono, 12/12), com recorde separado. */
export function SeletorDano({ valor, aoMudar, dica }: { valor: boolean; aoMudar: (v: boolean) => void; dica?: string }) {
  return (
    <Seletor
      nome="Dano" valor={valor} aoMudar={aoMudar} classeOpcao={OPCAO_COMPACTA} dica={dica}
      opcoes={[{ valor: false, rotulo: "Desligado" }, { valor: true, rotulo: "Ligado" }]}
    />
  )
}
