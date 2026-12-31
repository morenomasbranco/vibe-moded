import { describe, expect, it } from 'vitest'
import { LIVE, linesOf, PAGE } from './fixtures/prints'
import type { TextLine } from './picture'
import { readPrint } from './read'

/** Entries as zerozero.live writes them, one under another. */
const live = (entries: string[], head: [string, string] = ['LFCL', 'UDL']) =>
	linesOf([
		[840, 100, 234, 23, 'Liga Portugal 2 Meu Super 2026/27'],
		[700, 130, 68, 34, head[0]],
		[920, 132, 75, 39, '1 - 0'],
		[1150, 130, 58, 32, head[1]],
		[890, 200, 136, 20, '2026-12-30 20:15:00'],
		...entries.map((text, at): [number, number, number, number, string] => [80, 300 + at * 84, text.length * 7, 20, text]),
	])

describe('the live commentary of zerozero.live', () => {
	it('is read whole from a real print', () => {
		expect(readPrint(linesOf(LIVE))).toEqual({
			home: {
				name: 'Lusitânia de Lourosa',
				players:
					'Brian Araújo, Ricardinho, Dylan Collard, Guilherme Soares, Francisco Machado, Arsénio Nunes, Diogo Paulo, Saliou Mandiang, Fabinho, Iuri Moreira, Mika Borges'.split(
						', ',
					),
				bench: 'Gabriel Souza, Bruno Faria, Silvério Júnio, Luís Rocha, António Montez, Miguel Teixeira, André Ricardo, Francisco Reis, Moisés Tablante, João Santos, João Silva, Paulité'.split(
					', ',
				),
				coach: null,
			},
			away: {
				name: 'UD Leiria',
				players:
					'Jakob Odehnal, Miguel Maga, José Pedro, Marcelo, Marc Baró, Jair da Silva, Ibrahima Guirassy, Diogo Martins, José Nabil Ondó, Pablo Fernández, Juan Muñoz'.split(
						', ',
					),
				bench: 'Christian Sánchez, Quilma, Miguel Nóbrega, Hugo Masaki, Diogo Amado, Bernardo Gomes, Tharlley, Albert Lottin, Pedro Oliveira, Borislav Rupanov, Samuel Ntanda, Damien Loppy'.split(
					', ',
				),
				coach: null,
			},
			competition: 'Liga Portugal 2 Meu Super',
			stadium: null,
			officials: {
				referee: 'Iancu Vasilica',
				assistant1: 'José Pereira',
				assistant2: 'André Ferreira',
				fourth: 'Carla Pinhão',
				var: 'Hélder Malheiro',
				avar: 'Pedro Sancho',
			},
			date: '2026-12-30',
			doubtful: [],
		})
	})

	it('knows who is at home by the scoreboard, whatever the order of the entries', () => {
		const print = readPrint(live(['Onze do UD Leiria: Marcelo, Quilma', 'Onze do Lusitânia de Lourosa: Fabinho, Ricardinho']))
		expect([print?.home?.name, print?.away?.name]).toEqual(['Lusitânia de Lourosa', 'UD Leiria'])
	})

	it('joins a list that goes on in the next line, and stops at the next entry', () => {
		const lines: TextLine[] = linesOf([
			[80, 300, 900, 20, 'Onze dos Países Baixos: Kiko Pepê, João Silva,'],
			[80, 319, 200, 20, 'Marcelo'],
			[80, 400, 300, 20, 'Começa o jogo no Bessa!'],
			[80, 484, 300, 20, 'Onze da Académica: Jota, Nani'],
		])
		expect(readPrint(lines)?.home).toEqual({ name: 'Países Baixos', players: ['Kiko Pepê', 'João Silva', 'Marcelo'], bench: [], coach: null })
		expect(readPrint(lines)?.away?.name).toBe('Académica')
	})

	it('knows the entries that say it in other words', () => {
		const print = readPrint(
			live([
				'Treinador do UD Leiria: Fábio Pereira',
				'Pedro Miguel é o treinador do Lusitânia de Lourosa.',
				'No VAR vai estar Luís Ferreira.',
				'Estádio: Estádio do Mar',
			]),
		)
		expect([print?.home?.coach, print?.away?.coach]).toEqual(['Pedro Miguel', 'Fábio Pereira'])
		expect(print?.officials).toEqual({ var: 'Luís Ferreira' })
		expect(print?.stadium).toBe('Estádio do Mar')
	})

	it('points out the names that may be wrong, and only those', () => {
		const lines = live(['Onze do UD Leiria: Vitor Baró, João Silva, daDahl Reis, Brian Araújo, Lamine lé'])
		const [text] = lines[5].readings.map((reading) => reading.text)
		// One of the three readings saw another letter, and another was not sure of one.
		lines[5].readings[1].text = text.replace('Silva', 'Šilva')
		lines[5].readings.forEach((reading) => (reading.sure[text.indexOf('Araújo') + 3] = 40))
		const print = readPrint(lines)
		expect(print?.away?.players).toEqual(['Vitor Baró', 'João Silva', 'DaDahl Reis', 'Brian Araújo', 'Lamine Ié'])
		// "lé" can only be "Ié": it is put right, not left in doubt.
		expect(print?.doubtful).toEqual(['Vitor Baró', 'João Silva', 'DaDahl Reis', 'Brian Araújo'])
	})
})

describe('the page of a match in zerozero.pt', () => {
	it('gives the ground and the round, and not the last line-ups', () => {
		expect(readPrint(linesOf(PAGE))).toEqual({
			home: { name: 'FC Vizela', players: [], bench: [], coach: null },
			away: { name: 'Leixões', players: [], bench: [], coach: null },
			competition: 'Liga Portugal 2 Meu Super, 16.ª jornada',
			stadium: 'Estádio do Futebol Clube de Vizela',
			officials: {},
			date: '2027-01-04',
			doubtful: [],
		})
	})

	it('gives the coaches and the referee when they are there, after the match too', () => {
		const print = readPrint(
			linesOf([
				[700, 100, 136, 34, 'FC Vizela'],
				[930, 100, 60, 34, '2-1'],
				[1100, 100, 114, 34, 'Leixões'],
				[1080, 300, 57, 20, 'ÁRBITRO'],
				[1082, 324, 160, 20, 'Iancu Vasilica'],
				[250, 500, 110, 20, 'TREINADORES'],
				[270, 530, 140, 20, 'Fábio Pereira'],
				[660, 528, 140, 20, 'Carlos Fangueiro'],
			]),
		)
		expect([print?.home?.coach, print?.away?.coach, print?.officials.referee]).toEqual(['Fábio Pereira', 'Carlos Fangueiro', 'Iancu Vasilica'])
		const apart = readPrint(
			linesOf([
				[700, 100, 136, 34, 'FC Vizela'],
				[930, 100, 60, 34, 'vs'],
				[1100, 100, 114, 34, 'Leixões'],
				[250, 500, 110, 20, 'Treinador'],
				[650, 500, 110, 20, 'Treinador'],
				[270, 530, 140, 20, 'Fábio Pereira'],
				[670, 530, 140, 20, 'Carlos Fangueiro'],
			]),
		)
		expect([apart?.home?.coach, apart?.away?.coach]).toEqual(['Fábio Pereira', 'Carlos Fangueiro'])
	})
})

it('a print of something else is nothing', () => {
	expect(readPrint([])).toBeNull()
	expect(
		readPrint(
			linesOf([
				[10, 10, 200, 20, 'Caixa de entrada'],
				[10, 60, 200, 20, 'Boa tarde, segue a ficha do jogo'],
			]),
		),
	).toBeNull()
})
