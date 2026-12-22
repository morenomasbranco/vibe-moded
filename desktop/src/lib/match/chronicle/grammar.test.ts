import { describe, expect, it } from 'vitest'
import {
	agree,
	capitalize,
	groupedNumber,
	joinNames,
	minuteLabel,
	minutePhrases,
	numberWord,
	quoted,
	withArticle,
	type Article,
	type Preposition,
} from './grammar'
import { competitionOf, placeOf } from './place'

describe('articles and contractions', () => {
	it('contracts every preposition with every article', () => {
		const table: [Preposition, string[]][] = [
			['o', ['o X', 'a X', 'os X', 'as X', 'X']],
			['do', ['do X', 'da X', 'dos X', 'das X', 'de X']],
			['ao', ['ao X', 'à X', 'aos X', 'às X', 'a X']],
			['no', ['no X', 'na X', 'nos X', 'nas X', 'em X']],
			['pelo', ['pelo X', 'pela X', 'pelos X', 'pelas X', 'por X']],
			['com o', ['com o X', 'com a X', 'com os X', 'com as X', 'com X']],
			['para o', ['para o X', 'para a X', 'para os X', 'para as X', 'para X']],
			['sobre o', ['sobre o X', 'sobre a X', 'sobre os X', 'sobre as X', 'sobre X']],
		]
		const articles: Article[] = ['o', 'a', 'os', 'as', '']
		for (const [preposition, expected] of table) expect(articles.map((article) => withArticle(preposition, article, 'X'))).toEqual(expected)
	})

	it('agrees with the team', () => {
		expect(agree('reduzido', 'o', 'Benfica')).toBe('reduzido')
		expect(agree('reduzido', 'a', 'Académica')).toBe('reduzida')
		expect(agree('reduzido', 'os', 'Países Baixos')).toBe('reduzidos')
		expect(agree('reduzido', 'as', 'águias')).toBe('reduzidas')
	})
})

describe('numbers', () => {
	it('writes them in words up to twenty, with their gender', () => {
		expect([1, 2, 3, 14, 16, 17, 19, 20, 21].map((count) => numberWord(count))).toEqual([
			'um',
			'dois',
			'três',
			'catorze',
			'dezasseis',
			'dezassete',
			'dezanove',
			'vinte',
			'21',
		])
		expect([1, 2, 3].map((count) => numberWord(count, true))).toEqual(['uma', 'duas', 'três'])
	})

	it('groups thousands from five figures on', () => {
		expect(groupedNumber(4321)).toBe('4321')
		expect(groupedNumber(58214)).toBe('58\u00a0214')
		expect(groupedNumber(123456)).toBe('123\u00a0456')
	})
})

describe('sentences', () => {
	it('joins, quotes and capitalises', () => {
		expect(joinNames([])).toBe('')
		expect(joinNames(['Pote'])).toBe('Pote')
		expect(joinNames(['Pote', 'Trincão'])).toBe('Pote e Trincão')
		expect(joinNames(['Pote', 'Trincão', 'Morita'])).toBe('Pote, Trincão e Morita')
		expect(quoted('Olé')).toBe('«Olé»')
		expect(capitalize('à meia hora')).toBe('À meia hora')
		expect(capitalize('«águias»')).toBe('«Águias»')
	})
})

describe('minutes', () => {
	it('labels them', () => {
		expect(minuteLabel({ minute: 23, added: null })).toBe("23'")
		expect(minuteLabel({ minute: 45, added: 2 })).toBe("45+2'")
	})

	it('says them as prose does', () => {
		expect(minutePhrases({ minute: 23, added: null, phase: 'first' })).toEqual(expect.arrayContaining(['aos 23 minutos', 'ao minuto 23']))
		expect(minutePhrases({ minute: 45, added: null, phase: 'first' })).toContain('em cima do intervalo')
		expect(minutePhrases({ minute: 90, added: 4, phase: 'second' })).toContain('já nos descontos')
		expect(minutePhrases({ minute: 45, added: 1, phase: 'first' })).toContain('já nos descontos da primeira parte')
		expect(minutePhrases({ minute: 46, added: null, phase: 'second' })).toContain('logo no reatamento')
		expect(minutePhrases({ minute: 1, added: null, phase: 'first' })).toContain('logo no primeiro minuto')
		for (let minute = 0; minute <= 120; minute++) {
			for (const phase of ['first', 'second', 'extraFirst', 'extraSecond'] as const) {
				for (const added of [null, 3])
					for (const phrase of minutePhrases({ minute, added, phase })) expect(phrase).toMatch(/^(?:a|ao|aos|à|já|logo|ainda|com|em|mesmo) \S/u)
			}
		}
	})
})

describe('places and competitions', () => {
	it('puts the ground in a sentence', () => {
		const said = (typed: string) => {
			const place = placeOf(typed)
			return place && [place.where, place.short]
		}
		expect(said('Estádio da Luz')).toEqual(['no Estádio da Luz', 'na Luz'])
		expect(said('Alvalade')).toEqual(['em Alvalade', 'em Alvalade'])
		expect(said('estádio municipal de braga')).toEqual(['no Estádio Municipal de Braga', 'no Estádio Municipal de Braga'])
		expect(said('Old Trafford')).toEqual(['em Old Trafford', 'em Old Trafford'])
		expect(said('Allianz Arena')).toEqual(['na Allianz Arena', 'na Allianz Arena'])
		expect(said('  ')).toBeNull()
	})

	it('puts the competition in a sentence', () => {
		const at = (typed: string) => competitionOf(typed)?.at ?? null
		expect(at('Liga Portugal')).toBe('em jogo da Liga Portugal')
		expect(at('Liga Portugal, 14.ª jornada')).toBe('em jogo da 14.ª jornada da Liga Portugal')
		expect(at('14ª jornada da Liga Portugal')).toBe('em jogo da 14.ª jornada da Liga Portugal')
		expect(at('Liga Portugal - Jornada 9')).toBe('em jogo da 9.ª jornada da Liga Portugal')
		expect(at('Taça de Portugal')).toBe('em jogo da Taça de Portugal')
		expect(at('Taça de Portugal, quartos de final')).toBe('nos quartos de final da Taça de Portugal')
		expect(at('Meia-final da Taça da Liga')).toBe('nas meias-finais da Taça da Liga')
		expect(at('Final da Taça de Portugal')).toBe('na final da Taça de Portugal')
		expect(at('final')).toBe('na final')
		expect(at('Campeonato de Portugal')).toBe('em jogo do Campeonato de Portugal')
		expect(at('Mundial 2026')).toBe('em jogo do Mundial 2026')
		expect(at('Amigável')).toBe('em jogo de preparação')
		expect(at('xpto')).toBeNull()
		expect(at('')).toBeNull()
		expect(competitionOf('Final da Taça de Portugal')?.neutral).toBe(true)
		expect(competitionOf('Taça de Portugal, meias-finais')?.neutral).toBe(false)
	})
})
