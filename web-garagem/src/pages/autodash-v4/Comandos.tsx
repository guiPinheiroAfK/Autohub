import { ACOES, NOME_ACAO, nomeBotao, rotuloAcao } from "@/game/autodash/v4/controles"
import { modoDev } from "@/game/autodash/v4/opcoes"
import { lerControlesSalvos } from "@/game/autodash/v4/salvos"

/** As teclas fixas do jogo; as de dirigir vêm dos controles personalizados (controles.ts). */
const FIXAS: [string, string][] = [
  ["Roda do mouse", "sobe e reduz marcha (liga o sequencial) · Z volta ao automático"],
  ["Ré", "automático: parado, segure o freio · sequencial: parado, reduza da 1ª para a R e acelere"],
  ["Burnout", "arrancada, antes do estágio: parado, freio e gás juntos (tração traseira)"],
  ["Backspace", "rebobina 5 s (a volta não vale; 3 por corrida)"],
  ["8", "replay dos últimos segundos e modo foto"],
  ["R", "volta para a pista (a volta não vale)"],
  ["Enter", "recomeça da grade"],
  ["Esc ou P", "pausa"],
  ["C", "câmera · Tab segurado olha para trás · 1 retrovisor"],
  ["G · L", "fantasma · linha de corrida"],
  ["T · B · K", "tração · ABS · direção assistida"],
  ["X · N · U · O · V", "pista · carro · asa · modo (rivais, drift) · pintura"],
  ["4 · 5 · 6", "pneu da próxima parada · aceitar o box · só pneus ou arrumar tudo"],
  ["3", "o piloto de teste mostra (tutorial e drift)"],
  ["2", "publica a melhor volta como desafio"],
  ["M · J · I · 9 · 0", "som · telemetria · painel de teclas · fps · ajuda"],
  ["Y", "baixa as voltas guardadas"],
  ["Controle", "analógico volante · Y volta à pista · X câmera · Start pausa · Back recomeça (os outros botões mudam em Configurações)"],
]

/** As do modo desenvolvedor (Configurações): só aparecem com ele ligado. */
const DE_DEV: [string, string][] = [
  ["F4", "medidor de FPS: mede o que cada parte do desenho custa"],
  ["F6", "barra do tour das novidades"],
  ["F7", "bancada do carro (testes; as voltas não valem)"],
  ["F8", "vitrine das animações (box, bandeirada, torcida, pódio) · ← → troca de cena"],
  ["F9", "demonstração do bot na pista livre: voltas com e sem DRS e híbrido, o guincho e as animações"],
]

function linhas(): [string, string][] {
  const c = lerControlesSalvos()
  const dirigir: [string, string][] = ACOES.map((a) => [`${rotuloAcao(c, a)} · ${nomeBotao(c.botoes[a])}`, NOME_ACAO[a].toLowerCase()])
  return [...dirigir, ...FIXAS, ...(modoDev() ? DE_DEV : [])]
}

export function Comandos({ className }: { className?: string }) {
  return (
    <dl className={className ?? "grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[13px]"}>
      {linhas().map(([k, o]) => (
        <div key={k} className="contents">
          <dt className="whitespace-nowrap font-mono text-[12px] text-foreground">{k}</dt>
          <dd className="text-muted-foreground">{o}</dd>
        </div>
      ))}
    </dl>
  )
}
