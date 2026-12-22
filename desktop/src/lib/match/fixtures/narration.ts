/** Added: a commentary written down as "[mm:ss] what was heard", for the tests. */
import type { MatchAnalysis, MatchEvent, MatchSetup, NarrationLine } from '../types'

export interface Commentary {
	setup: MatchSetup
	lines: NarrationLine[]
}

export function heard(text: string): NarrationLine[] {
	const lines: NarrationLine[] = []
	for (const row of text.split('\n')) {
		const match = /^\s*\[(\d+):(\d+)\]\s*(.+)$/.exec(row)
		if (match) lines.push({ index: lines.length, offsetMs: (Number(match[1]) * 60 + Number(match[2])) * 1000, text: match[3].trim() })
	}
	return lines
}

export function setupOf(home: string, homePlayers: string, away: string, awayPlayers: string, more: Partial<MatchSetup> = {}): MatchSetup {
	const names = (list: string) =>
		list
			.split(',')
			.map((name) => name.trim())
			.filter(Boolean)
	return { home: { name: home, players: names(homePlayers) }, away: { name: away, players: names(awayPlayers) }, competition: '', stadium: '', ...more }
}

export const minuteOf = ({ minute, added }: Pick<MatchEvent, 'minute' | 'added'>) => `${minute ?? '?'}${added ? `+${added}` : ''}'`

/** An event in one line: "23' goal home Pavlidis (Schjelderup) header 1-0". */
export function inShort(event: MatchEvent): string {
	return [
		minuteOf(event),
		event.kind,
		event.side,
		event.player,
		event.otherPlayer && `(${event.otherPlayer})`,
		event.manner,
		event.ownGoal && 'own goal',
		event.outcome,
		event.decision,
		event.secondYellow && 'second yellow',
		event.count,
		event.score && `${event.score.home}-${event.score.away}`,
		event.uncertain && '?',
	]
		.filter(Boolean)
		.join(' ')
}

export const told = (analysis: MatchAnalysis) => analysis.events.map(inShort)
