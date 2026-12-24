/**
 * Added: what a paper or a web page does to a sheet. A list of players cut by the end of a page goes on
 * in the next one, and the menu beside it is not part of the match.
 */
import { labelOf } from './labels'
import { fold, middle, overlap, type Cell, type Row } from './layout'
import { isKnownTeam, playerOf } from './names'
import { shirtOf, splitNumbers } from './shirts'

/** A shirt number with a name beside it. */
interface Line {
	row: number
	number: Cell
	x0: number
	x1: number
}

function linesOf(rows: Row[]): Line[] {
	return rows.flatMap((row, index) => {
		const cells = splitNumbers(row)
		return cells.flatMap((number, at) => {
			if (shirtOf(number) === null) return []
			const name = [cells[at + 1], cells[at - 1]].find((cell) => cell && shirtOf(cell) === null && playerOf(cell.text))
			return name ? [{ row: index, number, x0: Math.min(number.x0, name.x0), x1: Math.max(number.x1, name.x1) }] : []
		})
	})
}

const inLine = (a: Line, b: Line) => {
	const { size } = b.number
	return Math.abs(a.number.size - size) < 0.15 * size && Math.abs(middle(a.number) - middle(b.number)) <= 0.7 * size
}

const startsTeam = (text: string) => isKnownTeam(text) || ['starters', 'home', 'away', 'team', 'events'].includes(labelOf(text)?.key ?? '')

/** How far down `next` goes for its first player to stand right below the last one of `page`; null when it is no sequel. */
function sequel(page: Row[], next: Row[]): number | null {
	const written = new Set(page.flatMap(({ cells }) => cells.map(({ text }) => fold(text))))
	const within = (rows: Row[], line: Line) => rows.map(({ cells }) => cells.filter((cell) => overlap(cell, line) > 0)).filter((cells) => cells.length > 0)
	const [before, after] = [linesOf(page), linesOf(next)]
	for (const end of before.reverse()) {
		// Below the last player there is at most a row cut in two and the foot of the page.
		if (within(page.slice(end.row + 1), end).length > 3) continue
		const list = after.filter((line) => inLine(line, end))
		if (list.length === 0) continue
		// A heading that every page repeats says nothing; any other starts something new.
		const above = within(next.slice(0, list[0].row), end).filter((cells) => cells.some(({ text }) => !written.has(fold(text))))
		if (above.length > 2 || above.flat().some(({ text }) => startsTeam(text))) continue
		const mine = before.filter((line) => inLine(line, end))
		const shirts = new Set(mine.map(({ number }) => shirtOf(number)))
		// The same numbers again are another team's.
		if (list.filter(({ number }) => shirts.has(shirtOf(number))).length > 1) continue
		const steps = [list[1] && list[1].number.y - list[0].number.y, mine[1] && end.number.y - mine[1].number.y].filter((step) => step > 0)
		return end.number.y + Math.min(...steps, 4 * end.number.size) - list[0].number.y
	}
	return null
}

/** The rows of the sheet, with the pages that a list runs through as one long page. */
export function joinPages(rows: Row[]): Row[] {
	const joined: Row[][] = []
	for (const page of new Set(rows.map((row) => row.page))) {
		const next = rows.filter((row) => row.page === page)
		const last = joined[joined.length - 1]
		const down = last ? sequel(last, next) : null
		if (down === null) joined.push(next)
		else {
			const to = last[0].page
			last.push(...next.map((row) => ({ page: to, y: row.y + down, cells: row.cells.map((cell) => ({ ...cell, page: to, y: cell.y + down })) })))
		}
	}
	return joined.flat()
}

/** Teams one above another, as in the menu of a web page, are no headings: the rows without them. */
export function withoutMenus(rows: Row[]): Row[] {
	const teams = rows.flatMap(({ cells }) => cells.filter(({ text }) => isKnownTeam(text)))
	const listed = (cell: Cell) => {
		const list = teams.filter(
			(other) => other.page === cell.page && Math.abs(other.x0 - cell.x0) < 0.3 * cell.size && Math.abs(other.size - cell.size) < 0.5,
		)
		return new Set(list.map(({ text }) => fold(text))).size > 4
	}
	const menu = new Set(teams.filter(listed))
	if (menu.size === 0) return rows
	return rows.map((row) => ({ ...row, cells: row.cells.filter((cell) => !menu.has(cell)) })).filter(({ cells }) => cells.length > 0)
}
