/**
 * Added: the line-ups in a match sheet. Players are found by their shirt numbers, which stand in a
 * column beside the names whatever the sheet looks like; the columns, the headings above them and the
 * numbers that start again then tell the two teams, and the eleven from the bench.
 */
import { nameKey } from '../squad'
import { labelOf, type LabelKey } from './labels'
import { fold, middle, overlap, type Cell, type Row } from './layout'
import { isKnownTeam, playerOf, teamOf } from './names'
import { joinPages } from './pages'
import { shirtOf, splitNumbers } from './shirts'

export interface SheetSquad {
	players: string[]
	bench: string[]
	/** What the sheet calls it, when that stands above its players. */
	team: string | null
	/** Where its players start, for the heading above them; null when read from running text. */
	top: { page: number; y: number; x0: number; x1: number; size: number } | null
}

interface Entry {
	number: number
	name: string
	cell: Cell
	row: number
}

interface Column {
	page: number
	entries: Entry[]
	x0: number
	x1: number
}

interface Block {
	column: Column
	entries: Entry[]
	role: 'starters' | 'bench' | null
	/** The team named right above it. */
	team: string | null
}

/** The heading of the column with the name on the shirt, beside another with the whole name. */
const KNOWN_AS =
	/^(?:nome (?:desportivo|(?:na |da )?camisola|de guerra|abreviado|curto)|camisola nome|alcunha|conhecid[oa] (?:por|como)|shirt name|known as|short name|apelido desportivo)$/
const LAST_NAME = /^(?:apelidos?|ultimo nome|surname|last name|family name)$/

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0

/** Numbers one above another: the shirts, but maybe also ages or minutes played. */
function numberColumns(rows: Cell[][], page: number) {
	const numbers = rows.flatMap((cells, row) => cells.flatMap((cell, at) => (cell.page === page && shirtOf(cell) !== null ? [{ cell, row, at }] : [])))
	const columns: (typeof numbers)[] = []
	for (const number of [...numbers].sort((a, b) => middle(a.cell) - middle(b.cell))) {
		const column = columns[columns.length - 1]
		if (column && middle(number.cell) - median(column.map(({ cell }) => middle(cell))) <= 0.7 * number.cell.size) column.push(number)
		else columns.push([number])
	}
	return columns
		.map((column) => {
			// The little shirts of a drawing of the pitch are no list.
			const size = median(column.map(({ cell }) => cell.size))
			return column.filter(({ cell }) => Math.abs(cell.size - size) < 0.15 * size).sort((a, b) => a.row - b.row)
		})
		.filter((column) => column.length >= 3)
}

type NumberColumn = ReturnType<typeof numberColumns>[number]

/** The names beside each number of a column, on one side of it; the nearest first. */
function beside(rows: Cell[][], column: NumberColumn, step: 1 | -1) {
	return column.map(({ row, at }) => {
		const names: Cell[] = []
		for (let next = at + step; rows[row][next] && shirtOf(rows[row][next]) === null; next += step) {
			if (playerOf(rows[row][next].text)) names.push(rows[row][next])
			else if (names.length === 0 && /\p{L}{4}/u.test(rows[row][next].text)) break
		}
		return names
	})
}

