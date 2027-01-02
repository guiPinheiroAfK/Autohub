import type { Moeda } from "./types"

// O Postgres devolve NUMERIC como texto ("2800.00"): toLocaleString de texto não
// formata, e o card mostrava "R$ 2800.00".
export function formatPreco(valor: number | string | null | undefined, moeda: Moeda) {
  const preco = Number(valor)
  if (!valor || !Number.isFinite(preco) || preco <= 0) return "A combinar"
  if (moeda === "BRL") return `R$ ${preco.toLocaleString("pt-BR", { minimumFractionDigits: 0 })}`
  if (moeda === "USD") return `US$ ${preco.toLocaleString("en-US", { minimumFractionDigits: 0 })}`
  if (moeda === "PYG") return `₲ ${preco.toLocaleString("es-PY", { minimumFractionDigits: 0 })}`
  return `${preco}`
}

export function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime()
  const d = Math.floor(diff / 86400000)
  if (d <= 0) return "hoje" // relógio do servidor um pouco à frente dava "-1 dias"
  if (d === 1) return "ontem"
  if (d < 30) return `${d} dias atrás`
  if (d < 365) { const m = Math.floor(d / 30); return m === 1 ? "1 mês atrás" : `${m} meses atrás` }
  const a = Math.floor(d / 365)
  return a === 1 ? "1 ano atrás" : `${a} anos atrás`
}
