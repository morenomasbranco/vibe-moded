import type { Chronicle } from '../types'

/** The chronicle as plain text, to paste: title, lead and paragraphs, with a blank line between. */
export function chronicleText(chronicle: Chronicle): string {
	return [chronicle.title, chronicle.lead, ...chronicle.paragraphs.map(({ text }) => text)].filter((part) => part?.trim()).join('\n\n')
}
