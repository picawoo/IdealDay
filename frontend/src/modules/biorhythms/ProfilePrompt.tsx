import { Link } from 'react-router'
import { paths } from '../../app/router/paths'
import { EmptyState } from '../../shared/ui/feedback/Feedback'
import styles from './Rhythm.module.css'

export function ProfilePrompt() {
  return <EmptyState title="Биоритмы" action={<Link className={styles.softButton} to={paths.profile}>Настроить профиль</Link>}>
    Укажите дату рождения, чтобы увидеть график циклов и календарь ритмов.
  </EmptyState>
}
