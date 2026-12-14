import { useRef, useState } from 'react'
import { champErreur, messageErreur } from '../api/client.js'
import { changerMotDePasse } from '../api/users.js'
import Bouton from './ui/Bouton.jsx'
import Champ from './ui/Champ.jsx'
import Message from './ui/Message.jsx'
import styles from './Formulaires.module.css'

const LONGUEUR_MIN = 8
const VIDE = { motDePasseActuel: '', nouveauMotDePasse: '', confirmation: '' }
const ORDRE = ['motDePasseActuel', 'nouveauMotDePasse', 'confirmation']

function valider({ motDePasseActuel, nouveauMotDePasse, confirmation }) {
  const erreurs = {}
  if (!motDePasseActuel) erreurs.motDePasseActuel = 'Saisissez votre mot de passe actuel.'
  if (nouveauMotDePasse.length < LONGUEUR_MIN) {
    erreurs.nouveauMotDePasse = 'Le mot de passe doit contenir au moins 8 caractères.'
  } else if (nouveauMotDePasse === motDePasseActuel) {
    erreurs.nouveauMotDePasse = 'Le nouveau mot de passe doit être différent de l’actuel.'
  }
  if (!confirmation) erreurs.confirmation = 'Confirmez le nouveau mot de passe.'
  else if (confirmation !== nouveauMotDePasse) erreurs.confirmation = 'Les deux mots de passe ne correspondent pas.'
  return erreurs
}

/** Changement de son propre mot de passe (PUT /api/users/{id}/mot-de-passe), pour tous les rôles. */
export default function FormulaireMotDePasse({ utilisateurId }) {
  const formulaire = useRef(null)
  const [valeurs, setValeurs] = useState(VIDE)
  const [erreurs, setErreurs] = useState({})
  const [erreurGenerale, setErreurGenerale] = useState('')
  const [succes, setSucces] = useState('')
  const [enCours, setEnCours] = useState(false)

  function focaliser(champ) {
    formulaire.current?.elements.namedItem(champ)?.focus()
  }

  function changer(event) {
    const { name, value } = event.target
    setValeurs((actuelles) => ({ ...actuelles, [name]: value }))
    setErreurs((actuelles) => (actuelles[name] ? { ...actuelles, [name]: undefined } : actuelles))
    setSucces('')
  }

  async function enregistrer(event) {
    event.preventDefault()
    if (enCours) return
    const locales = valider(valeurs)
    setErreurGenerale('')
    setSucces('')
    setErreurs(locales)
    const premier = ORDRE.find((cle) => locales[cle])
    if (premier) {
      focaliser(premier)
      return
    }

    setEnCours(true)
    try {
      await changerMotDePasse(utilisateurId, {
        motDePasseActuel: valeurs.motDePasseActuel,
        nouveauMotDePasse: valeurs.nouveauMotDePasse,
      })
      setValeurs(VIDE)
      setSucces('Mot de passe modifié.')
    } catch (cause) {
      const message = messageErreur(cause, 'Impossible de modifier le mot de passe.')
      const champ = champErreur(cause)
      if (champ && ORDRE.includes(champ)) {
        setErreurs({ [champ]: message })
        setEnCours(false)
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
        <legend className={styles.legendeMasquee}>Changer mon mot de passe</legend>
        <Champ label="Mot de passe actuel" name="motDePasseActuel" type="password"
          autoComplete="current-password" required
          value={valeurs.motDePasseActuel} onChange={changer} erreur={erreurs.motDePasseActuel} />
        <Champ label="Nouveau mot de passe" name="nouveauMotDePasse" type="password"
          autoComplete="new-password" required minLength={LONGUEUR_MIN}
          aide="8 caractères minimum."
          value={valeurs.nouveauMotDePasse} onChange={changer} erreur={erreurs.nouveauMotDePasse} />
        <Champ label="Confirmer le nouveau mot de passe" name="confirmation" type="password"
          autoComplete="new-password" required
          value={valeurs.confirmation} onChange={changer} erreur={erreurs.confirmation} />
      </fieldset>

      {erreurGenerale && <Message type="erreur">{erreurGenerale}</Message>}
      {succes && <Message type="info">{succes}</Message>}

      <div className={styles.actions}>
        <Bouton type="submit" chargement={enCours}>
          {enCours ? 'Modification…' : 'Modifier le mot de passe'}
        </Bouton>
      </div>
    </form>
  )
}
