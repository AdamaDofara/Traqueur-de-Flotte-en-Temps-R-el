import { Link } from 'react-router-dom'
import { lireDateUtc } from '../../api/alertes.js'
import { ICONES_TYPE, LIBELLES_TYPE } from '../../api/vehicules.js'
import Icon from '../../components/Icon.jsx'
import StatusChip from '../../components/StatusChip.jsx'
import Bouton from '../../components/ui/Bouton.jsx'
import { Chargement, ErreurBloc, EtatVide } from '../../components/ui/Etats.jsx'
import Message from '../../components/ui/Message.jsx'
import {
  formaterCoordonnees,
  formaterDuree,
  formaterHeure,
  formaterJour,
  formaterVitesse,
} from '../../utils/format.js'
import CarteConducteur from '../CarteConducteur.jsx'
import { useEspaceConducteur } from '../contexte.js'
import EnTetePage from '../EnTetePage.jsx'
import PastilleTempsReel from '../PastilleTempsReel.jsx'
import styles from './AccueilConducteur.module.css'

const TITRE = 'Ma position en direct'
const NB_DERNIERES_ALERTES = 3

/** Dans la zone, hors zone, sans zone ou en attente de position. */
function statutZone({ zone, position, horsZone }) {
  if (!position) return { statut: 'non-suivi', libelle: 'En attente de position' }
  if (!zone) return { statut: 'sans-zone', libelle: 'Zone non définie' }
  return horsZone ? { statut: 'hors-zone', libelle: 'Hors zone' } : { statut: 'dans-zone', libelle: 'Dans la zone' }
}

function LigneStatut({ zone, position, horsZone }) {
  if (!position) {
    return (
      <p className={[styles.statut, styles.statutAttente].join(' ')}>
        <Icon nom="horloge" taille={24} />
        En attente de votre première position
      </p>
    )
  }
  if (!zone) {
    return (
      <p className={[styles.statut, styles.statutAttente].join(' ')}>
        <Icon nom="zone" taille={24} />
        Aucune zone autorisée définie
      </p>
    )
  }
  return horsZone ? (
    <p className={[styles.statut, styles.statutAlerte].join(' ')}>
      <Icon nom="alerte" taille={24} />
      Vous êtes hors de la zone autorisée
    </p>
  ) : (
    <p className={styles.statut}>
      <Icon nom="valide" taille={24} />
      Vous êtes dans la zone autorisée
    </p>
  )
}

