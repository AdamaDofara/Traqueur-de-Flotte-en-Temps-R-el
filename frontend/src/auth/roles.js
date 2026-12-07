// Enum Role du back.
export const ROLES = {
  GESTIONNAIRE: 'GESTIONNAIRE',
  CONDUCTEUR: 'CONDUCTEUR',
  ADMINISTRATEUR: 'ADMINISTRATEUR',
}

const ESPACES = {
  [ROLES.GESTIONNAIRE]: '/gestion',
  [ROLES.CONDUCTEUR]: '/conducteur',
  [ROLES.ADMINISTRATEUR]: '/admin',
}

/** Page d'accueil de l'espace correspondant au rôle. */
export function espaceDuRole(role) {
  return ESPACES[role] ?? '/connexion'
}

export function nomComplet(utilisateur) {
  if (!utilisateur) return ''
  return [utilisateur.prenom, utilisateur.nom].filter(Boolean).join(' ')
}
