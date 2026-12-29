import assert from 'node:assert/strict'
import test from 'node:test'
import { getDayPlan } from '../src/modules/schedule/dayPlan.ts'
import { createTimeScale, layoutTimeline } from '../src/modules/schedule/timelineLayout.ts'

const date = '2030-05-15'
const hours = { wakeTime: '11:00', sleepTime: '23:00' }
const task = (id, startTime, duration) => ({
  id, date, startTime, duration, title: id, description: '', type: 'creative', status: 'planned',
})
const pause = (startTime, duration) => ({ kind: 'break', id: startTime, date, startTime, duration })

function timeline(items, planning = hours) {
  const plan = getDayPlan(items, date, planning)
  const scale = createTimeScale(plan.start, plan.end, plan.entries)
  const { slots } = layoutTimeline(plan.entries, scale)
  return { plan, scale, slots }
}

test('SCHEDULE-01: an office shift, a ten-minute break and drawing meet at full width', () => {
  const { slots, plan } = timeline([
    task('office', '11:00', 540), pause('20:00', 10),
    task('drawing', '20:10', 60), task('shop', '22:00', 40),
  ])
  assert.deepEqual(slots.map(({ start, end, lanes }) => [start, end, lanes]), [
    [0, 1296, 1], [1296, 1320, 1], [1320, 1464, 1], [1584, 1680, 1],
  ])
  assert.deepEqual(plan.free, [{ start: 1270, end: 1320 }, { start: 1360, end: 1380 }])
  assert.equal(plan.freeMinutes, 70)
})

test('short tasks and breaks share exact edges, including adjacent pinned tasks', () => {
  const { slots, scale } = timeline([
    { ...task('one', '11:00', 1), pinned: true }, pause('11:01', 5),
    task('five', '11:06', 5), pause('11:11', 10),
    task('ten', '11:21', 10), pause('11:31', 15),
    task('fifteen', '11:46', 15), task('thirty', '12:01', 30), task('hour', '12:31', 60),
  ])
  assert.deepEqual(slots.map(s => s.end - s.start), [24, 24, 24, 24, 24, 36, 36, 72, 144])
  for (const [i, slot] of slots.entries()) {
    assert.equal(slot.lanes, 1)
    assert.equal(slot.start, i ? slots[i - 1].end : 0)
    assert.equal(slot.end, scale.offset(slot.segment.end))
  }
})

test('one minute of overlap needs a second lane, touching the group end needs none', () => {
  const { slots } = timeline([task('a', '11:00', 5), task('b', '11:04', 1), task('c', '11:05', 1)])
  assert.deepEqual(slots.map(s => [s.lane, s.lanes, s.segment.conflict]), [
    [0, 2, true], [1, 2, true], [0, 1, false],
  ])
  assert.equal(slots[1].end, slots[2].start)
})

test('weekly columns align with free windows and drop targets on the shared ruler', () => {
  const first = timeline([task('a', '11:10', 1)]).plan
  const second = timeline([task('b', '11:00', 11), task('c', '11:11', 10)]).plan
  const scale = createTimeScale(first.start, first.end, [...first.entries, ...second.entries])
  const [a] = layoutTimeline(first.entries, scale).slots
  const [b, c] = layoutTimeline(second.entries, scale).slots
  assert.equal(a.end, scale.offset(first.free[1].start))
  assert.equal(a.end, b.end)
  assert.equal(b.end, c.start)
  assert.equal(c.lanes, 1)
  for (let minute = scale.start; minute < scale.end; minute++) {
    assert.equal(scale.minuteAt(scale.offset(minute)), minute)
  }
  assert.equal(scale.minuteAt(-1), scale.start)
  assert.equal(scale.minuteAt(scale.height), scale.end - 1)
})

test('a break ending at midnight touches the following calendar day', () => {
  const { scale, slots } = timeline([
    task('late', '23:30', 25), pause('23:55', 5),
    { ...task('next', '00:00', 15), date: '2030-05-16' },
  ], { wakeTime: '21:00', sleepTime: '02:00' })
  assert.deepEqual(slots.map(s => s.lanes), [1, 1, 1])
  assert.equal(slots[1].end, scale.offset(1440))
  assert.equal(slots[2].start, slots[1].end)
  assert.equal(scale.minuteAt(slots[2].start), 1440)
})

test('simultaneous markers remain clickable without consuming planned time', () => {
  const { plan, slots } = timeline([
    task('one', '11:00', null), task('two', '11:00', null), task('next', '11:05', 5),
  ])
  assert.equal(plan.taskMinutes, 5)
  assert.equal(new Set(slots.map(s => s.lane)).size, 3)
  assert.ok(slots.every(s => !s.segment.conflict))
})
