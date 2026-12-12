// AutoDash V4 — HUD do tutorial de drift (drift-tutorial.ts), na escala do HUD de sempre
// (960×540): a lição com o que fazer e a barra do quanto falta, a tentativa, e o "Boa!" ou
// "De novo: <motivo>" entre uma tentativa e outra. No fim, o tutorial completo.
import { LICOES, type Tutorial, licaoAtual, progresso } from "./drift-tutorial"

export function desenharTutorial(x: CanvasRenderingContext2D, W: number, H: number, tu: Tutorial, t: number, rodape: string) {
  const s = H / 540, L = W / s
  x.save(); x.scale(s, s)
  x.textAlign = "center"; x.textBaseline = "alphabetic"
  x.shadowColor = "rgba(0,0,0,.7)"; x.shadowBlur = 6
  if (tu.fase === "fim") { fim(x, L, rodape); x.restore(); return }
  const l = licaoAtual(tu), w = 440, px = L / 2 - w / 2, py = 92
  // a caixa da lição
  x.shadowBlur = 0
  x.fillStyle = "rgba(0,0,0,.62)"; x.fillRect(px, py, w, 92)
  x.fillStyle = "#c084fc"; x.fillRect(px, py, w * progresso(tu), 3)
  x.shadowBlur = 6
  x.font = "bold 11px system-ui"; x.fillStyle = "#e9d5ff"
  x.fillText(`TUTORIAL DE DRIFT · LIÇÃO ${tu.licao + 1} DE ${LICOES.length} · ${tu.demo ? "PILOTO DE TESTE MOSTRANDO" : `TENTATIVA ${tu.tentativa}`}`, L / 2, py + 20)
  x.font = "bold 20px system-ui"; x.fillStyle = "#fff"
  x.fillText(l.titulo, L / 2, py + 44)
  x.font = "13px system-ui"; x.fillStyle = "#e5e7eb"
  x.fillText(l.como[0], L / 2, py + 64)
  x.fillText(l.como[1], L / 2, py + 82)
  // o que já foi feito, em números
  x.font = "bold 12px ui-monospace, monospace"; x.fillStyle = "#c084fc"
  const virgula = (n: number, casas = 1) => n.toFixed(casas).replace(".", ",")
  const feito = l.tipo === "zerinho" ? `${virgula(Math.abs(tu.giro) / (2 * Math.PI))} de ${l.meta < 1 ? "meia" : l.meta} ${l.meta < 1 ? "volta" : "voltas"}`
    : l.tipo === "curva" ? ((l.curvas?.length ?? 1) > 1
      ? (l.curvas ?? []).map((nome, k) => `${nome}: ${virgula(Math.min(l.meta, tu.deLadoPor[k] ?? 0))} de ${virgula(l.meta, l.meta % 1 ? 1 : 0)} s`).join(" · ")
      : `${virgula(tu.deLado)} de ${virgula(l.meta, l.meta % 1 ? 1 : 0)} s de lado na curva`)
      : `${Math.round(tu.drift.atual * tu.drift.mult).toLocaleString("pt-BR")} de ${l.meta.toLocaleString("pt-BR")} pontos`
  x.fillText(`${feito} · ${Math.round(tu.drift.angulo)}° de lado`, L / 2, py + 106)
  x.font = "12px system-ui"; x.fillStyle = tu.demo ? "#facc15" : "rgba(229,231,235,.75)"
  x.fillText(tu.demo ? "Olhe o volante e os pedais no painel de teclas · 3 devolve o carro" : "3 · ver o piloto de teste fazer", L / 2, py + 124)
  // entre tentativas: acertou ou errou
  if (tu.fase === "acertou" || tu.fase === "errou") {
    const a = Math.min(1, (t - tu.desde) * 4)
    x.globalAlpha = a
    x.font = "bold 40px system-ui"; x.fillStyle = tu.fase === "acertou" ? "#4ade80" : "#f87171"
    x.fillText(tu.demo ? (tu.fase === "acertou" ? "É ASSIM!" : "O PILOTO ERROU") : tu.fase === "acertou" ? "BOA!" : "DE NOVO", L / 2, 280)
    x.font = "15px system-ui"; x.fillStyle = "#fff"
    x.fillText(tu.demo ? (tu.fase === "acertou" ? "Agora é você" : `${tu.motivo ?? ""} · agora é você`)
      : tu.fase === "acertou" ? (tu.licao + 1 < LICOES.length ? "Próxima lição…" : "Última lição feita!") : `${tu.motivo ?? ""} · o carro volta para o começo`, L / 2, 306)
    x.globalAlpha = 1
  }
  x.restore()
}

function fim(x: CanvasRenderingContext2D, L: number, rodape: string) {
  const w = 380, h = 150, px = L / 2 - w / 2, py = 170
  x.shadowBlur = 0
  x.fillStyle = "rgba(0,0,0,.72)"; x.fillRect(px, py, w, h)
  x.fillStyle = "#c084fc"; x.fillRect(px, py, w, 3)
  x.fillStyle = "#4ade80"; x.font = "bold 22px system-ui"
  x.fillText("TUTORIAL COMPLETO!", L / 2, py + 40)
  x.font = "14px system-ui"; x.fillStyle = "#e5e7eb"
  x.fillText("Zerinho, entrar de lado e segurar a sequência: feito.", L / 2, py + 70)
  x.fillText("O Pátio fica livre para treinar. Agora é o modo Drift nas pistas.", L / 2, py + 92)
  x.fillStyle = "rgba(229,231,235,.75)"; x.font = "12px system-ui"
  x.fillText(rodape, L / 2, py + 128)
}
