const DAY_MS = 86_400_000

export function linkEndAfter(days: number, now: number = Date.now()): number {
  return now + days * DAY_MS
}

export function formatLinkDay(at: number, language: string): string {
  return new Date(at).toLocaleDateString(language, { day: 'numeric', month: 'short' })
}

export function formatLinkEnd(days: number, language: string): string {
  return formatLinkDay(linkEndAfter(days), language)
}

export function formatLinkWeekday(at: number, language: string): string {
  return new Date(at).toLocaleDateString(language, {
    weekday: 'short',
    day: 'numeric',
    month: 'short'
  })
}
