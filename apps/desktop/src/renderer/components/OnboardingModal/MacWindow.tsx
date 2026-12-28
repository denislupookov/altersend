const WINDOW_DOTS = [0, 1, 2]
const WIDTH = 82
const ASPECT_RATIO = 1024 / 640
const HEIGHT = WIDTH / ASPECT_RATIO
const TOP = 28

interface MacWindowProps {
  src: string
  visiblePart?: number
}

export function MacWindow({ src, visiblePart = 0 }: MacWindowProps) {
  return (
    <div
      className='relative overflow-hidden rounded-[10px] shadow-[0_22px_48px_-12px_color-mix(in_oklab,var(--as-color-scrim)_55%,transparent)] ring-1 ring-border-primary'
      style={{
        width: `${WIDTH}cqw`,
        aspectRatio: ASPECT_RATIO,
        top: `min(${TOP}px, 100cqh - ${HEIGHT * visiblePart}cqw)`
      }}
    >
      <img src={src} alt='' className='block h-full w-full' />
      <div className='absolute left-3.5 top-2.5 flex gap-1.5'>
        {WINDOW_DOTS.map((dot) => (
          <span key={dot} className='h-[9px] w-[9px] rounded-full bg-border-strong' />
        ))}
      </div>
    </div>
  )
}
