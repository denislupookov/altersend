import type { SwarmTopic } from 'hyperswarm'

const LOOK_AGAIN_MS = 3000
const LOOKS = 10

export class TopicSearch {
  private readonly topics: () => Iterable<SwarmTopic>
  private readonly isFound: () => boolean
  private timer: ReturnType<typeof setInterval> | null = null

  constructor(topics: () => Iterable<SwarmTopic>, isFound: () => boolean) {
    this.topics = topics
    this.isFound = isFound
  }

  start(): void {
    this.stop()
    let left = LOOKS
    const timer = setInterval(() => {
      if (left === 0 || this.isFound()) return this.stop()
      left -= 1
      this.lookNow()
    }, LOOK_AGAIN_MS)
    ;(timer as unknown as { unref?: () => void }).unref?.()
    this.timer = timer
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
  }

  lookNow(): void {
    for (const topic of this.topics()) {
      topic.refresh().catch((err: unknown) => console.warn('TopicSearch: lookup failed', err))
    }
  }
}
