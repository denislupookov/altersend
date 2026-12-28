interface CrashReport {
  message?: string
  exception?: { values?: { value?: string }[] }
  breadcrumbs?: { message?: string; data?: Record<string, unknown> }[]
}

const PRIVATE_PARTS: [pattern: RegExp, replacement: string][] = [
  [/[0-9a-f]{64}(?:-[a-z0-9]{6,8}(?![a-z0-9]))?/gi, '<code>'],
  [/[A-Z]:[\\/]+Users[\\/]+[^\\/"\n]+/gi, '~'],
  [/\/Users\/[^/\s"']+/g, '~'],
  [/\/home\/[^/\s"']+/g, '~'],
  [/\/var\/mobile\/Containers\/[^\s"']+/g, '~'],
  [/\/data\/(?:data|user)\/[^\s"']+/g, '~']
]

function scrubText(text: string): string {
  return PRIVATE_PARTS.reduce(
    (scrubbed, [pattern, replacement]) => scrubbed.replace(pattern, replacement),
    text
  )
}

function scrubValue(value: unknown): unknown {
  if (typeof value === 'string') return scrubText(value)
  if (Array.isArray(value)) return value.map(scrubValue)
  if (typeof value !== 'object' || value === null) return value
  return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, scrubValue(entry)]))
}

export function scrubReport<T extends CrashReport>(report: T): T {
  if (report.message) report.message = scrubText(report.message)
  for (const exception of report.exception?.values ?? []) {
    if (exception.value) exception.value = scrubText(exception.value)
  }
  for (const breadcrumb of report.breadcrumbs ?? []) {
    if (breadcrumb.message) breadcrumb.message = scrubText(breadcrumb.message)
    if (breadcrumb.data) breadcrumb.data = scrubValue(breadcrumb.data) as Record<string, unknown>
  }
  return report
}
