import { describe, expect, it } from 'vitest'
import { emptySetup } from '../session'
import { teamProfile } from '../teams'
import { findFixture, fixturesOf, groundIn, groupsOf, printOf, searchFixtures } from './fixtures'

const at = (day: number, hour: number, minute = 0) => new Date(2027, 0, day, hour, minute).getTime()
/** As the site writes them. */
const ANSWER = [
	{ id: 'ag:1', h: 'Rayo', a: 'Atlético', comp: 'LaLiga', mod: 'futebol', pais: 'es', inicio: at(2, 13) },
	{ id: 'tv:2', h: 'Rayo Vallecano', a: 'Atlético de Madrid', comp: null, mod: 'futebol', pais: null, inicio: at(2, 13) },
	{ id: 'tv:3', h: 'Brighton  Hove Albion', a: 'Manchester United', comp: null, mod: 'futebol', pais: null, inicio: at(2, 12, 30) },
	{ id: 'ag:4', h: 'Estoril', a: 'Maritimo', comp: 'Liga Portugal', mod: 'futebol', pais: 'pt', inicio: at(4, 20, 15) },
	{ id: 'ag:5', h: 'Vitória ', a: 'Rio Ave', comp: 'Liga Portugal', mod: 'futebol', pais: 'pt', inicio: at(3, 20, 30) },
	{ id: 'ag:6', h: 'Atletico', a: 'Belenenses', comp: 'Liga 3', mod: 'futebol', pais: 'pt', inicio: at(3, 14), semHora: false, distrital: false },
	{ id: 'ag:7', h: 'Vitória', a: 'Nacional', comp: '1ª Divisão (AF Aveiro)', mod: 'futebol', pais: 'pt', inicio: at(2, 12), semHora: true, distrital: true },
	{ id: 'ag:8', h: 'Kings', a: 'Maple Leafs', comp: 'NHL', mod: 'hoquei_gelo', pais: 'us', inicio: at(2, 3) },
	{ id: 'ag:9', h: 'Vizela', a: 'Leixões', comp: 'Liga Portugal 2', mod: 'futebol', pais: 'pt', inicio: at(4, 18) },
	{ id: 'ag:10', h: '', a: 'Ninguém', comp: 'Liga 3', mod: 'futebol', pais: 'pt', inicio: at(4, 18) },
	null,
]
const fixtures = fixturesOf(ANSWER)

describe('the matches to come', () => {
	it('are the football ones, in order, each once', () => {
		expect(fixtures.map(({ id }) => id)).toEqual(['ag:7', 'tv:3', 'ag:1', 'ag:6', 'ag:5', 'ag:9', 'ag:4'])
		expect(fixturesOf({ erro: 'x' })).toEqual([])
		expect(fixturesOf(null)).toEqual([])
	})

	it('have the clubs of their country, with their names well written', () => {
		const names = Object.fromEntries(fixtures.map(({ id, home, away }) => [id, `${home} – ${away}`]))
		expect(names).toEqual({
			'ag:1': 'Rayo Vallecano – Atlético de Madrid',
			'tv:3': 'Brighton Hove Albion – Manchester United',
			'ag:4': 'Estoril – Marítimo',
			'ag:5': 'Vitória SC – Rio Ave',
			'ag:6': 'Atlético CP – Belenenses',
			// In a district league it is another one.
			'ag:7': 'Vitória – Nacional',
			'ag:9': 'Vizela – Leixões',
		})
		expect(teamProfile(fixtures[2].away).city).toBe('Madrid')
	})

	it('are asked about as the site writes them', () => {
		expect(fixtures.find(({ id }) => id === 'ag:5')?.asked).toEqual({ home: 'Vitória ', away: 'Rio Ave', competition: 'Liga Portugal' })
	})

	it('stand by country and competition, Portugal first and the rest of the listings last', () => {
		const groups = groupsOf(fixtures, (code) => code)
		expect(groups.map(({ competition }) => competition)).toEqual(['Liga Portugal', 'Liga Portugal 2', 'Liga 3', 'LaLiga', '1ª Divisão (AF Aveiro)', null])
		expect(groups[0].fixtures).toHaveLength(2)
		const amateur = ['Campeonato da AFA de Vila do Conde', 'A.F.P. Amarante 1ª Divisão', 'A.F. Aveiro Campeonato Sabseg']
		for (const comp of amateur) expect(fixturesOf([{ ...ANSWER[3], comp }])[0].district).toBe(true)
		for (const comp of ['Liga 3', 'Taça de Portugal', 'AFC Champions']) expect(fixturesOf([{ ...ANSWER[3], comp }])[0].district).toBe(false)
	})

	it('are found by team or competition, without accents', () => {
		expect(searchFixtures(fixtures, 'maritimo').map(({ id }) => id)).toEqual(['ag:4'])
		expect(searchFixtures(fixtures, 'liga portugal rio').map(({ id }) => id)).toEqual(['ag:5'])
		expect(searchFixtures(fixtures, 'zz')).toEqual([])
	})

	it('are recognised from the teams of a print', () => {
		const setup = { ...emptySetup(), home: { name: 'FC Vizela', players: [] }, away: { name: 'Leixões SC', players: [] } }
		const found = findFixture(fixtures, setup)!
		expect(found.id).toBe('ag:9')
		// The names of the print stay.
		expect(printOf(found, setup)).toMatchObject({ home: { name: 'FC Vizela' }, away: { name: 'Leixões SC' }, competition: 'Liga Portugal 2' })
		expect(printOf(found, emptySetup()).home?.name).toBe('Vizela')
		expect(findFixture(fixtures, { ...setup, home: setup.away, away: setup.home })).toBeNull()
		expect(findFixture(fixtures, emptySetup())).toBeNull()
	})
})

describe('the ground of a match', () => {
	const said = (...facts: string[]) => ({ dados: facts.map((texto) => ({ texto, fonte: 'ESPN' })), web: null })

	it('is taken from what the site knows', () => {
		expect(groundIn(said('Vem de três vitórias seguidas.', 'Palco do jogo: Estádio Dr. Machado de Matos (Felgueiras).'))).toBe(
			'Estádio Dr. Machado de Matos',
		)
		expect(groundIn(said('Palco do jogo: Municipal de Braga.'))).toBe('Municipal de Braga')
	})

	it('is nothing when the site does not say it', () => {
		for (const answer of [said('Forma nos últimos jogos: V V V.'), { dados: [] }, { erro: 'x' }, undefined, null, [null], { dados: [null] }])
			expect(groundIn(answer)).toBeNull()
	})
})
