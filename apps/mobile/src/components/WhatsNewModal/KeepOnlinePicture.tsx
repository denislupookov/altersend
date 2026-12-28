import { StyleSheet, View } from 'react-native'
import { fontWeight, useTheme, withAlpha } from '@altersend/components'
import { useTranslation } from '@altersend/locales'
import { DayChoice } from '../DayChoice'
import { Text } from '../ThemedText'

const ignorePick = () => undefined

export function KeepOnlinePicture() {
  const { t } = useTranslation(['send'])
  const { theme } = useTheme()
  const ink = theme.colors.colorTextPrimary

  return (
    <View>
      <Text style={[styles.title, { color: ink }]}>{t('send:keepOnline.title')}</Text>
      <DayChoice days={7} onPick={ignorePick} />
      <View
        style={[
          styles.touch,
          { borderColor: withAlpha(ink, 0.8), backgroundColor: withAlpha(ink, 0.3) }
        ]}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  title: {
    marginBottom: -8,
    fontSize: 22,
    fontWeight: fontWeight.fontWeightTitle,
    letterSpacing: -0.4,
    lineHeight: 28
  },
  touch: {
    position: 'absolute',
    bottom: 9,
    left: 128,
    width: 40,
    height: 40,
    borderWidth: 2,
    borderRadius: 20
  }
})
