import { intersects } from '../tasks/timeIntervals.ts'
import type { Interval } from '../tasks/timeIntervals.ts'
import type { DaySegment } from './dayPlan.ts'

const pixelsPerMinute = 2.4
const compactHeight = 24
const minimumPointHeight = 52
const minimumLaneWidth = 128

export function createTimeScale(start: number, end: number, entries: readonly DaySegment[] = []) {
  // Magnify only minutes inside very short intervals. The week shares one ruler
  // across all columns, including hour lines, free windows and drop targets.
  const steps = Array<number>(end - start).fill(pixelsPerMinute)
  for (const entry of entries) {
    const duration = entry.end - entry.start
    if (duration <= 0 || duration * pixelsPerMinute >= compactHeight) continue
    for (let minute = entry.start; minute < entry.end; minute++) {
      const index = minute - start
      steps[index] = Math.max(steps[index], compactHeight / duration)
    }
  }
  // Round shared boundaries once, never the individual card heights.
  let position = 0
  const boundaries = [0]
  for (const step of steps) {
    position += step
    boundaries.push(Math.round(position))
  }
  const offset = (minute: number) => boundaries[minute - start]
  return {
    start,
    end,
    height: offset(end),
    offset,
    pointEnd(minute: number) {
      // Only a task without duration needs space for a fixed-size marker.
      const bottom = offset(minute) + minimumPointHeight
      const index = boundaries.findIndex(position => position >= bottom)
      return index < 0 ? end : start + index
    },
    minuteAt(y: number) {
      const next = boundaries.findIndex(position => position >= y)
      if (next < 0) return end - 1
      if (next === 0) return start
      const index = y - boundaries[next - 1] < boundaries[next] - y ? next - 1 : next
      return Math.min(end - 1, start + index)
    },
  }
}

export type TimeScale = ReturnType<typeof createTimeScale>

interface Box extends Interval {
  segment: DaySegment
}

interface Slot extends Box {
  lane: number
  lanes: number
  laneSpan: number
}

export function layoutTimeline(entries: readonly DaySegment[], scale: TimeScale) {
  // Allocate lanes using half-open minute intervals, before projecting into pixels.
  const boxes = entries.map((segment): Box => {
    const start = segment.start
    const end = segment.entry.duration === null ? scale.pointEnd(start) : segment.end
    return { segment, start, end }
  }).sort((a, b) => a.start - b.start || b.end - a.end)

  const slots: Slot[] = []
  let group: Array<Box & { lane: number }> = []
  let lanes: Box[][] = []
  let groupEnd = 0
  let maxLanes = 1

  function appendGroup() {
    maxLanes = Math.max(maxLanes, lanes.length)
    for (const box of group) {
      let right = box.lane + 1
      while (right < lanes.length && !lanes[right].some((other) => intersects(box, other))) right++
      const start = scale.offset(box.start)
      const end = box.segment.entry.duration === null ? start + minimumPointHeight : scale.offset(box.end)
      slots.push({ ...box, start, end, lanes: lanes.length, laneSpan: right - box.lane })
    }
    group = []
    lanes = []
    groupEnd = 0
  }

  for (const box of boxes) {
    if (box.start >= groupEnd) appendGroup()
    const available = lanes.findIndex((items) => items[items.length - 1].end <= box.start)
    const lane = available < 0 ? lanes.length : available
    if (available < 0) lanes.push([box])
    else lanes[lane].push(box)
    group.push({ ...box, lane })
    groupEnd = Math.max(groupEnd, box.end)
  }
  appendGroup()

  return {
    slots,
    minWidth: maxLanes * minimumLaneWidth,
    // Leave room below the final time line without stretching the scale or adding free time.
    height: slots.reduce((height, slot) => Math.max(height, slot.end), scale.height),
  }
}

export type TimelineLayout = ReturnType<typeof layoutTimeline>
