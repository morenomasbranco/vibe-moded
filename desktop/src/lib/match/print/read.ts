/**
 * Added: a print of a match page, read. Two pages are known: the live commentary of zerozero.live, which
 * has who plays and who referees, and the match page of zerozero.pt, which has the ground.
 *
 *   picture ──picture.ts──▶ TextLine[] ──settle──▶ Piece[] ──live.ts / page.ts──▶ Print ──fill.ts──▶ MatchSetup
 */
import type { MatchOfficials } from '../types'
import { readLive } from './live'
import { readPage } from './page'
import type { TextLine } from './picture'
import { settle } from './settle'

export interface PrintTeam {
	name: string
	players: string[]
	bench: string[]
	coach: string | null
}

export interface Print {
	home: PrintTeam | null
	away: PrintTeam | null
	competition: string | null
	stadium: string | null
	officials: MatchOfficials
	/** "2026-12-30". */
	date: string | null
	/** Names that may have been read wrong. */
	doubtful: string[]
}

export const isEmptyPrint = ({ home, away, competition, stadium, officials }: Print) =>
	!home && !away && !competition && !stadium && Object.keys(officials).length === 0

/** Null when it is a print of something else. */
export function readPrint(lines: TextLine[]): Print | null {
	const settled = settle(lines)
	const print = readLive(settled) ?? readPage(settled)
	return print && !isEmptyPrint(print) ? print : null
}
