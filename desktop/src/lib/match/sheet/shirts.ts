/** Added: shirt numbers, wherever a sheet writes them. */
import type { Cell, Row } from './layout'

const SHIRT = /^(?:#|n\.?[º°o] ?)?(\d{1,2})\.?$/i
const NUMBER_FIRST = /^(?:#|n\.?[º°o] ?)?(\d{1,2})(?:[.)]| ?[-–])? +(?=\p{L})/iu
const NUMBER_LAST = /(?<=\p{L}\)?) +[(#]?(\d{1,2})\)?$/u

/** "10 Kökçü" and "Kökçü 10" are a number and a name, however close they stand. */
export function splitNumbers(row: Row): Cell[] {
	return row.cells.flatMap((cell) => {
		const width = (cell.x1 - cell.x0) / cell.text.length
		const first = NUMBER_FIRST.exec(cell.text)
		if (first) {
			const at = cell.x0 + first[0].length * width
			return [
				{ ...cell, text: first[1], x1: cell.x0 + first[1].length * width },
				{ ...cell, text: cell.text.slice(first[0].length), x0: at },
			]
		}
		const last = NUMBER_LAST.exec(cell.text)
		if (last) {
			const at = cell.x0 + last.index * width
			return [
				{ ...cell, text: cell.text.slice(0, last.index), x1: at },
				{ ...cell, text: last[1], x0: cell.x1 - last[1].length * width },
			]
		}
		return [cell]
	})
}

export const shirtOf = (cell: Cell) => {
	const number = Number(SHIRT.exec(cell.text)?.[1] ?? 0)
	return number > 0 ? number : null
}
