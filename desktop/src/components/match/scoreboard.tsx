import { Pencil } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip'
import type { MatchAnalysis, MatchMinute, MatchPhase, Side } from '~/lib/match/types'
import { cn } from '~/lib/style'
import { m } from '~/paraglide/messages.js'
import { ClockControl, NextPhaseButton, type PhaseStep } from './clock-control'
import { CardMark } from './event-icon'
import { formatCount, scorersOf, shootoutScore } from './event-text'
import { phaseLabel } from './labels'
import MatchStats from './match-stats'
import SideMark from './side-mark'

interface Props {
	analysis: MatchAnalysis
	/** As written on the scoreboard: the names the user gave, else "Home team". */
	names: Record<Side, string>
	/** The competition and the stadium, as the user gave them. */
	about: string[]
	/** Of each team, when they are to be shown. */
	coaches: Partial<Record<Side, string>>
	/** The match clock; null when it is not known, or the match is not being recorded any more. */
	clock: MatchMinute | null
	phase: MatchPhase
	live: boolean
	onEditTeams: () => void
	onClock: (phase: MatchPhase, minute: number) => void
	onPhase: (step: PhaseStep) => void
}

function Team({ side, name, coach, analysis }: { side: Side; name: string; coach?: string; analysis: MatchAnalysis }) {
	const scorers = scorersOf(analysis.events, side)
	const reds = analysis.stats[side].redCards
	const home = side === 'home'
	return (
		<div className={cn('flex min-w-0 flex-col gap-1', home ? 'items-end text-end' : 'items-start text-start')}>
			<div className={cn('flex min-h-10 max-w-full items-center gap-2', !home && 'flex-row-reverse')}>
				<h2 dir="auto" className="line-clamp-2 text-base leading-tight font-semibold tracking-[-0.02em] break-words @[640px]/match:text-xl">
					{name}
				</h2>
				{Array.from({ length: Math.min(reds, 4) }, (_, index) => (
					<CardMark key={index} kind="red" className="shrink-0" />
				))}
				<SideMark side={side} />
			</div>
			{coach && (
				<p dir="auto" className="max-w-full text-xs leading-4 break-words text-muted-foreground">
					<span className="text-muted-foreground/75">{m.matchCoach()}:</span> {coach}
				</p>
			)}
			{scorers.length > 0 && (
				<ul lang="pt-PT" dir="ltr" className={cn('space-y-0.5 text-xs leading-4 text-muted-foreground', home ? 'text-end' : 'text-start')}>
					{scorers.map((scorer) => (
						<li key={scorer.name}>
							{scorer.name} <span className="tabular-nums">{scorer.goals.join(', ')}</span>
						</li>
					))}
				</ul>
			)}
		</div>
	)
}

/** The score, the clock and the numbers of the match. */
export default function Scoreboard({ analysis, names, about, coaches, clock, phase, live, onEditTeams, onClock, onPhase }: Props) {
	const { score } = analysis
	const penalties = shootoutScore(analysis.events)
	const played = analysis.events.some((event) => !event.provisional)
	const facts = [...about, analysis.attendance ? m.matchAttendance({ count: formatCount(analysis.attendance) }) : null].filter(Boolean)

	return (
		<section className="relative shrink-0 rounded-xl border border-border/60 bg-card px-4 py-3">
			{facts.length > 0 && (
				<p dir="auto" className="truncate px-8 pb-1 text-center text-xs leading-5 text-muted-foreground">
					{facts.join(' · ')}
				</p>
			)}
			<Tooltip>
				<TooltipTrigger asChild>
					<button
						type="button"
						aria-label={m.matchTeams()}
						onClick={onEditTeams}
						className="absolute end-2 top-2 flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/80 focus-visible:outline-none">
						<Pencil className="h-3.5 w-3.5" />
					</button>
				</TooltipTrigger>
				<TooltipContent side="bottom">{m.matchTeams()}</TooltipContent>
			</Tooltip>

			{/* Home is on the left whatever way the app reads: that is how a scoreboard is read. */}
			<div dir="ltr" className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-x-4 @[640px]/match:gap-x-6">
				<Team side="home" name={names.home} coach={coaches.home} analysis={analysis} />
				<div className="flex flex-col items-center gap-1">
					<p className="flex h-10 items-center gap-2.5 text-4xl font-semibold tracking-[-0.03em] tabular-nums">
						<span className="sr-only">
							{m.matchScoreLabel({ home: names.home, homeGoals: String(score.home), away: names.away, awayGoals: String(score.away) })}
						</span>
						<span aria-hidden>{score.home}</span>
						<span aria-hidden className="text-2xl font-normal text-muted-foreground/60">
							–
						</span>
						<span aria-hidden>{score.away}</span>
					</p>
					{penalties && (
						<p className="text-xs text-muted-foreground tabular-nums">
							{m.matchShootoutScore({ home: String(penalties.home), away: String(penalties.away) })}
						</p>
					)}
					{live ? (
						<div className="flex flex-col items-center gap-1 @[640px]/match:flex-row">
							<ClockControl clock={clock} phase={phase} onSet={onClock} />
							<NextPhaseButton phase={phase} onMark={onPhase} />
						</div>
					) : (
						phase !== 'before' && <p className="text-xs leading-5 text-muted-foreground">{phaseLabel[phase]()}</p>
					)}
				</div>
				<Team side="away" name={names.away} coach={coaches.away} analysis={analysis} />
			</div>

			{played && (
				<div dir="ltr" className="mt-3 border-t border-border/45 pt-2.5">
					<MatchStats stats={analysis.stats} home={names.home} away={names.away} />
				</div>
			)}
		</section>
	)
}
