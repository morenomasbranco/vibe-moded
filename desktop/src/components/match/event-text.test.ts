import { describe, expect, it } from 'vitest'
import type { MatchEvent } from '~/lib/match/types'
import { UNNAMED_TEAMS, describeEvent, formatCount, minuteLabel, scorersOf, shootoutScore, type TeamLabels } from './event-text'

const teams: TeamLabels = { home: { name: 'Benfica', article: 'o' }, away: { name: 'Académica', article: 'a' } }

function event(patch: Partial<MatchEvent>): MatchEvent {
	return {
		id: 'x',
		kind: 'goal',
		side: 'home',
		phase: 'first',
		minute: 23,
		added: null,
		offsetMs: 0,
		player: null,
		otherPlayer: null,
		quote: '',
		...patch,
	}
}
const says = (patch: Partial<MatchEvent>) => describeEvent(event(patch), teams)

describe('what each event says', () => {
	it('tells goals', () => {
		expect(says({ player: 'Pavlidis', otherPlayer: 'Aursnes' })).toBe('Golo de Pavlidis, assistência de Aursnes')
		expect(says({ player: 'Pavlidis', manner: 'header', otherPlayer: 'Aursnes' })).toBe('Golo de Pavlidis, de cabeça, assistência de Aursnes')
		expect(says({ player: 'Pavlidis', manner: 'penalty' })).toBe('Golo de Pavlidis, de penálti')
		expect(says({})).toBe('Golo do Benfica')
		expect(says({ side: 'away' })).toBe('Golo da Académica')
		expect(says({ side: null })).toBe('Golo')
		expect(says({ ownGoal: true, player: 'Otávio' })).toBe('Autogolo de Otávio')
		expect(says({ ownGoal: true, side: 'away' })).toBe('Autogolo a favor da Académica')
		expect(says({ kind: 'disallowedGoal', side: 'away' })).toBe('Golo anulado à Académica')
	})

	it('tells how a shot ended', () => {
		expect(says({ kind: 'shot', player: 'Trincão', outcome: 'post', quote: 'e a bola bate na trave' })).toBe('Remate de Trincão à trave')
		expect(says({ kind: 'shot', player: 'Trincão', outcome: 'post' })).toBe('Remate de Trincão ao poste')
		expect(says({ kind: 'shot', player: 'Trincão', outcome: 'saved', otherPlayer: 'Trubin' })).toBe('Remate de Trincão, defesa de Trubin')
		expect(says({ kind: 'shot', player: 'Otamendi', manner: 'header', outcome: 'over' })).toBe('Cabeceamento de Otamendi por cima')
		expect(says({ kind: 'shot', player: 'Bah', manner: 'counter', outcome: 'wide' })).toBe('Remate de Bah, em contra-ataque, ao lado')
		expect(says({ kind: 'shot', player: 'Bah', manner: 'counter', outcome: 'saved', otherPlayer: 'Marcelo' })).toBe(
			'Remate de Bah, em contra-ataque, defesa de Marcelo',
		)
		expect(says({ kind: 'shot', player: 'Bah', manner: 'counter' })).toBe('Remate de Bah, em contra-ataque')
		expect(says({ kind: 'chance', player: 'Di María', outcome: 'post' })).toBe('Grande oportunidade de Di María, ao poste')
		expect(says({ kind: 'penaltyMissed', player: 'Di María' })).toBe('Penálti falhado por Di María')
		expect(says({ kind: 'penaltyMissed', side: 'away' })).toBe('Penálti falhado pela Académica')
	})

	it('tells cards, VAR and the rest', () => {
		expect(says({ kind: 'yellowCard', player: 'Otávio' })).toBe('Cartão amarelo para Otávio')
		expect(says({ kind: 'yellowCard', side: 'away' })).toBe('Cartão amarelo para a Académica')
		expect(says({ kind: 'redCard', player: 'Otávio', secondYellow: true })).toBe('Segundo amarelo e expulsão de Otávio')
		expect(says({ kind: 'var', decision: 'review', quote: 'o VAR está a ver se há penálti' })).toBe('VAR analisa possível penálti')
		expect(says({ kind: 'corner', side: 'away' })).toBe('Canto para a Académica')
		expect(says({ kind: 'substitution', player: 'Di María', otherPlayer: 'Schjelderup' })).toBe('Entra Di María, sai Schjelderup')
		expect(says({ kind: 'substitution' })).toBe('Substituição no Benfica')
		expect(says({ kind: 'injury', player: 'Carreras' })).toBe('Carreras recebe assistência médica')
		expect(says({ kind: 'attendance', side: null, count: 61204 })).toBe('61\u00a0204 espetadores nas bancadas')
		expect(says({ kind: 'addedTime', side: null, count: 1 })).toBe('1 minuto de compensação')
		expect(says({ kind: 'halftime', side: null })).toBe('Intervalo')
	})

	it('reads well before the teams are named', () => {
		expect(describeEvent(event({ kind: 'corner', side: 'away' }), UNNAMED_TEAMS)).toBe('Canto para a equipa visitante')
	})

	it('writes minutes and thousands the Portuguese way', () => {
		expect(minuteLabel(event({ minute: 45, added: 2 }))).toBe("45+2'")
		expect(minuteLabel(event({ minute: null }))).toBe('')
		expect([850, 9850, 61204, 1234567].map(formatCount)).toEqual(['850', '9850', '61\u00a0204', '1\u00a0234\u00a0567'])
	})
})

describe('the scorers under the scoreboard', () => {
	const goals = [
		event({ player: 'Pavlidis' }),
		event({ player: 'Otávio', ownGoal: true, minute: 45, added: 1 }),
		event({ player: 'Pavlidis', minute: 67, manner: 'penalty' }),
		event({ player: 'Marcelo', side: 'away', minute: 70 }),
		event({ player: 'Bah', phase: 'shootout', minute: 120 }),
		event({ player: 'Bah', minute: 88, provisional: true }),
	]

	it('groups them by player and leaves the shootout out', () => {
		expect(scorersOf(goals, 'home')).toEqual([
			{ name: 'Pavlidis', goals: ["23'", "67' (g.p.)"] },
			{ name: 'Otávio', goals: ["45+1' (p.b.)"] },
		])
		expect(shootoutScore(goals)).toEqual({ home: 1, away: 0 })
		expect(shootoutScore(goals.slice(0, 3))).toBeNull()
	})
})
