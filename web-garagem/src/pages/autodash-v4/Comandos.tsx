/** As teclas do jogo (as mesmas do PROTOTIPO-V4.md); o lobby e a pausa mostram esta lista. */
const TECLAS: [string, string][] = [
  ["W / ↑", "acelera"],
  ["S / ↓", "freia (parado, segure para a ré)"],
  ["A D / ← →", "volante"],
  ["Shift", "freio de mão"],
  ["Espaço", "embreagem (apertada, o motor gira solto; soltar com giro alto dá o tranco: clutch kick)"],
  ["E / Q ou roda do mouse", "sobe e reduz marcha (liga o sequencial) · Z volta ao automático"],
  ["R", "volta para a pista (a volta não vale)"],
  ["Enter", "recomeça do grid"],
  ["Esc ou P", "pausa"],
  ["C", "câmera · Tab segurado olha para trás · 1 retrovisor"],
  ["G · L", "fantasma · linha de corrida"],
  ["T · B · K", "tração · ABS · direção assistida"],
  ["X · N · U · O · V", "pista · carro · asa · modo (rivais, trânsito) · pintura"],
  ["M · J · I · F · H", "som · telemetria · painel de teclas · fps · ajuda"],
  ["Y", "baixa as voltas guardadas"],
  ["Controle", "analógico volante · RT gás · LT freio · A freio de mão · B embreagem · RB/LB marchas · Y volta à pista · X câmera · Start pausa · Back recomeça"],
]

export function Comandos({ className }: { className?: string }) {
  return (
    <dl className={className ?? "grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[13px]"}>
      {TECLAS.map(([k, o]) => (
        <div key={k} className="contents">
          <dt className="whitespace-nowrap font-mono text-[12px] text-foreground">{k}</dt>
          <dd className="text-muted-foreground">{o}</dd>
        </div>
      ))}
    </dl>
  )
}
