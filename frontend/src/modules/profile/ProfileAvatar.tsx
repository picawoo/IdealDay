import styles from './ProfileAvatar.module.css'

export function ProfileAvatar({ src, large = false }: { src: string | null; large?: boolean }) {
  if (src) return <img className={styles.avatar} src={src} alt="" data-large={large} />

  return <span className={styles.avatar} aria-hidden="true" data-large={large}>
    <span className={styles.person} />
  </span>
}
