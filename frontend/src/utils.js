// "32" -> "p. 32", "36,37" -> "pp. 36,37"
export function pageLabel(pages) {
  if (!pages) return ''
  return String(pages).includes(',') ? `pp. ${pages}` : `p. ${pages}`
}
