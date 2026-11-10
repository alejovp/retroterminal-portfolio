import { describe, expect, test } from 'bun:test'
import { byteaFromDriver, byteaToDriver } from './bytea'

describe('bytea mapping', () => {
  test('toDriver returns a Buffer with the same bytes', () => {
    const out = byteaToDriver(new Uint8Array([0, 255, 16]))
    expect(Buffer.isBuffer(out)).toBe(true)
    expect([...out]).toEqual([0, 255, 16])
  })

  test('fromDriver accepts a Uint8Array', () => {
    const out = byteaFromDriver(new Uint8Array([1, 2, 3]))
    expect([...out]).toEqual([1, 2, 3])
  })

  test('fromDriver accepts a Buffer', () => {
    const out = byteaFromDriver(Buffer.from([9, 8, 7]))
    expect(out).toBeInstanceOf(Uint8Array)
    expect([...out]).toEqual([9, 8, 7])
  })

  test('fromDriver parses a Postgres hex string', () => {
    expect([...byteaFromDriver('\\x00ff10')]).toEqual([0, 255, 16])
  })

  test('fromDriver rejects unsupported input', () => {
    expect(() => byteaFromDriver(42)).toThrow()
    expect(() => byteaFromDriver('not hex')).toThrow()
  })

  test('round-trips through toDriver and fromDriver', () => {
    const bytes = new Uint8Array([0, 1, 254, 255])
    expect([...byteaFromDriver(byteaToDriver(bytes))]).toEqual([...bytes])
  })
})
