import { useTheme } from '@altersend/components'
import { AlertCircleIcon } from '@altersend/components/icons'
import { buildJoinUrl, type JoinLink } from '@altersend/domain'
import { useTranslation } from '@altersend/locales'
import { ScreenIntro, StatusCard } from '../../components'

export interface TooLargeScreenProps {
  link: JoinLink
  onReset: () => void
}

export function TooLargeScreen({ link, onReset }: TooLargeScreenProps) {
  const { t } = useTranslation(['web', 'common'])
  const { theme } = useTheme()

  const openInApp = () => {
    window.location.href = buildJoinUrl(link.topic, link.expiresAt)
  }

  return (
    <>
      <ScreenIntro title={t('web:tooLarge.title')} description={t('web:tooLarge.description')} />

      <StatusCard
        tone='warning'
        icon={<AlertCircleIcon size={24} color={theme.colors.colorWarning} />}
        body={t('web:tooLarge.body')}
        primary={{ label: t('web:tooLarge.openInApp'), onClick: openInApp }}
        secondary={{ label: t('web:download.enterAnother'), onClick: onReset }}
      />
    </>
  )
}
