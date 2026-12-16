import { describe, expect, it } from 'vitest'
import { liveTranscriptText, type LivePiece } from './live-transcript'

const pieces: LivePiece[] = [
	{ index: 0, offsetMs: 0, text: 'Good morning everyone.', translation: 'Bom dia a todos.' },
	{ index: 1, offsetMs: 3000, text: 'Obrigado a todos.', translation: 'Obrigado a todos.' },
	{ index: 2, offsetMs: 6000, text: null },
]

describe('liveTranscriptText', () => {
	it('copies each piece with its translation under it', () => {
		expect(liveTranscriptText(pieces)).toBe('Good morning everyone.\nBom dia a todos.\n\nObrigado a todos.')
	})

	it('copies only the original', () => {
		expect(liveTranscriptText(pieces, 'original')).toBe('Good morning everyone.\nObrigado a todos.')
	})

	it('copies only the translation', () => {
		expect(liveTranscriptText(pieces, 'translation')).toBe('Bom dia a todos.\nObrigado a todos.')
	})
})
