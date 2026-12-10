import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { messageErreur } from '../api/client.js'
import { creerFlotte, getFlotte, modifierFlotte } from '../api/flottes.js'
import FleetMap from '../components/FleetMap.jsx'
import { Chargement, ErreurBloc } from '../components/ui/Etats.jsx'
import styles from './EditionFlotteGestionnaire.module.css'

export default function EditionFlotteGestionnaire() {
  const { flotteId } = useParams()
  const id = Number(flotteId)

  return (
    <main className={styles.page}>
      {flotteId == null ? (
        <FormulaireFlotte key="nouvelle" />
      ) : !Number.isSafeInteger(id) || id <= 0 ? (
        <ErreurBloc titre="Identifiant de flotte invalide" />
      ) : (
        <ChargerFlotte key={id} id={id} />
      )}
    </main>
  )
}

function ChargerFlotte({ id }) {
  const [tentative, setTentative] = useState(0)
  const [resultat, setResultat] = useState(null)

  useEffect(() => {
    let actif = true
    getFlotte(id).then(
      (flotte) => {
        if (actif) setResultat({ tentative, flotte })
      },
      (erreur) => {
        if (actif) setResultat({ tentative, erreur: messageErreur(erreur) })
      },
    )
    return () => { actif = false }
  }, [id, tentative])

  if (resultat?.tentative !== tentative) {
    return <Chargement texte="Chargement de la flotte…" />
  }
  if (resultat.erreur) {
    return <ErreurBloc message={resultat.erreur}
      onReessayer={() => setTentative((valeur) => valeur + 1)} />
  }
  return <FormulaireFlotte flotte={resultat.flotte} />
}

function nombre(texte) {
  return texte.trim() === '' ? null : Number(texte)
}

function FormulaireFlotte({ flotte }) {
  const navigate = useNavigate()
  const [nom, setNom] = useState(flotte?.nom ?? '')
  const [latitude, setLatitude] = useState(String(flotte?.centreLatitude ?? ''))
  const [longitude, setLongitude] = useState(String(flotte?.centreLongitude ?? ''))
  const [rayon, setRayon] = useState(String(flotte?.rayonMetres ?? ''))
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState('')

  const lat = nombre(latitude)
  const lon = nombre(longitude)
  const metres = nombre(rayon)
  const vide = lat == null && lon == null && metres == null
  const valide = Number.isFinite(lat) && Math.abs(lat) <= 90
    && Number.isFinite(lon) && Math.abs(lon) <= 180
    && Number.isFinite(metres) && metres > 0
  // La carte prévisualise les champs sans écrire en base.
  const zone = valide ? { latitude: lat, longitude: lon, rayonMetres: metres } : null

  function choisirCentre(point) {
    if (enCours) return
    setLatitude(point.latitude.toFixed(6))
    setLongitude(point.longitude.toFixed(6))
    // Propose un rayon au premier clic si le champ est encore vide.
    if (rayon.trim() === '') setRayon('1000')
  }

  function viderZone() {
    setLatitude('')
    setLongitude('')
    setRayon('')
  }

  async function enregistrer(event) {
    event.preventDefault()
    if (enCours || !nom.trim() || (!vide && !valide)) return

    setEnCours(true)
    setErreur('')
    const donnees = {
      nom: nom.trim(), centreLatitude: lat, centreLongitude: lon, rayonMetres: metres,
    }
    try {
      if (flotte) {
        await modifierFlotte(flotte.id, donnees)
      } else {
        await creerFlotte(donnees)
      }
      navigate('/gestion', { replace: true })
    } catch (exception) {
      setErreur(messageErreur(exception))
      setEnCours(false)
    }
  }

  return (
    <>
      <h1>{flotte ? 'Zones' : 'Créer une flotte'}</h1>
      <div className={styles.edition}>
        <form className={styles.formulaire} onSubmit={enregistrer}>
          <label>
            Nom de la flotte
            <input required value={nom} disabled={enCours}
              onChange={(event) => setNom(event.target.value)} />
          </label>
          <fieldset disabled={enCours}>
            <legend>Zone autorisée</legend>
            <p>Cliquez sur la carte pour choisir le centre ou saisissez les coordonnées.</p>
            <label>
              Latitude du centre
              <input type="number" step="any" min="-90" max="90" value={latitude}
                onChange={(event) => setLatitude(event.target.value)} />
            </label>
            <label>
              Longitude du centre
              <input type="number" step="any" min="-180" max="180" value={longitude}
                onChange={(event) => setLongitude(event.target.value)} />
            </label>
            <label>
              Rayon en mètres
              <input type="number" step="any" min="0" value={rayon}
                onChange={(event) => setRayon(event.target.value)} />
            </label>
            <button type="button" disabled={vide} onClick={viderZone}>Effacer la zone</button>
            {vide && <p>Aucune zone définie.</p>}
            {!vide && !valide && <p>Renseignez le centre et un rayon supérieur à zéro.</p>}
          </fieldset>
          {erreur && <p className={styles.erreur} role="alert">{erreur}</p>}
          <div className={styles.actions}>
            <button type="submit" className={styles.primaire}
              disabled={enCours || !nom.trim() || (!vide && !valide)}>
              {enCours ? 'Enregistrement…' : 'Enregistrer'}
            </button>
            {!enCours && <Link to="/gestion">Annuler</Link>}
          </div>
        </form>

        <FleetMap mode="edit" zone={zone} onClicCarte={choisirCentre}
          hauteur={500} label="Choisir le centre de la zone autorisée" />
      </div>
    </>
  )
}
