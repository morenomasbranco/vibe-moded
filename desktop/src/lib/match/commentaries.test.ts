/** Added: whole commentaries, from the first line to the last: the goals, the cards and the penalties, and nothing else. */
import { describe, expect, it } from 'vitest'
import { analyseMatch, emptyCorrections } from './analyse'
import { writeChronicle } from './chronicle/write'
import { champions } from './fixtures/champions'
import { guimaraes } from './fixtures/guimaraes'
import { liga } from './fixtures/liga'
import { misheard } from './fixtures/misheard'
import { type Commentary, inShort } from './fixtures/narration'
import { radio } from './fixtures/radio'
import { selecao } from './fixtures/selecao'
import { semNomes } from './fixtures/semnomes'
import { shouted } from './fixtures/shouted'
import { taca } from './fixtures/taca'
import { television } from './fixtures/television'

const TOLD = new Set(['goal', 'disallowedGoal', 'penaltyAwarded', 'penaltyMissed', 'yellowCard', 'redCard'])

const analysed = ({ lines, setup }: Commentary) => analyseMatch(lines, setup, emptyCorrections())

const matches: Record<string, [Commentary, string[]]> = {
	liga: [
		liga,
		[
			"10' yellowCard away Victor Froholdt",
			"24' goal home Luis Suárez (Maxi Araújo) header 1-0",
			"43' penaltyAwarded away Samu Aghehowa",
			"43' yellowCard home Gonçalo Inácio",
			"45' penaltyMissed away Samu Aghehowa (Rui Silva) penalty saved",
			"51' goal away Jan Bednarek (Gabri Veiga) corner 1-1",
			"59' yellowCard home Ousmane Diomande",
			"68' disallowedGoal away Samu Aghehowa",
			"80' redCard home Ousmane Diomande second yellow",
			"90+1' goal home Gonçalo Inácio header 2-1",
		],
	],
	champions: [
		champions,
		[
			"22' yellowCard away Vinícius Júnior",
			"28' goal home Lukebakio (Ríos) longRange 1-0",
			"41' yellowCard home Dahl",
			"53' goal away Mbappé (Brahim Díaz) 1-1",
			"73' penaltyAwarded home",
			"75' goal home Pavlidis penalty 2-1",
			"111' yellowCard away Tchouaméni",
			"120' goal away Mbappé penalty 2-1",
			"120' goal home Otamendi penalty 2-1",
			"120' goal away Bellingham penalty 2-1",
			"120' goal home Pavlidis penalty 2-1",
			"120' penaltyMissed away Vinícius Júnior (Trubin) penalty saved",
			"120' goal home Aursnes penalty 2-1",
			"120' penaltyMissed away Rodrygo penalty post",
			"120' goal home Prestianni penalty 2-1",
		],
	],
	semNomes: [
		semNomes,
		[
			"8' yellowCard away Tiago Silva",
			"16' goal away Nelson Oliveira counter 0-1",
			"37' goal home Zalazar freeKick 1-1",
			"54' yellowCard home Paulo Oliveira",
			"58' redCard home Paulo Oliveira second yellow",
			"74' disallowedGoal away",
			"80' goal away João Ferreira own goal 1-2",
		],
	],
	guimaraes: [
		guimaraes,
		[
			"24' goal home Gustavo Silva (Telmo Arcanjo) tapIn 1-0",
			"34' yellowCard away Lucas Soares",
			"48' penaltyAwarded away",
			"48' yellowCard home Toni Borevković",
			"49' goal away Gabriel Silva penalty 1-1",
			"73' disallowedGoal home Nélson Oliveira",
			"80' goal away Wendel Silva (Brenner Lucas) header 1-2",
			"84' redCard home Tiago Silva",
		],
	],
	selecao: [
		selecao,
		[
			"10' goal home Bernardo Silva (Vitinha) 1-0",
			"22' goal away Alexander Isak 1-1",
			"33' goal home Cristiano Ronaldo (Nuno Mendes) header 2-1",
			"37' yellowCard Yasin Ayari",
			"50' penaltyAwarded home Ronaldo",
			"51' yellowCard away Lindelof",
			"52' penaltyMissed home Ronaldo (Johansson) penalty saved",
			"56' goal away Gyökeres counter 2-2",
			"73' goal home Gonçalo Ramos (Bruno Fernandes) 3-2",
			"87' goal home Francisco Conceição solo 4-2",
		],
	],
	taca: [
		taca,
		[
			"14' goal away Zalazar 0-1",
			"19' yellowCard away Grillitsch",
			"23' goal home Samu 1-1",
			"45+2' goal home Froholdt longRange 2-1",
			"47' yellowCard away Lagerbielke",
			"53' penaltyAwarded home",
			"53' redCard away Lagerbielke second yellow",
			"54' goal home Samu penalty 3-1",
			"69' goal away Fran Navarro 3-2",
		],
	],
	radio: [
		radio,
		[
			"16' yellowCard away Mathias De Amorim",
			"19' goal away Óscar Aranda (Sorriso) tapIn 0-1",
			"54' goal home Borevković 1-1",
			"67' disallowedGoal away Sorriso",
			"74' penaltyAwarded home Nélson Oliveira",
			"76' penaltyMissed home Nélson Oliveira penalty over",
			"90+4' redCard away Mathias De Amorim",
		],
	],
}

