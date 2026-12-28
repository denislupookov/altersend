import { useEffect, useState } from 'react'
import { canKeepLinksOnline } from './linkCommands'

export function useCanKeepOnline(): boolean {
  const [supported, setSupported] = useState(false)

  useEffect(() => {
    let mounted = true
    canKeepLinksOnline().then((value) => {
      if (mounted) setSupported(value)
    })
    return () => {
      mounted = false
    }
  }, [])

  return supported
}
