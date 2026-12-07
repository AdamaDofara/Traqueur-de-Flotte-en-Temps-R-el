import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { messageErreur, statutErreur } from '../api/client.js'
import { inscrire } from '../api/users.js'
import { ROLES, espaceDuRole } from '../auth/roles.js'
import { useAuth } from '../auth/useAuth.js'
import AuthLayout from '../components/AuthLayout.jsx'
import Bouton from '../components/ui/Bouton.jsx'
import Champ from '../components/ui/Champ.jsx'
import Message from '../components/ui/Message.jsx'
import styles from './Inscription.module.css'

const MOT_DE_PASSE_MIN = 8
const EMAIL_VALIDE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const CHOIX_ROLES = [
  { valeur: ROLES.CONDUCTEUR, libelle: 'Conducteur' },
  { valeur: ROLES.GESTIONNAIRE, libelle: 'Gestionnaire' },
]

const VIDE = { prenom: '', nom: '', email: '', telephone: '', motDePasse: '' }

function valider(valeurs) {
  const erreurs = {}
  if (!valeurs.prenom.trim()) erreurs.prenom = 'Renseignez votre prénom.'
  if (!valeurs.nom.trim()) erreurs.nom = 'Renseignez votre nom.'
  if (!valeurs.email.trim()) erreurs.email = 'Renseignez votre adresse e-mail.'
  else if (!EMAIL_VALIDE.test(valeurs.email.trim())) erreurs.email = 'Adresse e-mail invalide.'
  if (valeurs.motDePasse.length < MOT_DE_PASSE_MIN) {
    erreurs.motDePasse = `Le mot de passe doit contenir au moins ${MOT_DE_PASSE_MIN} caractères.`
  }
  return erreurs
}

export default function Inscription() {
  const { utilisateur, connecter } = useAuth()
  const navigate = useNavigate()
  const [role, setRole] = useState(ROLES.CONDUCTEUR)
  const [valeurs, setValeurs] = useState(VIDE)
  const [erreurs, setErreurs] = useState({})
  const [erreurGenerale, setErreurGenerale] = useState('')
  const [envoi, setEnvoi] = useState(false)

  if (utilisateur) {
    return <Navigate to={espaceDuRole(utilisateur.role)} replace />
  }

  function changer(champ) {
    return (evenement) => {
      setValeurs((v) => ({ ...v, [champ]: evenement.target.value }))
      if (erreurs[champ]) setErreurs((e) => ({ ...e, [champ]: undefined }))
    }
  }

  async function soumettre(evenement) {
    evenement.preventDefault()
    const trouvees = valider(valeurs)
    setErreurs(trouvees)
    setErreurGenerale('')
    if (Object.keys(trouvees).length > 0) return

    const email = valeurs.email.trim()
    setEnvoi(true)
    try {
      await inscrire({
        prenom: valeurs.prenom.trim(),
        nom: valeurs.nom.trim(),
        email,
        motDePasse: valeurs.motDePasse,
        role,
        telephone: valeurs.telephone.trim() || null,
      })
    } catch (e) {
      const message = messageErreur(e, 'Inscription impossible pour le moment.')
      if (statutErreur(e) === 409) {
        // Le back distingue l'e-mail et le téléphone déjà utilisés.
        if (/t[ée]l[ée]phone/i.test(message)) setErreurs({ telephone: message })
        else setErreurs({ email: 'Cette adresse e-mail est déjà utilisée.' })
      } else {
        setErreurGenerale(message)
      }
      setEnvoi(false)
      return
    }

    // Compte créé : on connecte directement l'utilisateur.
    try {
      const connecte = await connecter(email, valeurs.motDePasse)
      navigate(espaceDuRole(connecte.role), { replace: true })
    } catch {
      navigate('/connexion', { replace: true, state: { inscrit: true, email } })
    }
  }

  return (
    <AuthLayout>
      <form className={styles.formulaire} onSubmit={soumettre} noValidate>
        <h1>Créer un compte</h1>
        <p className={styles.sousTitre}>Un seul compte par adresse e-mail, pour suivre ou gérer une flotte.</p>

        {erreurGenerale && <Message type="erreur">{erreurGenerale}</Message>}

        <fieldset className={styles.roles}>
          <legend className={styles.legende}>Je suis</legend>
          <div className={styles.choixRoles}>
            {CHOIX_ROLES.map((choix) => (
              <label key={choix.valeur} className={styles.choix}>
                <input
                  type="radio"
                  name="role"
                  value={choix.valeur}
                  checked={role === choix.valeur}
                  onChange={() => setRole(choix.valeur)}
                />
                <span>{choix.libelle}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className={styles.ligne}>
          <Champ
            label="Prénom"
            autoComplete="given-name"
            value={valeurs.prenom}
            onChange={changer('prenom')}
            erreur={erreurs.prenom}
            required
          />
          <Champ
            label="Nom"
            autoComplete="family-name"
            value={valeurs.nom}
            onChange={changer('nom')}
            erreur={erreurs.nom}
            required
          />
        </div>
        <Champ
          label="Adresse e-mail"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={valeurs.email}
          onChange={changer('email')}
          erreur={erreurs.email}
          required
        />
        <Champ
          label="Téléphone"
          facultatif
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={valeurs.telephone}
          onChange={changer('telephone')}
          erreur={erreurs.telephone}
        />
        <Champ
          label="Mot de passe"
          type="password"
          autoComplete="new-password"
          minLength={MOT_DE_PASSE_MIN}
          value={valeurs.motDePasse}
          onChange={changer('motDePasse')}
          erreur={erreurs.motDePasse}
          aide={`${MOT_DE_PASSE_MIN} caractères minimum.`}
          required
        />

        <Message type="info">
          {role === ROLES.CONDUCTEUR
            ? 'Votre gestionnaire vous associera ensuite à un véhicule avec cette adresse e-mail.'
            : 'Vous pourrez ensuite créer jusqu’à 2 flottes et y ajouter vos véhicules.'}
        </Message>

        <Bouton type="submit" pleineLargeur chargement={envoi}>
          Créer mon compte
        </Bouton>

        <p className={styles.lien}>
          Déjà un compte ? <Link to="/connexion">Se connecter</Link>
        </p>
      </form>
    </AuthLayout>
  )
}
