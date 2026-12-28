import { Tabs, TabsList, TabsTrigger } from '@altersend/components'
import { tierRows, type AccountModel, type PlanTier } from '@altersend/domain'
import { useTranslation } from '@altersend/locales'
import { StyleSheet, View } from 'react-native'

export function TierSwitch({ model }: { model: AccountModel }) {
  const { t } = useTranslation(['settings'])
  const { offers, plan, currentTier: current } = model
  const rows = tierRows(t, { offers, plan, space: {}, current })

  return (
    <View style={styles.switch}>
      <Tabs
        size='sm'
        stretch
        value={model.tier}
        onValueChange={(next) => model.chooseTier(next as PlanTier)}
      >
        <TabsList>
          {rows.map(({ tier, name }) => (
            <TabsTrigger key={tier} value={tier}>
              {name}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </View>
  )
}

const styles = StyleSheet.create({
  switch: { marginTop: 18 }
})
