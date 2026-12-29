import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLocalRecordStore } from '../src/shared/lib/localRecordStore.ts'
import { withStorageLock } from '../src/shared/lib/storageLock.ts'
import { selectWorkspace } from '../src/shared/lib/workspace.ts'

test('guest retains its original key while accounts keep separate records and recovery copies', () => {
  const values = new Map()
  globalThis.window = { localStorage: {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  } }
  const store = createLocalRecordStore('tasks', value => typeof value?.id === 'string')
  values.set('tasks', '[{"id":"guest"}]')
  assert.deepEqual(store.read(), [{ id: 'guest' }])

  selectWorkspace('first')
  assert.deepEqual(store.read(), [])
  values.set('ideal-day.account.first.tasks', '[{"id":"first"},false]')
  store.commit(records => [...records, { id: 'another' }])
  assert.equal(values.get('ideal-day.account.first.tasks.recovery.0'), '[{"id":"first"},false]')

  selectWorkspace('second')
  values.set('ideal-day.account.second.tasks', 'invalid')
  assert.deepEqual(store.read(), [])
  assert.equal(store.readIssue(), 'invalid')
  selectWorkspace(null)
  assert.deepEqual(store.read(), [{ id: 'guest' }])
})

test('queued locks are namespaced and cannot execute after switching accounts', async () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis.navigator, 'locks')
  let pending
  Object.defineProperty(globalThis.navigator, 'locks', { configurable: true, value: {
    request(key, action) {
      assert.equal(key, 'ideal-day.account.first.tasks')
      return new Promise(resolve => { pending = () => resolve(Promise.resolve().then(action)) })
    },
  } })
  try {
    selectWorkspace('first')
    const write = withStorageLock('tasks', () => assert.fail('Cross-account write'))
    selectWorkspace('second')
    pending()
    await assert.rejects(write)
  } finally {
    selectWorkspace(null)
    if (descriptor) Object.defineProperty(globalThis.navigator, 'locks', descriptor)
    else delete globalThis.navigator.locks
  }
})
