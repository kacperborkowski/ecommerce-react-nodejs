// Prices are entered in PLN, because nobody thinks in grosze, but the API
// takes grosze. Grosze ↔ the "1499.00" an admin types.

export const toPlnText = (grosze: number) => (grosze / 100).toFixed(2)

// "1499", "1499.9" or "1499,99" → grosze; undefined for anything else
export function parsePln(text: string): number | undefined {
  // Accept a comma too: Polish keyboards and habits write 1499,99
  const normalized = text.trim().replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return undefined
  return Math.round(Number(normalized) * 100)
}

// A whole number of pieces, 0 or more
export function parseStock(text: string): number | undefined {
  return /^\d+$/.test(text.trim()) ? Number(text) : undefined
}
