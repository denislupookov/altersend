import { useCallback } from 'react'
import { StyleSheet, View } from 'react-native'
import { clearSenderFlow, getSendStep, useTransferStore } from '@altersend/domain'
import { ConfirmDialog, Layout } from '@/src/components'
import { mediumTap } from '@/src/haptics'
import { useLeaveSessionConfirm } from '@/src/hooks/useLeaveSessionConfirm'
import { PreparingView, ShareView } from '@/src/transfer/send'

export default function SendShareScreen() {
  const draftPhase = useTransferStore((s) => s.draftPhase)
  const connectionState = useTransferStore((s) => s.connectionState)
  const step = getSendStep({ draftPhase, isPeerConnected: connectionState === 'peer-connected' })

  const handleEndSession = useCallback(() => {
    mediumTap()
    clearSenderFlow()
  }, [])
  const { leaveDialog } = useLeaveSessionConfirm(handleEndSession)

  if (step === 'preparing') {
    return (
      <Layout hasNativeHeader>
        <PreparingView />
        <ConfirmDialog {...leaveDialog} />
      </Layout>
    )
  }

  return (
    <View style={styles.page}>
      <ShareView />
      <ConfirmDialog {...leaveDialog} />
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1 }
})
