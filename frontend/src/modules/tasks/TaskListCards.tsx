import { TaskOriginLink } from '../../app/router/TaskOriginLink'
import { formatDate } from '../../shared/lib/calendar'
import { formatTaskRange, taskStatuses, taskTypes } from './model'
import type { Task } from './model'
import { TaskMarkers } from './TaskMarkers'
import styles from './Tasks.module.css'

export function TaskListCards({ tasks, pending, complete, remove }: {
  tasks: readonly Task[]; pending: boolean
  complete: (id: string, checked: boolean) => void
  remove: (task: Task) => void
}) {
  return <ul className={styles.mobileTasks} aria-label="Задачи">
    {tasks.map(task => <li className={styles.mobileTask} key={task.id}>
      <div className={styles.mobileTitle}>
        <TaskOriginLink id={task.id}>{task.title}</TaskOriginLink>
        <TaskMarkers task={task} />
      </div>
      <div className={styles.mobileMeta}>
        <span className={styles.mobileType} data-type={task.type}>{taskTypes[task.type]}</span>
        <span>{taskStatuses[task.status]}</span>
        <span>{formatDate(task.date, { day: 'numeric', month: 'long' })} · {formatTaskRange(task.startTime, task.duration)}</span>
        <span>{task.duration === null ? 'Длительность не указана' : task.duration + ' мин.'}</span>
      </div>
      <div className={styles.mobileActions}>
        <label><input type="checkbox" checked={task.status === 'completed'} disabled={pending}
          aria-label={'Выполнена: ' + task.title} onChange={event => complete(task.id, event.currentTarget.checked)} />Готово</label>
        <TaskOriginLink id={task.id} edit className={styles.secondary} title={'Изменить: ' + task.title}>Изменить</TaskOriginLink>
        <button className={styles.danger} type="button" disabled={pending} aria-label={'Удалить: ' + task.title}
          onClick={() => remove(task)}>Удалить</button>
      </div>
    </li>)}
  </ul>
}