/** Which of several columns with words in them has the name to write down. */
function chooseNames(rows: Cell[][], names: Cell[][], first: number): (string | null)[] {
	const width = Math.max(...names.map((cells) => cells.length))
	const columns = Array.from({ length: width }, (_, index) => names.map((cells) => cells[index] ?? null))
	const filled = columns.filter((cells) => cells.filter(Boolean).length >= names.length * 0.6)
	const alone = names.map((cells) => (cells[0] ? playerOf(cells[0].text) : null))
	if (filled.length < 2) return alone

	const headings = rows.slice(Math.max(0, first - 3), first).flat()
	const headed = (pattern: RegExp) =>
		filled.find((cells) => headings.some((heading) => pattern.test(fold(heading.text)) && cells.some((cell) => cell && overlap(cell, heading) > 0)))
	const known = headed(KNOWN_AS)
	if (known) return known.map((cell, index) => (cell && playerOf(cell.text)) ?? alone[index])

	// A country, a club or a position is the same for many of them.
	const own = filled.filter((cells) => new Set(cells.map((cell) => cell && fold(cell.text))).size > cells.length * 0.75)
	if (own.length < 2) return own[0] ? own[0].map((cell, index) => (cell && playerOf(cell.text)) ?? alone[index]) : alone
	const words = own.map((cells) => cells.reduce((sum, cell) => sum + (cell?.text.split(' ').length ?? 0), 0) / cells.length)
	if (words[0] < 1.6 && words[1] < 1.6) {
		// First names in one column, surnames in the other.
		const surnames =
			headed(LAST_NAME) ?? own.slice(0, 2).find((cells) => cells.every((cell) => !cell || cell.text === cell.text.toLocaleUpperCase('pt-PT')))
		const [a, b] = surnames === own[0] ? [own[1], own[0]] : [own[0], own[1]]
		return a.map((cell, index) => {
			const parts = [cell, b[index]].map((part) => part && playerOf(part.text)).filter(Boolean)
			return parts.length > 0 ? parts.join(' ') : alone[index]
		})
	}
	const shortest = own[words.indexOf(Math.min(...words))]
	// "10 Kökçü   Gyökeres": the name on the shirt is part of the whole one, or it is somebody else.
	const partly = names.filter((_, index) => {
		const [whole, short] = [own[0][index], (shortest === own[0] ? own[1] : shortest)[index]].map(
			(cell) => new Set(fold(cell?.text ?? '').match(/\p{L}{3,}/gu)),
		)
		return [...short].some((word) => whole.has(word))
	})
	if (partly.length < names.length / 3) return alone
	return shortest.map((cell, index) => (cell && playerOf(cell.text)) ?? alone[index])
}

/** The columns of players in a page: shirt numbers with a name beside them. */
function playerColumns(rows: Cell[][], page: number): Column[] {
	const candidates = numberColumns(rows, page).map((column) => {
		const sides = { right: beside(rows, column, 1), left: beside(rows, column, -1) }
		const enough = (names: Cell[][]) => names.filter((cells) => cells.length > 0).length >= Math.max(3, column.length * 0.5)
		return { column, right: enough(sides.right) ? sides.right : null, left: enough(sides.left) ? sides.left : null }
	})
	const taken = new Set<Cell>()
	const columns: Column[] = []
	const claim = (column: NumberColumn, names: Cell[][]) => {
		if (names.filter((cells) => cells[0] && taken.has(cells[0])).length > names.length / 2) return
		names.forEach((cells) => cells.forEach((cell) => taken.add(cell)))
		const chosen = chooseNames(rows, names, column[0].row)
		const entries = column.flatMap(({ cell, row }, index) => {
			const name = chosen[index]
			return name ? [{ number: shirtOf(cell)!, name, cell, row }] : []
		})
		const cells = [...column.map(({ cell }) => cell), ...names.flatMap((some) => some.slice(0, 1))]
		columns.push({ page, entries, x0: Math.min(...cells.map(({ x0 }) => x0)), x1: Math.max(...cells.map(({ x1 }) => x1)) })
	}
	// "Kökçü 10   Gyökeres 17": the name after the 10 is that of the 17, which has no other.
	const goesLeft = candidates.map(({ right, left }, at) => {
		if (!right || !left) return right === null
		const after = new Set(right.flatMap((cells) => cells.slice(0, 1)))
		return candidates.slice(at + 1).some((other) => !other.right && other.left?.some((cells) => cells[0] && after.has(cells[0])))
	})
	const across = (a: Cell, b: Cell) => Math.max(b.x0 - a.x1, a.x0 - b.x1)
	/** "10 Kökçü   Gyökeres 17": what stands between two numbers is of the nearer one. */
	const nearest = (at: number, names: Cell[][]) =>
		names.map((cells, index) => {
			const { row, cell } = candidates[at].column[index]
			const others = candidates.flatMap((other, next) => (goesLeft[next] === goesLeft[at] ? [] : other.column.filter((number) => number.row === row)))
			return cells.filter((name) => others.every((other) => across(cell, name) <= across(other.cell, name)))
		})
	candidates.forEach(({ column, right }, at) => !goesLeft[at] && right && claim(column, nearest(at, right)))
	candidates.forEach(({ column, left }, at) => goesLeft[at] && left && claim(column, nearest(at, left)))
	return columns.sort((a, b) => a.x0 - b.x0)
}

interface Heading {
	key: LabelKey | 'club'
	cell: Cell
	row: number
	/** The only one of its kind in the line: it is for everything below it. */
	alone: boolean
}

