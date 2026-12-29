import type { Task } from './model'
import type { Scope } from './recurrence'
import { RecurrenceScopeDialog } from './RecurrenceScopeDialog'
import { TaskDialog } from './TaskDialog'
import styles from './Tasks.module.css'

export function TaskRemovalDialog({ task, pending, error, close, confirm }: {
  task: Task; pending: boolean; error: string; close: () => void; confirm: (scope?: Scope) => void
}) {
  if (task.recurrence) return <RecurrenceScopeDialog action="delete" pending={pending} error={error} close={close} confirm={confirm} />
  return <TaskDialog title="Удалить задачу?" onClose={close}>
    <p>Задача исчезнет из списка и с главной страницы.</p>
    <strong>{task.title}</strong>
    {error && <p className={styles.error} role="alert">{error}</p>}
    <div className={styles.dialogActions}>
      <button className={styles.button} type="button" disabled={pending} onClick={close}>Отмена</button>
      <button className={styles.danger} type="button" disabled={pending} onClick={() => confirm()}>Удалить задачу</button>
    </div>
  </TaskDialog>
}
