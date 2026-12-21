export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string) {
    super(code)
    this.status = status
    this.code = code
  }
}

export function apiMessage(error: unknown) {
  if (!(error instanceof ApiError)) return 'Не удалось сохранить данные в этом браузере.'
  switch (error.code) {
    case 'OFFLINE': return 'Нет подключения к интернету. Локальные функции доступны.'
    case 'UNAVAILABLE': return 'Сервис аккаунтов временно недоступен. Повторите попытку позже.'
    case 'INVALID_CREDENTIALS': return 'Неверный email или пароль.'
    case 'EMAIL_TAKEN': return 'Этот email уже зарегистрирован. Войдите в аккаунт.'
    case 'UNAUTHORIZED': return 'Сессия истекла. Войдите снова.'
    case 'PROFILE_NOT_FOUND': return 'Заполните профиль, чтобы сохранить дату рождения и часовой пояс.'
    case 'VALIDATION': return 'Проверьте введённые данные.'
    default: return 'Не удалось выполнить запрос. Повторите попытку.'
  }
}

// SessionNotice owns expired-session feedback and unmounts it on successful sign-in.
// Keep only errors that still belong to the edited form.
export function profileSaveError(error: unknown) {
  return error instanceof ApiError && error.status === 401 ? '' : apiMessage(error)
}

export async function apiRequest<T>(path: string, options: {
  method?: 'GET' | 'POST' | 'PUT'
  body?: object
  token?: string
  signal?: AbortSignal
} = {}): Promise<T> {
  const { method = 'GET', body, token, signal } = options
  const headers = new Headers({ Accept: 'application/json' })
  const form = body instanceof URLSearchParams
  if (body) headers.set('Content-Type', form ? 'application/x-www-form-urlencoded' : 'application/json')
  if (token) headers.set('Authorization', 'Bearer ' + token)
  let response: Response
  try {
    const timeout = AbortSignal.timeout(15000)
    response = await fetch('/api/v1' + path, {
      method, headers, body: body && (form ? body : JSON.stringify(body)), cache: 'no-store', redirect: 'error',
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new ApiError(0, navigator.onLine ? 'UNAVAILABLE' : 'OFFLINE')
  }
  if (response.status === 204) return undefined as T
  if (response.status >= 500) throw new ApiError(response.status, 'UNAVAILABLE')
  const result = await response.json().catch(() => undefined)
  if (!response.ok) throw new ApiError(response.status,
    result?.error?.code ?? (response.status === 422 ? 'VALIDATION' : 'REQUEST_FAILED'))
  if (!result) throw new ApiError(response.status, 'UNAVAILABLE')
  return result as T
}
