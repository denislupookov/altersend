import * as Sentry from '@sentry/electron/renderer'
import { scrubReport } from '@altersend/core'
import { isCrashReportingEnabled } from './lifecycle/crashReportingStorage'

let initialized = false

export function initSentry(): void {
  if (initialized) return
  if (!isCrashReportingEnabled()) return
  const dsn = import.meta.env.VITE_SENTRY_DSN
  if (!dsn) return
  Sentry.init({
    dsn,
    environment: import.meta.env.MODE,
    beforeSend: (event) => scrubReport(event)
  })
  initialized = true
}

export function closeSentry(): void {
  if (!initialized) return
  void Sentry.getClient()?.close()
  initialized = false
}

export function captureException(error: unknown, context?: string): void {
  if (!isCrashReportingEnabled()) return
  Sentry.captureException(error, context ? { data: { context } } : undefined)
}
