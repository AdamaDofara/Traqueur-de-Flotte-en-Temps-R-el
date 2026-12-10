import { useEffect, useState } from 'react'

/** Date.now() rafraîchi à intervalle régulier (pour « il y a 2 s »). */
export function useMaintenant(intervalleMs = 1000) {
  const [maintenant, setMaintenant] = useState(() => Date.now())
  useEffect(() => {
    const minuteur = setInterval(() => setMaintenant(Date.now()), intervalleMs)
    return () => clearInterval(minuteur)
  }, [intervalleMs])
  return maintenant
}
