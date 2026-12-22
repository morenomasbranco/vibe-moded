import type { Manner, MatchEvent, MatchEventKind, ShotOutcome, Side, TeamProfile } from '~/lib/match/types'

/**
 * What a line of the match summary says. This is content, like the chronicle: always European
 * Portuguese, whatever language the app is in.
 */

export type TeamLabel = Pick<TeamProfile, 'name' | 'article'>
export type TeamLabels = Record<Side, TeamLabel>

/** Until the user names the teams. */
export const UNNAMED_TEAMS: TeamLabels = {
	home: { name: 'equipa da casa', article: 'a' },
	away: { name: 'equipa visitante', article: 'a' },
}

const CONTRACTED = {
	de: { o: 'do ', a: 'da ', os: 'dos ', as: 'das ', '': 'de ' },
	a: { o: 'ao ', a: 'à ', os: 'aos ', as: 'às ', '': 'a ' },
	para: { o: 'para o ', a: 'para a ', os: 'para os ', as: 'para as ', '': 'para ' },
	em: { o: 'no ', a: 'na ', os: 'nos ', as: 'nas ', '': 'em ' },
	por: { o: 'pelo ', a: 'pela ', os: 'pelos ', as: 'pelas ', '': 'por ' },
} as const

const joined = (preposition: keyof typeof CONTRACTED, team: TeamLabel) => CONTRACTED[preposition][team.article] + team.name

/** Follows "Golo de Pavlidis, …" or "Remate de Trincão, …". */
const HOW: Record<Manner, string> = {
	penalty: 'de penálti',
	header: 'de cabeça',
	freeKick: 'de livre direto',
	longRange: 'de fora da área',
	volley: 'de primeira',
	overhead: 'de pontapé de bicicleta',
	counter: 'em contra-ataque',
	corner: 'na sequência de um canto',
	solo: 'em jogada individual',
	tapIn: 'a encostar',
	chip: 'de chapéu',
}

/** Shots that have a name of their own. */
const SHOT: Partial<Record<Manner, string>> = {
	penalty: 'Penálti',
	header: 'Cabeceamento',
	freeKick: 'Livre direto',
	longRange: 'Remate de longe',
	volley: 'Remate de primeira',
	overhead: 'Pontapé de bicicleta',
	chip: 'Chapéu',
}

const PHASES: Partial<Record<MatchEventKind, string>> = {
	kickoff: 'Começa o jogo',
	halftime: 'Intervalo',
	secondHalf: 'Começa a segunda parte',
	extraTime: 'Prolongamento',
	shootout: 'Desempate por penáltis',
	fulltime: 'Final do jogo',
}

const isWoodworkBar = (quote: string) => /\b(trave|barra|travess[aã]o)\b/i.test(quote) && !/\bposte\b/i.test(quote)

/** ` à trave`, ` ao lado`, `, defesa de Trubin`: how a shot ended. */
function ending(event: MatchEvent, outcome: ShotOutcome | undefined, feminine = false) {
	switch (outcome) {
		case 'saved':
			return event.otherPlayer ? `, defesa de ${event.otherPlayer}` : feminine ? ' defendida' : ' defendido'
		case 'post':
			return isWoodworkBar(event.quote) ? ' à trave' : ' ao poste'
		case 'wide':
			return ' ao lado'
		case 'over':
			return ' por cima'
		case 'blocked':
			return feminine ? ' bloqueada' : ' bloqueado'
		default:
			return ''
	}
}

/** What the VAR is looking at, as far as the words tell. */
function reviewed(quote: string) {
	if (/p[eé]n[aá]lti|grande penalidade|castigo m[aá]ximo/i.test(quote)) return 'possível penálti'
	if (/vermelho|expuls/i.test(quote)) return 'possível cartão vermelho'
	if (/fora[- ]de[- ]jogo/i.test(quote)) return 'possível fora de jogo'
	if (/\bgolo\b/i.test(quote)) return 'o golo'
	return 'o lance'
}

export function formatCount(count: number) {
	// As in Portuguese newspapers, 9850 and 61 204; the thin separators some systems use are not in every font.
	return String(Math.round(count)).replace(/\B(?=(\d{3})+$)/g, count >= 10_000 ? '\u00a0' : '')
}

