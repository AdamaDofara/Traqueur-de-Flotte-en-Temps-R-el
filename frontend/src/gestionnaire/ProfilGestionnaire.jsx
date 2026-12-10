import { useEffect, useState } from 'react'
import { getProfil, modifierProfil } from '../api/users.js'
import { messageErreur } from '../api/client.js'
import { initiales, libelleRole, nomComplet } from '../auth/roles.js'
import { useAuth } from '../auth/useAuth.js'
import Icon from '../components/Icon.jsx'
import styles from './ProfilGestionnaire.module.css'

const champs = [
  { cle: 'prenom', libelle: 'Prénom', autoComplete: 'given-name', requis: true },
  { cle: 'nom', libelle: 'Nom', autoComplete: 'family-name', requis: true },
  { cle: 'email', libelle: 'E-mail', type: 'email', autoComplete: 'email', requis: true },
  { cle: 'telephone', libelle: 'Téléphone', type: 'tel', autoComplete: 'tel' },
]

export default function ProfilGestionnaire() {
  const { utilisateur, majUtilisateur, deconnecter } = useAuth()
  const id = utilisateur.id
  const [chargement, setChargement] = useState(true)
  const [erreurLecture, setErreurLecture] = useState('')
  const [brouillon, setBrouillon] = useState(null)
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState('')
  const [confirmation, setConfirmation] = useState('')

  useEffect(() => {
    let actif = true
    getProfil(id).then(
      (profil) => { if (actif) majUtilisateur(profil) },
      (cause) => { if (actif) setErreurLecture(messageErreur(cause, 'Profil non actualisé.')) },
    ).finally(() => { if (actif) setChargement(false) })
    return () => { actif = false }
  }, [id, majUtilisateur])

  function ouvrirEdition() {
    setErreur('')
    setConfirmation('')
    setBrouillon(Object.fromEntries(champs.map(({ cle }) => [cle, utilisateur[cle] ?? ''])))
  }

  async function enregistrer(event) {
    event.preventDefault()
    if (enCours) return
    const donnees = Object.fromEntries(champs.map(({ cle }) => [cle, brouillon[cle].trim()]))
    if (!donnees.nom || !donnees.prenom || !donnees.email) {
      setErreur('Renseignez le prénom, le nom et l’e-mail.')
      return
    }

    setEnCours(true)
    setErreur('')
    try {
      // Un téléphone vide efface la valeur. Le backend conserve la valeur si le champ est absent.
      const profil = await modifierProfil(id, donnees)
      majUtilisateur(profil)
      setErreurLecture('')
      setBrouillon(null)
      setConfirmation('Profil mis à jour.')
    } catch (cause) {
      setErreur(messageErreur(cause, 'Impossible de modifier le profil.'))
    } finally {
      setEnCours(false)
    }
  }

  return (
    <main className={styles.page}>
      <p className={styles.surtitre}>Informations de votre compte</p>
      <h1>Mon profil</h1>
      {confirmation && <p role="status">{confirmation}</p>}

      <section className={styles.carte} aria-labelledby="gestionnaire-nom" aria-busy={chargement || enCours}>
        <header className={styles.identite}>
          <span className={styles.avatar} aria-hidden="true">{initiales(utilisateur)}</span>
          <div>
            <h2 id="gestionnaire-nom">{nomComplet(utilisateur)}</h2>
            <span className={styles.role}><Icon nom="profil" taille={16} />{libelleRole(utilisateur.role)}</span>
          </div>
        </header>

        {erreurLecture && <p role="status">{erreurLecture} Les informations affichées datent de la connexion.</p>}
        {brouillon ? (
          <form onSubmit={enregistrer}>
            <fieldset className={styles.grille} disabled={enCours}>
              <legend>Modifier mes informations</legend>
              {champs.map(({ cle, libelle, type = 'text', autoComplete, requis }) => (
                <label key={cle}>
                  {libelle}
                  <input type={type} autoComplete={autoComplete} required={requis} value={brouillon[cle]}
                    onChange={(event) => {
                      const valeur = event.target.value
                      setBrouillon((ancien) => ({ ...ancien, [cle]: valeur }))
                    }} />
                </label>
              ))}
            </fieldset>
            {erreur && <p role="alert" className={styles.erreur}>{erreur}</p>}
            <div className={styles.actions}>
              <button type="button" disabled={enCours} onClick={() => setBrouillon(null)}>Annuler</button>
              <button type="submit" className={styles.primaire} disabled={enCours}>
                {enCours ? 'Enregistrement…' : 'Enregistrer'}
              </button>
            </div>
          </form>
        ) : (
          <>
            <dl className={styles.grille}>
              <div><dt><Icon nom="profil" taille={18} />Nom complet</dt><dd>{nomComplet(utilisateur)}</dd></div>
              <div><dt><Icon nom="courrier" taille={18} />E-mail</dt><dd>{utilisateur.email}</dd></div>
              <div><dt><Icon nom="telephone" taille={18} />Téléphone</dt><dd>{utilisateur.telephone || 'Non renseigné'}</dd></div>
              <div><dt><Icon nom="profil" taille={18} />Rôle</dt><dd>{libelleRole(utilisateur.role)}</dd></div>
            </dl>
            <div className={styles.actions}>
              <button type="button" className={styles.danger} onClick={deconnecter}>
                <Icon nom="deconnexion" taille={19} /> Se déconnecter
              </button>
              <button type="button" className={styles.primaire} disabled={chargement} onClick={ouvrirEdition}>
                Modifier mes informations
              </button>
            </div>
          </>
        )}
      </section>
    </main>
  )
}
