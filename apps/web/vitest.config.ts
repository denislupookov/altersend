import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'

const source = (path: string) => resolve(__dirname, '../../packages', path)

export default defineConfig({
  resolve: {
    alias: [
      {
        find: /^@altersend\/core\/seeded$/,
        replacement: source('core/src/worklet/seed/browser.ts')
      },
      {
        find: /^@altersend\/core\/topic-auth$/,
        replacement: source('core/src/worklet/transfer/topic-auth.ts')
      },
      {
        find: /^@altersend\/core\/protocol$/,
        replacement: source('core/src/worklet/transfer/protocol.ts')
      },
      { find: /^@altersend\/drive\/transport$/, replacement: source('drive/src/transport.ts') },
      { find: /^@altersend\/drive$/, replacement: source('drive/src/index.ts') },
      { find: /^sodium-universal$/, replacement: 'sodium-javascript' }
    ]
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts']
  }
})
