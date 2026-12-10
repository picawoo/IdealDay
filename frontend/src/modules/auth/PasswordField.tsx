import { useId, useState } from 'react'
import type { ComponentProps } from 'react'
import styles from './Auth.module.css'

export function PasswordField({ label = 'Пароль', hint, eye = false, ...props }:
  Omit<ComponentProps<'input'>, 'type' | 'id'> & { label?: string; hint?: string; eye?: boolean }) {
  const id = useId()
  const [visible, setVisible] = useState(false)
  const action = visible ? 'Скрыть пароль' : 'Показать пароль'
  return <div className={styles.passwordField}>
    <label htmlFor={id}>{label}</label>
    <div className={styles.passwordControl}>
      <input {...props} id={id} type={visible ? 'text' : 'password'} aria-describedby={hint ? id + '-hint' : undefined} />
      <button type="button" aria-controls={id} aria-label={action} onClick={() => setVisible(!visible)}>
        {eye ? <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6Z" />
          <circle cx="12" cy="12" r="2.5" />
          {visible && <path d="M4 20 20 4" />}
        </svg> : visible ? 'Скрыть' : 'Показать'}
      </button>
    </div>
    {hint && <small id={id + '-hint'}>{hint}</small>}
  </div>
}
