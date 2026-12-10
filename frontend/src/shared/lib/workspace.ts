let owner: string | null = null
let revision = 0

export function selectWorkspace(userId: string | null) {
  if (owner === userId) return
  owner = userId
  revision += 1
}

export function workspaceVersion() { return revision }

export function workspaceKey(key: string) {
  return owner ? `ideal-day.account.${owner}.${key}` : key
}

export function requireWorkspace(version: number) {
  if (revision !== version) throw new Error('Рабочее пространство изменилось. Повторите действие.')
}
