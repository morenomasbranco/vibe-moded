/**
 * Added: every paragraph of the final transcript is written between «» quotes, on screen, in
 * Copy and in the readable exports. Subtitles and data exports keep the bare text.
 */

const OPEN = '«'
const CLOSE = '»'

/** "Olá." → "«Olá.»"; empty text and text already quoted stay as they are. */
export function quoted(text: string | null | undefined): string {
	const trimmed = (text ?? '').trim()
	if (!trimmed) return trimmed
	if (trimmed.startsWith(OPEN) && trimmed.endsWith(CLOSE)) return trimmed
	return `${OPEN}${trimmed}${CLOSE}`
}

export const QUOTE_OPEN = OPEN
export const QUOTE_CLOSE = CLOSE
