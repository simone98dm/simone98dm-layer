import type { TrackerId } from './consentApps'

export type ConsentLocale = 'it' | 'en'

export interface TrackerMessages {
  name: string
  provider: string
  purpose: string
  retention: string
}

export interface ConsentMessages {
  banner: {
    label: string
    text: string
    accept: string
    reject: string
    customize: string
    close: string
    privacy: string
  }
  modal: {
    title: string
    intro: string
    necessaryTitle: string
    necessaryText: string
    alwaysOn: string
    acceptAll: string
    rejectAll: string
    save: string
    close: string
    provider: string
    retention: string
  }
  trackers: Record<TrackerId, TrackerMessages>
}

export const consentMessages: Record<ConsentLocale, ConsentMessages> = {
  it: {
    banner: {
      label: 'Consenso cookie',
      text: 'Usiamo cookie tecnici per far funzionare il sito e, solo con il tuo consenso, strumenti di analisi per capire come migliorarlo.',
      accept: 'Accetta',
      reject: 'Rifiuta',
      customize: 'Personalizza',
      close: 'Chiudi e rifiuta',
      privacy: 'Privacy policy',
    },
    modal: {
      title: 'Preferenze cookie',
      intro: 'Scegli quali strumenti attivare. Puoi cambiare idea in qualsiasi momento.',
      necessaryTitle: 'Cookie tecnici',
      necessaryText: 'Servono al funzionamento del sito e a ricordare le tue scelte. Non possono essere disattivati.',
      alwaysOn: 'Sempre attivi',
      acceptAll: 'Accetta tutti',
      rejectAll: 'Rifiuta tutti',
      save: 'Salva preferenze',
      close: 'Chiudi',
      provider: 'Fornitore',
      retention: 'Durata',
    },
    trackers: {
      ga4: {
        name: 'Google Analytics 4',
        provider: 'Google Ireland Ltd.',
        purpose: 'Statistiche anonime sulle visite: pagine viste, durata, provenienza.',
        retention: 'fino a 2 anni',
      },
      hotjar: {
        name: 'Hotjar',
        provider: 'Hotjar Ltd.',
        purpose: 'Mappe di calore e registrazioni anonime delle sessioni per migliorare l\'usabilità.',
        retention: 'fino a 1 anno',
      },
    },
  },
  en: {
    banner: {
      label: 'Cookie consent',
      text: 'We use technical cookies to run the site and, only with your consent, analytics tools to understand how to improve it.',
      accept: 'Accept',
      reject: 'Reject',
      customize: 'Customize',
      close: 'Close and reject',
      privacy: 'Privacy policy',
    },
    modal: {
      title: 'Cookie preferences',
      intro: 'Choose which tools to enable. You can change your mind at any time.',
      necessaryTitle: 'Technical cookies',
      necessaryText: 'Needed for the site to work and to remember your choices. They cannot be turned off.',
      alwaysOn: 'Always on',
      acceptAll: 'Accept all',
      rejectAll: 'Reject all',
      save: 'Save preferences',
      close: 'Close',
      provider: 'Provider',
      retention: 'Retention',
    },
    trackers: {
      ga4: {
        name: 'Google Analytics 4',
        provider: 'Google Ireland Ltd.',
        purpose: 'Anonymous visit statistics: page views, duration, referrer.',
        retention: 'up to 2 years',
      },
      hotjar: {
        name: 'Hotjar',
        provider: 'Hotjar Ltd.',
        purpose: 'Heatmaps and anonymous session recordings to improve usability.',
        retention: 'up to 1 year',
      },
    },
  },
}
