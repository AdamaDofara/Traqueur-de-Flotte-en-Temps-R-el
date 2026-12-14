import bcrypt from 'bcryptjs'
import mysql from 'mysql2/promise'
import { readFile } from 'node:fs/promises'

let configuration
try {
  configuration = JSON.parse(await readFile(new URL('./admin.demo.json', import.meta.url), 'utf8'))
} catch (error) {
  console.error(error.code === 'ENOENT'
    ? 'Fichier scripts/admin.demo.json introuvable.'
    : 'Impossible de lire scripts/admin.demo.json : vérifiez que le fichier est un JSON valide.')
  process.exitCode = 1
}

const { email, motDePasse, prenom, nom, telephone, baseDeDonnees } = configuration ?? {}
const champs = [email, motDePasse, prenom, nom, telephone, baseDeDonnees?.motDePasse]

if (!configuration) {
  // L'erreur de lecture a déjà été affichée.
} else if (champs.some((valeur) => typeof valeur !== 'string' || !valeur.trim() || valeur.includes('A_REMPLACER'))) {
  console.error('Complétez tous les champs de scripts/admin.demo.json avant de créer le compte.')
  process.exitCode = 1
} else if (motDePasse.length < 8 || Buffer.byteLength(motDePasse, 'utf8') > 72) {
  console.error('Le mot de passe doit contenir au moins 8 caractères et au plus 72 octets UTF-8.')
  process.exitCode = 1
} else {
  let connection
  try {
    connection = await mysql.createConnection({
      host: '127.0.0.1',
      port: Number(baseDeDonnees.port || 3306),
      user: baseDeDonnees.utilisateur || 'traqueur',
      password: baseDeDonnees.motDePasse,
      database: baseDeDonnees.nom || 'traqueur_flotte',
    })
    const emailNormalise = email.trim().toLowerCase()
    const [existing] = await connection.execute('SELECT user_id FROM utilisateur WHERE email = ?', [emailNormalise])
    if (existing.length) {
      throw new Error('Cet e-mail existe déjà ; aucun compte n’a été modifié.')
    }
    const passwordHash = await bcrypt.hash(motDePasse, 10)
    await connection.execute(
      'INSERT INTO utilisateur (name, prenom, email, mot_de_passe, actif, role, telephone) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [nom.trim(), prenom.trim(), emailNormalise, passwordHash, true, 'ADMINISTRATEUR', telephone.trim()],
    )
    console.log(`Compte administrateur créé pour ${emailNormalise}.`)
  } catch (error) {
    console.error(`Création impossible : ${error.message}`)
    process.exitCode = 1
  } finally {
    if (connection) await connection.end()
  }
}