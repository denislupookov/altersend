import { describe, expect, it } from 'vitest'
import { scrubReport } from './scrub-report'

const CODE = 'a1'.repeat(32)

describe('scrubReport', () => {
  it('takes share codes and user folders out of every text', () => {
    const report = scrubReport({
      message: `could not join ${CODE}`,
      exception: { values: [{ value: `ENOENT /Users/anna/held/${CODE}.json` }] },
      breadcrumbs: [
        {
          message: `[worklet] opened https://example.org/#${CODE}-abc123`,
          data: {
            url: 'C:\\Users\\anna\\file.txt',
            arguments: ['[worklet]', { path: `/home/anna/${CODE}` }, 7, null]
          }
        }
      ]
    })

    expect(report).toEqual({
      message: 'could not join <code>',
      exception: { values: [{ value: 'ENOENT ~/held/<code>.json' }] },
      breadcrumbs: [
        {
          message: '[worklet] opened https://example.org/#<code>',
          data: { url: '~\\file.txt', arguments: ['[worklet]', { path: '~/<code>' }, 7, null] }
        }
      ]
    })
  })

  it('takes out Windows user names with spaces', () => {
    const paths = [
      'C:\\Users\\John Smith\\cv.pdf',
      'C:/Users/John Smith/cv.pdf',
      "C:\\Users\\Ann O'Brien\\cv.pdf"
    ]
    for (const path of paths) {
      expect(scrubReport({ message: `no file at ${path}` }).message).toMatch(
        /^no file at ~[\\/]cv\.pdf$/
      )
    }
  })

  it('takes out the whole app folder on phones', () => {
    const paths = ['/var/mobile/Containers/Data/Application/1/cv.pdf', '/data/user/0/app/cv.pdf']
    for (const path of paths) {
      expect(scrubReport({ message: `no file at ${path}` }).message).toBe('no file at ~')
    }
  })

  it('leaves a report without private parts as it is', () => {
    const report = { exception: { values: [{ value: 'x is not a function' }] }, level: 'error' }
    expect(scrubReport({ ...report })).toEqual(report)
  })
})
