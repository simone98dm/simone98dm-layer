import { describe, it, expect } from 'vitest'
import { trackerIdsOf } from '../../layers/analytics/app/utils/consentApps'
import type { TrackerId } from '../../layers/analytics/app/utils/consentApps'
import {
  consentCookieName,
  createConsentRecord,
  parseConsentRecord,
} from '../../layers/analytics/app/utils/consentRecord'

const expected = { version: 2, trackerIds: ['ga4', 'hotjar'] as TrackerId[] }
const now = new Date('2026-12-19T10:00:00Z')
const valid = { v: 2, ts: '2026-12-01T10:00:00Z', choices: { ga4: true, hotjar: false } }

describe('parseConsentRecord', () => {
  it('accepts a valid record as object or JSON string', () => {
    expect(parseConsentRecord(valid, expected, now)).toEqual(valid)
    expect(parseConsentRecord(JSON.stringify(valid), expected, now)).toEqual(valid)
  })

  it('rejects malformed records', () => {
    const malformed = [
      undefined, null, '', '{', 'null', 42, [], { v: 2 },
      { ...valid, ts: 'nope' },
      { ...valid, choices: { ga4: 'yes', hotjar: false } },
      { ...valid, choices: null },
    ]
    for (const raw of malformed)
      expect(parseConsentRecord(raw, expected, now)).toBeNull()
  })

  it('rejects records with stale version or tracker keys', () => {
    expect(parseConsentRecord({ ...valid, v: 1 }, expected, now)).toBeNull()
    expect(parseConsentRecord({ ...valid, choices: { ga4: true } }, expected, now)).toBeNull()
    expect(parseConsentRecord({ ...valid, choices: { ...valid.choices, clarity: true } }, expected, now)).toBeNull()
  })

  it('rejects records older than 182 days or dated in the future', () => {
    expect(parseConsentRecord({ ...valid, ts: '2026-06-19T09:00:00Z' }, expected, now)).toBeNull()
    expect(parseConsentRecord({ ...valid, ts: '2027-01-01T00:00:00Z' }, expected, now)).toBeNull()
  })
})

describe('createConsentRecord', () => {
  it('round-trips through parseConsentRecord', () => {
    const record = createConsentRecord(2, { ga4: false, hotjar: true }, now)

    expect(record).toEqual({ v: 2, ts: now.toISOString(), choices: { ga4: false, hotjar: true } })
    expect(parseConsentRecord(record, expected, now)).toEqual(record)
  })
})

describe('consentCookieName', () => {
  it('prefixes the app name', () => {
    expect(consentCookieName('playground')).toBe('sdm_consent_playground')
  })
})

describe('trackerIdsOf', () => {
  it('lists configured trackers in fixed order', () => {
    const config = {
      privacyPolicyUrl: '/p',
      consentVersion: 1,
      trackers: { hotjar: { siteId: 1 }, ga4: { measurementId: 'G-X' } },
    }

    expect(trackerIdsOf(config)).toEqual(['ga4', 'hotjar'])
  })
})
