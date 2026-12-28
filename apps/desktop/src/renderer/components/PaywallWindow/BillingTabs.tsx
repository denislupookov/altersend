import { Tabs, TabsList, TabsTrigger } from '@altersend/components'
import { planRows, type AccountModel, type BillingPlan } from '@altersend/domain'
import { useTranslation } from '@altersend/locales'

export function BillingTabs({ model }: { model: AccountModel }) {
  const { t } = useTranslation(['settings'])

  return (
    <div className='shrink-0'>
      <Tabs
        size='sm'
        stretch
        value={model.plan}
        onValueChange={(next) => model.choosePlan(next as BillingPlan)}
      >
        <TabsList>
          {planRows(t).map(({ plan, title }) => (
            <TabsTrigger key={plan} value={plan}>
              {title}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </div>
  )
}
