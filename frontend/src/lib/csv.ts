/** CSV export: build the text in the browser and hand it to the person as a download. */

export type CsvValue = string | number | boolean | null | undefined

/** Quote a field when it holds a comma, quote or line break (RFC 4180). */
const field = (v: CsvValue) => {
  if (v == null) return ''
  const s = typeof v === 'number' ? (Number.isFinite(v) ? String(v) : '') : String(v)
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export const toCsv = (headers: string[], rows: CsvValue[][]) =>
  [headers, ...rows].map((r) => r.map(field).join(',')).join('\r\n') + '\r\n'

/** Save as a file. The byte-order mark makes Excel read it as UTF-8. */
export function downloadCsv(filename: string, headers: string[], rows: CsvValue[][]) {
  const blob = new Blob(['﻿', toCsv(headers, rows)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

/** Money to cents and rates to percent, as plain numbers a spreadsheet can sum. */
export const cents = (n: number | null | undefined) => (n == null ? null : Math.round(n * 100) / 100)
export const percent = (n: number | null | undefined) => (n == null ? null : Math.round(n * 10000) / 100)

/** A file-name-safe piece, e.g. a quote id. */
export const slugPart = (s: string) => s.replace(/[^A-Za-z0-9._-]+/g, '-')

export const today = () => new Date().toISOString().slice(0, 10)
