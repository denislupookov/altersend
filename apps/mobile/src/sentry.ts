import * as Sentry from '@sentry/react-native'
import { scrubReport } from '@altersend/core'
import { isCrashReportingEnabled } from './lifecycle/crashReportingStorage'

let initialized = false

export function initSentry(): void {
  if (initialized) return
  if (!isCrashReportingEnabled()) return
  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN
  if (!dsn) return
  Sentry.init({
    dsn,
    environment: __DEV__ ? 'development' : 'production',
    beforeSend: (event) => scrubReport(event)
  })
  initialized = true
}

export function closeSentry(): void {
  if (!initialized) return
  void Sentry.close()
  initialized = false
}

export function captureException(error: unknown, context?: string): void {
  if (!isCrashReportingEnabled()) return
  Sentry.captureException(error, context ? { extra: { context } } : undefined)
}

export function captureIn(context: string): (error: unknown) => void {
  return (error) => captureException(error, context)
}
