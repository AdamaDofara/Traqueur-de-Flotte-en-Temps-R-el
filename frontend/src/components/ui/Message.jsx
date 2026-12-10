import styles from './Message.module.css'

/** Encadré d'information ou d'erreur. Les erreurs sont annoncées (role="alert"). */
export default function Message({ type = 'info', children, className }) {
  return (
    <div
      className={[styles.message, styles[type], className].filter(Boolean).join(' ')}
      role={type === 'erreur' ? 'alert' : 'status'}
    >
      {children}
    </div>
  )
}
