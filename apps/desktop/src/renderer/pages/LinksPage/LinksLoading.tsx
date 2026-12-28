import { Spinner } from '@altersend/components'

export function LinksLoading() {
  return (
    <div className='flex h-full items-center justify-center pb-12 text-text-secondary'>
      <Spinner size={24} />
    </div>
  )
}
