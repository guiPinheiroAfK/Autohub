export interface Anuncio {
  id: string
  titulo: string
  descricao?: string | null
  preco?: number | string | null
  moeda: "BRL" | "USD" | "PYG"
  categoria: string
  condicao: "novo" | "usado" | "recondicionado"
  localizacao?: string | null
  status: "ativo" | "pausado" | "vendido"
  criado_em: string
  garagem_id: string
  garagem_nome: string
  garagem_slug: string
  /** false quando o vendedor não criou a loja (api antiga não manda: trata como true) */
  tem_loja?: boolean
  vendedor_nome: string
  total_interesses: number
  patrocinado?: boolean
  patrocinado_ate?: string
}

export interface Interessado {
  id: string
  mensagem?: string
  criado_em: string
  nome: string
  email: string
  garagem_slug?: string
  garagem_nome?: string
}

export type Moeda = "BRL" | "USD" | "PYG"
