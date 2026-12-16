import { describe, expect, it } from 'vitest'
import { asSentence } from './sentence-form'

describe('sentence form', () => {
	it('sends a piece cut at a pause as a sentence', () => {
		expect(asSentence("i'm so sorry", 'en').sentence).toBe("I'm so sorry.")
		expect(asSentence('yes i can hear you', 'en').sentence).toBe('Yes I can hear you.')
		expect(asSentence('Can you hear me?', 'en').sentence).toBe('Can you hear me?')
		expect(asSentence('bom dia a todos', 'pt').sentence).toBe('Bom dia a todos.')
		// Only English has the lowercase "i".
		expect(asSentence('i nostri amici', 'it').sentence).toBe('I nostri amici.')
		expect(asSentence('anti-inflammatory, i think', 'en').sentence).toBe('Anti-inflammatory, I think.')
	})

	it('rephrases the English the engine misreads', () => {
		expect(asSentence('so sorry', 'en').sentence).toBe("I'm so sorry.")
		expect(asSentence('Oh, really sorry!', 'en').sentence).toBe("Oh, I'm really sorry!")
		expect(asSentence("I'm so, so sorry.", 'en').sentence).toBe("I'm so sorry.")
		expect(asSentence('Sorry!', 'en').sentence).toBe("I'm sorry!")
		expect(asSentence('sorry for being late', 'en').sentence).toBe("I'm sorry I'm late.")
		expect(asSentence('Sorry, can you repeat that?', 'en').sentence).toBe('Sorry, can you repeat that?')
	})

	it('gives the translation back the shape of the text', () => {
		const piece = asSentence("  i'm so sorry ", 'en')
		expect(piece.restore('Peço imensa desculpa.')).toBe('  Peço imensa desculpa ')
		expect(asSentence('can you hear me', 'en').restore('Consegues ouvir-me?')).toBe('Consegues ouvir-me?')
		expect(asSentence('and then', 'en').restore('E depois...')).toBe('E depois...')
		expect(asSentence('Done.', 'en').restore('Feito.')).toBe('Feito.')
		expect(asSentence('Thanks.', 'en').restore('Obrigado. Obrigado.')).toBe('Obrigado.')
		expect(asSentence('...', 'en').sentence).toBe('...')
	})
})
