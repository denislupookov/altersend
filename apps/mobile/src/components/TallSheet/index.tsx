import { useEffect, useRef, type ReactNode } from 'react'
import { Platform, ScrollView, StyleSheet, View } from 'react-native'
import { BottomSheetModal } from '@expo/ui/community/bottom-sheet'
import { fontWeight, useTheme } from '@altersend/components'
import { useTranslation } from '@altersend/locales'
import { IconButton } from '../IconButton'
import { Text } from '../ThemedText'

interface TallSheetProps {
  open: boolean
  title: string
  subtitle?: string
  footer?: ReactNode
  onClose: () => void
  children: ReactNode
}

const FULL_HEIGHT = ['100%']
const BOTTOM_SPACE = Platform.OS === 'ios' ? 8 : 24

export function TallSheet({ open, title, subtitle, footer, onClose, children }: TallSheetProps) {
  const { t } = useTranslation(['common'])
  const { theme } = useTheme()
  const c = theme.colors
  const sheetRef = useRef<BottomSheetModal>(null)

  useEffect(() => {
    if (open) sheetRef.current?.present()
    else sheetRef.current?.dismiss()
  }, [open])

  return (
    <BottomSheetModal
      ref={sheetRef}
      snapPoints={FULL_HEIGHT}
      enableDynamicSizing={false}
      enablePanDownToClose
      onClose={onClose}
      backgroundStyle={{ backgroundColor: c.colorBackground }}
      handleIndicatorStyle={{ backgroundColor: c.colorBorderStrong }}
    >
      <View style={styles.body}>
        <View style={styles.header}>
          <View style={styles.heading}>
            <Text style={[styles.title, { color: c.colorTextPrimary }]} numberOfLines={2}>
              {title}
            </Text>
            {subtitle ? (
              <Text style={[styles.subtitle, { color: c.colorTextSecondary }]}>{subtitle}</Text>
            ) : null}
          </View>
          <IconButton
            icon='close'
            label={t('common:actions.close')}
            onPress={() => sheetRef.current?.dismiss()}
          />
        </View>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          alwaysBounceVertical={false}
        >
          {children}
        </ScrollView>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </View>
    </BottomSheetModal>
  )
}

const styles = StyleSheet.create({
  body: { flex: 1, paddingBottom: BOTTOM_SPACE },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12
  },
  heading: { flex: 1, minWidth: 0 },
  title: {
    paddingVertical: 6,
    fontSize: 26,
    fontWeight: fontWeight.fontWeightTitle,
    letterSpacing: -0.4,
    lineHeight: 32
  },
  subtitle: { fontSize: 15, fontVariant: ['tabular-nums'], lineHeight: 21 },
  scroll: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 20 },
  footer: { gap: 10, paddingHorizontal: 20, paddingTop: 12 }
})
