import { describe, expect, it } from 'vitest'
import type { Piece, SheetPage } from './layout'
import { readSheet } from './read'

const HOME =
	'Anatoliy Trubin, Alexander Bah, António Silva, Nicolás Otamendi, Álvaro Carreras, Florentino Luís, Fredrik Aursnes, Orkun Kökçü, Ángel Di María, Kerem Aktürkoğlu, Vangelis Pavlidis'.split(
		', ',
	)
const HOME_BENCH = 'Samuel Soares, Tomás Araújo, Leandro Barreiro, Andreas Schjelderup, Zeki Amdouni, Arthur Cabral, Renato Sanches'.split(', ')
const AWAY =
	'Franco Israel, Ousmane Diomande, Gonçalo Inácio, Zeno Debast, Geny Catamo, Morten Hjulmand, Hidemasa Morita, Maximiliano Araújo, Francisco Trincão, Pedro Gonçalves, Viktor Gyökeres'.split(
		', ',
	)
const AWAY_BENCH = 'Vladan Kovacevic, Iván Fresneda, Eduardo Quaresma, Matheus Reis, Daniel Bragança, Geovany Quenda, Conrad Harder'.split(', ')
const SHIRTS = [1, 6, 4, 30, 3, 61, 8, 10, 11, 17, 14, 24, 44, 16, 21, 7, 9, 85]

const SIZE = 10
const width = (text: string, size = SIZE) => text.length * size * 0.5

/** A page written the way a PDF is: pieces of text, each at its place. */
class Paper {
	readonly pieces: Piece[] = []

	at(x: number, y: number, text: string | number, size = SIZE) {
		this.pieces.push({ text: String(text), x, y, width: width(String(text), size), size })
		return this
	}

	/** Ends at `x`, as the numbers of a column do. */
	endingAt(x: number, y: number, text: string | number) {
		return this.at(x - width(String(text)), y, text)
	}

	/** Shirt number and name, one under another. */
	players(x: number, y: number, names: string[], shirts = SHIRTS, write = (name: string) => name) {
		names.forEach((name, index) => this.endingAt(x, y + index * 14, shirts[index]).at(x + 12, y + index * 14, write(name)))
		return this
	}

	get page(): SheetPage {
		return { width: 595, height: 842, pieces: this.pieces }
	}
}

const surnameFirst = (name: string) => {
	const [first, ...rest] = name.split(' ')
	return `${rest.join(' ').toLocaleUpperCase('pt-PT')} ${first}`
}

const home = { name: 'Benfica', players: HOME, bench: HOME_BENCH }
const away = { name: 'Sporting', players: AWAY, bench: AWAY_BENCH }

describe('an official sheet with the teams side by side', () => {
	const paper = new Paper()
		.at(230, 40, 'Tactical Line-ups', 14)
		.at(200, 60, 'Final - Saturday 31 May 2025')
		.at(200, 76, 'San Mamés Stadium - Bilbao')
		.at(80, 100, 'SL Benfica', 14)
		.at(360, 100, 'Sporting Clube de Portugal', 14)
		.players(80, 120, HOME)
		.players(360, 120, AWAY)
		.at(80, 300, 'Substitutes')
		.at(360, 300, 'Substitutes')
		.players(80, 316, HOME_BENCH, SHIRTS.slice(11))
		.players(360, 316, AWAY_BENCH, SHIRTS.slice(11))
		.at(80, 430, 'Coach:')
		.at(120, 430, 'Bruno Lage')
		// The labels of the right column are half a line above those of the left.
		.at(80, 480, 'Referee:')
		.at(80, 494, 'István Kovács (ROU)')
		.at(360, 480, 'VAR:')
		.at(360, 494, 'Dennis Higler (NED)')
		.at(80, 520, 'Assistant referees:')
		.at(80, 534, 'Mihai Marica (ROU)')
		.at(80, 548, 'Ferencz Tunyogi (ROU)')
		.at(360, 520, 'Assistant VAR:')
		.at(360, 534, 'Cătălin Popa (ROU)')
		.at(360, 560, 'VAR Support:')
		.at(80, 574, 'Fourth official:')
		.at(360, 574, 'Pol van Boekel (NED)')
		.at(80, 588, 'João Pinheiro (POR)')
	const sheet = readSheet([paper.page])

	it('gives each team its eleven and its substitutes', () => {
		expect(sheet.home).toEqual(home)
		expect(sheet.away).toEqual(away)
	})

	it('knows what each official is there for', () => {
		expect(sheet.officials).toEqual({
			referee: 'István Kovács',
			assistant1: 'Mihai Marica',
			assistant2: 'Ferencz Tunyogi',
			fourth: 'João Pinheiro',
			var: 'Dennis Higler',
			avar: 'Cătălin Popa',
		})
	})

	it('knows where and for what it is played', () => {
		expect(sheet.stadium).toBe('San Mamés Stadium')
		expect(sheet.competition).toBe('Final')
	})
})

