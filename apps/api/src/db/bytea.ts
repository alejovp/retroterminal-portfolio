export function byteaToDriver(value: Uint8Array): Buffer {
  return Buffer.from(value)
}

export function byteaFromDriver(value: unknown): Uint8Array {
  if (value instanceof Uint8Array) {
    return new Uint8Array(value)
  }
  if (typeof value === 'string' && /^\\x([0-9a-fA-F]{2})*$/.test(value)) {
    return new Uint8Array(Buffer.from(value.slice(2), 'hex'))
  }
  throw new Error('Unsupported bytea value')
}
