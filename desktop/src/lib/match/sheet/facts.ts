/** Added: what a match sheet says around the line-ups: who referees, where it is played and what for. */
import { plainName, teamProfile } from '../teams'
import type { MatchOfficials, OfficialRole } from '../types'
import { isPersonName, partsOf, type LabelKey, type Part } from './labels'
import { cleanText, fold, middle, overlap, type Cell, type Row } from './layout'
import { bareTeam, isKnownTeam, officialOf, sameTeam } from './names'

/** The parts of a sheet in the order of the paper, with what each label introduces. */
export class Facts {
	private readonly rows: Part[][]

	constructor(rows: Row[]) {
		this.rows = rows.map(partsOf)
	}

	/** What stands right after a label, or under it: tables are written both ways. */
	private *valuesOf(at: number, index: number): Generator<string> {
		const row = this.rows[at]
		const part = row[index]
		if (part.text) yield part.text
		const right = row[index + 1]
		const under = this.under(at, part)
		const beside = !part.text && right && right.label === null ? right : null
		// "Fourth official:   Pol van Boekel" on the same line, with "VAR Support:" above him.
		const elsewhere = beside && under && this.labelAbove(at, beside)
		const far = beside && under && beside.cell.x0 - part.cell.x1 > 8 * part.cell.size
		if (beside && !elsewhere && !far) {
			yield beside.text
			yield* this.below(at, beside)
			return
		}
		yield* this.below(at, part)
		if (beside && !under) yield beside.text
	}

	/** What stands under a cell, line after line, until something else begins. */
	private *below(at: number, part: Part): Generator<string> {
		let [row, from] = [at, part]
		for (let count = 0; count < 4; count += 1) {
			const next = this.under(row, from)
			if (!next) return
			yield next.part.text
			;[row, from] = [next.row, next.part]
		}
	}

	private under(at: number, part: Part): { part: Part; row: number } | null {
		for (let row = at + 1; row < this.rows.length; row += 1) {
			const parts = this.rows[row]
			if (parts.length === 0) continue
			if (parts[0].cell.page !== part.cell.page || parts[0].cell.y - part.cell.y > 2.6 * part.cell.size) return null
			const found = parts.find(({ cell }) => Math.abs(cell.x0 - part.cell.x0) < 1.5 * cell.size || overlap(cell, part.cell) > 0.4 * (cell.x1 - cell.x0))
			if (found) return found.label === null ? { part: found, row } : null
		}
		return null
	}

	private labelAbove(at: number, part: Part) {
		for (let row = at - 1; row >= 0; row -= 1) {
			const parts = this.rows[row]
			if (parts[0] && (parts[0].cell.page !== part.cell.page || part.cell.y - parts[0].cell.y > 2.6 * part.cell.size)) return false
			const found = parts.find(({ cell }) => Math.abs(cell.x0 - part.cell.x0) < 1.5 * cell.size)
			if (found) return found.label !== null
		}
		return false
	}

	/** The first thing said of a label that is what is looked for. */
	first<T>(key: LabelKey, read: (value: string, label: string) => T | null): T | null {
		for (const { label, values } of this.all(key)) {
			for (const value of values) {
				const found = read(value, label)
				if (found !== null) return found
			}
		}
		return null
	}

	private *all(key: LabelKey) {
		for (const [at, row] of this.rows.entries()) {
			for (const [index, part] of row.entries()) if (part.label === key) yield { label: fold(part.cell.text), values: this.valuesOf(at, index) }
		}
	}

