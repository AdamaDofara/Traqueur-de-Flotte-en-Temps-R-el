import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { messageErreur, statutErreur } from '../api/client.js'
import { espaceDuRole } from '../auth/roles.js'
import { useAuth } from '../auth/useAuth.js'
import Icon from '../components/Icon.jsx'
import Bouton from '../components/ui/Bouton.jsx'
import Champ from '../components/ui/Champ.jsx'
import Message from '../components/ui/Message.jsx'
import styles from './Connexion.module.css'

function destinationApresConnexion(utilisateur, depuis) {
  const espace = espaceDuRole(utilisateur.role)
  return depuis && depuis.startsWith(espace) ? depuis : espace
}

export default function Connexion() {
  const { utilisateur, connecter } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState(location.state?.email ?? '')
  const [motDePasse, setMotDePasse] = useState('')
  const [erreur, setErreur] = useState('')
  const [envoi, setEnvoi] = useState(false)

  if (utilisateur) {
    return <Navigate to={espaceDuRole(utilisateur.role)} replace />
  }

  async function soumettre(evenement) {
    evenement.preventDefault()
    if (!email.trim() || !motDePasse) {
      setErreur('Renseignez votre adresse e-mail et votre mot de passe.')
      return
    }
    setErreur('')
    setEnvoi(true)
    try {
      const connecte = await connecter(email.trim(), motDePasse)
      navigate(destinationApresConnexion(connecte, location.state?.depuis), { replace: true })
    } catch (e) {
      const statut = statutErreur(e)
      if (statut === 401) setErreur('Adresse e-mail ou mot de passe incorrect.')
      else if (statut === 403) setErreur('Ce compte est désactivé. Contactez un administrateur.')
      else setErreur(messageErreur(e, 'Connexion impossible pour le moment.'))
      setEnvoi(false)
    }
  }

  return (
    <div className={styles.page}>
      <aside className={styles.illustration} aria-hidden="true">
        <div className={styles.logo}>
          <Icon nom="zone" taille={32} />
          <span>Traqueur de flotte</span>
        </div>
        <svg className={styles.schema} viewBox="0 0 400 300">
          <line x1="20" y1="150" x2="380" y2="150" />
          <line x1="180" y1="10" x2="180" y2="290" />
          <circle cx="180" cy="150" r="110" />
          <rect x="132" y="92" width="16" height="16" rx="5" />
          <rect x="214" y="168" width="16" height="16" rx="5" />
          <rect x="168" y="188" width="16" height="16" rx="5" />
          <circle className={styles.halo} cx="318" cy="72" r="15" />
          <rect className={styles.horsZone} x="310" y="64" width="16" height="16" rx="5" />
        </svg>
        <div className={styles.accroche}>
          <p className={styles.titreAccroche}>Vos véhicules en direct, votre zone sous contrôle.</p>
          <p>
            Positions mises à jour toutes les 3 secondes et alerte immédiate au gestionnaire comme
            au conducteur dès qu'un véhicule sort de la zone autorisée.
          </p>
        </div>
      </aside>

      <main className={styles.colonneFormulaire}>
        <form className={styles.formulaire} onSubmit={soumettre} noValidate>
          <h1>Connexion</h1>
          <p className={styles.sousTitre}>
            Gestionnaires, conducteurs et administrateurs utilisent le même accès.
          </p>

          {location.state?.expiree && !erreur && (
            <Message type="info">Votre session a expiré. Reconnectez-vous.</Message>
          )}
          {location.state?.inscrit && !erreur && (
            <Message type="info">Compte créé. Vous pouvez vous connecter.</Message>
          )}
          {erreur && <Message type="erreur">{erreur}</Message>}

          <Champ
            label="Adresse e-mail"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <Champ
            label="Mot de passe"
            type="password"
            autoComplete="current-password"
            value={motDePasse}
            onChange={(e) => setMotDePasse(e.target.value)}
            required
          />

          <Bouton type="submit" pleineLargeur chargement={envoi}>
            Se connecter
          </Bouton>

          <div className={styles.separateur}>
            <span>ou</span>
          </div>
          <p className={styles.lien}>
            Pas encore de compte ? <Link to="/inscription">Créer un compte</Link>
          </p>
        </form>
      </main>
    </div>
  )
}
