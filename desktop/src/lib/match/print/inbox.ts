/** Added: prints dropped on the window, on their way to the form that reads them. */
import { useSyncExternalStore } from 'react'

const NONE: string[] = []
let waiting = NONE
const readers = new Set<() => void>()

function set(paths: string[]) {
	waiting = paths
	readers.forEach((reader) => reader())
}

/** False when nothing on screen can take them; they are kept only if `keep`, for a form about to open. */
export function offerPrints(paths: string[], keep: boolean) {
	const heard = readers.size > 0
	if (heard || keep) set([...waiting, ...paths])
	return heard
}

export function takePrints() {
	const paths = waiting
	if (paths.length > 0) set(NONE)
	return paths
}

function subscribe(reader: () => void) {
	readers.add(reader)
	return () => {
		readers.delete(reader)
	}
}

export function useOfferedPrints() {
	return useSyncExternalStore(subscribe, () => waiting)
}

export const PICTURES = ['png', 'jpg', 'jpeg', 'webp', 'tif', 'tiff', 'bmp']

export const isPrint = (path: string) => PICTURES.includes(path.split('.').pop()?.toLowerCase() ?? '')
