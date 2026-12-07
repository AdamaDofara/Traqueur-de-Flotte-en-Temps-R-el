import { useEffect, useState } from 'react'
import { messageErreur } from '../../api/client.js'
import { getProfil } from '../../api/users.js'
import { nomComplet } from '../../auth/roles.js'
import { useAuth } from '../../auth/useAuth.js'
import Icon from '../../components/Icon.jsx'
import StatusChip from '../../components/StatusChip.jsx'
import Bouton from '../../components/ui/Bouton.jsx'
import { useEspaceConducteur } from '../contexte.js'
import styles from './ProfilConducteur.module.css'

function initiales(utilisateur) {
  return [utilisateur?.prenom, utilisateur?.nom]
    .filter(Boolean)
    .map((partie) => partie.charAt(0).toUpperCase())
    .join('')
}

export default function ProfilConducteur() {
  const { utilisateur, deconnecter, majUtilisateur } = useAuth()
  const { vehicule } = useEspaceConducteur()
  const [chargement, setChargement] = useState(true)
  const [erreur, setErreur] = useState('')
  const [deconnexion, setDeconnexion] = useState(false)

  // Le profil en session peut dater de la connexion : on le relit depuis le back.
  useEffect(() => {
    let actif = true
    getProfil(utilisateur.id)
      .then((profil) => actif && majUtilisateur(profil))
      .catch((e) => actif && setErreur(messageErreur(e, 'Profil non actualisé.')))
      .finally(() => actif && setChargement(false))
    return () => {
      actif = false
    }
  }, [utilisateur.id, majUtilisateur])

  async function seDeconnecter() {
    setDeconnexion(true)
    await deconnecter()
  }

  return (
    <div className={styles.page}>
      <h1 className={styles.titre}>Mon profil</h1>

      <section className={styles.carte} aria-labelledby="profil-nom" aria-busy={chargement || undefined}>
        <div className={styles.identite}>
          <span className={styles.avatar} aria-hidden="true">
            {initiales(utilisateur)}
          </span>
          <div className={styles.nomBloc}>
            <p id="profil-nom" className={styles.nom}>
              {nomComplet(utilisateur)}
            </p>
            <StatusChip statut="conducteur" icone="volant" taille="petite" />
          </div>
        </div>

        <dl className={styles.infos}>
          <div>
            <dt>
              <Icon nom="courrier" taille={20} />
              E-mail
            </dt>
            <dd>{utilisateur.email}</dd>
          </div>
          <div>
            <dt>
              <Icon nom="telephone" taille={20} />
              Téléphone
            </dt>
            <dd>{utilisateur.telephone || <span className={styles.vide}>Non renseigné</span>}</dd>
          </div>
          <div>
            <dt>
              <Icon nom="volant" taille={20} />
              Véhicule
            </dt>
            <dd>
              {vehicule ? (
                <span className="mono">{vehicule.immatriculation}</span>
              ) : (
                <span className={styles.vide}>Aucun véhicule associé</span>
              )}
            </dd>
          </div>
        </dl>
        {erreur && (
          <p className={styles.erreur} role="status">
            {erreur} Les informations affichées datent de votre connexion.
          </p>
        )}
      </section>

      <Bouton variante="danger" pleineLargeur onClick={seDeconnecter} chargement={deconnexion}>
        <Icon nom="deconnexion" taille={20} />
        Se déconnecter
      </Bouton>
    </div>
  )
}