describe('a report with one team after the other', () => {
	const team = (paper: Paper, y: number, name: string, players: string[], bench: string[]) =>
		paper
			.at(60, y, name)
			.at(60, y + 16, 'Jogadores Efetivos')
			.at(60, y + 30, 'Nº')
			.at(110, y + 30, 'Nome')
			.players(80, y + 44, players, SHIRTS, (player) => player.toLocaleUpperCase('pt-PT'))
			.at(60, y + 204, 'Jogadores Suplentes')
			.players(80, y + 220, bench, SHIRTS.slice(11), (player) => player.toLocaleUpperCase('pt-PT'))
	const first = new Paper()
		.at(60, 40, 'Relatório de Árbitro')
		.at(60, 60, 'Competição: Liga Portugal Betclic')
		.at(300, 60, 'Jornada: Jornada 15')
		.at(60, 76, 'Data: 21/12/2025 18:00')
		.at(300, 76, 'Estádio: do Sport Lisboa e Benfica')
		.at(60, 100, 'SL Benfica 2 - 1 Sporting CP')
		.at(60, 130, 'Árbitro:').at(120, 130, 'Miguel Fonseca')
		.at(230, 130, 'Assistente 1:').at(310, 130, 'Bruno Jesus')
		.at(400, 130, 'Assistente 2:').at(480, 130, 'Luciano Maia')
		.at(60, 146, '4º Árbitro:').at(120, 146, 'Hélder Carvalho')
		.at(230, 146, 'VAR:').at(310, 146, 'Paulo Barradas')
		.at(400, 146, 'AVAR:').at(480, 146, 'Álvaro Mesquita') // prettier-ignore
	team(first, 180, 'SPORT LISBOA E BENFICA - FUTEBOL, SAD', HOME, HOME_BENCH)
	const second = team(new Paper(), 60, 'SPORTING CLUBE DE PORTUGAL - FUTEBOL, SAD', AWAY, AWAY_BENCH).at(60, 420, 'Golos')
	HOME.slice(5).forEach((name, index) => second.endingAt(80, 436 + index * 14, SHIRTS[5 + index]).at(92, 436 + index * 14, name))
	const sheet = readSheet([first.page, second.page])

	it('reads names in capitals, and does not count the scorers again', () => {
		expect(sheet.home).toEqual(home)
		expect(sheet.away).toEqual(away)
	})

	it('reads the officials, the ground and the round', () => {
		expect(sheet.officials).toEqual({
			referee: 'Miguel Fonseca',
			assistant1: 'Bruno Jesus',
			assistant2: 'Luciano Maia',
			fourth: 'Hélder Carvalho',
			var: 'Paulo Barradas',
			avar: 'Álvaro Mesquita',
		})
		expect(sheet.stadium).toBe('Estádio da Luz')
		expect(sheet.competition).toBe('Liga Portugal Betclic, 15.ª jornada')
	})
})

