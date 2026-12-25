import assert from 'node:assert/strict'
import test from 'node:test'
import { buildPlan } from '../src/modules/planner/model.ts'
import { getDayTransitions } from '../src/modules/biorhythms/model.ts'

import { localProfile, isGuestProfile, isProfile } from '../src/modules/settings/preferences.ts'
import { preferencesRepository, preferencesStorageLock } from '../src/modules/settings/preferencesRepository.ts'
import { selectWorkspace } from '../src/shared/lib/workspace.ts'

const date = '2030-01-02'
const task = (id, type, duration) => ({ id, title: id, description: '', type, duration })
const entry = (id, type, duration, startTime, extra = {}) => ({ ...task(id, type, duration), date, startTime, status: 'planned', ...extra })
const input = (extra = {}) => ({ date, now: Date.parse('2030-01-01T12:00Z'), timeZone: 'UTC',
  planning: { wakeTime: '06:00', sleepTime: '23:00' }, entries: [], tasks: [], ...extra })


test('guest starts without fabricated identity, phases or chronotype', () => {
  const guest = localProfile({})
  assert.deepEqual([guest.name, guest.email, guest.birthDate, guest.chronotype, guest.avatar], ['', '', '', '', null])
  assert.equal(getDayTransitions(undefined, date).count, 0)
  assert.equal(isProfile(guest), false)
  assert.equal(isGuestProfile({ name: 'Павел' }), true)
  assert.equal(isGuestProfile({ email: 'bad' }), false)
  assert.equal(isGuestProfile({ birthDate: '2000-02-31' }), false)
  assert.equal(isGuestProfile({ chronotype: 'other' }), false)
  assert.equal(isGuestProfile({ avatar: 'https://example.com/avatar.png' }), false)
})

test('old setup and unrelated fields survive independent guest edits', () => {
  const planner = { birthDate: '1997-08-11', chronotype: 'owl' }
  const guest = localProfile({ planner, guestProfile: { name: 'Катя' } })
  assert.equal(guest.birthDate, planner.birthDate)
  assert.equal(guest.chronotype, planner.chronotype)
  assert.equal(localProfile({ planner, guestProfile: { chronotype: '' } }).chronotype, '')
})

test('guest changes survive legacy v1 writes and stay outside account workspaces', async () => {
  const values = new Map()
  globalThis.window = { localStorage: {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  } }
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request: (_, fn) => fn() } })
  const profile = { name: 'Анна Смирнова', email: 'anna@example.com', birthDate: '1994-01-13',
    chronotype: 'lark', wakeTime: '06:00', avatar: 'data:image/png;base64,AAAA' }
  const legacy = JSON.stringify({ profile, timeZone: 'Europe/Moscow' })
  values.set(preferencesStorageLock, legacy)
  try {
    assert.deepEqual(localProfile(preferencesRepository.read()), profile)
    await preferencesRepository.saveGuestProfile({ name: 'Вера' })
    assert.equal(values.get(preferencesStorageLock), legacy)
    values.set(preferencesStorageLock, JSON.stringify({ profile, timeZone: 'Asia/Yekaterinburg' }))
    const saved = preferencesRepository.readSaved()
    assert.equal(localProfile(saved).avatar, profile.avatar)
    assert.equal(localProfile(saved).name, 'Вера')
    await preferencesRepository.savePlanner({ wakeTime: '10:00', sleepTime: '02:00' }, {})
    assert.equal(JSON.parse(values.get(preferencesStorageLock)).guestProfile, undefined)
    for (const id of ['one', 'two']) {
      selectWorkspace(id)
      assert.equal(localProfile(preferencesRepository.read()).name, '')
      assert.throws(() => preferencesRepository.saveGuestProfile({ name: id }))
    }
    selectWorkspace(null)
    assert.equal(localProfile(preferencesRepository.read()).name, 'Вера')
    assert.throws(() => preferencesRepository.saveGuestProfile({ email: 'bad' }))
  } finally {
    selectWorkspace(null)
    delete navigator.locks
  }
})

for (const birthDate of [undefined, '1990-04-14']) {
  for (const chronotype of [undefined, 'owl']) {
    test('planner: birthDate=' + Boolean(birthDate) + ', chronotype=' + Boolean(chronotype), () => {
      for (const mode of ['compact', 'balanced', 'free']) {
        const base = input({ birthDate, chronotype, mode, tasks: [task('read', 'intellectual', 30)] })
        const [item] = buildPlan(base).placements
        assert.equal(item.startTime, chronotype && mode !== 'compact' ? '16:00' : '06:00')
        if (!chronotype) assert.doesNotMatch(item.reasons.join(' '), /хронотип/)
        if (!birthDate) assert.doesNotMatch(item.reasons.join(' '), /фазы/)
        const [custom] = buildPlan({ ...base, planning: { wakeTime: '20:00', sleepTime: '02:00' },
          entries: [entry('fixed', 'routine', 60, '20:00', { pinned: true })],
          windows: { intellectual: [{ start: '21:00', end: '22:30' }] } }).placements
        assert.ok(custom.startTime >= '21:00' && custom.startTime <= '22:00')
        assert.match(custom.reasons.join(' '), /Ваше окно/)
      }
    })
  }
}

test('only a new guest adopts the browser zone and manual changes survive reload and account switches', async () => {
  const values = new Map()
  globalThis.window = { localStorage: {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  } }
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request: (_, fn) => fn() } })
  try {
    await preferencesRepository.initializeGuestTimeZone()
    assert.equal(preferencesRepository.readSaved().timeZone, Intl.DateTimeFormat().resolvedOptions().timeZone)
    await preferencesRepository.saveGuestProfile({}, 'Asia/Tokyo')
    await preferencesRepository.initializeGuestTimeZone()
    assert.equal(preferencesRepository.readSaved().timeZone, 'Asia/Tokyo')
    assert.throws(() => preferencesRepository.saveGuestProfile({}, 'invalid/zone'))
    selectWorkspace('other')
    await preferencesRepository.initializeGuestTimeZone()
    assert.equal(preferencesRepository.readSaved().timeZone, undefined)
    selectWorkspace(null)
    values.delete(preferencesStorageLock)
    values.set('ideal-day.tasks.v1', '[]')
    await preferencesRepository.initializeGuestTimeZone()
    assert.equal(values.has(preferencesStorageLock), false)
  } finally {
    selectWorkspace(null)
    delete navigator.locks
    delete globalThis.window
  }
})
