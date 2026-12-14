import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom'
import { messageErreur } from '../api/client.js'
import { creerFlotte, getFlotte, modifierFlotte } from '../api/flottes.js'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import FleetMap from '../components/FleetMap.jsx'
import { Chargement, ErreurBloc } from '../components/ui/Etats.jsx'
import styles from './EditionFlotteGestionnaire.module.css'

export default function EditionFlotteGestionnaire() {
  const { flotteId } = useParams()
  const id = Number(flotteId)

  return (
    <main className={styles.page}>
      {flotteId == null ? (
        <CreationFlotte key="nouvelle" />
      ) : !Number.isSafeInteger(id) || id <= 0 ? (
        <ErreurBloc titre="Identifiant de flotte invalide" />
      ) : (
        <>
          <h1>Zone autorisée</h1>
          <ChargerFlotte key={id} id={id} />
        </>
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
      (flotte) => { if (actif) setResultat({ tentative, flotte }) },
      (erreur) => { if (actif) setResultat({ tentative, erreur: messageErreur(erreur) }) },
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
  return <ZoneFlotte flotte={resultat.flotte} />
}

function champsDepuis(flotte) {
  return {
    latitude: String(flotte?.centreLatitude ?? ''),
    longitude: String(flotte?.centreLongitude ?? ''),
    rayon: String(flotte?.rayonMetres ?? ''),
  }
}

function nombre(texte) {
  return texte.trim() === '' ? null : Number(texte)
}

function cercleDepuis(champs) {
  const latitude = nombre(champs.latitude)
  const longitude = nombre(champs.longitude)
  const rayonMetres = nombre(champs.rayon)
  return Number.isFinite(latitude) && Math.abs(latitude) <= 90
    && Number.isFinite(longitude) && Math.abs(longitude) <= 180
    && Number.isFinite(rayonMetres) && rayonMetres > 0
    ? { latitude, longitude, rayonMetres }
    : null
}

function donneesZone(nom, zone) {
  return {
    nom,
    centreLatitude: zone?.latitude ?? null,
    centreLongitude: zone?.longitude ?? null,
    rayonMetres: zone?.rayonMetres ?? null,
  }
}

function ChampsCercle({ champs, onChange }) {
  return (
    <>
      <label>
        Latitude du centre
        <input type="number" step="any" min="-90" max="90" value={champs.latitude}
          onChange={(event) => onChange({ ...champs, latitude: event.target.value })} />
      </label>
      <label>
        Longitude du centre
        <input type="number" step="any" min="-180" max="180" value={champs.longitude}
          onChange={(event) => onChange({ ...champs, longitude: event.target.value })} />
      </label>
      <label>
        Rayon en mètres
        <input type="number" step="any" min="0" value={champs.rayon}
          onChange={(event) => onChange({ ...champs, rayon: event.target.value })} />
      </label>
    </>
  )
}

function ZoneFlotte({ flotte: initiale }) {
  const navigate = useNavigate()
  const { liste, rafraichirMenu } = useOutletContext()
  const [flotte, setFlotte] = useState(initiale)
  const [brouillon, setBrouillon] = useState(null)
  const [confirmerZone, setConfirmerZone] = useState(false)
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [revisionCarte, setRevisionCarte] = useState(0)

  const flottes = liste?.flottes ?? []
  const zone = cercleDepuis(champsDepuis(flotte))
  const zonePresente = [flotte.centreLatitude, flotte.centreLongitude, flotte.rayonMetres]
    .some((valeur) => valeur != null)

  function ouvrir(point) {
    if (enCours || confirmerZone) return
    setErreur('')
    setConfirmation('')
    const champs = champsDepuis(flotte)
    if (point) {
      champs.latitude = point.latitude.toFixed(6)
      champs.longitude = point.longitude.toFixed(6)
      champs.rayon ||= '1000'
    }
    setBrouillon(champs)
  }

  async function enregistrer(nouvelleZone) {
    if (enCours) return
    setEnCours(true)
    setErreur('')
    try {
      const resultat = await modifierFlotte(flotte.id, donneesZone(flotte.nom, nouvelleZone))
      setFlotte(resultat)
      setRevisionCarte((valeur) => valeur + 1)
      setBrouillon(null)
      setConfirmerZone(false)
      setConfirmation(nouvelleZone ? 'Zone enregistrée.' : 'Zone supprimée.')
      rafraichirMenu()
    } catch (exception) {
      setErreur(messageErreur(exception))
    } finally {
      setEnCours(false)
    }
  }

  return (
    <div className={styles.edition}>
      <FleetMap key={revisionCarte} mode="edit" zone={zone} onClicCarte={ouvrir}
        hauteur={600} label="Carte de la zone autorisée">
        <span className={styles.aideCarte}>Cliquez sur la carte pour choisir un centre.</span>
      </FleetMap>

      <section className={styles.formulaire}>
        <label>
          Nom de la flotte
          <select value={flotte.id} disabled={enCours} onChange={(event) => {
            navigate(`/gestion/flottes/${event.target.value}/modifier`)
          }}>
            {!flottes.some((item) => item.id === flotte.id) && (
              <option value={flotte.id}>{flotte.nom}</option>
            )}
            {flottes.map((item) => <option key={item.id} value={item.id}>{item.nom}</option>)}
          </select>
        </label>

        <fieldset>
          <legend>Cercle autorisé</legend>
          {zone ? (
            <dl className={styles.valeurs}>
              <dt>Latitude du centre</dt><dd>{zone.latitude}</dd>
              <dt>Longitude du centre</dt><dd>{zone.longitude}</dd>
              <dt>Rayon en mètres</dt><dd>{zone.rayonMetres}</dd>
            </dl>
          ) : <p>Aucune zone valide définie.</p>}
        </fieldset>

        {confirmation && <p role="status" className={styles.succes}>{confirmation}</p>}
        <div className={styles.actions}>
          <button type="button" className={styles.primaire} disabled={enCours}
            onClick={() => ouvrir()}>
            {zone ? 'Modifier la zone' : 'Définir la zone'}
          </button>
          <button type="button" className={styles.danger} disabled={!zonePresente || enCours}
            onClick={() => {
              setErreur('')
              setConfirmation('')
              setConfirmerZone(true)
            }}>
            Supprimer la zone
          </button>
        </div>
      </section>

      {brouillon && (
        <ModaleZone champs={brouillon} onChange={setBrouillon} enCours={enCours}
          erreur={erreur} surAnnuler={() => setBrouillon(null)}
          surEnregistrer={enregistrer} titre={zone ? 'Modifier la zone' : 'Définir la zone'} />
      )}
      {confirmerZone && (
        <ConfirmDialog titre="Supprimer la zone" libelleConfirmer="Supprimer la zone"
          chargement={enCours} erreur={erreur}
          onAnnuler={() => setConfirmerZone(false)} onConfirmer={() => enregistrer(null)}>
          Le contrôle des sorties sera désactivé pour cette flotte. Les alertes déjà enregistrées sont conservées.
        </ConfirmDialog>
      )}
    </div>
  )
}

function ModaleZone({ champs, onChange, enCours, erreur, surAnnuler, surEnregistrer, titre }) {
  const fenetre = useRef(null)
  const zone = cercleDepuis(champs)

  useEffect(() => {
    const dialog = fenetre.current
    dialog.showModal()
    return () => { if (dialog.open) dialog.close() }
  }, [])

  return (
    <dialog ref={fenetre} className={styles.modale} aria-labelledby="titre-modale-zone"
      onCancel={(event) => {
        event.preventDefault()
        if (!enCours) surAnnuler()
      }}>
      <form className={styles.formulaire} onSubmit={(event) => {
        event.preventDefault()
        if (zone && !enCours) surEnregistrer(zone)
      }}>
        <h2 id="titre-modale-zone">{titre}</h2>
        <fieldset disabled={enCours} className={styles.champsModale}>
          <ChampsCercle champs={champs} onChange={onChange} />
        </fieldset>
        {erreur && <p role="alert" className={styles.erreur}>{erreur}</p>}
        <div className={styles.actions}>
          <button type="button" disabled={enCours} onClick={surAnnuler}>Annuler</button>
          <button type="submit" className={styles.primaire} disabled={enCours || !zone}>
            {enCours ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </div>
      </form>
    </dialog>
  )
}

function CreationFlotte() {
  const navigate = useNavigate()
  const [nom, setNom] = useState('')
  const [champs, setChamps] = useState(() => champsDepuis(null))
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState('')
  const zone = cercleDepuis(champs)
  const vide = Object.values(champs).every((valeur) => valeur.trim() === '')

  async function enregistrer(event) {
    event.preventDefault()
    if (enCours || !nom.trim() || (!vide && !zone)) return
    setEnCours(true)
    setErreur('')
    try {
      await creerFlotte(donneesZone(nom.trim(), zone))
      navigate('/gestion', { replace: true })
    } catch (exception) {
      setErreur(messageErreur(exception))
      setEnCours(false)
    }
  }

  return (
    <>
      <h1>Créer une flotte</h1>
      <div className={styles.edition}>
        <FleetMap mode="edit" zone={zone} hauteur={600} label="Choisir le centre de la zone autorisée"
          onClicCarte={(point) => {
            if (!enCours) setChamps({
              latitude: point.latitude.toFixed(6),
              longitude: point.longitude.toFixed(6),
              rayon: champs.rayon || '1000',
            })
          }}>
          <span className={styles.aideCarte}>Cliquez sur la carte pour placer le centre de la zone</span>
        </FleetMap>
        <form className={styles.formulaire} onSubmit={enregistrer}>
          <label>Nom de la flotte
            <input required value={nom} disabled={enCours} onChange={(event) => setNom(event.target.value)} />
          </label>
          <fieldset disabled={enCours}>
            <legend>Cercle autorisé</legend>
            <ChampsCercle champs={champs} onChange={setChamps} />
            <button type="button" disabled={vide} onClick={() => setChamps(champsDepuis(null))}>
              Effacer le cercle du formulaire
            </button>
            {vide && <p>Aucune zone définie.</p>}
            {!vide && !zone && <p>Renseignez le centre et un rayon supérieur à zéro.</p>}
          </fieldset>
          {erreur && <p role="alert" className={styles.erreur}>{erreur}</p>}
          <div className={styles.actions}>
            <button type="submit" className={styles.primaire} disabled={enCours || !nom.trim() || (!vide && !zone)}>
              {enCours ? 'Enregistrement…' : 'Créer la flotte'}
            </button>
            {!enCours && <Link to="/gestion">Annuler</Link>}
          </div>
        </form>
      </div>
    </>
  )
}