	officials(): MatchOfficials {
		const officials: MatchOfficials = {}
		const person = (value: string) => {
			const name = officialOf(value)
			return isPersonName(name) && !isKnownTeam(name) ? name : null
		}
		for (const role of ['referee', 'assistant1', 'assistant2', 'fourth', 'var', 'avar'] as OfficialRole[]) {
			const name = this.first(role, person)
			if (name) officials[role] = name
		}
		if (Object.keys(officials).length === 0 && !this.rows.flat().some(({ label }) => label !== null && OFFICIALS.has(label))) return this.unlabelled(person)
		if (officials.assistant1 && officials.assistant2) return officials
		const names: string[] = []
		for (const { values } of this.all('assistants')) {
			for (const value of values) {
				// "Bruno Jesus e Luciano Maia (AF Lisboa)".
				const some = value
					.replace(/\([^)]*\)/g, ' ')
					.split(/\s*[;,/&]\s*|\s+(?:e|and|y)\s+/)
					.map(person)
					.filter((name) => name !== null)
				if (some.length === 0) break
				names.push(...some.filter((name) => !names.includes(name)))
				if (names.length >= 2) break
			}
			if (names.length >= 2) break
		}
		if (names[0]) officials.assistant1 ??= names[0]
		const second = names.find((name) => name !== officials.assistant1)
		if (second) officials.assistant2 ??= second
		return officials
	}

	/**
	 * The sheets of the federation have their headings in the picture behind: below the players there are
	 * just names, the referee, the two assistants and the fourth official one above another, and beside
	 * them the VAR and the AVAR. The two assistants, in one line, tell which is which.
	 */
	private unlabelled(person: (value: string) => string | null): MatchOfficials {
		const cells = this.rows.flat().filter(({ label }) => label === null)
		const last = cells.filter(({ text }) => /^\d{1,2}$/.test(text)).pop()?.cell
		if (!last) return {}
		const below = cells.filter(({ cell }) => cell.page === last.page && cell.y > last.y + 0.5 * last.size)
		for (const { cell: pair, text } of below) {
			const both = text.split(/\s*[/;&]\s*|\s+e\s+/).map((name) => (name.includes(' ') ? person(name) : null))
			if (both.length !== 2 || !both[0] || !both[1]) continue
			const near = below.flatMap(({ cell, text: value }) => {
				const name = person(value)
				return name && cell !== pair && Math.abs(cell.y - pair.y) < 10 * pair.size ? [{ cell, name }] : []
			})
			const column = near.filter(({ cell }) => Math.abs(middle(cell) - middle(pair)) < 1.5 * pair.size)
			const referee = column.filter(({ cell }) => cell.y < pair.y).pop()
			if (!referee) continue
			const beside = (y: number) => near.find(({ cell }) => cell.x0 > pair.x1 && Math.abs(cell.y - y) < pair.size)?.name
			const found: MatchOfficials = { referee: referee.name, assistant1: both[0], assistant2: both[1] }
			const rest = { fourth: column.find(({ cell }) => cell.y > pair.y)?.name, var: beside(referee.cell.y), avar: beside(pair.y) }
			for (const role of ['fourth', 'var', 'avar'] as const) if (rest[role]) found[role] = rest[role]
			return found
		}
		return {}
	}

	stadium(home: string | null): string | null {
		const own = home ? teamProfile(home).stadium : null
		const said = this.first('stadium', (value, label) => {
			const name = placeName(value)
			if (name.length < 3 || /^\d/.test(name)) return null
			// "Estádio: João Cardoso" and "Estádio: da Luz" are said with the word.
			return /^estadio/.test(label) && !STADIUM.test(fold(name)) && !OTHER_GROUND.test(fold(name)) ? `Estádio ${name}` : name
		})
		if (said) return own && sameGround(own, said, home) ? own : said
		// By itself in the heading: "Munich Football Arena", "San Mamés Stadium - Bilbao".
		for (const row of this.rows) {
			for (const { label, text } of row) {
				if (label !== null || text.length > 90 || /[.!?]$/.test(text)) continue
				// "14 JUL 2026 15:00 Dallas Stadium".
				for (const some of text.split(/\b(?:20\d\d|\d{1,2}(?::|h)\d{2})\b/)) {
					const name = placeName(some.replace(/^[\s:.,;|–-]+/, ''))
					if (STADIUM.test(fold(name)) || (own && plainName(name) === plainName(own))) return own && sameGround(own, name, home) ? own : name
				}
			}
		}
		if (!home) return null
		// Under the date, in the title.
		const dated = this.rows.findIndex((row) => row.some(({ text }) => DATE.test(fold(text))))
		const next = dated >= 0 && dated < 8 ? this.rows[dated + 1] : null
		const title = next?.length === 1 && next[0].label === null ? placeName(next[0].text) : null
		return title && isPersonName(title) && !isKnownTeam(title) ? title : null
	}

	competition(file = ''): string | null {
		const said = this.first('competition', (value) => (/\p{L}{3}/u.test(value) ? value : null))
		let name = said ? inPortuguese(said, said) : null
		// "Liga Portugal Betclic - Ronda 15".
		let beside: string | null = null
		if (!name) {
			const named = this.rows.flat().flatMap(({ text }) => {
				const match = text.length < 90 ? COMPETITION.exec(fold(text)) : null
				const found = match && inPortuguese(text, text.slice(match.index).split(/\s+[-–|•·]\s+|\s*[,;(]/)[0])
				return found ? [{ name: found, stage: stageOf(text, false) }] : []
			})
			// The menu of a web page lists them all: only the one with its round is this match's.
			const menu = new Set(named.map((one) => one.name)).size > 3
			const mine = menu ? named.find((one) => one.stage) : named[0]
			name = mine?.name ?? null
			beside = mine?.stage ?? null
		}
		const stage = beside ?? this.stage()
		// Only a picture says it, but the file has its name: "Liga_3_Placard_SCC_CDM.pdf".
		const plain = fold(file.replace(/[^\p{L}\p{N}]+/gu, ' '))
		const filed = name ? null : COMPETITION.exec(plain)?.[0]
		if (filed) name = inPortuguese(filed, filed.toLocaleUpperCase('pt-PT'))
		if (!name) return stage
		if (!stage || fold(name).includes(fold(stage)) || /jornada|final/.test(fold(name))) return name
		return /jornada/.test(stage) ? `${name}, ${stage}` : `${stage}, ${name}`
	}

	/** "14.ª jornada", "Quartos de final". */
	private stage(): string | null {
		const said = this.first('round', (value) => stageOf(value, true))
		if (said) return said
		for (const { text } of this.rows.slice(0, 25).flat()) {
			const stage = text.length < 70 ? stageOf(text, false) : null
			if (stage) return stage
		}
		return null
	}

	/** Names given to the home and the away team by their labels. */
	teams(): { home: string | null; away: string | null } {
		const team = (value: string) => {
			const name = bareTeam(value)
			return /\p{L}{2}/u.test(name) && name.length < 60 ? name : null
		}
		return { home: this.first('home', team), away: this.first('away', team) }
	}

	/**
	 * "SL Benfica 2 - 1 Sporting CP", "Benfica x Porto": the title of the sheet. A page saved from the
	 * web lists other matches too: `teams` are the ones named above the players, and it is about them.
	 */
	title(teams: (string | null)[] = []): { home: string; away: string } | null {
		const given = teams.filter((team) => team !== null)
		let guess: { home: string; away: string } | null = null
		for (const row of this.rows) {
			if (row.some(({ label }) => label !== null && label !== 'other')) continue
			// "13.ª Jornada · SC Covilhã x CD Mafra".
			const cells = row.filter(({ text }) => VERSUS.test(text) || !(COMPETITION.test(fold(text)) || DATE.test(fold(text)) || stageOf(text, false)))
			// "Rio Ave vs SL Benfica 21/12/2026 | Futebol".
			const text = cleanText(cells.map(({ text: some }) => some).join(' ')).replace(/\s+\(?\d{1,2}[/.]\d{1,2}[/.](?:20)?\d{2}\b.*$/, '')
			const match = VERSUS.exec(text)
			if (!match) continue
			const [home, away] = [bareTeam(match[1]), bareTeam(match[3])]
			if (!given.every((team) => sameTeam(team, home) || sameTeam(team, away))) continue
			if (isKnownTeam(home) && isKnownTeam(away)) return { home, away }
			if (match[2] && !guess && isPersonName(home) && isPersonName(away)) guess = { home, away }
		}
		return guess
	}

	/** The heading above a column of players: the nearest line that is not a label or a figure. */
	teamAbove(top: { page: number; y: number; x0: number; x1: number; size: number }): string | null {
		const column = { x0: top.x0 - top.size, x1: Math.max(top.x1, top.x0 + 10 * top.size) }
		const above = this.rows
			.flat()
			.filter(
				({ label, cell, text }) =>
					label === null &&
					!STADIUM.test(fold(text)) &&
					cell.page === top.page &&
					cell.y < top.y - 0.3 * top.size &&
					overlap(cell, column) > 0 &&
					/\p{L}{2}/u.test(text),
			)
			.reverse()
			.slice(0, 8)
		const known = above.find(({ text }) => isKnownTeam(text))
		if (known) return bareTeam(known.text)
		// Names one above another are people: who came on, say. So is "Garcia S.".
		const aligned = (a: Cell, b: Cell) => Math.min(Math.abs(a.x0 - b.x0), Math.abs(a.x1 - b.x1)) < 1 && Math.abs(a.size - b.size) < 0.5
		const person = (cell: Cell) => / \p{Lu}\.$/u.test(cell.text) || above.filter((other) => aligned(other.cell, cell)).length > 2
		const large = above.find(
			({ cell, text }) =>
				cell.size >= top.size && !person(cell) && isPersonName(bareTeam(text)) && Math.abs(middle(cell) - middle(column)) < 12 * top.size,
		)
		return large ? bareTeam(large.text) : null
	}
}

const OFFICIALS = new Set<LabelKey>(['referee', 'assistant1', 'assistant2', 'assistants', 'fourth', 'var', 'avar'])

/** "Benfica x Porto", "Benfica 2 - 1 Porto", "Benfica - Porto". */
const VERSUS = /^(.{2,50}?)\s+(?:(vs?\.?|x|×)|[-–]|\(?\d{1,2}\)?\s*[-–x:]\s*\(?\d{1,2}\)?)\s+(.{2,50})$/iu

const DATE =
	/\b(?:\d{1,2}[/.-]\d{1,2}[/.-](?:20)?\d{2}|\d{1,2} (?:de )?(?:jan|fev|feb|mar|abr|apr|mai|may|jun|jul|ago|aug|set|sep|out|oct|nov|dez|dec)[a-z]*\.?(?: de)? 20\d{2})\b/

const STADIUM =
	/\b(?:estadio|estadi|stadium|stadion|stade|stadio|arena|parque de jogos|complexo desportivo|campo (?:d[aeo]s? |municipal)|cidade do futebol|centro de estagios)\b/

/** Without the town after it: "San Mamés Stadium - Bilbao". */
const placeName = (text: string) =>
	text
		.split(/\s+[-–|•·]\s+|\s*[,;(]\s*/)[0]
		.replace(/[\s.:]+$/g, '')
		.trim()

const OTHER_GROUND = /^(?:parque|campo|complexo|cidade|centro)\b|\b(?:park|road|bridge|lane|ground|camp nou|old trafford|anfield|san siro)\b/

/** "Estádio Do Dragão" is the ground as the team's own page has it; so is "Estádio do Sport Lisboa e Benfica" the Luz. */
function sameGround(known: string, said: string, home: string | null) {
	const ground = (name: string) => plainName(name).replace(/^(?:estadio|stadium) (?:(?:municipal )?d[aeo]s? )?/, '')
	const named = ground(said)
	return (
		named.length > 2 &&
		(named === ground(known) || (home !== null && isKnownTeam(named) && plainName(teamProfile(named).name) === plainName(teamProfile(home).name)))
	)
}

const COMPETITION =
	/\b(?:liga (?:portugal|betclic|dos campeoes|europa|conferencia|das nacoes|revelacao|3\b|bpi|meu super)|(?:primeira|segunda|i|ii|1[.ª ]*|2[.ª ]*) liga\b|ta[c]a (?:de portugal|da liga|de inglaterra|do rei)|allianz cup|supertaca|campeonato (?:de portugal|nacional|da europa|do mundo)|champions league|europa league|(?:europa )?conference league|super cup|nations league|youth league|world cup|club world cup|premier league|fa cup|carabao cup|la ?liga|copa del rey|serie a|coppa italia|(?:2[. ]*)?bundesliga|dfb[- ]pokal|ligue [12]|coupe de france|eredivisie|euro 20\d\d|european qualifiers|mundial(?: de clubes| 20\d\d))\b/

/** What a Portuguese newsroom calls them. */
const PORTUGUESE: [RegExp, string][] = [
	[/youth league/, 'Youth League'],
	[/women.*champions league|liga dos campeoes feminina/, 'Liga dos Campeões feminina'],
	[/champions league|liga dos campeoes/, 'Liga dos Campeões'],
	[/conference league|liga conferencia/, 'Liga Conferência'],
	[/europa league|liga europa/, 'Liga Europa'],
	[/uefa super cup/, 'Supertaça Europeia'],
	[/nations league|liga das nacoes/, 'Liga das Nações'],
	[/club world cup|mundial de clubes/, 'Mundial de Clubes'],
	[/world cup(?: (20\d\d))?/, 'Mundial $1'],
	[/uefa euro (20\d\d)/, 'Euro $1'],
	[/european championship/, 'Campeonato da Europa'],
]

/** `text` is the line it stands in, `written` only its name. */
function inPortuguese(text: string, written: string) {
	const plain = fold(text)
	for (const [pattern, name] of PORTUGUESE) {
		const match = pattern.exec(plain)
		if (match) return name.replace('$1', match[1] ?? '').trim()
	}
	const name = written
		.replace(/\s*\b(?:20)?\d{2}[/-](?:20)?\d{2}\b\s*/g, ' ')
		.replace(/\s+/g, ' ')
		.replace(/^[\s:.-]+|[\s:.,-]+$/g, '')
	if (name.length < 3) return null
	return /\p{Ll}/u.test(name)
		? name
		: name.toLocaleLowerCase('pt-PT').replace(/(?<!\p{L})(?!d[aeo]s?\s)\p{L}/gu, (letter) => letter.toLocaleUpperCase('pt-PT'))
}

const STAGES: [RegExp, string][] = [
	[/\b(?:quarter[- ]?finals?|quartos(?:[- ]de)?[- ]final)\b/, 'Quartos de final'],
	[/\b(?:round of 16|oitavos(?:[- ]de)?[- ]final)\b/, 'Oitavos de final'],
	[/\b(?:round of 32|(?:16|dezasseis)[- ]?avos(?:[- ]de)?[- ]final)\b/, 'Dezasseis avos de final'],
	[/\b(?:semi[- ]?finals?|meias?[- ]fina(?:l|is))\b/, 'Meias-finais'],
	[/\bfinal\b(?!\s*(?:four|do jogo|da partida|result))/, 'Final'],
]

/** "Final", "15.ª jornada": of which competition, the sheet only shows in a picture. */
export const isStageOnly = (competition: string) => /^\d{1,2}\.ª jornada$/.test(competition.trim()) || STAGES.some(([, stage]) => stage === competition.trim())

function stageOf(text: string, labelled: boolean): string | null {
	const plain = fold(text)
	const round =
		/(\d{1,2}) ?[.ªaº°]{0,2} jornada|(?:jornada|matchday|match day|ronda|round)(?: n[.º°o]*)? ?(\d{1,2})\b/.exec(plain) ??
		(labelled ? /^()(\d{1,2})[ .ªaº°]*$/.exec(plain) : null)
	if (round) return `${Number(round[1] || round[2])}.ª jornada`
	for (const [pattern, stage] of STAGES) {
		// "Resultado final" and a line of running text are no final.
		if (
			pattern.test(plain) &&
			(labelled || stage !== 'Final' || /^(?:final|a final|grande final|the final)\b/.test(plain) || /\bfinal (?:d[aeo]|-|–)/.test(plain))
		)
			return stage
	}
	return null
}