export function describeEvent(event: MatchEvent, teams: TeamLabels): string {
	const team = event.side ? teams[event.side] : null
	const { player, otherPlayer, manner } = event
	/** "de Pavlidis", else "do Benfica", else nothing. */
	const whose = player ? ` de ${player}` : team ? ` ${joined('de', team)}` : ''
	const forWhom = player ? ` para ${player}` : team ? ` ${joined('para', team)}` : ''

	switch (event.kind) {
		case 'goal': {
			if (event.ownGoal) return player ? `Autogolo de ${player}` : team ? `Autogolo a favor ${joined('de', team)}` : 'Autogolo'
			return [`Golo${whose}`, manner && HOW[manner], otherPlayer && `assistência de ${otherPlayer}`].filter(Boolean).join(', ')
		}
		case 'disallowedGoal':
			return `Golo anulado${player ? ` a ${player}` : team ? ` ${joined('a', team)}` : ''}`
		case 'penaltyAwarded':
			return `Penálti${team ? ` ${joined('para', team)}` : ''}${player ? `, ${player} na marca` : ''}`
		case 'penaltyMissed':
			return event.outcome
				? `Penálti${whose}${ending(event, event.outcome)}`
				: `Penálti falhado${player ? ` por ${player}` : team ? ` ${joined('por', team)}` : ''}`
		case 'yellowCard':
			return `Cartão amarelo${forWhom}`
		case 'redCard':
			return event.secondYellow ? `Segundo amarelo e expulsão${whose}` : `Cartão vermelho${forWhom}`
		case 'var':
			if (event.decision === 'confirmed') return 'VAR confirma a decisão do árbitro'
			if (event.decision === 'overturned') return 'VAR reverte a decisão do árbitro'
			return `VAR analisa ${reviewed(event.quote)}`
		case 'shot': {
			const name = manner && SHOT[manner]
			const how = manner && !name ? `, ${HOW[manner]},` : ''
			return `${name ?? 'Remate'}${whose}${how}${ending(event, event.outcome)}`.replace(/,(?=,|$)/, '')
		}
		case 'chance': {
			const how = manner ? `, ${HOW[manner]}` : ''
			const end = ending(event, event.outcome, true)
			return `Grande oportunidade${whose}${how}${end && !end.startsWith(',') ? `,${end}` : end}`
		}
		case 'corner':
			return `Canto${team ? ` ${joined('para', team)}` : ''}`
		case 'offside':
			return `Fora de jogo${whose}`
		case 'injury':
			return player
				? `${player} recebe assistência médica`
				: team
					? `Jogador ${joined('de', team)} recebe assistência médica`
					: 'Assistência médica em campo'
		case 'substitution':
			if (player && otherPlayer) return `Entra ${player}, sai ${otherPlayer}`
			if (player) return `Entra ${player}`
			if (otherPlayer) return `Sai ${otherPlayer}`
			return `Substituição${team ? ` ${joined('em', team)}` : ''}`
		case 'attendance':
			return event.count ? `${formatCount(event.count)} espetadores nas bancadas` : 'Assistência anunciada'
		case 'addedTime':
			return event.count ? `${event.count} ${event.count === 1 ? 'minuto' : 'minutos'} de compensação` : 'Tempo de compensação'
		default:
			return PHASES[event.kind] ?? ''
	}
}

/** Whether the description already says which team it is. */
export function namesTeam(event: MatchEvent) {
	if (!event.side) return false
	return event.kind === 'corner' || event.kind === 'penaltyAwarded' || (!event.player && !event.otherPlayer)
}

/** `23'`, `45+2'`; empty while the clock is unknown and at the kick-off, which has no minute yet. */
export function minuteLabel(event: Pick<MatchEvent, 'minute' | 'added'>) {
	if (!event.minute) return ''
	return `${event.minute}${event.added ? `+${event.added}` : ''}'`
}

export interface Scorer {
	name: string
	/** `23'`, `67' (g.p.)`, `80' (p.b.)`. */
	goals: string[]
}

/** Who scored for this side, as under a scoreboard; penalties of a shootout do not count. */
export function scorersOf(events: MatchEvent[], side: Side): Scorer[] {
	const scorers = new Map<string, Scorer>()
	for (const event of events) {
		if (event.kind !== 'goal' || event.side !== side || event.phase === 'shootout' || event.provisional) continue
		const name = event.player ?? 'Golo'
		const mark = event.ownGoal ? '(p.b.)' : event.manner === 'penalty' ? '(g.p.)' : ''
		const goal = [minuteLabel(event), mark].filter(Boolean).join(' ')
		const scorer = scorers.get(name) ?? { name, goals: [] }
		if (goal) scorer.goals.push(goal)
		scorers.set(name, scorer)
	}
	return [...scorers.values()]
}

/** Penalties scored in a shootout; null when there was none. */
export function shootoutScore(events: MatchEvent[]) {
	const taken = events.filter((event) => event.phase === 'shootout' && event.kind === 'goal' && !event.provisional)
	if (taken.length === 0) return null
	return { home: taken.filter((event) => event.side === 'home').length, away: taken.filter((event) => event.side === 'away').length }
}
