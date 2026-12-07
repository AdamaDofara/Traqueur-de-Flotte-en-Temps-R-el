import { useEffect, useState } from 'react'
import { messageErreur } from '../../api/client.js'
import { getProfil } from '../../api/users.js'
import { initiales, libelleRole, nomComplet } from '../../auth/roles.js'
import { useAuth } from '../../auth/useAuth.js'
import Icon from '../../components/Icon.jsx'
import StatusChip from '../../components/StatusChip.jsx'
import Bouton from '../../components/ui/Bouton.jsx'
import EnTetePage from '../EnTetePage.jsx'
import styles from './ProfilConducteur.module.css'

export default function ProfilConducteur() {
  const { utilisateur, deconnecter, majUtilisateur } = useAuth()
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
    <>
      <EnTetePage surtitre="Informations de votre compte" titre="Mon profil" />

      <section className={styles.carte} aria-labelledby="profil-nom" aria-busy={chargement || undefined}>
        <div className={styles.identite}>
          <span className={styles.avatar} aria-hidden="true">
            {initiales(utilisateur)}
          </span>
          <div className={styles.nomBloc}>
            <h2 id="profil-nom" className={styles.nom}>
              {nomComplet(utilisateur)}
            </h2>
            <StatusChip statut="conducteur" icone="volant" taille="petite" />
          </div>
        </div>

        <dl className={styles.infos}>
          <div>
            <dt>
              <Icon nom="profil" taille={18} />
              Nom
            </dt>
            <dd>{nomComplet(utilisateur)}</dd>
          </div>
          <div>
            <dt>
              <Icon nom="courrier" taille={18} />
              E-mail
            </dt>
            <dd>{utilisateur.email}</dd>
          </div>
          <div>
            <dt>
              <Icon nom="telephone" taille={18} />
              Téléphone
            </dt>
            <dd>{utilisateur.telephone || <span className={styles.vide}>Non renseigné</span>}</dd>
          </div>
          <div>
            <dt>
              <Icon nom="volant" taille={18} />
              Rôle
            </dt>
            <dd>{libelleRole(utilisateur.role)}</dd>
          </div>
        </dl>

        {erreur && (
          <p className={styles.erreur} role="status">
            {erreur} Les informations affichées datent de votre connexion.
          </p>
        )}

        <div className={styles.actions}>
          <Bouton variante="danger" onClick={seDeconnecter} chargement={deconnexion}>
            <Icon nom="deconnexion" taille={20} />
            Se déconnecter
          </Bouton>
        </div>
      </section>
    </>
  )
}