function DernieresAlertes({ alertes, erreurAlertes, rechargerAlertes }) {
  const dernieres = alertes.slice(0, NB_DERNIERES_ALERTES)

  return (
    <section className={styles.bloc} aria-labelledby="dernieres-alertes">
      <div className={styles.blocEntete}>
        <h2 id="dernieres-alertes" className={styles.blocTitre}>
          Dernières alertes
        </h2>
        <Link to="/conducteur/alertes" className={styles.lien}>
          Mes alertes
        </Link>
      </div>

      {erreurAlertes ? (
        <div className={styles.erreurAlertes}>
          <p>Historique indisponible : {erreurAlertes}</p>
          <button type="button" className={styles.lienBouton} onClick={rechargerAlertes}>
            Réessayer
          </button>
        </div>
      ) : dernieres.length === 0 ? (
        <p className={styles.discret}>Aucune alerte enregistrée.</p>
      ) : (
        <ul className={styles.alertes}>
          {dernieres.map((alerte) => {
            const sortie = lireDateUtc(alerte.horodatageSortie)
            const entree = lireDateUtc(alerte.horodatageEntree)
            return (
              <li key={alerte.id} className={styles.alerte}>
                <div>
                  <p className={styles.alerteHeure}>{formaterHeure(sortie)}</p>
                  <p className={styles.discret}>{formaterJour(sortie)}</p>
                </div>
                {entree ? (
                  <p className={styles.alerteRetour}>
                    Retour {formaterHeure(entree)}
                    <span className={styles.discret}> · {formaterDuree(entree - sortie)}</span>
                  </p>
                ) : (
                  <StatusChip statut="en-cours" taille="petite" />
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

export default function AccueilConducteur() {
  const {
    vehicule,
    chargement,
    erreur,
    recharger,
    utilisateur,
    zone,
    position,
    trajet,
    horsZone,
    vitesse,
    status,
    alertes,
    erreurAlertes,
    rechargerAlertes,
  } = useEspaceConducteur()

  if (chargement) {
    return (
      <>
        <EnTetePage surtitre="Espace conducteur" titre={TITRE} />
        <Chargement texte="Chargement de votre véhicule…" />
      </>
    )
  }

  if (erreur) {
    return (
      <>
        <EnTetePage surtitre="Espace conducteur" titre={TITRE} />
        <ErreurBloc message={erreur} onReessayer={() => recharger()} />
      </>
    )
  }

  if (!vehicule) {
    return (
      <>
        <EnTetePage surtitre="Espace conducteur" titre={TITRE} />
        <EtatVide
          icone="volant"
          titre="Aucun véhicule pour le moment"
          action={
            <Bouton variante="secondaire" onClick={() => recharger()}>
              <Icon nom="recharger" taille={20} />
              Actualiser
            </Bouton>
          }
        >
          <p>Votre gestionnaire ne vous a pas encore associé à un véhicule.</p>
          <p className={styles.indice}>
            Il le fera avec votre adresse <strong>{utilisateur.email}</strong>. Cette page se met à jour
            automatiquement.
          </p>
        </EtatVide>
      </>
    )
  }

  const zoneActuelle = statutZone({ zone, position, horsZone })

  return (
    <>
      <EnTetePage
        surtitre={
          <>
            {vehicule.flotteNom ?? 'Flotte'} · <span className="mono">{vehicule.immatriculation}</span>
          </>
        }
        titre={TITRE}
      >
        <PastilleTempsReel status={status} recueA={position?.recueA} />
        <StatusChip statut={zoneActuelle.statut}>{zoneActuelle.libelle}</StatusChip>
      </EnTetePage>

      {!zone && (
        <Message type="info" className={styles.message}>
          Votre flotte n’a pas encore de zone autorisée. Votre position reste suivie et aucune alerte ne sera
          déclenchée.
        </Message>
      )}

      <div className={styles.rangee}>
        <section className={styles.carte} aria-label="Votre position">
          <CarteConducteur vehicule={vehicule} zone={zone} position={position} trajet={trajet} horsZone={horsZone} />
        </section>

        <aside className={styles.panneau} aria-label="Détails">
          <section className={styles.bloc} aria-label="Votre statut">
            <LigneStatut zone={zone} position={position} horsZone={horsZone} />
            <dl className={styles.mesures}>
              <div>
                <dt>Vitesse</dt>
                <dd>{formaterVitesse(vitesse)}</dd>
              </div>
              <div>
                <dt>Mise à jour</dt>
                <dd>{position ? formaterHeure(position.recueA) : '—'}</dd>
              </div>
              <div className={styles.pleineLargeur}>
                <dt>Coordonnées</dt>
                <dd className="mono">{position ? formaterCoordonnees(position.latitude, position.longitude) : '—'}</dd>
              </div>
            </dl>
          </section>

          <section className={styles.bloc} aria-labelledby="mon-vehicule">
            <h2 id="mon-vehicule" className={styles.blocTitre}>
              Mon véhicule
            </h2>
            <div className={styles.vehicule}>
              <span className={styles.tuile}>
                <Icon nom={ICONES_TYPE[vehicule.type] ?? 'voiture'} taille={26} />
              </span>
              <div>
                <p className={`${styles.immatriculation} mono`}>{vehicule.immatriculation}</p>
                <p className={styles.discret}>
                  {LIBELLES_TYPE[vehicule.type] ?? vehicule.type} · {vehicule.flotteNom ?? 'Flotte inconnue'}
                </p>
              </div>
            </div>
          </section>

          <DernieresAlertes alertes={alertes} erreurAlertes={erreurAlertes} rechargerAlertes={rechargerAlertes} />
        </aside>
      </div>
    </>
  )
}
