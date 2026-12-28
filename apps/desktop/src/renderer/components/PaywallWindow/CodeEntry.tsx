import { Button } from '@altersend/components'
import { useTranslation } from '@altersend/locales'
import { CodeEntryField } from './CodeEntryField'
import type { AccountPhaseProps } from './types'

export function CodeEntry({ model, errorText }: AccountPhaseProps) {
  const { t } = useTranslation(['settings'])

  return (
    <div className='px-4 pb-4 pt-1'>
      <CodeEntryField model={model} errorText={errorText} />
      <div className='flex justify-end pt-4'>
        <Button size='sm' loading={model.busy} disabled={!model.codeReady} onClick={model.activate}>
          {t('settings:account.activate')}
        </Button>
      </div>
    </div>
  )
}
