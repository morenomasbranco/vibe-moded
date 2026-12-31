/** Added: asks the VAR site for the matches to come, while the "Jogo" tab is open, and for the ground of one. */
import { invoke } from '@tauri-apps/api/core'
import { useEffect, useSyncExternalStore } from 'react'
import { findFixture, fixturesOf, groundIn, type Fixture } from './fixtures'
import type { MatchSetup } from '../types'

export interface Fixtures {
	state: 'loading' | 'ready' | 'failed'
	fixtures: Fixture[]
}

const FRESH = 5 * 60e3

let current: Fixtures = { state: 'loading', fixtures: [] }
let asked = 0
let asking: Promise<Fixture[]> | null = null
const readers = new Set<() => void>()

function set(next: Fixtures) {
	current = next
	readers.forEach((reader) => reader())
}

/** The matches, asked again when they are not of the last minutes. What was there stays until there is better. */
export function loadFixtures(again = false): Promise<Fixture[]> {
	if (asking) return asking
	if (!again && current.state === 'ready' && Date.now() - asked < FRESH) return Promise.resolve(current.fixtures)
	set({ ...current, state: 'loading' })
	asking = invoke('upcoming_matches')
		.then((answer) => {
			asked = Date.now()
			set({ state: 'ready', fixtures: fixturesOf(answer) })
		})
		.catch((error: unknown) => {
			console.warn('no matches from the site', error)
			set({ ...current, state: 'failed' })
		})
		.then(() => {
			asking = null
			return current.fixtures
		})
	return asking
}

function subscribe(reader: () => void) {
	readers.add(reader)
	return () => void readers.delete(reader)
}

export function useFixtures() {
	useEffect(() => {
		void loadFixtures()
		const timer = setInterval(() => void loadFixtures(), FRESH)
		return () => clearInterval(timer)
	}, [])
	return useSyncExternalStore(subscribe, () => current)
}

/** Which of the matches to come this is, and where it is played; null for what the site does not know. */
export async function lookUp(setup: MatchSetup): Promise<{ fixture: Fixture; stadium: string | null } | null> {
	const fixture = findFixture(await loadFixtures(), setup)
	if (!fixture) return null
	const answer = await invoke('match_facts', { ...fixture.asked }).catch((error: unknown) => console.warn('no ground from the site', error))
	return { fixture, stadium: groundIn(answer) }
}
