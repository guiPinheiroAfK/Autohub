// Link vindo do banco só vira <a href> se for http(s). A api já recusa o resto, mas
// linhas antigas podem ter "javascript:..." (o schema aceitava).
export function linkSeguro(url: string | null | undefined): string | undefined {
  if (!url) return undefined
  return /^https?:\/\//i.test(url.trim()) ? url.trim() : undefined
}
