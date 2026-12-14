import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { api, messageErreur, statutErreur } from '../api/client.js'
import { espaceDuRole } from '../auth/roles.js'
import { useAuth } from '../auth/useAuth.js'
import AuthLayout from '../components/AuthLayout.jsx'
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
  const [recuperation, setRecuperation] = useState(false)
  const [information, setInformation] = useState('')

  async function demanderReinitialisation() {
    setErreur('')
    setInformation('')
    setEnvoi(true)
    try {
      await api.post('/api/users/mot-de-passe-oublie', { email: email.trim() })
      setInformation('Si un compte correspond à cette adresse, une demande a été créée. Dans cette version de démonstration, le jeton est disponible dans les journaux du serveur.')
    } catch (e) {
      setErreur(messageErreur(e, 'Impossible de traiter la demande pour le moment.'))
    } finally {
      setEnvoi(false)
    }
  }

  if (utilisateur) {
    return <Navigate to={espaceDuRole(utilisateur.role)} replace />
  }

  async function soumettre(evenement) {
    evenement.preventDefault()
    if (recuperation) {
      if (!email.trim()) setErreur('Renseignez votre adresse e-mail.')
      else await demanderReinitialisation()
      return
    }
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
    <AuthLayout>
      <form className={styles.formulaire} onSubmit={soumettre} noValidate>
        <h1>{recuperation ? 'Mot de passe oublié' : 'Connexion'}</h1>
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
        {information && <Message type="info">{information}</Message>}

        <Champ
          label="Adresse e-mail"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        {!recuperation && <Champ
          label="Mot de passe"
          type="password"
          autoComplete="current-password"
          value={motDePasse}
          onChange={(e) => setMotDePasse(e.target.value)}
          required
        />}
        <p className={styles.lien}>
          <button type="button" className={styles.lienRecuperation} disabled={envoi} onClick={() => {
            setRecuperation((valeur) => !valeur)
            setErreur('')
            setInformation('')
          }}>
            {recuperation ? 'Revenir à la connexion' : 'Mot de passe oublié ?'}
          </button>
        </p>

        <Bouton type="submit" pleineLargeur chargement={envoi}>
          {recuperation ? 'Demander un jeton' : 'Se connecter'}
        </Bouton>

        <div className={styles.separateur}>
          <span>ou</span>
        </div>
        <p className={styles.lien}>
          Pas encore de compte ? <Link to="/inscription">Créer un compte</Link>
        </p>
      </form>
    </AuthLayout>
  )
}

