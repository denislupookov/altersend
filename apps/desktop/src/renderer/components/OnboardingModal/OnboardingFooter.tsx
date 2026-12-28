import { Button, SegmentedProgress } from '@altersend/components'

interface FooterAction {
  label: string
  onClick: () => void
}

interface OnboardingFooterProps {
  index: number
  pageCount: number
  primary: FooterAction
  secondary?: FooterAction
}

export function OnboardingFooter({ index, pageCount, primary, secondary }: OnboardingFooterProps) {
  return (
    <div className='flex shrink-0 items-center justify-between px-8 pb-7 pt-4'>
      <div className='w-[120px]'>
        <SegmentedProgress count={pageCount} activeIndex={index} />
      </div>
      <div className='flex items-center gap-2'>
        {secondary ? (
          <Button size='md' variant='ghost' onClick={secondary.onClick}>
            {secondary.label}
          </Button>
        ) : null}
        <Button size='md' variant='light' onClick={primary.onClick}>
          {primary.label}
        </Button>
      </div>
    </div>
  )
}
