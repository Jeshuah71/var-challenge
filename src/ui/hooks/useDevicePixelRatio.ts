import { useEffect, useState } from 'react'

/**
 * The current devicePixelRatio, kept up to date when the user zooms or moves
 * the window to a screen with a different density. A resolution media query
 * that matches only the current ratio fires `change` as soon as it differs.
 */
export function useDevicePixelRatio(): number {
  const [dpr, setDpr] = useState(() => window.devicePixelRatio || 1)

  useEffect(() => {
    const query = window.matchMedia(`(resolution: ${dpr}dppx)`)
    const update = () => setDpr(window.devicePixelRatio || 1)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [dpr])

  return dpr
}
