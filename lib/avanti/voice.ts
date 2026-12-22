/**
 * The Italian voice. Every line the course can read aloud is a recorded clip in public/avanti/voce/<id>.mp3, made once
 * with a native Italian voice (Kokoro's "Sara", an open Apache-2.0 model), so it sounds the same on every phone and
 * computer. The browser's own speech is only a fallback for a line without a clip: which voices a device has, and which
 * one it picks, varies wildly (robotic novelty voices on Apple devices, an American one reading Italian…).
 *
 * After adding or changing Italian text, see scripts/avanti-voice/README.md to record what's new.
 */

/** Markup and typography → what is actually said */
export function spoken(text: string): string {
  return text
    .replace(/<[^>]*>/g, '')
    .replace(/[«»“”"*]/g, '')
    .replace(/^\d+ = /, '')
    .replace(/(\d+) \+ (\d+) = /g, '$1 più $2 fa ')
    .replace(/ \+ /g, ' e ')
    .replace(/\s*\(\+ /g, ' (').replace(/\. = /g, '. ')
    .replace(/\.?\s*(?:→|·|\/| = )\s*/g, ', ')
    .replace(/(^|[\s(])-(?=[a-z])/g, '$1').replace(/([a-z])-(?=[\s,.):;]|$)/g, '$1')
    .replace(/([.!?…])\s*—\s*/g, '$1 ')
    .replace(/^\s*—\s*/, '')
    .replace(/\s+—\s+/g, ', ')
    .replace(/’/g, "'")
    .replace(/([a-zàèéìòù])' (?=[a-zàèéìòù])/gi, "$1'")
    .replace(/\s+/g, ' ')
    .replace(/ ([,.!?])/g, '$1')
    .trim()
}

/** A question as a full sentence: the gap filled in, without the hints in brackets: "Tu leggi il giornale. (leggere)" */
export const sentence = (s: string, answer: string) => s.replace('___', answer).replace(/\s*\([^)]*\)/g, '').trim()

/** Is there anything to say? */
export const sayable = (text: string) => /[a-zàèéìòù0-9]/i.test(spoken(text))

/** The clip's name: a 53-bit hash of the spoken words (cyrb53) in base 36 */
export function clipId(text: string): string {
  const s = spoken(text).toLowerCase()
  let a = 0xdeadbeef, b = 0x41c6ce57
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36)
}
export const clipUrl = (text: string) => `/avanti/voce/${clipId(text)}.mp3`
