import { describe, expect, it } from 'vitest'
import { fixPortuguesePhrases } from './portuguese-phrases'

describe('Portuguese phrases', () => {
	it('says sorry the way people do', () => {
		expect(fixPortuguesePhrases('Eu estou muito desculpado.', true)).toBe('Peço imensa desculpa.')
		expect(fixPortuguesePhrases('Eu estou muito desculpado.', false)).toBe('Peço muitas desculpas.')
		expect(fixPortuguesePhrases('Eu sou tão arrependido', true)).toBe('Lamento imenso')
		expect(fixPortuguesePhrases('Oh, eu sinto muito.', true)).toBe('Oh, lamento muito.')
		expect(fixPortuguesePhrases('Sinto muito por isso.', true)).toBe('Lamento muito por isso.')
		expect(fixPortuguesePhrases('Sinto muito por isso.', false)).toBe('Sinto muito por isso.')
		expect(fixPortuguesePhrases('Sinto muito a tua falta.', true)).toBe('Sinto muito a tua falta.')
		expect(fixPortuguesePhrases('Ela disse que estava arrependida.', true)).toBe('Ela disse que estava arrependida.')
	})

	it('answers a thank you', () => {
		expect(fixPortuguesePhrases('Você é bem-vindo.', true)).toBe('De nada.')
		expect(fixPortuguesePhrases('Você é bem-vindo', false)).toBe('De nada')
		expect(fixPortuguesePhrases('Você é bem-vindo para ficar connosco.', true)).toBe('Você é bem-vindo para ficar connosco.')
		expect(fixPortuguesePhrases('Muito obrigada.', true)).toBe('Muito obrigado.')
		expect(fixPortuguesePhrases('Obrigada!', false)).toBe('Obrigado!')
	})
})
