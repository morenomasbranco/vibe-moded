/**
 * Added: a page of a PDF, which is only pieces of text at places on the paper, put back into rows of
 * cells: words that belong together are joined, and a gap wider than a space starts another cell.
 */

/** A piece of text as the PDF draws it. `y` grows downwards, and is where the letters stand. */
export interface Piece {
	text: string
	x: number
	y: number
	width: number
	size: number
}

export interface SheetPage {
	width: number
	height: number
	pieces: Piece[]
}

export interface Cell {
	text: string
	page: number
	x0: number
	x1: number
	y: number
	size: number
}

export interface Row {
	page: number
	y: number
	cells: Cell[]
}

const LIGATURES: Record<string, string> = { ﬀ: 'ff', ﬁ: 'fi', ﬂ: 'fl', ﬃ: 'ffi', ﬄ: 'ffl', ﬅ: 'st', ﬆ: 'st' }

/** Not NFKC, which would also make "4º" a "4o". */
export function cleanText(text: string) {
	return text
		.replace(/[ﬀ-ﬆ]/g, (letters) => LIGATURES[letters])
		.replace(/[\u00a0\u2000-\u200a\u202f\u3000]/g, ' ')
		.replace(/[\u200b-\u200f\u00ad\ufeff]/g, '')
		.normalize('NFC')
}

/** Lower case and no accents, letter for letter: a place found here is the same place in `text`. */
export function fold(text: string) {
	return Array.from(text, (letter) => {
		const plain = letter.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
		return plain.length === letter.length ? plain : letter
	}).join('')
}

export const middle = (cell: { x0: number; x1: number }) => (cell.x0 + cell.x1) / 2

/** How much two cells stand above one another. */
export const overlap = (a: { x0: number; x1: number }, b: { x0: number; x1: number }) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)

export function rowsOf(page: SheetPage, number: number): Row[] {
	const pieces = page.pieces
		.map((piece) => ({ ...piece, text: cleanText(piece.text) }))
		.filter((piece) => piece.text.trim() && piece.size > 0)
		.sort((a, b) => a.y - b.y || a.x - b.x)
	const lines: Piece[][] = []
	for (const piece of pieces) {
		const line = lines[lines.length - 1]
		const first = line?.[0]
		// A raised "º" or "TM" still stands in its line.
		if (first && piece.y - first.y <= 0.35 * Math.max(piece.size, first.size)) line.push(piece)
		else lines.push([piece])
	}
	return lines.map((line) => {
		const cells: Cell[] = []
		let open = ''
		for (const piece of line.sort((a, b) => a.x - b.x)) {
			const last = cells[cells.length - 1]
			const [x0, x1] = [piece.x, piece.x + piece.width]
			// Bold is sometimes the same letters drawn twice.
			if (last && open === piece.text && Math.abs(last.x1 - x1) < 1.5) continue
			open = piece.text
			const gap = last ? x0 - last.x1 : 0
			const size = last ? Math.max(last.size, piece.size) : piece.size
			if (last && gap < size) {
				const spaced = gap > 0.12 * size || /\s$/.test(last.text) || /^\s/.test(piece.text)
				last.text = `${last.text}${spaced ? ' ' : ''}${piece.text}`
				last.x1 = Math.max(last.x1, x1)
				last.size = size
			} else cells.push({ text: piece.text, page: number, x0, x1, y: piece.y, size: piece.size })
		}
		return { page: number, y: line[0].y, cells: cells.flatMap(apart) }
	})
}

/** "Estádio da Luz, Lisboa  |  21/12/2025" and "Match 7     Dallas Stadium" are several cells drawn as one. */
function apart(cell: Cell): Cell[] {
	const width = (cell.x1 - cell.x0) / Math.max(1, cell.text.length)
	let at = 0
	return cell.text.split(/(\s{3,}|\s*[|•·]\s*)/).flatMap((text, index) => {
		const start = at
		at += text.length
		const plain = text.replace(/\s+/g, ' ').trim()
		if (index % 2 === 1 || !plain) return []
		return [{ ...cell, text: plain, x0: cell.x0 + start * width, x1: cell.x0 + at * width }]
	})
}
