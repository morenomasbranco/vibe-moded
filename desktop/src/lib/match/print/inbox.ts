/** Added: prints dropped on the window, and the match picked from the list, on their way to the form. */
import { useSyncExternalStore } from 'react'
import type { Fixture } from '../fixtures/fixtures'

/** The path of a print, or a match to come. */
export type Offer = string | Fixture

const NONE: Offer[] = []
let waiting = NONE
const readers = new Set<() => void>()

function set(offers: Offer[]) {
	waiting = offers
	readers.forEach((reader) => reader())
}

/** False when nothing on screen can take them; they are kept only if `keep`, for a form about to open. */
export function offerPrints(paths: string[], keep: boolean) {
	const heard = readers.size > 0
	if (heard || keep) set([...waiting, ...paths])
	return heard
}

/** The last one picked is the one meant. */
export const offerFixture = (fixture: Fixture) => set([...waiting.filter((offer) => typeof offer === 'string'), fixture])

export function takeOffers() {
	const offers = waiting
	if (offers.length > 0) set(NONE)
	return offers
}

function subscribe(reader: () => void) {
	readers.add(reader)
	return () => {
		readers.delete(reader)
	}
}

export function useOffers() {
	return useSyncExternalStore(subscribe, () => waiting)
}

export const PICTURES = ['png', 'jpg', 'jpeg', 'webp', 'tif', 'tiff', 'bmp']

export const isPrint = (path: string) => PICTURES.includes(path.split('.').pop()?.toLowerCase() ?? '')
