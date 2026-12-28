interface PressKeyEvent {
  key: string
  target?: unknown
  currentTarget?: unknown
  preventDefault?: () => void
}

export function onPressKey(onPress: (() => void) | undefined) {
  if (!onPress) return undefined
  return (event: unknown) => {
    const { key, target, currentTarget, preventDefault } = event as PressKeyEvent
    if (target !== currentTarget || (key !== 'Enter' && key !== ' ')) return
    preventDefault?.call(event)
    onPress()
  }
}
