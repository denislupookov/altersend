import { useState } from 'react'
import {
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent
} from 'react-native'
import { Stack, useRouter } from 'expo-router'
import {
  formatItemsCount,
  useKeepOnline,
  useLinkRoom,
  useShareViewModel,
  WEB_LINK_MAX_LABEL,
  type DeviceRenameTarget
} from '@altersend/domain'
import { useTheme } from '@altersend/components'
import { useTranslation } from '@altersend/locales'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { openUpgrade } from '@/src/account'
import {
  ConfirmDialog,
  DeviceActionsSheet,
  DeviceRenameSheet,
  LinkQr,
  linkQrSize
} from '@/src/components'
import { useToast } from '@/src/components/Toast'
import { mediumTap, successTap } from '@/src/haptics'
import { useMustStayOpen } from '@/src/lifecycle/backgroundUpload'
import { useDeviceRemove } from '@/src/pairing/useDeviceRemove'
import { useDeviceRename } from '@/src/pairing/useDeviceRename'
import { KeepOnlineSheet } from './keepOnline/KeepOnlineSheet'
import { ProPromptSheet } from './ProPromptSheet'
import { KeepOnlineRow } from './share/KeepOnlineRow'
import { ShareDevices } from './share/ShareDevices'
import { ShareHeading } from './share/ShareHeading'
import { ShareCodeField } from './share/ShareCodeField'
import { useShareLink } from './share/useShareLink'
import { ShareFilesSheet } from './ShareFilesSheet'

type OpenSheet = 'files' | 'webLimit' | 'keepOnline'

const TITLE_HEIGHT = 36
const HEIGHT_WITHOUT_QR = 610

export function ShareView() {
  const { t, i18n } = useTranslation(['send', 'common', 'settings'])
  const { theme, fontFamilyName } = useTheme()
  const toast = useToast()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  const vm = useShareViewModel(t, {
    onPeerJoined: (peer) =>
      toast.show({
        title: peer.isKnown
          ? t('send:status.deviceConnected', { name: peer.name })
          : t('send:status.peerConnected'),
        durationMs: 2500
      }),
    onPeerPaired: (peer) =>
      toast.show({ title: t('send:status.pairedToast', { name: peer.name }), durationMs: 2500 }),
    onPeerDownloaded: successTap,
    onInviteFailed: (peer) =>
      toast.show({
        title: t('send:status.inviteFailedToast', { name: peer.name }),
        hint: t('send:status.inviteFailedHint'),
        tone: 'error',
        durationMs: 3500
      }),
    onPeerOutdated: () =>
      toast.show({ title: t('send:status.peerOutdated'), tone: 'error', durationMs: 4000 })
  })
  const keep = useKeepOnline(t, i18n.resolvedLanguage ?? i18n.language, {
    topic: vm.topic,
    totalSize: vm.totalSize,
    mustStayOpen: useMustStayOpen()
  })
  const room = useLinkRoom(t, vm.totalSize)
  const share = useShareLink(vm, keep)
  const [sheet, setSheet] = useState<OpenSheet | null>(null)
  const [isScrolled, setIsScrolled] = useState(false)
  const [heldDevice, setHeldDevice] = useState<DeviceRenameTarget | null>(null)
  const { openRename, renameSheet } = useDeviceRename(vm.rename)
  const { confirmRemove, removeDialog } = useDeviceRemove(vm.forget)

  const close = () => setSheet(null)
  const getPro = () => router.push('/account')
  const startAfterUpgrade = () => {
    keep
      .startIfItFits()
      .then((hasStarted) => {
        if (!hasStarted) setSheet('keepOnline')
      })
      .catch((err: unknown) => console.warn('ShareView: start after upgrade failed', err))
  }
  const title = t('send:share.title', {
    items: formatItemsCount(vm.files.length, vm.texts.length, t)
  })

  const onScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) =>
    setIsScrolled(nativeEvent.contentOffset.y > TITLE_HEIGHT)

  const takeHeldDevice = (open: (target: DeviceRenameTarget) => void) => {
    setHeldDevice(null)
    if (heldDevice) open(heldDevice)
  }

  return (
    <View style={[styles.page, { backgroundColor: theme.colors.colorBackground }]}>
      <Stack.Screen
        options={{
          headerTitle: isScrolled ? title : '',
          headerTitleStyle: fontFamilyName ? { fontFamily: fontFamilyName } : undefined
        }}
      />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        <ShareHeading vm={vm} title={title} onShowFiles={() => setSheet('files')} />
        <View style={styles.qr}>
          <LinkQr
            topic={vm.topic}
            expiresAt={keep.expiresAt}
            size={linkQrSize(height - HEIGHT_WITHOUT_QR)}
          />
        </View>
        <ShareCodeField share={share} onAskPro={() => setSheet('webLimit')} />
        {keep.isAvailable ? (
          <View style={styles.keepOnline}>
            <KeepOnlineRow keep={keep} room={room} onOpen={() => setSheet('keepOnline')} />
          </View>
        ) : null}
        <ShareDevices
          vm={vm}
          onHold={({ peerKey, name }) => {
            mediumTap()
            setHeldDevice({ peerKey, name })
          }}
        />
      </ScrollView>

      <KeepOnlineSheet
        open={sheet === 'keepOnline'}
        keep={keep}
        room={room}
        size={vm.totalSize}
        onClose={close}
        onGetPro={getPro}
        onUpgrade={() => openUpgrade(startAfterUpgrade)}
      />
      <ProPromptSheet
        open={sheet === 'webLimit'}
        title={t('send:share.webLimitTitle', { limit: WEB_LINK_MAX_LABEL })}
        body={t('send:share.webLimitBody')}
        onClose={close}
        onGetPro={getPro}
      />
      <ShareFilesSheet
        open={sheet === 'files'}
        files={vm.files}
        texts={vm.texts}
        totalSize={vm.totalSize}
        onClose={close}
      />
      <DeviceActionsSheet
        open={heldDevice !== null}
        onClose={() => setHeldDevice(null)}
        onRemove={() => takeHeldDevice(confirmRemove)}
        onRename={() => takeHeldDevice(openRename)}
      />
      <ConfirmDialog {...removeDialog} />
      <DeviceRenameSheet {...renameSheet} />
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 8 },
  qr: { paddingTop: 20, paddingBottom: 20 },
  keepOnline: { paddingTop: 10 }
})
