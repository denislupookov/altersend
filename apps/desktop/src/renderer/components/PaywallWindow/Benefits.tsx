import { useTheme } from '@altersend/components'
import { CheckIcon } from '@altersend/components/icons'

interface BenefitsProps {
  items: string[]
}

export function Benefits({ items }: BenefitsProps) {
  const { theme } = useTheme()

  return (
    <ul className='m-0 flex list-none flex-col gap-[18px] p-0'>
      {items.map((item) => (
        <li key={item} className='flex items-center gap-3 text-[14px] leading-5 text-text-primary'>
          <span className='flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-info-subtle'>
            <CheckIcon size={13} color={theme.colors.colorInfo} />
          </span>
          {item}
        </li>
      ))}
    </ul>
  )
}