describe('whole commentaries', () => {
	it.each(Object.keys(matches))('%s', (name) => {
		const [commentary, expected] = matches[name]
		expect(
			analysed(commentary)
				.events.filter((event) => TOLD.has(event.kind))
				.map(inShort),
		).toEqual(expected)
	})

	it('asks for confirmation when half of the words were lost', () => {
		const goals = analysed(misheard).events.filter((event) => /[gG]oal/.test(event.kind))
		expect(goals.map(inShort)).toEqual(["23' goal home 1-0 ?", "68' goal away penalty 1-1 ?"])
	})

	it('follows the goals of a radio that shouts them', () => {
		const { events, score } = analysed(shouted)
		const goals = events.filter((event) => /[gG]oal/.test(event.kind))
		expect(goals.map((event) => event.side)).toEqual(['home', 'away', 'home', 'away', 'home'])
		expect(goals.map((event) => event.player ?? null)).toEqual([null, 'Pau Víctor', null, 'Ricardo Horta', null])
		// Who scored was not heard: the user is asked.
		expect(goals.map((event) => event.uncertain === true)).toEqual([true, false, true, false, true])
		expect(score).toEqual({ home: 3, away: 2 })
	})

	it('follows more than the goals of a television commentary with the names misheard', () => {
		const { events, score } = analysed(television)
		expect(score).toEqual({ home: 2, away: 0 })
		expect(events.map(inShort)).toEqual([
			"1' kickoff",
			"1' shot away (Tzolakis) saved",
			"7' shot away Matheus Cunha",
			"12' shot home Oli McBurnie (Senne Lammens) saved",
			"17' goal home Semi Ajayi 1-0",
			"30' chance away Dorgu",
			"38' goal home Nobel Mendy 2-0",
			"45+2' halftime",
			"46' secondHalf",
			"51' shot away Bruno Fernandes (Tzolakis) saved",
			"57' shot home Belloumi wide",
			"64' injury home Nobel Mendy",
			"71' shot home Oli McBurnie wide",
			"75' shot away (Tzolakis) saved",
			"80' shot away Mainoo blocked",
			"90+5' fulltime",
		])
	})

	it('hears the same match line by line as all at once', () => {
		const { lines, setup } = radio
		for (let heard = 1; heard < lines.length; heard += 1) analyseMatch(lines.slice(0, heard), setup, emptyCorrections())
		expect(analysed(radio).score).toEqual({ home: 1, away: 1 })
	})

	it('does not take a check for a penalty for a check of the goal before it', () => {
		const analysis = analysed(radio)
		expect(analysis.events.find((event) => event.kind === 'var')).toMatchObject({ decision: 'confirmed', about: 'penalty' })
		for (let seed = 1; seed <= 20; seed += 1) {
			const chronicle = JSON.stringify(writeChronicle(analysis, radio.setup, { seed, rerolls: {} }))
			expect(chronicle).not.toMatch(/VAR[^"]*golo|golo[^".]*VAR/)
		}
	})
})
