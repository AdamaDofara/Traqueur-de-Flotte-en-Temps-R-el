import { useRef, useState } from 'react'
import { champErreur, messageErreur } from '../api/client.js'
import { modifierProfil } from '../api/users.js'
import Bouton from './ui/Bouton.jsx'
import Champ from './ui/Champ.jsx'
import Message from './ui/Message.jsx'
import styles from './Formulaires.module.css'

const CHAMPS = ['prenom', 'nom', 'email', 'telephone']
const EMAIL_VALIDE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function valider({ prenom, nom, email }) {
  const erreurs = {}
  if (!prenom) erreurs.prenom = 'Le prénom est obligatoire.'
  if (!nom) erreurs.nom = 'Le nom est obligatoire.'
  if (!email) erreurs.email = "L'adresse e-mail est obligatoire."
  else if (!EMAIL_VALIDE.test(email)) erreurs.email = "L'adresse e-mail est invalide."
  return erreurs
}

/**
 * Modification de son propre profil (PUT /api/users/{id}), pour tous les rôles.
 * onSucces(profil) reçoit le UserResponseDTO à jour ; onAnnuler ferme le formulaire.
 */
export default function FormulaireProfil({ utilisateur, onSucces, onAnnuler }) {
  const formulaire = useRef(null)
  const [valeurs, setValeurs] = useState(() =>
    Object.fromEntries(CHAMPS.map((cle) => [cle, utilisateur[cle] ?? ''])),
  )
  const [erreurs, setErreurs] = useState({})
  const [erreurGenerale, setErreurGenerale] = useState('')
  const [enCours, setEnCours] = useState(false)

  function focaliser(champ) {
    formulaire.current?.elements.namedItem(champ)?.focus()
  }

  function changer(event) {
    const { name, value } = event.target
    setValeurs((actuelles) => ({ ...actuelles, [name]: value }))
    setErreurs((actuelles) => (actuelles[name] ? { ...actuelles, [name]: undefined } : actuelles))
  }

  async function enregistrer(event) {
    event.preventDefault()
    if (enCours) return
    // Téléphone vide envoyé tel quel : le back l'efface (absent, il le conserverait).
    const donnees = Object.fromEntries(CHAMPS.map((cle) => [cle, valeurs[cle].trim()]))
    const locales = valider(donnees)
    setErreurGenerale('')
    setErreurs(locales)
    const premier = CHAMPS.find((cle) => locales[cle])
    if (premier) {
      focaliser(premier)
      return
    }

    setEnCours(true)
    try {
      const profil = await modifierProfil(utilisateur.id, donnees)
      onSucces(profil)
    } catch (cause) {
      const message = messageErreur(cause, 'Impossible de modifier le profil.')
      const champ = champErreur(cause)
      if (champ && CHAMPS.includes(champ)) {
        setErreurs({ [champ]: message })
        setEnCours(false)
        // Le fieldset n'est réactivé qu'après le rendu : on attend avant de focaliser.
        requestAnimationFrame(() => focaliser(champ))
        return
      }
      setErreurGenerale(message)
    }
    setEnCours(false)
  }

  return (
    <form ref={formulaire} className={styles.formulaire} onSubmit={enregistrer} noValidate>
      <fieldset className={styles.champs} disabled={enCours}>
        <legend className={styles.legende}>Modifier mes informations</legend>
        <div className={styles.ligne}>
          <Champ label="Prénom" name="prenom" autoComplete="given-name" required
            value={valeurs.prenom} onChange={changer} erreur={erreurs.prenom} />
          <Champ label="Nom" name="nom" autoComplete="family-name" required
            value={valeurs.nom} onChange={changer} erreur={erreurs.nom} />
        </div>
        <div className={styles.ligne}>
          <Champ label="E-mail" name="email" type="email" autoComplete="email" required
            value={valeurs.email} onChange={changer} erreur={erreurs.email} />
          <Champ label="Téléphone" name="telephone" type="tel" autoComplete="tel" facultatif
            value={valeurs.telephone} onChange={changer} erreur={erreurs.telephone}
            aide="Laissez vide pour le supprimer." />
        </div>
      </fieldset>

      {erreurGenerale && <Message type="erreur">{erreurGenerale}</Message>}

      <div className={styles.actions}>
        <Bouton variante="secondaire" onClick={onAnnuler} disabled={enCours}>
          Annuler
        </Bouton>
        <Bouton type="submit" chargement={enCours}>
          {enCours ? 'Enregistrement…' : 'Enregistrer'}
        </Bouton>
      </div>
    </form>
  )
}
