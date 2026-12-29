import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Platform, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button, useTheme } from '@altersend/components'
import {
  localDay,
  ratingDue,
  releasePages,
  useSubscriptionStore,
  type ReleaseNote,
  type ReleasePage
} from '@altersend/domain'
import { useTranslation } from '@altersend/locales'
import { RATE_AFTER_DISMISS_MS, requestStoreRating } from '../../lifecycle/storeRating'
import { readRatedDay, writeRatedDay } from '../../lifecycle/whatsNewStorage'
import { IconButton } from '../IconButton'
import { FeatureNews } from './FeatureNews'
import { RatePage } from './RatePage'
import { ReleaseHighlights } from './ReleaseHighlights'

type Page = ReleasePage | 'rate'

interface WhatsNewSheetProps {
  release: ReleaseNote
  onClose: () => void
}

export function WhatsNewSheet({ release, onClose }: WhatsNewSheetProps) {
  const { t } = useTranslation(['common', 'settings'])
  const { theme } = useTheme()
  const insets = useSafeAreaInsets()
  const statusBarHeight = Platform.OS === 'android' ? insets.top : 0
  const router = useRouter()
  const isPro = useSubscriptionStore((s) => s.active)
  const [pages] = useState<Page[]>(() => {
    const news = releasePages(release, 'mobile')
    return ratingDue(readRatedDay(), localDay()) ? [...news, 'rate'] : news
  })
  const [pageIndex, setPageIndex] = useState(0)
  const page = pages[pageIndex]
  const feature = page === 'feature' ? release.feature : undefined

  const handleContinue = () => {
    if (pageIndex < pages.length - 1) setPageIndex(pageIndex + 1)
    else onClose()
  }

  const handleGetPro = () => {
    onClose()
    router.push('/account')
  }

  const handleRate = () => {
    writeRatedDay(localDay())
    onClose()
    setTimeout(() => {
      requestStoreRating().catch((err) => console.warn('WhatsNewModal: rating failed', err))
    }, RATE_AFTER_DISMISS_MS)
  }

  const handleFeedback = () => {
    onClose()
    router.push('/report')
  }

  const renderPage = () => {
    if (page === 'rate') return <RatePage />
    if (feature) return <FeatureNews feature={feature} isPro={isPro} topInset={statusBarHeight} />
    return <ReleaseHighlights release={release} topInset={statusBarHeight} />
  }

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.colorBackground }]}>
      <View style={[styles.close, { top: statusBarHeight + 12 }]}>
        <IconButton icon='close' label={t('common:actions.close')} onPress={onClose} />
      </View>

      {renderPage()}

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 28) }]}>
        {page !== 'rate' ? (
          <>
            {feature && !isPro ? (
              <Button variant='secondary' size='lg' width='full' onClick={handleGetPro}>
                {t('settings:account.getPro')}
              </Button>
            ) : null}
            <Button variant='primary' size='lg' width='full' onClick={handleContinue}>
              {t('common:actions.continue')}
            </Button>
          </>
        ) : (
          <>
            <View style={styles.feedback}>
              <Button variant='ghost' size='md' onClick={handleFeedback}>
                {t('common:whatsNew.rate.feedback')}
              </Button>
            </View>
            <Button variant='primary' size='lg' width='full' onClick={handleRate}>
              {t('common:whatsNew.rate.action')}
            </Button>
          </>
        )}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  close: { position: 'absolute', right: 12, zIndex: 1 },
  footer: { paddingHorizontal: 20, paddingTop: 12, gap: 8 },
  feedback: { alignItems: 'center' }
})
