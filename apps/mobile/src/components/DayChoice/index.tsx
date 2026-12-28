import { Pressable, StyleSheet, View } from 'react-native'
import { SEED_EXPIRY_DAYS, type SeedExpiryDays } from '@altersend/core'
import { formatLinkEnd } from '@altersend/domain'
import { useTheme } from '@altersend/components'
import { useTranslation } from '@altersend/locales'
import { selectionTap } from '../../haptics'
import { SheetCard } from '../SheetCard'
import { Text } from '../ThemedText'

interface DayChoiceProps {
  days: SeedExpiryDays
  onPick: (days: SeedExpiryDays) => void
}

const LABEL_KEY: Record<SeedExpiryDays, string> = {
  1: 'send:keepOnline.oneDay',
  7: 'send:keepOnline.sevenDays'
}

export function DayChoice({ days, onPick }: DayChoiceProps) {
  const { t, i18n } = useTranslation(['send'])
  const language = i18n.resolvedLanguage ?? i18n.language
  const { theme } = useTheme()
  const c = theme.colors

  const pick = (next: SeedExpiryDays) => {
    selectionTap()
    onPick(next)
  }

  return (
    <SheetCard heading={t('send:keepOnline.howLong')}>
      {SEED_EXPIRY_DAYS.map((choice, index) => {
        const isPicked = choice === days
        return (
          <Pressable
            key={choice}
            accessibilityRole='radio'
            accessibilityState={{ checked: isPicked }}
            onPress={() => pick(choice)}
            style={[
              styles.choice,
              index > 0 && { borderTopWidth: 1, borderTopColor: c.colorBorderPrimary }
            ]}
          >
            <View
              style={[
                styles.dot,
                { borderColor: c.colorBorderStrong },
                isPicked && [styles.dotPicked, { borderColor: c.colorInfo }]
              ]}
            />
            <Text style={[styles.name, { color: c.colorTextPrimary }]}>{t(LABEL_KEY[choice])}</Text>
            <Text style={[styles.until, { color: c.colorTextSecondary }]}>
              {t('send:keepOnline.untilDate', { date: formatLinkEnd(choice, language) })}
            </Text>
          </Pressable>
        )
      })}
    </SheetCard>
  )
}

const styles = StyleSheet.create({
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 58,
    paddingHorizontal: 16
  },
  dot: { width: 22, height: 22, borderWidth: 1.5, borderRadius: 11 },
  dotPicked: { borderWidth: 7 },
  name: { flex: 1, fontSize: 17, fontWeight: '500', lineHeight: 22 },
  until: { fontSize: 15, lineHeight: 20 }
})
