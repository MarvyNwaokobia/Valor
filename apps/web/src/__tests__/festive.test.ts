import { describe, it, expect } from 'vitest'
import { festiveGreeting, inFestiveWindow } from '@/lib/festive'

// Months are 0-indexed in Date: 11 = December, 0 = January.
const d = (y: number, m: number, day: number) => new Date(y, m, day, 12)

describe('inFestiveWindow', () => {
  it('is on for all of December', () => {
    expect(inFestiveWindow(d(2026, 11, 1))).toBe(true)
    expect(inFestiveWindow(d(2026, 11, 18))).toBe(true)
    expect(inFestiveWindow(d(2026, 11, 31))).toBe(true)
  })

  it('runs through 6 January and stops on the 7th', () => {
    expect(inFestiveWindow(d(2027, 0, 1))).toBe(true)
    expect(inFestiveWindow(d(2027, 0, 6))).toBe(true)
    expect(inFestiveWindow(d(2027, 0, 7))).toBe(false)
  })

  it('is off for the rest of the year', () => {
    expect(inFestiveWindow(d(2026, 10, 30))).toBe(false)
    expect(inFestiveWindow(d(2027, 1, 15))).toBe(false)
    expect(inFestiveWindow(d(2026, 5, 20))).toBe(false)
  })
})

describe('festiveGreeting', () => {
  it('counts down the days before Christmas', () => {
    expect(festiveGreeting(d(2026, 11, 18)).headline).toBe('7 days to Christmas')
    expect(festiveGreeting(d(2026, 11, 1)).headline).toBe('24 days to Christmas')
    expect(festiveGreeting(d(2026, 11, 23)).headline).toBe('2 days to Christmas')
  })

  it('marks the days around the holiday', () => {
    expect(festiveGreeting(d(2026, 11, 24)).headline).toBe('Christmas Eve')
    expect(festiveGreeting(d(2026, 11, 25)).headline).toBe('Merry Christmas')
    expect(festiveGreeting(d(2026, 11, 31)).headline).toContain('Eve')
    expect(festiveGreeting(d(2027, 0, 1)).headline).toBe('Happy New Year')
  })

  it('falls back to a plain greeting after Christmas', () => {
    expect(festiveGreeting(d(2026, 11, 27)).headline).toBe('Season’s Greetings')
    expect(festiveGreeting(d(2027, 0, 4)).headline).toBe('Season’s Greetings')
  })
})
