const UINT16_PREFIX = 0xfd
const UINT32_PREFIX = 0xfe
const UINT64_PREFIX = 0xff

const PREFIX_WIDTH: Record<number, number> = {
  [UINT16_PREFIX]: 2,
  [UINT32_PREFIX]: 4,
  [UINT64_PREFIX]: 8
}

export class CompactReader {
  private offset = 0

  constructor(private readonly bytes: Uint8Array) {}

  uint(): number | null {
    if (this.offset >= this.bytes.length) return null
    const first = this.bytes[this.offset]
    this.offset += 1
    const width = PREFIX_WIDTH[first]
    return width ? this.littleEndian(width) : first
  }

  buffer(): Uint8Array | null {
    const length = this.uint()
    if (!length || length > this.bytes.length - this.offset) return null
    const slice = this.bytes.subarray(this.offset, this.offset + length)
    this.offset += length
    return slice
  }

  private littleEndian(width: number): number | null {
    if (this.offset + width > this.bytes.length) return null
    let value = 0
    for (let index = width - 1; index >= 0; index--) {
      value = value * 256 + this.bytes[this.offset + index]
    }
    this.offset += width
    return value
  }
}
