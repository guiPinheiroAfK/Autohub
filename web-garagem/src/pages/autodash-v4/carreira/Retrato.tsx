import type { Personagem } from "@/game/autodash/v4/carreira-historia"
import { css } from "./hub"

/**
 * O retrato de um personagem da história (estudo 22): desenho 2D em SVG, de macacão ou jaqueta na
 * cor dele, com o cabelo, o boné, o bigode e os óculos de cada um. Barato (nada de WebGL num
 * diálogo) e nítido em qualquer tamanho. O "Você" vem com as cores do traje do jogador.
 */
export function Retrato({ p, tamanho = 96, apagado = false }: { p: Personagem; tamanho?: number; apagado?: boolean }) {
  const roupa = css(p.roupa), faixa = css(p.faixa), pele = css(p.pele), cabelo = css(p.cabelo)
  return (
    <svg viewBox="0 0 100 100" width={tamanho} height={tamanho} role="img" aria-label={p.nome}
      className="shrink-0 rounded-2xl transition" style={{ filter: apagado ? "grayscale(0.7) brightness(0.55)" : undefined }}>
      <defs>
        <linearGradient id={`fundo-${p.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={roupa} stopOpacity="0.55" />
          <stop offset="1" stopColor="#0b0d12" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx="16" fill={`url(#fundo-${p.id})`} />
      {/* o tronco: macacão (ou jaqueta) com a faixa do meio e a gola */}
      <path d="M14 100 C16 80 28 72 50 72 C72 72 84 80 86 100 Z" fill={roupa} />
      <path d="M44 72 L56 72 L54 100 L46 100 Z" fill={faixa} opacity="0.9" />
      <path d="M38 73 L50 82 L62 73" fill="none" stroke={faixa} strokeWidth="3" />
      {/* o pescoço e a cabeça */}
      <rect x="43" y="60" width="14" height="14" rx="4" fill={pele} />
      <ellipse cx="50" cy="46" rx="17" ry="20" fill={pele} />
      <ellipse cx="33" cy="48" rx="3" ry="4.5" fill={pele} />
      <ellipse cx="67" cy="48" rx="3" ry="4.5" fill={pele} />
      {/* os olhos e a boca */}
      <ellipse cx="43" cy="47" rx="2" ry="2.4" fill="#16120f" />
      <ellipse cx="57" cy="47" rx="2" ry="2.4" fill="#16120f" />
      <path d="M44 41 L48 40.5 M52 40.5 L56 41" stroke={cabelo} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M45 58 Q50 60.5 55 58" fill="none" stroke="#5a2c22" strokeWidth="1.6" strokeLinecap="round" />
      {p.bigode && <path d="M42 55 Q50 50 58 55 Q50 53.5 42 55 Z" fill={cabelo} stroke={cabelo} strokeWidth="2" strokeLinejoin="round" />}
      {p.oculos && (
        <g fill="#0d0f14" stroke="#2a2f3a" strokeWidth="0.8">
          <rect x="36.5" y="43" width="12" height="7" rx="2.5" />
          <rect x="51.5" y="43" width="12" height="7" rx="2.5" />
          <path d="M48.5 46 L51.5 46" />
        </g>
      )}
      <Cabelo p={p} cabelo={cabelo} faixa={faixa} roupa={roupa} />
    </svg>
  )
}

function Cabelo({ p, cabelo, faixa, roupa }: { p: Personagem; cabelo: string; faixa: string; roupa: string }) {
  switch (p.penteado) {
    case "bone":
      return (
        <g>
          <path d="M31 44 C30 26 70 26 69 44 Z" fill={cabelo} opacity="0.9" />
          <path d="M31 40 C31 22 69 22 69 40 Z" fill={roupa} />
          <path d="M31 40 C42 36 58 36 69 40 L78 42 C70 45 58 41 50 41 C42 41 36 42 31 42 Z" fill={faixa} />
          <circle cx="50" cy="24.5" r="1.6" fill={faixa} />
        </g>
      )
    case "espetado":
      return <path d="M32 42 L31 30 L37 33 L38 22 L44 29 L48 18 L53 28 L59 20 L61 30 L68 25 L68 42 C60 34 40 34 32 42 Z" fill={cabelo} />
    case "coque":
      return (
        <g fill={cabelo}>
          <circle cx="50" cy="20" r="7" />
          <path d="M32 46 C29 26 71 26 68 46 C64 34 36 34 32 46 Z" />
        </g>
      )
    case "preso":
      return (
        <g fill={cabelo}>
          <path d="M31 50 C27 24 73 24 69 50 C66 34 34 34 31 50 Z" />
          <path d="M68 36 C78 42 78 58 72 66 C72 56 70 46 66 40 Z" />
        </g>
      )
    default:
      return <path d="M32 44 C30 27 70 27 68 44 C62 35 38 35 32 44 Z" fill={cabelo} />
  }
}
