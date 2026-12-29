import assert from 'node:assert/strict'
import { after, beforeEach, test } from 'node:test'
import { claims, sessionKey, rememberTab, storedTab } from '../src/modules/auth/tabSession.ts'
import { readSession, restoreSession, signOut } from '../src/modules/auth/session.ts'
import { workspaceKey } from '../src/shared/lib/workspace.ts'

const values = new Map()
const nativeFetch = globalThis.fetch
const owner = crypto.randomUUID()
const email = 'tab@example.com'
const logoutId = crypto.randomUUID()
const exp = Math.floor(Date.now() / 1000) + 3600
function example(sub = owner, end = exp) {
  return 'header.' + Buffer.from(JSON.stringify({ sub, exp: end })).toString('base64url') + '.signature'
}

const record = { token: example(), email, logoutId }
const storage = {
  getItem: key => values.get(key) ?? null,
  setItem: (key, value) => values.set(key, value),
  removeItem: key => values.delete(key),
}
globalThis.window = { clearTimeout, setTimeout, sessionStorage: storage }
beforeEach(() => {
  window.sessionStorage = storage
  signOut()
  globalThis.fetch = () => assert.fail('Unexpected network request')
})
after(() => {
  signOut()
  globalThis.fetch = nativeFetch
  delete globalThis.window
})

test('incomplete or expired claims never identify a workspace', () => {
  for (const token of ['broken', 'a.!.c', example('guest'), example(owner, exp - 3800), example(owner, 'later')]) {
    assert.throws(() => claims(token), { status: 401 })
  }
})

test('required metadata and JSON are validated before network access', async () => {
  for (const raw of ['{', 'null', JSON.stringify({ ...record, email: '' }), JSON.stringify({ token: example() })]) {
    values.set(sessionKey, raw)
    await restoreSession()
    assert.equal(readSession().recovery, 'invalid')
    assert.equal(storedTab(), null)
    assert.equal(workspaceKey('tasks'), 'tasks')
  }
})

test('server-confirmed missing profile still requires an authenticated GET', async () => {
  rememberTab(record)
  let valid = false
  globalThis.fetch = async (path, init) => {
    valid = path === '/api/v1/profile' && init.headers.get('Authorization') === 'Bearer ' + record.token && init.cache === 'no-store'
    return Response.json({ error: { code: 'PROFILE_NOT_FOUND' } }, { status: 404 })
  }
  await restoreSession()
  assert(valid)
  assert.equal(readSession().account.id, owner)
  assert.equal(readSession().profile, null)
  assert.equal(workspaceKey('tasks'), 'ideal-day.account.' + owner + '.tasks')
  signOut()
  assert.equal(storedTab(), null)
  assert.equal(workspaceKey('tasks'), 'tasks')
})

test('retryable failures block local selection without losing a valid credential', async () => {
  rememberTab(record)
  for (const status of [404, 503, 200]) {
    globalThis.fetch = async () => Response.json({}, { status })
    await restoreSession()
    assert.equal(readSession().recovery, 'unavailable')
    assert.equal(readSession().account, null)
    assert(storedTab())
  }
  globalThis.fetch = async () => Response.json({ error: { code: 'PROFILE_NOT_FOUND' } }, { status: 401 })
  await restoreSession()
  assert.equal(readSession().recovery, 'invalid')
  assert.equal(storedTab(), null)
})

test('sign out aborts a pending restore, even if a late profile response succeeds', async () => {
  rememberTab(record)
  let finish
  globalThis.fetch = () => new Promise(resolve => { finish = resolve })
  const pending = restoreSession()
  assert.equal(readSession().recovery, 'checking')
  assert.equal(readSession().account, null)
  signOut()
  finish(Response.json({ birth_date: '1997-02-11', timezone: 'UTC', chronotype: 'owl' }))
  await pending
  assert.equal(readSession().account, null)
  assert.equal(storedTab(), null)
})

test('denied browser storage preserves memory-only sign-in capability', () => {
  window.sessionStorage = { getItem() { throw Error('denied') }, setItem() { throw Error('denied') } }
  assert.equal(storedTab(), null)
  assert.doesNotThrow(() => rememberTab(record))
})
