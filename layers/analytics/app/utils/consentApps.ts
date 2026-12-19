export type TrackerId = 'ga4' | 'hotjar'

export interface ConsentAppConfig {
  privacyPolicyUrl: string
  defaultLocale?: 'it' | 'en'
  /** Bump when the trackers change: older consents become invalid and the banner reappears. */
  consentVersion: number
  trackers: {
    ga4?: { measurementId: string }
    hotjar?: { siteId: number }
  }
}

const TRACKER_ORDER: readonly TrackerId[] = ['ga4', 'hotjar']

/** Registry of every app using <ConsentManager app="…" />. */
export const consentApps = {
  playground: {
    privacyPolicyUrl: '/privacy',
    consentVersion: 1,
    trackers: {
      ga4: { measurementId: 'G-PLAYGROUND' },
      hotjar: { siteId: 1 },
    },
  },
} satisfies Record<string, ConsentAppConfig>

export function getConsentApp(name: string): ConsentAppConfig | undefined {
  return Object.hasOwn(consentApps, name)
    ? (consentApps as Record<string, ConsentAppConfig>)[name]
    : undefined
}

export function trackerIdsOf(config: ConsentAppConfig): TrackerId[] {
  return TRACKER_ORDER.filter(id => config.trackers[id] !== undefined)
}
