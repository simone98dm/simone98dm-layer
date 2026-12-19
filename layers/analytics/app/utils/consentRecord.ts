import type { TrackerId } from './consentApps'

export type ConsentChoices = Partial<Record<TrackerId, boolean>>

export interface ConsentRecord {
  v: number
  ts: string
  choices: ConsentChoices
}

export const CONSENT_MAX_AGE_SECONDS = 60 * 60 * 24 * 182

export function consentCookieName(app: string): string {
  return `sdm_consent_${app}`
}

export function createConsentRecord(version: number, choices: ConsentChoices, now: Date = new Date()): ConsentRecord {
  return { v: version, ts: now.toISOString(), choices: { ...choices } }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function toObject(raw: unknown): unknown {
  if (typeof raw !== 'string') return raw
  try {
    return JSON.parse(raw)
  }
  catch {
    return null
  }
}

function hasExactChoices(choices: unknown, trackerIds: readonly TrackerId[]): choices is ConsentChoices {
  if (!isPlainObject(choices)) return false
  const keys = Object.keys(choices)
  return keys.length === trackerIds.length
    && trackerIds.every(id => typeof choices[id] === 'boolean')
}

/** Returns the stored consent only if it is well-formed, current and not expired; otherwise null. */
export function parseConsentRecord(
  raw: unknown,
  expected: { version: number, trackerIds: readonly TrackerId[] },
  now: Date = new Date(),
): ConsentRecord | null {
  const value = toObject(raw)
  if (!isPlainObject(value)) return null
  if (value.v !== expected.version || typeof value.ts !== 'string') return null
  if (!hasExactChoices(value.choices, expected.trackerIds)) return null

  const time = Date.parse(value.ts)
  if (Number.isNaN(time)) return null
  const age = now.getTime() - time
  if (age < 0 || age > CONSENT_MAX_AGE_SECONDS * 1000) return null

  return { v: value.v, ts: value.ts, choices: { ...value.choices } }
}