describe('other layouts', () => {
	it('reads the names of the right team before their numbers, and surnames written first', () => {
		const paper = new Paper()
			.at(60, 40, 'TAÇA DE PORTUGAL PLACARD - QUARTOS DE FINAL')
			.at(60, 60, 'Estádio do Dragão, Porto  |  12/02/2026  |  20h45')
			.at(60, 90, 'BENFICA', 14)
			.at(480, 90, 'SPORTING', 14)
			.players(72, 120, HOME, SHIRTS, surnameFirst)
			.at(250, 300, 'SUPLENTES')
			.players(72, 320, HOME_BENCH, SHIRTS.slice(11), surnameFirst)
			.at(60, 460, 'Árbitro: João Pinheiro (AF Braga)   Assistentes: Bruno Jesus e Luciano Maia   4.º árbitro: Cláudio Pereira')
			.at(60, 476, 'VAR: Tiago Martins (AF Lisboa)   AVAR: Hugo Ribeiro')
		AWAY.forEach((name, index) => paper.endingAt(510, 120 + index * 14, surnameFirst(name)).endingAt(535, 120 + index * 14, SHIRTS[index]))
		AWAY_BENCH.forEach((name, index) => paper.endingAt(510, 320 + index * 14, surnameFirst(name)).endingAt(535, 320 + index * 14, SHIRTS[11 + index]))
		const sheet = readSheet([paper.page])
		expect(sheet.home).toEqual(home)
		expect(sheet.away).toEqual(away)
		expect(sheet.stadium).toBe('Estádio do Dragão')
		expect(sheet.competition).toBe('Quartos de final, Taça de Portugal Placard')
		expect(sheet.officials).toEqual({
			referee: 'João Pinheiro',
			assistant1: 'Bruno Jesus',
			assistant2: 'Luciano Maia',
			fourth: 'Cláudio Pereira',
			var: 'Tiago Martins',
			avar: 'Hugo Ribeiro',
		})
	})

	it('reads elevens and substitutes in four columns', () => {
		const paper = new Paper().at(60, 60, 'Benfica', 14).at(330, 60, 'Sporting', 14)
		;[60, 195, 330, 465].forEach((x, index) => paper.at(x, 80, index % 2 ? 'Suplentes' : 'Titulares'))
		const names = [HOME, HOME_BENCH, AWAY, AWAY_BENCH]
		names.forEach((some, index) => paper.players(72 + index * 135, 100, some, index % 2 ? SHIRTS.slice(11) : SHIRTS))
		const sheet = readSheet([paper.page])
		expect(sheet.home).toEqual(home)
		expect(sheet.away).toEqual(away)
	})

	it('reads a line-up in running text', () => {
		const lines = [
			'Liga Portugal Betclic, 14.ª jornada',
			'Estádio José Alvalade, em Lisboa',
			'Árbitro: Fábio Veríssimo (AF Leiria)',
			'Assistentes: Pedro Martins e Hugo Marques',
			'Sporting (3-4-3): Franco Israel; Ousmane Diomande, Gonçalo Inácio e Zeno Debast; Geny Catamo, Morten',
			'Hjulmand, Hidemasa Morita e Maximiliano Araújo; Francisco Trincão, Pedro Gonçalves e Viktor Gyökeres.',
			`Suplentes: ${AWAY_BENCH.join(', ')}.`,
			'Treinador: Rui Borges',
			`Benfica (4-3-3): ${HOME.join(', ')}.`,
			`Suplentes: ${HOME_BENCH.join(', ')}.`,
		]
		const paper = new Paper()
		lines.forEach((line, index) => paper.at(50, 60 + index * 15, line))
		const sheet = readSheet([paper.page])
		expect(sheet.home).toEqual(away)
		expect(sheet.away).toEqual(home)
		expect(sheet.stadium).toBe('Estádio José Alvalade')
		expect(sheet.competition).toBe('Liga Portugal Betclic, 14.ª jornada')
		expect(sheet.officials).toEqual({ referee: 'Fábio Veríssimo', assistant1: 'Pedro Martins', assistant2: 'Hugo Marques' })
	})

	it('reads names without numbers', () => {
		const paper = new Paper().at(60, 40, 'Benfica vs Sporting').at(60, 70, 'ONZE INICIAL').at(330, 70, 'ONZE INICIAL')
		HOME.forEach((name, index) => paper.at(60, 86 + index * 14, name).at(330, 86 + index * 14, AWAY[index]))
		paper.at(60, 260, 'SUPLENTES').at(330, 260, 'SUPLENTES')
		HOME_BENCH.forEach((name, index) => paper.at(60, 276 + index * 14, name).at(330, 276 + index * 14, AWAY_BENCH[index]))
		const sheet = readSheet([paper.page])
		expect(sheet.home).toEqual(home)
		expect(sheet.away).toEqual(away)
	})

	it('reads the line-ups of a live score page, printed: surname and initial, mirrored, with ratings', () => {
		const written = (name: string) => `${name.split(' ').slice(1).join(' ')} ${name[0]}.`
		const known = (names: string[], all: string[]) =>
			names
				.map((name) => name.split(' ').slice(1).join(' '))
				.map((name, index, some) => (all.filter((other) => other.endsWith(` ${name}`)).length > 1 ? `${names[index][0]}. ${some[index]}` : name))
		const paper = new Paper()
			.at(20, 10, 'Benfica vs Sporting CP 21/12/2026 Formações')
			.at(20, 24, 'Liga Portugal Betclic - Ronda 15')
			.at(60, 60, 'Benfica', 14)
			.at(480, 60, 'Sporting', 14)
			.at(250, 90, 'EQUIPAS INICIAIS')
		const side = (y: number, left: string[], right: string[], shirts: number[]) =>
			left.forEach((name, index) => {
				const at = y + index * 22
				paper.endingAt(72, at, shirts[index]).at(84, at, written(name)).at(230, at, '7.4')
				paper.endingAt(535, at, shirts[index]).endingAt(515, at, written(right[index])).at(320, at, '6.9')
			})
		side(110, HOME, AWAY, SHIRTS)
		paper.at(260, 360, 'SUPLENTES')
		side(380, HOME_BENCH, AWAY_BENCH, SHIRTS.slice(11))
		paper.at(260, 550, 'TREINADORES').at(84, 570, 'Lage B.').endingAt(515, 570, 'Borges R.')
		paper.at(60, 610, 'ÁRBITRO:').at(120, 610, 'Pinheiro J. (Por)').at(60, 630, 'ESTÁDIO:').at(120, 630, 'Estádio da Luz (Lisboa)')
		// What else such a page has: other matches and other competitions.
		const around = new Paper()
		const others = ['Bundesliga', 'LaLiga', 'Taça de Portugal', 'Sporting CP vs FC Porto', 'Newcastle vs Manchester City', 'Rio Ave vs SL Benfica']
		others.forEach((text, index) => around.at(20, 40 + index * 14, text))
		const sheet = readSheet([paper.page, around.page])
		expect(readSheet([around.page, paper.page]).home?.name).toBe('Benfica')
		expect(readSheet([around.page, paper.page]).away?.name).toBe('Sporting')
		expect(sheet.competition).toBe('Liga Portugal Betclic, 15.ª jornada')
		expect(sheet.home).toEqual({ name: 'Benfica', players: known(HOME, [...HOME, ...HOME_BENCH]), bench: known(HOME_BENCH, [...HOME, ...HOME_BENCH]) })
		expect(sheet.away).toEqual({ name: 'Sporting', players: known(AWAY, [...AWAY, ...AWAY_BENCH]), bench: known(AWAY_BENCH, [...AWAY, ...AWAY_BENCH]) })
		expect(sheet.stadium).toBe('Estádio da Luz')
		expect(sheet.officials).toEqual({ referee: 'J. Pinheiro' })
	})

	describe('a list cut by the end of a page', () => {
		const top = (paper: Paper) => paper.at(60, 60, 'Benfica', 14).at(330, 60, 'Sporting', 14)
		/** `cut` players in the first page, the others at the top of the next one. */
		const cutAt = (cut: number) => {
			const [first, second] = [top(new Paper()), new Paper()]
			first.players(72, 90, HOME.slice(0, cut)).players(342, 90, AWAY.slice(0, cut)).at(60, 800, 'https://example.org/jogo 1 de 2', 6)
			second.at(60, 12, '21/12/2026, 18:45', 6)
			second.players(72, 40, HOME.slice(cut), SHIRTS.slice(cut)).players(342, 40, AWAY.slice(cut), SHIRTS.slice(cut))
			second.at(60, 250, 'Suplentes').at(330, 250, 'Suplentes')
			second.players(72, 270, HOME_BENCH, SHIRTS.slice(11)).players(342, 270, AWAY_BENCH, SHIRTS.slice(11))
			return [first.page, second.page]
		}

		it.each([1, 2, 4, 8, 10])('goes on after %i players', (cut) => {
			const sheet = readSheet(cutAt(cut))
			expect(sheet.home).toEqual({ name: 'Benfica', players: HOME, bench: HOME_BENCH })
			expect(sheet.away).toEqual({ name: 'Sporting', players: AWAY, bench: AWAY_BENCH })
		})

		it('is another team when the numbers start again', () => {
			const [first, second] = [new Paper().at(60, 60, 'SL Benfica', 14), new Paper().at(60, 60, 'Sporting CP', 14)]
			const sheet = readSheet([first.players(72, 90, HOME).page, second.players(72, 90, AWAY).page])
			expect(sheet.home?.players).toEqual(HOME)
			expect(sheet.away?.players).toEqual(AWAY)
		})
	})

	describe('the sheet of the federation, with its headings in the picture behind', () => {
		const sheetWith = (write: (paper: Paper) => void) => {
			const paper = new Paper()
			// The coaches and the officials come first, and nothing says who is who.
			paper.at(73, 638, 'Rui Vitória', 7).at(494, 639, 'Jorge Costa', 7)
			write(paper)
			paper.players(60, 305, HOME).players(60, 480, HOME_BENCH, SHIRTS.slice(11))
			paper.players(330, 302, AWAY).players(330, 477, AWAY_BENCH, SHIRTS.slice(11))
			return paper.at(241, 237, '13.ª Jornada · SC Covilhã x CD Mafra', 7).at(236, 252, '20.12.2026 · Estádio José Santos Pinto', 7).page
		}
		const centred = (paper: Paper, x: number, y: number, text: string) => paper.at(x - width(text, 7) / 2, y, text, 7)

		it('tells the officials by where they stand, and the competition by the name of the file', () => {
			const page = sheetWith((paper) => {
				centred(paper, 184, 693, 'Artur Dias')
				centred(paper, 184, 729, 'Rui Licínio/ Paulo Soares')
				centred(paper, 184, 769, 'Hugo Miguel')
			})
			const sheet = readSheet([page], undefined, 'Liga_3_Placard_SCC_CDM_.pdf')
			expect(sheet.home).toEqual({ name: 'Sporting da Covilhã', players: HOME, bench: HOME_BENCH })
			expect(sheet.away).toEqual({ name: 'Mafra', players: AWAY, bench: AWAY_BENCH })
			expect(sheet.competition).toBe('Liga 3, 13.ª jornada')
			expect(sheet.stadium).toBe('Estádio José Santos Pinto')
			expect(sheet.officials).toEqual({ referee: 'Artur Dias', assistant1: 'Rui Licínio', assistant2: 'Paulo Soares', fourth: 'Hugo Miguel' })
			expect(readSheet([page]).competition).toBe('13.ª jornada')
		})

		it('has the VAR and the AVAR beside them', () => {
			const page = sheetWith((paper) => {
				centred(paper, 184, 693, 'Artur Dias')
				centred(paper, 409, 693, 'Tiago Martins')
				centred(paper, 184, 729, 'Rui Licínio / Paulo Soares')
				centred(paper, 409, 729, 'André Campos')
				centred(paper, 184, 769, 'Hugo Miguel')
				centred(paper, 409, 769, 'Ana Reis')
			})
			expect(readSheet([page]).officials).toEqual({
				referee: 'Artur Dias',
				assistant1: 'Rui Licínio',
				assistant2: 'Paulo Soares',
				fourth: 'Hugo Miguel',
				var: 'Tiago Martins',
				avar: 'André Campos',
			})
		})

		it('knows the bench by the space above it when the numbers go on', () => {
			const [paper, shirts] = [new Paper(), Array.from({ length: 18 }, (_, index) => index + 1)]
			for (const [x, eleven, bench] of [
				[60, HOME, HOME_BENCH],
				[330, AWAY, AWAY_BENCH],
			] as const)
				paper.players(x, 300, eleven, shirts).players(x, 300 + 12 * 14, bench, shirts.slice(11))
			const sheet = readSheet([paper.at(241, 237, '13.ª Jornada · SC Covilhã x CD Mafra', 7).page])
			expect(sheet.home).toMatchObject({ players: HOME, bench: HOME_BENCH })
			expect(sheet.away).toMatchObject({ players: AWAY, bench: AWAY_BENCH })
		})

		it('gives none when it does not know them, and not the coaches either', () => {
			expect(readSheet([sheetWith(() => {})]).officials).toEqual({})
		})
	})

	it('leaves the initial of a surname where it tells two players apart', () => {
		const names = ['F. Lemos', 'João S.', 'João P.', 'Celso R.', 'Kauê', 'Y. Maiga', 'Lénio', 'Niang', 'Braíma', 'G. Zakpa', 'Rodri']
		const sheet = readSheet([new Paper().at(60, 60, 'Mafra', 14).players(72, 90, names).page])
		expect(sheet.home?.players).toEqual(['Lemos', 'João S.', 'João P.', 'Celso', 'Kauê', 'Maiga', 'Lénio', 'Niang', 'Braíma', 'Zakpa', 'Rodri'])
	})

	it('takes the menu of a web page for no heading', () => {
		const paper = new Paper().at(260, 30, 'Benfica vs Sporting CP').at(260, 44, 'Liga Portugal Betclic - Ronda 15')
		paper.players(200, 80, HOME).players(400, 80, AWAY)
		const menu = [
			'Bundesliga',
			'LaLiga',
			'Premier League',
			'Liga Portugal 2',
			'Taça da Liga',
			'Alemanha',
			'Argentina',
			'Austrália',
			'Áustria',
			'Bélgica',
			'Brasil',
		]
		menu.forEach((text, index) => paper.at(10, 60 + index * 16, text))
		const sheet = readSheet([paper.page])
		expect(sheet.home).toEqual({ name: 'Benfica', players: HOME, bench: [] })
		expect(sheet.away).toEqual({ name: 'Sporting', players: AWAY, bench: [] })
		expect(sheet.competition).toBe('Liga Portugal Betclic, 15.ª jornada')
	})

	it('leaves out the drawing of the pitch', () => {
		const paper = new Paper().at(60, 60, 'Benfica', 14).at(330, 60, 'Sporting', 14).players(72, 80, HOME).players(342, 80, AWAY)
		HOME.forEach((name, index) =>
			paper.at(200 + (index % 4) * 30, 90 + index * 12, SHIRTS[index], 6).at(196 + (index % 4) * 30, 96 + index * 12, name.split(' ')[1], 6),
		)
		const sheet = readSheet([paper.page])
		expect(sheet.home?.players).toEqual(HOME)
		expect(sheet.away?.players).toEqual(AWAY)
	})

	it('knows the sheet of one team', () => {
		const sheet = readSheet([new Paper().at(60, 50, 'SL BENFICA', 16).at(60, 75, 'Onze inicial').players(72, 95, HOME).page])
		expect(sheet.lone).toBe(true)
		expect(sheet.home).toEqual({ ...home, bench: [] })
		expect(sheet.away).toBeNull()
	})

	it('takes this match from the referees of the whole round', () => {
		const paper = new Paper().at(60, 50, 'Nomeações - Liga Portugal Betclic - 16.ª jornada')
		const matches = [
			['Benfica - Sporting', 'João Pinheiro', 'Tiago Martins'],
			['FC Porto - Arouca', 'Luís Godinho', 'Rui Costa'],
		]
		matches.forEach(([title, referee, video], index) => {
			const y = 80 + index * 60
			paper
				.at(60, y, title)
				.at(80, y + 14, `Árbitro: ${referee}`)
				.at(80, y + 28, `VAR: ${video}`)
		})
		const sheet = readSheet([paper.page], { home: 'Porto', away: 'FC Arouca' })
		expect(sheet.officials).toEqual({ referee: 'Luís Godinho', var: 'Rui Costa' })
		expect(sheet.competition).toBe('Liga Portugal Betclic, 16.ª jornada')
		expect(readSheet([paper.page]).several).toBe(true)
	})

	it('makes nothing of a paper about something else', () => {
		const paper = new Paper()
		const lines = ['Fatura n.º 2025/114', 'Data: 12/11/2025', 'Descrição', 'Quantidade', 'Total: 1 250,00 €', 'Obrigado pela sua preferência.']
		lines.forEach((line, index) => paper.at(60, 60 + index * 16, line))
		const sheet = readSheet([paper.page])
		expect(sheet).toEqual({ home: null, away: null, lone: false, several: false, competition: null, stadium: null, officials: {} })
	})
})
