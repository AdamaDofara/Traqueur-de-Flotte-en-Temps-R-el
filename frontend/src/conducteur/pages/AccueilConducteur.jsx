import { Link } from 'react-router-dom'
import { lireDateUtc } from '../../api/alertes.js'
import { ICONES_TYPE, LIBELLES_TYPE } from '../../api/vehicules.js'
import { nomComplet } from '../../auth/roles.js'
import Icon from '../../components/Icon.jsx'
import StatusChip from '../../components/StatusChip.jsx'
import Bouton from '../../components/ui/Bouton.jsx'
import { Chargement, ErreurBloc, EtatVide } from '../../components/ui/Etats.jsx'
import Message from '../../components/ui/Message.jsx'
import {
  estAujourdHui,
  formaterCoordonnees,
  formaterHeure,
  formaterHeureMinute,
  formaterJourHeure,
  formaterVitesse,
} from '../../utils/format.js'
import CarteConducteur from '../CarteConducteur.jsx'
import { useEspaceConducteur } from '../contexte.js'
import styles from './AccueilConducteur.module.css'

const STATUT_CONNEXION = {
  connecte: 'en-direct',
  reconnexion: 'reconnexion',
  'hors-ligne': 'hors-ligne',
}

function EnTete({ utilisateur, status }) {
  const pastille = STATUT_CONNEXION[status]
  return (
    <header className={styles.entete}>
      <div className={styles.identite}>
        <StatusChip statut="conducteur" icone="volant" />
        <h1 className={styles.nom}>{nomComplet(utilisateur)}</h1>
      </div>
      {pastille && <StatusChip statut={pastille} />}
    </header>
  )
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

function ResumeAlertes({ alertes, alerteActive, erreurAlertes, rechargerAlertes }) {
  if (erreurAlertes) {
    return (
      <section className={styles.carte} aria-label="Vos alertes">
        <div className={styles.resume}>
          <div>
            <p className={styles.resumeTitre}>Historique indisponible</p>
            <p className={styles.discret}>{erreurAlertes}</p>
          </div>
          <button type="button" className={styles.lienBouton} onClick={rechargerAlertes}>
            Réessayer
          </button>
        </div>
      </section>
    )
  }

  const duJour = alertes.filter((a) => estAujourdHui(lireDateUtc(a.horodatageSortie)))
  const derniere = alertes[0] ? lireDateUtc(alertes[0].horodatageSortie) : null

  let titre = 'Aucune alerte aujourd’hui'
  if (alerteActive) titre = `Alerte en cours depuis ${formaterHeureMinute(alerteActive.horodatage)}`
  else if (duJour.length > 0) titre = `${duJour.length} alerte${duJour.length > 1 ? 's' : ''} aujourd’hui`

  return (
    <section className={styles.carte} aria-label="Vos alertes">
      <div className={styles.resume}>
        <div>
          <p className={[styles.resumeTitre, (alerteActive || duJour.length > 0) && styles.texteAlerte].filter(Boolean).join(' ')}>
            {titre}
          </p>
          <p className={styles.discret}>
            {derniere ? `Dernière : ${formaterJourHeure(derniere)}` : 'Aucune alerte enregistrée'}
          </p>
        </div>
        <Link to="/conducteur/alertes" className={styles.lien}>
          Historique
        </Link>
      </div>
    </section>
  )
}

export default function AccueilConducteur() {
  const {
    utilisateur,
    vehicule,
    chargement,
    erreur,
    recharger,
    zone,
    position,
    trajet,
    horsZone,
    vitesse,
    status,
    alertes,
    alerteActive,
    erreurAlertes,
    rechargerAlertes,
  } = useEspaceConducteur()

  if (chargement) {
    return (
      <>
        <EnTete utilisateur={utilisateur} />
        <Chargement texte="Chargement de votre véhicule…" />
      </>
    )
  }

  if (erreur) {
    return (
      <>
        <EnTete utilisateur={utilisateur} />
        <ErreurBloc message={erreur} onReessayer={() => recharger()} />
      </>
    )
  }

  if (!vehicule) {
    return (
      <>
        <EnTete utilisateur={utilisateur} />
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

  return (
    <div className={styles.pile}>
      <EnTete utilisateur={utilisateur} status={status} />

      {!zone && (
        <Message type="info">
          Votre flotte n’a pas encore de zone autorisée. Votre position reste suivie et aucune alerte ne
          sera déclenchée.
        </Message>
      )}

      <section className={styles.carte} aria-label="Votre position">
        <CarteConducteur vehicule={vehicule} zone={zone} position={position} trajet={trajet} horsZone={horsZone} />
        <div className={styles.details}>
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
              <dt>Position</dt>
              <dd className="mono">{position ? formaterCoordonnees(position.latitude, position.longitude) : '—'}</dd>
            </div>
          </dl>
        </div>
      </section>

      <section className={styles.carte} aria-label="Votre véhicule">
        <div className={styles.vehicule}>
          <span className={styles.tuile}>
            <Icon nom={ICONES_TYPE[vehicule.type] ?? 'voiture'} taille={28} />
          </span>
          <div>
            <p className={`${styles.immatriculation} mono`}>{vehicule.immatriculation}</p>
            <p className={styles.discret}>
              {LIBELLES_TYPE[vehicule.type] ?? vehicule.type} · {vehicule.flotteNom ?? 'Flotte inconnue'}
            </p>
          </div>
        </div>
      </section>

      <ResumeAlertes
        alertes={alertes}
        alerteActive={alerteActive}
        erreurAlertes={erreurAlertes}
        rechargerAlertes={rechargerAlertes}
      />
    </div>
  )
}
