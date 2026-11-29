function decimalKey(value: string): string | null {
  const match = value.trim().match(/^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i)
  if (!match || !(match[2] || match[3])) return null
  const digits = `${match[2]}${match[3] ?? ''}`.replace(/^0+/, '')
  if (!digits) return '0'
  const coefficient = digits.replace(/0+$/, '')
  const exponent = Number(match[4] ?? 0) - (match[3]?.length ?? 0) + digits.length - coefficient.length
  return Number.isSafeInteger(exponent) ? `${match[1] === '-' ? '-' : ''}${coefficient}e${exponent}` : null
}

// Keep every entered decimal digit when a numeric request is serialized to JSON.
export function exactDecimalNumber(value: string): number | null {
  const number = Number(value)
  const entered = decimalKey(value)
  return entered !== null && Number.isFinite(number) && entered === decimalKey(JSON.stringify(number)) ? number : null
}
