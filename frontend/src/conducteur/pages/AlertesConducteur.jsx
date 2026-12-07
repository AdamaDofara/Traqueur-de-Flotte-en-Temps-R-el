import { useState } from 'react'
import { lireDateUtc } from '../../api/alertes.js'
import Icon from '../../components/Icon.jsx'
import StatusChip from '../../components/StatusChip.jsx'
import { Chargement, ErreurBloc, EtatVide } from '../../components/ui/Etats.jsx'
import { formaterCoordonnees, formaterDuree, formaterHeure, formaterJour } from '../../utils/format.js'
import { useEspaceConducteur } from '../contexte.js'
import styles from './AlertesConducteur.module.css'

function ElementAlerte({ alerte, immatriculation }) {
  const sortie = lireDateUtc(alerte.horodatageSortie)
  const entree = lireDateUtc(alerte.horodatageEntree)
  const enCours = !entree

  return (
    <li className={[styles.alerte, enCours && styles.alerteEnCours].filter(Boolean).join(' ')}>
      <div className={styles.ligneHaut}>
        <p className={styles.jour}>{formaterJour(sortie)}</p>
        {enCours ? (
          <StatusChip statut="en-cours" taille="petite" />
        ) : (
          <span className={styles.duree}>Hors zone {formaterDuree(entree - sortie)}</span>
        )}
      </div>

      <p className={styles.parcours}>
        <span>
          <span className={styles.etiquette}>Sortie</span>
          <strong>{formaterHeure(sortie)}</strong>
        </span>
        <Icon nom="chevronDroite" taille={18} className={styles.fleche} />
        <span>
          <span className={styles.etiquette}>Retour</span>
          <strong>{enCours ? 'En cours' : formaterHeure(entree)}</strong>
        </span>
      </p>

      <p className={styles.meta}>
        <Icon nom="epingle" taille={16} />
        <span className="mono">{formaterCoordonnees(alerte.latitudeSortie, alerte.longitudeSortie)}</span>
        {immatriculation && <span className="mono"> · {immatriculation}</span>}
      </p>
    </li>
  )
}

export default function AlertesConducteur() {
  const { alertes, chargement, erreurAlertes, rechargerAlertes, vehicule } = useEspaceConducteur()
  const [actualisation, setActualisation] = useState(false)

  async function actualiser() {
    setActualisation(true)
    await rechargerAlertes()
    setActualisation(false)
  }

  // Les alertes peuvent concerner un ancien véhicule : on n'affiche l'immatriculation que si c'est le sien.
  const immatriculationDe = (alerte) => (vehicule && alerte.vehiculeId === vehicule.id ? vehicule.immatriculation : null)

  let contenu
  if (chargement) {
    contenu = <Chargement texte="Chargement de vos alertes…" />
  } else if (erreurAlertes && alertes.length === 0) {
    contenu = <ErreurBloc titre="Historique indisponible" message={erreurAlertes} onReessayer={actualiser} />
  } else if (alertes.length === 0) {
    contenu = (
      <EtatVide icone="valide" titre="Aucune alerte">
        Vous n’êtes jamais sorti de la zone autorisée. Chaque sortie apparaîtra ici avec son heure de retour.
      </EtatVide>
    )
  } else {
    contenu = (
      <ul className={styles.liste}>
        {alertes.map((alerte) => (
          <ElementAlerte key={alerte.id} alerte={alerte} immatriculation={immatriculationDe(alerte)} />
        ))}
      </ul>
    )
  }

  return (
    <div className={styles.page}>
      <header className={styles.entete}>
        <div>
          <h1>Mes alertes</h1>
          <p className={styles.sousTitre}>Sorties de zone, de la plus récente à la plus ancienne.</p>
        </div>
        <button
          type="button"
          className={styles.actualiser}
          onClick={actualiser}
          disabled={actualisation}
          aria-label="Actualiser l’historique"
        >
          <Icon nom="recharger" taille={22} className={actualisation ? styles.tourne : undefined} />
        </button>
      </header>
      {erreurAlertes && alertes.length > 0 && (
        <p className={styles.avertissement} role="alert">
          Actualisation impossible : {erreurAlertes}
        </p>
      )}
      {contenu}
    </div>
  )
}
