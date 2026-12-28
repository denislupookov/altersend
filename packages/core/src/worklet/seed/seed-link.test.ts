import { Duplex } from 'node:stream'
import Protomux from 'protomux'
import { expect, it } from 'vitest'
import { SeedLink, type SeedSocket } from './seed-link'

function socketPair(): [Duplex, Duplex] {
  const ends: Duplex[] = []
  const end = (other: number) =>
    new Duplex({
      read() {},
      write(chunk, _encoding, done) {
        setImmediate(() => {
          ends[other].push(chunk)
          done()
        })
      }
    })
  ends.push(end(1), end(0))
  return [ends[0], ends[1]]
}

it('fails at once when the server speaks another version', async () => {
  const [near, far] = socketPair()
  Protomux.from(far as never)
  const link = new SeedLink(near as unknown as SeedSocket)
  await expect(link.expect('seed-shares', 1000)).rejects.toThrow('does not speak this protocol')
})
