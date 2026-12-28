import { SEED_EXPIRY_DAYS, type SeedExpiryDays } from '@altersend/core'
import { formatLinkEnd } from '@altersend/domain'
import { MenuItem } from '@altersend/components'
import { useTranslation } from '@altersend/locales'

export interface KeepOnlineChoicesProps {
  highlighted?: SeedExpiryDays
  onPick: (days: SeedExpiryDays) => void
}

const LABEL_KEY: Record<SeedExpiryDays, string> = {
  1: 'send:keepOnline.forOneDay',
  7: 'send:keepOnline.forSevenDays'
}

export function KeepOnlineChoices({ highlighted, onPick }: KeepOnlineChoicesProps) {
  const { t, i18n } = useTranslation(['send'])
  const language = i18n.resolvedLanguage ?? i18n.language

  return SEED_EXPIRY_DAYS.map((days) => (
    <MenuItem
      key={days}
      label={t(LABEL_KEY[days])}
      value={t('send:keepOnline.untilDate', { date: formatLinkEnd(days, language) })}
      chevron={false}
      highlighted={days === highlighted}
      rounded
      isLast
      onPress={() => onPick(days)}
    />
  ))
}
