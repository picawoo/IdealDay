import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ApiError, profileSaveError } from '../src/shared/api/client.ts'

test('expired session belongs to SessionNotice, profile and settings keep other errors', () => {
  assert.equal(profileSaveError(new ApiError(401, 'UNAUTHORIZED')), '')
  assert.ok(profileSaveError(new ApiError(422, 'VALIDATION')).includes('Проверьте'))
  assert.ok(profileSaveError(new ApiError(503, 'UNAVAILABLE')).includes('недоступен'))
  assert.ok(profileSaveError(new Error('quota')).includes('браузере'))
})
