export type ReleasePlatform = 'mac' | 'pc' | 'mobile'

export interface ReleaseHighlight {
  key: string
  titleKey: string
  descriptionKey: string
  platforms?: ReleasePlatform[]
}

export type ReleaseFeatureKey = 'keepOnline'

export interface ReleaseFeature {
  key: ReleaseFeatureKey
  titleKey: string
  descriptionKey: string
  freeDescriptionKey: string
}

export interface ReleaseNote {
  version: string
  highlights: ReleaseHighlight[]
  feature?: ReleaseFeature
}

export const RELEASE_NOTES: ReleaseNote[] = [
  {
    version: '2.2.0',
    highlights: [
      {
        key: 'notifications',
        titleKey: 'common:whatsNew.releases.v2_2_0.notifications.title',
        descriptionKey: 'common:whatsNew.releases.v2_2_0.notifications.description'
      },
      {
        key: 'tray',
        platforms: ['pc'],
        titleKey: 'common:whatsNew.releases.v2_2_0.tray.title',
        descriptionKey: 'common:whatsNew.releases.v2_2_0.tray.description'
      },
      {
        key: 'pairing',
        titleKey: 'common:whatsNew.releases.v2_2_0.pairing.title',
        descriptionKey: 'common:whatsNew.releases.v2_2_0.pairing.description'
      },
      {
        key: 'copyTexts',
        titleKey: 'common:whatsNew.releases.v2_2_0.copyTexts.title',
        descriptionKey: 'common:whatsNew.releases.v2_2_0.copyTexts.description'
      }
    ],
    feature: {
      key: 'keepOnline',
      titleKey: 'common:whatsNew.releases.v2_2_0.title',
      descriptionKey: 'common:whatsNew.releases.v2_2_0.description',
      freeDescriptionKey: 'common:whatsNew.releases.v2_2_0.descriptionFree'
    }
  },
  {
    version: '2.1.0',
    highlights: [
      {
        key: 'support',
        titleKey: 'common:whatsNew.releases.v2_1_0.support.title',
        descriptionKey: 'common:whatsNew.releases.v2_1_0.support.description'
      },
      {
        key: 'relayLimit',
        titleKey: 'common:whatsNew.releases.v2_1_0.relayLimit.title',
        descriptionKey: 'common:whatsNew.releases.v2_1_0.relayLimit.description'
      },
      {
        key: 'autoAccept',
        titleKey: 'common:whatsNew.releases.v2_1_0.autoAccept.title',
        descriptionKey: 'common:whatsNew.releases.v2_1_0.autoAccept.description'
      },
      {
        key: 'reliability',
        titleKey: 'common:whatsNew.releases.v2_1_0.reliability.title',
        descriptionKey: 'common:whatsNew.releases.v2_1_0.reliability.description'
      }
    ]
  },
  {
    version: '2.0.0',
    highlights: [
      {
        key: 'pro',
        titleKey: 'common:whatsNew.releases.v2_0_0.pro.title',
        descriptionKey: 'common:whatsNew.releases.v2_0_0.pro.description'
      },
      {
        key: 'relay',
        titleKey: 'common:whatsNew.releases.v2_0_0.relay.title',
        descriptionKey: 'common:whatsNew.releases.v2_0_0.relay.description'
      },
      {
        key: 'background',
        platforms: ['mobile'],
        titleKey: 'common:whatsNew.releases.v2_0_0.background.title',
        descriptionKey: 'common:whatsNew.releases.v2_0_0.background.description'
      },
      {
        key: 'share',
        titleKey: 'common:whatsNew.releases.v2_0_0.share.title',
        descriptionKey: 'common:whatsNew.releases.v2_0_0.share.description'
      },
      {
        key: 'lightMode',
        titleKey: 'common:whatsNew.releases.v2_0_0.lightMode.title',
        descriptionKey: 'common:whatsNew.releases.v2_0_0.lightMode.description'
      }
    ]
  }
]
