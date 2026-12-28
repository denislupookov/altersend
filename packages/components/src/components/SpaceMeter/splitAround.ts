export function splitAround(text: string, part: string): [string, string, string] {
  const start = part ? text.indexOf(part) : -1
  if (start < 0) return ['', text, '']
  return [text.slice(0, start), part, text.slice(start + part.length)]
}
