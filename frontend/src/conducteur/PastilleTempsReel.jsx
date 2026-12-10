import StatusChip from '../components/StatusChip.jsx'
import { formaterDuree } from '../utils/format.js'
import { useMaintenant } from '../utils/useMaintenant.js'

/** Pastille « Temps réel · il y a 2 s » de l'en-tête, selon l'état de la connexion STOMP. */
export default function PastilleTempsReel({ status, recueA }) {
  const maintenant = useMaintenant(1000)

  if (status === 'reconnexion') return <StatusChip statut="reconnexion" />
  if (status === 'connexion') return <StatusChip statut="hors-ligne">Connexion…</StatusChip>
  if (status !== 'connecte') return null

  const date = recueA ? Date.parse(recueA) : NaN
  const fraicheur = Number.isFinite(date) ? formaterDuree(Math.max(0, maintenant - date)) : null
  return (
    <StatusChip statut="en-direct">{fraicheur ? `Temps réel · il y a ${fraicheur}` : 'Temps réel'}</StatusChip>
  )
}
