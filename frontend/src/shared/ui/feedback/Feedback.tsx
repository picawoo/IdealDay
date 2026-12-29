import type { ComponentProps, ReactNode } from 'react'
import styles from './Feedback.module.css'

export function PendingButton({ pending, pendingText = 'Подождите…', children, disabled, ...props }:
  ComponentProps<'button'> & { pending: boolean; pendingText?: string }) {
  return <button {...props} disabled={disabled || pending} aria-busy={pending}>
    {pending ? pendingText : children}
  </button>
}

export function FormError({ children }: { children?: ReactNode }) {
  return children ? <p className={styles.error} role="alert">{children}</p> : null
}

export function Skeleton({ label = 'Загрузка' }: { label?: string }) {
  return <div role="status" aria-label={label} className={styles.skeleton}><span /><span /><span /></div>
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return <div className={styles.empty}>
    <strong>{title}</strong>
    {children && <p>{children}</p>}
    {action}
  </div>
}