function headingsOf(rows: Row[], withPlayers: Set<number>): Heading[] {
	return rows.flatMap((row, index) => {
		const found = row.cells.flatMap((cell): Heading[] => {
			const label = labelOf(cell.text)
			if (!label && !withPlayers.has(index) && isKnownTeam(cell.text)) return [{ key: 'club', cell, row: index, alone: false }]
			// "Benfica - Suplentes", "Suplentes do Benfica".
			const inside = label ? null : /(?:^|[-–:(] ?)(titulares|onze inicial|suplentes|substitutes|starting xi)\b/.exec(fold(cell.text))
			const key = label?.key ?? (inside ? (/^s[u]/.test(inside[1]) ? 'bench' : 'starters') : null)
			return key ? [{ key, cell, row: index, alone: false }] : []
		})
		return found.map((heading) => ({ ...heading, alone: found.filter(({ key }) => key === heading.key).length === 1 }))
	})
}

const PARTS = new Set<Heading['key']>(['club', 'starters', 'bench', 'events', 'other', 'home', 'away', 'team', 'referee', 'assistants', 'var'])

/** A column cut wherever another part of the sheet begins. */
function blocksOf(column: Column, columns: Column[], headings: Heading[]): Block[] {
	const near = ({ cell, alone }: Heading) => {
		const own = overlap(cell, column)
		if (own > 0) return true
		const others = Math.max(...columns.map((other) => (other === column ? -Infinity : overlap(cell, other))))
		return own > others ? alone || own > -2 * cell.size : alone && others <= 0
	}
	const mine = headings.filter((heading) => heading.cell.page === column.page && PARTS.has(heading.key) && near(heading))
	const pitch = median(column.entries.slice(1).map((entry, index) => entry.cell.y - column.entries[index].cell.y))
	const blocks: Block[] = []
	let last: Entry | null = null
	let again = false
	for (const entry of column.entries) {
		const above = mine.filter(({ row }) => row <= entry.row && row > (last?.row ?? -1))
		const cut = !last || above.length > 0 || entry.cell.y - last.cell.y > 2.6 * pitch
		if (cut) {
			const role = [...above].reverse().find(({ key }) => key === 'starters' || key === 'bench')?.key as Block['role'] | undefined
			const club = [...above].reverse().find(({ key }) => key === 'club')
			// Goals, cards and changes name players again.
			again = above[above.length - 1]?.key === 'events'
			blocks.push({ column, entries: [], role: role ?? null, team: club ? teamOf(club.cell.text) : null })
		}
		last = entry
		if (!again) blocks[blocks.length - 1].entries.push(entry)
	}
	// A name or two before the eleven: the drawing of the pitch above it.
	const eleven = blocks.findIndex(({ role }) => role === 'starters')
	return blocks.filter(({ entries }, at) => entries.length > (at < eleven ? 2 : 0))
}

const lastWord = ({ name }: Entry) =>
	nameKey(name)
		.split(' ')
		.filter((word) => word.length > 1)
		.pop()
const sameEntry = (a: Entry, b: Entry) => nameKey(a.name) === nameKey(b.name) || (a.number === b.number && lastWord(a) === lastWord(b))

class Squad {
	readonly starters: Entry[] = []
	readonly bench: Entry[] = []
	private readonly names = new Set<string>()
	team: string | null = null
	private top: SheetSquad['top'] = null

	get size() {
		return this.starters.length + this.bench.length
	}

	/** How many of these are this team's already. */
	repeated(entries: Entry[]) {
		return entries.filter(({ name }) => this.names.has(nameKey(name))).length
	}

	clashes(entries: Entry[]) {
		const numbers = new Set([...this.starters, ...this.bench].map(({ number }) => number))
		return entries.filter(({ number, name }) => numbers.has(number) && !this.names.has(nameKey(name))).length
	}

	add(block: Block) {
		this.team ??= block.team
		const { cell } = block.entries[0]
		this.top ??= { page: cell.page, y: cell.y, x0: block.column.x0, x1: block.column.x1, size: cell.size }
		const fresh = block.entries.filter(({ name }) => !this.names.has(nameKey(name)))
		fresh.forEach(({ name }) => this.names.add(nameKey(name)))
		if (block.role === 'bench' || (block.role === null && this.starters.length >= 7)) {
			this.bench.push(...fresh)
			return
		}
		// A list of the whole team: the eleven first, unless it simply goes by the numbers.
		const sorted = fresh.every((entry, index) => index === 0 || entry.number > fresh[index - 1].number)
		// Or a space wider than the others is left after the eleven.
		const steps = fresh.slice(1).map((entry, index) => entry.cell.y - fresh[index].cell.y)
		const apart = steps[10] > 1.4 * median(steps)
		const eleven = fresh.length > 11 && (!sorted || apart) && this.starters.length === 0 ? 11 : fresh.length
		this.starters.push(...fresh.slice(0, eleven))
		this.bench.push(...fresh.slice(eleven))
	}

	toSheet(): SheetSquad {
		return { players: this.starters.map(({ name }) => name), bench: this.bench.map(({ name }) => name), team: this.team, top: this.top }
	}
}

/** The two squads, in the order of the paper: left to right, or one after the other. */
export function squadsOf(sheet: Row[]): SheetSquad[] {
	const all = joinPages(sheet)
	const rows = all.map(splitNumbers)
	const teams: Squad[] = []
	const team = (at: number) => (teams[at] ??= new Squad())
	const pages = [...new Set(all.map(({ page }) => page))]
	for (const page of pages) {
		let columns = playerColumns(rows, page).filter((column) => column.entries.length >= 3)
		// The same names again, in the middle of a page: goals and changes.
		const longest = Math.max(0, ...columns.map(({ entries }) => entries.length))
		const sizeOfText = (column: Column) => median(column.entries.map(({ cell }) => cell.size))
		const written = Math.max(0, ...columns.filter(({ entries }) => entries.length === longest).map(sizeOfText))
		columns = columns.filter((column) => {
			if (sizeOfText(column) < 0.7 * written) return false
			const others = columns.filter((other) => other !== column && other.entries.length > column.entries.length).flatMap(({ entries }) => entries)
			// "6 Abbey" on the drawing of the pitch, "6 Abbey N." in the list.
			const again = column.entries.filter((entry) => others.some((other) => sameEntry(entry, other)))
			return column.entries.length === longest || again.length < column.entries.length / 2
		})
		if (longest < 5) continue
		const headings = headingsOf(all, new Set(columns.flatMap(({ entries }) => entries.map(({ row }) => row))))
		const lists = columns.map((column) => blocksOf(column, columns, headings)).filter((blocks) => blocks.length > 0)
		const roles = lists.map((blocks) => blocks[0].role)
		if (lists.length >= 4) {
			// Two columns for each team: side by side, or the elevens and then the benches.
			const apart = roles[0] !== null && roles[0] === roles[1] && roles[2] !== roles[0]
			lists.slice(0, 4).forEach((blocks, at) => blocks.forEach((block) => addTo(team(apart ? at % 2 : at >> 1), block)))
		} else if (lists.length >= 2 && !(roles.includes('starters') && roles.includes('bench'))) {
			const [left, right] = [...lists]
				.sort((a, b) => sizeOf(b) - sizeOf(a))
				.slice(0, 2)
				.sort((a, b) => a[0].column.x0 - b[0].column.x0)
			left.forEach((block) => addTo(team(0), block))
			right.forEach((block) => addTo(team(1), block))
		} else {
			// One team after another, each perhaps with its bench beside it.
			for (const block of lists.flat().sort((a, b) => a.entries[0].row - b.entries[0].row || a.column.x0 - b.column.x0)) {
				const current = team(Math.max(0, teams.length - 1))
				const other = teams.length > 1 ? teams[0] : null
				if (other && other.repeated(block.entries) > block.entries.length / 2) continue
				const isNew =
					current.size > 0 &&
					teams.length < 2 &&
					current.repeated(block.entries) < block.entries.length / 2 &&
					((block.team !== null && current.team !== null && block.team !== current.team) ||
						(block.role === 'starters' && current.starters.length >= 7) ||
						(block.role === null && current.bench.length > 0 && block.entries.length >= 7) ||
						(current.starters.length >= 7 && block.entries.length >= 5 && current.clashes(block.entries) >= 2))
				addTo(isNew ? team(teams.length) : current, block)
			}
		}
	}
	return teams.filter(({ size }) => size >= 5).map((squad) => squad.toSheet())
}

const sizeOf = (blocks: Block[]) => blocks.reduce((sum, { entries }) => sum + entries.length, 0)

function addTo(squad: Squad, block: Block) {
	if (squad.size > 0 && squad.repeated(block.entries) > block.entries.length / 2) return
	squad.add(block)
}
