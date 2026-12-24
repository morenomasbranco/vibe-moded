import { animate, useReducedMotion } from 'framer-motion'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { memo, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { SoccerBall } from '~/icons/soccer-ball'
import { BASE } from '~/lib/match/clock'
import { matchColours } from '~/lib/match/colours'
import { CONFIG_KEYS } from '~/lib/config-keys'
import { usePersisted } from '~/lib/config-store'
import type { MatchAnalysis, MatchEvent, MomentumPoint, Side } from '~/lib/match/types'
import { cn } from '~/lib/style'
import { m } from '~/paraglide/messages.js'
import { describeEvent, minuteLabel, type TeamLabels } from './event-text'
import { curveThrough, goalMarks, halvesOf, placeOf, stretchesOf, ticksOf, type GoalMark } from './momentum-shape'
import { ToolButton } from './parts'

interface Props {
	analysis: MatchAnalysis
	/** As on the scoreboard. */
	names: Record<Side, string>
	teams: TeamLabels
	live: boolean
}

/** Room for the first and the last label of the axis. */
const MARGIN = 12
/** The strip where the goals of each side stand. */
const GOALS = 18
const AXIS = 20
/** Two labels closer than this would touch. */
const LABEL = 24
/** A quiet match does not fill the chart. */
const LEAST = 0.6
const shareOf = ({ value }: MomentumPoint) => Math.round(Math.abs(value) * 100)
/** Less than this out of 100 is nobody's. */
const EVEN = 5
/** Said when the pointer is on their minute. */
const TELLING = new Set<MatchEvent['kind']>(['goal', 'disallowedGoal', 'penaltyAwarded', 'penaltyMissed', 'redCard', 'chance', 'shot', 'corner'])

/** Up for the home team and down for the visitors, as on the chart: the colour is not all there is to tell them by. */
function SideArrow({ side, colour, className }: { side: Side; colour: string; className?: string }) {
	return (
		<svg aria-hidden viewBox="0 0 8 7" className={cn('h-[7px] w-2 shrink-0', className)}>
			<path d={side === 'home' ? 'M4 0 8 7H0z' : 'M4 7 0 0h8z'} fill={colour} />
		</svg>
	)
}

/** The width it is given and the height of the window, as they change. */
function useRoom() {
	const ref = useRef<HTMLDivElement>(null)
	const [room, setRoom] = useState({ width: 640, window: 800 })
	useLayoutEffect(() => {
		const element = ref.current
		if (!element) return
		const measure = () =>
			setRoom((last) => {
				const next = { width: element.clientWidth || last.width, window: window.innerHeight }
				return next.width === last.width && next.window === last.window ? last : next
			})
		measure()
		window.addEventListener('resize', measure)
		const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
		observer?.observe(element)
		return () => {
			window.removeEventListener('resize', measure)
			observer?.disconnect()
		}
	}, [])
	return [ref, room] as const
}

/** The points on their way from where they were: a new minute grows out of the one before. */
function useGliding(points: MomentumPoint[], glide: boolean): MomentumPoint[] {
	const [shown, setShown] = useState(points)
	const current = useRef(points)
	useEffect(() => {
		const show = (next: MomentumPoint[]) => {
			current.current = next
			setShown(next)
		}
		const start = current.current
		// Most of what is said changes nothing here.
		const same = start.length === points.length && points.every(({ value }, index) => value === start[index].value)
		if (!glide || start.length === 0 || same) {
			show(points)
			return
		}
		const from = points.map((_, index) => (start[index] ?? start[start.length - 1]).value)
		const motion = animate(0, 1, {
			duration: 0.6,
			ease: 'easeOut',
			onUpdate: (done) =>
				show(done === 1 ? points : points.map((point, index) => ({ ...point, value: from[index] + (point.value - from[index]) * done }))),
		})
		return () => motion.stop()
	}, [points, glide])
	return shown
}

/** "Momentum de ataque": who is on top, minute by minute, and the goals. */
export default memo(function MomentumChart({ analysis, names, teams, live }: Props) {
	const [hidden, setHidden] = usePersisted(CONFIG_KEYS.matchMomentumHidden, false)
	const colours = useMemo(() => {
		const { home, away } = matchColours(names.home, names.away)
		return { home: `var(--team-${home})`, away: `var(--team-${away})` }
	}, [names.home, names.away])
	const { momentum, events, phase } = analysis
	if (momentum.length === 0 && !(live && phase !== 'before' && events.length > 0)) return null

	return (
		<section aria-label={m.matchMomentum()} className="shrink-0 rounded-xl border border-border/60 bg-card px-4 pt-2.5 pb-2">
			<header className="flex min-h-7 items-center gap-x-4">
				<h3 className="me-auto min-w-0 truncate text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
					{m.matchMomentum()}
					<span className="ms-2 hidden font-normal tracking-normal normal-case @[640px]/match:inline">{m.matchMomentumSource()}</span>
				</h3>
				{!hidden && momentum.length > 0 && (
					<ul dir="ltr" className="flex min-w-0 items-center gap-x-4 text-xs">
						{(['home', 'away'] as const).map((side) => (
							<li key={side} className="flex min-w-0 items-center gap-1.5">
								<SideArrow side={side} colour={colours[side]} />
								<span dir="auto" className="truncate">
									{names[side]}
								</span>
							</li>
						))}
					</ul>
				)}
				<ToolButton label={hidden ? m.matchMomentumShow() : m.matchMomentumHide()} onClick={() => setHidden(!hidden)}>
					{hidden ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
				</ToolButton>
			</header>
			{!hidden &&
				(momentum.length > 0 ? (
					<Plot analysis={analysis} names={names} teams={teams} live={live} colours={colours} />
				) : (
					<p className="pt-1 pb-2 text-sm leading-relaxed text-muted-foreground">{m.matchMomentumNoClock()}</p>
				))}
		</section>
	)
})

function Plot({ analysis, names, teams, live, colours }: Props & { colours: Record<Side, string> }) {
	const { momentum, events, phase } = analysis
	const [ref, room] = useRoom()
	const { width } = room
	const [chosen, setChosen] = useState<number | null>(null)
	const clip = useId()
	const shown = useGliding(momentum, useReducedMotion() !== true && live)

	// While recording it shares the window with everything else: all of it is seen in the smallest, 700 high.
	const height = live ? Math.round(Math.max(28, Math.min(68, 28 + (room.window - 700) * 0.08))) : 68
	const middle = GOALS + height
	const bottom = middle + height + GOALS
	const halves = useMemo(() => {
		const given = events.filter((event) => event.kind === 'addedTime' && !event.provisional)
		return halvesOf([...momentum, ...events.filter(isTimedGoal)], given, live ? phase : null)
	}, [momentum, events, live, phase])
	const end = halves[halves.length - 1]
	const total = end.from + end.length
	const x = (at: number) => MARGIN + (at / total) * (width - 2 * MARGIN)
	const peak = Math.max(LEAST, ...shown.map(({ value }) => Math.abs(value)))
	const y = (value: number) => middle - (value / peak) * (height - 1)

	const stretches = stretchesOf(shown, halves).map((spots) => {
		const line = curveThrough(spots.map(({ at, value }) => ({ x: x(at), y: y(value) })))
		return { line, area: `${line}L${x(spots[spots.length - 1].at)} ${middle}L${x(spots[0].at)} ${middle}Z` }
	})
	const goals: Record<Side, GoalMark[]> = {
		home: goalMarks(events, 'home', halves, x, width),
		away: goalMarks(events, 'away', halves, x, width),
	}
	const heightAt = (event: MatchEvent) =>
		y(shown.find((point) => point.phase === event.phase && point.minute === event.minute && (point.added ?? 0) === (event.added ?? 0))?.value ?? 0)
	const last = shown[shown.length - 1]
	const playing = live && BASE[phase] !== undefined
	const at = chosen === null ? null : Math.min(chosen, shown.length - 1)
	const point = at === null ? null : shown[at]

	const colourOf = (one: MomentumPoint) => (shareOf(one) < EVEN ? 'var(--muted-foreground)' : one.value > 0 ? colours.home : colours.away)

	function choose(event: PointerEvent<HTMLDivElement>) {
		const pointer = event.clientX - event.currentTarget.getBoundingClientRect().left
		let nearest = 0
		for (const [index, one] of shown.entries())
			if (Math.abs(x(placeOf(halves, one)!) - pointer) < Math.abs(x(placeOf(halves, shown[nearest])!) - pointer)) nearest = index
		setChosen(nearest)
	}

	function step(event: KeyboardEvent) {
		const now = at ?? shown.length - 1
		const next = { ArrowLeft: now - 1, ArrowDown: now - 1, ArrowRight: now + 1, ArrowUp: now + 1, Home: 0, End: shown.length - 1 }[event.key]
		if (next === undefined) return
		event.preventDefault()
		setChosen(Math.max(0, Math.min(shown.length - 1, next)))
	}

	const told = (one: MomentumPoint) => {
		const share = shareOf(one)
		return share < EVEN ? m.matchMomentumEven() : `${one.value > 0 ? names.home : names.away} ${share}`
	}
	const during = (one: MomentumPoint) =>
		events.filter(
			(event) =>
				TELLING.has(event.kind) &&
				!event.provisional &&
				event.phase === one.phase &&
				event.minute === one.minute &&
				(event.added ?? 0) === (one.added ?? 0),
		)
	const read = momentum[at ?? momentum.length - 1] ?? momentum[momentum.length - 1]

	return (
		<div ref={ref} dir="ltr" className="relative select-none">
			<svg aria-hidden width={width} height={bottom + AXIS} className="block overflow-visible">
				{/* A line on the middle is nobody's: neither colour reaches it. */}
				<clipPath id={`${clip}-home`}>
					<rect x={0} y={0} width={width} height={middle - 1} />
				</clipPath>
				<clipPath id={`${clip}-away`}>
					<rect x={0} y={middle + 1} width={width} height={bottom - middle} />
				</clipPath>

				{ticksOf(halves, (LABEL * total) / (width - 2 * MARGIN)).map(({ label, at: place, line }) => (
					<g key={label + place}>
						{line && <line x1={x(place)} x2={x(place)} y1={GOALS} y2={bottom - GOALS} className="stroke-border" />}
						<text x={x(place)} y={bottom + 14} textAnchor="middle" className="fill-muted-foreground text-[11px] tabular-nums">
							{label}
						</text>
					</g>
				))}
				{halves.map(({ phase: half, from, length }) => (
					<line
						key={half}
						x1={x(from + length)}
						x2={x(from + length)}
						y1={GOALS}
						y2={bottom - GOALS}
						strokeDasharray="4 4"
						className="stroke-muted-foreground/50"
					/>
				))}

				{(['home', 'away'] as const).map((side) => (
					<g key={side} clipPath={`url(#${clip}-${side})`}>
						{stretches.map(({ line, area }, index) => (
							<g key={index}>
								<path d={area} fill={colours[side]} fillOpacity={0.5} />
								<path d={line} fill="none" stroke={colours[side]} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
							</g>
						))}
					</g>
				))}
				<line x1={x(0)} x2={x(total)} y1={middle} y2={middle} className="stroke-muted-foreground/60" />

				{(['home', 'away'] as const).map((side) =>
					goals[side].map(({ event, at: minute, x: left }) => {
						const row = side === 'home' ? 1 : bottom - GOALS + 3
						const from = side === 'home' ? row + 15 : row - 1
						return (
							<g key={event.id} data-goal={side}>
								<path
									d={`M${left + 7} ${from}L${minute} ${side === 'home' ? Math.min(heightAt(event), middle) : Math.max(heightAt(event), middle)}`}
									strokeDasharray="2 3"
									className="fill-none stroke-muted-foreground"
								/>
								<SoccerBall x={left} y={row} width={14} height={14} fill="var(--card)" className="text-foreground" />
								<text x={left + 17} y={row + 11} className="fill-foreground text-[11px] font-medium tabular-nums">
									{minuteLabel(event)}
								</text>
							</g>
						)
					}),
				)}

				{playing && point === null && (
					<circle cx={x(placeOf(halves, last)!)} cy={y(last.value)} r={4.5} strokeWidth={2} stroke="var(--card)" fill={colourOf(last)} />
				)}
				{point && (
					<>
						<line x1={x(placeOf(halves, point)!)} x2={x(placeOf(halves, point)!)} y1={GOALS} y2={bottom - GOALS} className="stroke-foreground/50" />
						<circle cx={x(placeOf(halves, point)!)} cy={y(point.value)} r={4.5} strokeWidth={2} stroke="var(--card)" fill={colourOf(point)} />
					</>
				)}
			</svg>

			{/* The whole plot answers to the pointer and to the arrow keys. */}
			<div
				role="slider"
				tabIndex={0}
				aria-label={m.matchMomentum()}
				aria-valuemin={-100}
				aria-valuemax={100}
				aria-valuenow={Math.round(read.value * 100)}
				aria-valuetext={[minuteLabel(read), told(read), ...during(read).map((event) => describeEvent(event, teams))].join(', ')}
				onPointerMove={choose}
				onPointerDown={choose}
				onPointerLeave={() => setChosen(null)}
				onKeyDown={step}
				onBlur={() => setChosen(null)}
				className="absolute inset-0 rounded-md focus-visible:ring-2 focus-visible:ring-ring/80 focus-visible:outline-none"
			/>
			{point && (
				<div
					aria-hidden
					style={{ left: x(placeOf(halves, point)!), top: GOALS }}
					className={cn(
						'pointer-events-none absolute z-10 w-max max-w-64 rounded-lg border border-border bg-popover px-2.5 py-1.5 text-xs leading-5 text-popover-foreground shadow-md',
						placeOf(halves, point)! > total / 2 ? '-translate-x-[calc(100%+10px)]' : 'translate-x-2.5',
					)}>
					<p className="text-muted-foreground tabular-nums">{minuteLabel(point)}</p>
					<p className="flex items-center gap-1.5">
						{shareOf(point) >= EVEN && (
							<SideArrow side={point.value > 0 ? 'home' : 'away'} colour={point.value > 0 ? colours.home : colours.away} />
						)}
						<span className="font-medium">{told(point)}</span>
					</p>
					{during(point)
						.slice(0, 4)
						.map((event) => (
							<p key={event.id} lang="pt-PT" className="text-muted-foreground">
								{describeEvent(event, teams)}
							</p>
						))}
				</div>
			)}
		</div>
	)
}

const isTimedGoal = (event: MatchEvent): event is MatchEvent & { minute: number } => event.kind === 'goal' && event.minute !== null && !event.provisional
