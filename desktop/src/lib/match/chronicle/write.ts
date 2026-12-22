/**
 * Added: writes the chronicle of a match, live and after it, from the events that were heard. Rules
 * only: the phrases are in `phrases/`, the words are chosen in `writer.ts`, and nothing is told that
 * is not in the events.
 */
import { capitalize, minuteLabel } from './grammar'
import { castOf, type Cast } from './cast'
import { writeClosing, writeExtraTime, writeFulltime, writeHalftime, writeOpening, writeShootout } from './ends'
import { combine, hashText } from './hash'
import { writeLead, writeTitle } from './headline'
import { writeDisallowed, writeGoal, writePenaltyMissed, writeRedCard, writeVar, type Context } from './paragraphs'
import { VOICES } from './phrases/voices'
import { writeSpell } from './spell'
import { tellStory, type Unit } from './story'
import type { Chronicle, ChronicleOptions, ChronicleParagraph, MatchAnalysis, MatchSetup } from '../types'
import { Draft, Memory } from './writer'

/** The voice of this match: see `phrases/voices.ts`. */
export const voiceOf = (seed: number) => VOICES[combine(seed, hashText('voice')) % VOICES.length]

function writeUnit(draft: Draft, unit: Unit, context: Context) {
	switch (unit.type) {
		case 'opening':
			return writeOpening(draft, unit, context)
		case 'goal':
			return writeGoal(draft, unit, context)
		case 'disallowedGoal':
			return writeDisallowed(draft, unit, context)
		case 'penaltyMissed':
			return writePenaltyMissed(draft, unit, context)
		case 'redCard':
			return writeRedCard(draft, unit, context)
		case 'var':
			return writeVar(draft, unit, context)
		case 'spell':
			return writeSpell(draft, unit, context)
		case 'halftime':
			return writeHalftime(draft, unit, context)
		case 'extraTime':
			return writeExtraTime(draft, unit, context)
		case 'shootout':
			return writeShootout(draft, unit, context)
		case 'fulltime':
			return writeFulltime(draft, unit, context)
		case 'closing':
			return writeClosing(draft, unit, context)
	}
}

/** `23'`, or `23'–31'` for a spell of play; null while the clock is unknown. */
function labelOf(unit: Unit) {
	if (unit.type === 'spell') {
		const timed = unit.events.filter(({ minute }) => minute !== null)
		if (!timed.length) return null
		const label = (at: number) => minuteLabel({ minute: timed[at].minute!, added: timed[at].added })
		const [from, to] = [label(0), label(timed.length - 1)]
		return from === to ? from : `${from}–${to}`
	}
	if (!('event' in unit) || unit.event.minute === null) return null
	return minuteLabel({ minute: unit.event.minute, added: unit.event.added })
}

/** How many of the versions before are kept in mind, to write one that is none of them. */
const REMEMBERED_VERSIONS = 6

/**
 * The version of a text that the user has got to. Each version is written knowing the phrases of the
 * ones before, so that asking for other words gives other words.
 */
function version(rolls: number, write: (roll: number, rejected: Set<string>) => Draft) {
	const seen: string[][] = []
	for (let roll = 0; ; roll++) {
		const draft = write(roll, new Set(seen.slice(-REMEMBERED_VERSIONS).flat()))
		if (roll >= rolls) return draft
		seen.push(draft.templates)
	}
}

export function writeChronicle(analysis: MatchAnalysis, setup: MatchSetup, options: ChronicleOptions): Chronicle {
	const { seed } = options
	const cast: Cast = castOf(setup)
	const story = tellStory(analysis)
	const voice = voiceOf(seed)
	const memory = new Memory()
	const rollsOf = (id: string) => Math.max(0, Math.min(200, Math.floor(options.rerolls[id] ?? 0)))

	const paragraphs: ChronicleParagraph[] = []
	for (const unit of story.units) {
		const draft = version(rollsOf(unit.id), (roll, rejected) => {
			const attempt = new Draft(memory, cast.teams, seed, unit.id, roll, rejected)
			writeUnit(attempt, unit, { cast, voice, memory })
			return attempt
		})
		if (!draft.text) continue
		draft.finish(memory)
		paragraphs.push({ id: unit.id, label: labelOf(unit), text: capitalize(draft.text), ...(unit.open ? { open: true } : {}) })
	}

	// "Visitantes" is a word for when the reader knows who they are.
	const byName = { home: { ...cast.teams.home, generic: [] }, away: { ...cast.teams.away, generic: [] } }
	const headline = (id: 'title' | 'lead', write: (newDraft: (key: string, memory: Memory) => Draft) => string | null) => {
		let text: string | null = null
		version(rollsOf(id), (roll, rejected) => {
			let draft!: Draft
			text = write((key, fresh) => (draft = new Draft(fresh, byName, seed, key, roll, rejected)))
			return draft ?? new Draft(new Memory(), cast.teams, seed, id, roll, rejected)
		})
		return text
	}
	return {
		title: headline('title', (newDraft) => writeTitle(story, analysis, cast, newDraft)) ?? '',
		lead: headline('lead', (newDraft) => writeLead(story, analysis, cast, newDraft)),
		paragraphs,
	}
}
