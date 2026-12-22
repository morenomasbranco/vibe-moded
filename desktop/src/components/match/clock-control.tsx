import { ChevronDown, Clock } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { NativeSelect } from '~/components/ui/native-select'
import { Popover, PopoverContent, PopoverTrigger } from '~/components/ui/popover'
import type { MatchEventKind, MatchMinute, MatchPhase } from '~/lib/match/types'
import { m } from '~/paraglide/messages.js'
import { minuteLabel } from './event-text'
import { phaseLabel } from './labels'

/** What the user can say the match is now, when the narration did not. */
export interface PhaseStep {
	kind: MatchEventKind
	minute: number
	label: () => string
}

const STEPS: Partial<Record<MatchPhase, PhaseStep>> = {
	before: { kind: 'kickoff', minute: 1, label: m.matchNextKickoff },
	first: { kind: 'halftime', minute: 45, label: m.matchNextHalftime },
	halftime: { kind: 'secondHalf', minute: 46, label: m.matchNextSecondHalf },
	second: { kind: 'fulltime', minute: 90, label: m.matchNextFulltime },
	extraFirst: { kind: 'fulltime', minute: 120, label: m.matchNextFulltime },
	extraSecond: { kind: 'fulltime', minute: 120, label: m.matchNextFulltime },
	shootout: { kind: 'fulltime', minute: 120, label: m.matchNextFulltime },
}

const CLOCK_PHASES: MatchPhase[] = ['first', 'halftime', 'second', 'extraFirst', 'extraSecond', 'shootout']
/** The clock only runs, and only says a minute, while there is play. */
const RUNNING = new Set<MatchPhase>(['first', 'second', 'extraFirst', 'extraSecond'])
/** Where each phase's clock starts, offered when the phase is chosen. */
const STARTS: Partial<Record<MatchPhase, number>> = { first: 1, halftime: 45, second: 46, extraFirst: 91, extraSecond: 106, shootout: 120 }

/** The minutes each phase can be in, a long added time included; a break has just the one. */
const RANGES: Partial<Record<MatchPhase, [number, number]>> = { first: [0, 65], second: [45, 115], extraFirst: [90, 115], extraSecond: [105, 135] }

/** The phase the clock is most likely in when it is being set right. */
function phaseToSet(phase: MatchPhase, minute: number): MatchPhase {
	if (CLOCK_PHASES.includes(phase)) return phase
	// Over, says the summary; it is being put back to where it was.
	if (phase === 'finished') return minute > 90 ? 'extraSecond' : 'second'
	return 'first'
}

/** The next moment of the match, one tap away: the narration may never say it in so many words. */
export function NextPhaseButton({ phase, onMark }: { phase: MatchPhase; onMark: (step: PhaseStep) => void }) {
	const pressedAt = useRef(0)
	const step = STEPS[phase]
	if (!step) return null
	/** Pressed, it becomes the button of the next phase: a double click must not mark that one too. */
	function mark(marked: PhaseStep) {
		const now = Date.now()
		if (now - pressedAt.current > 1200) onMark(marked)
		pressedAt.current = now
	}
	return (
		<Button variant="outline" size="sm" title={m.matchNextHint()} onClick={() => mark(step)} className="h-7 rounded-full px-3 text-xs font-medium">
			{step.label()}
		</Button>
	)
}

/** The match clock; pressed, it asks what minute the match is really in. */
export function ClockControl({ clock, phase, onSet }: { clock: MatchMinute | null; phase: MatchPhase; onSet: (phase: MatchPhase, minute: number) => void }) {
	const id = useId()
	const [open, setOpen] = useState(false)
	const [draft, setDraft] = useState<{ phase: MatchPhase; minute: string }>({ phase: 'first', minute: '' })
	const minute = Number.parseInt(draft.minute, 10)
	const [least, most] = RANGES[draft.phase] ?? [0, 135]
	const valid = Number.isInteger(minute) && minute >= least && minute <= most

	return (
		<Popover
			open={open}
			onOpenChange={(next) => {
				if (next) {
					const now = phaseToSet(clock?.phase ?? phase, clock?.minute ?? 0)
					setDraft({ phase: now, minute: String(clock?.minute || (STARTS[now] ?? 1)) })
				}
				setOpen(next)
			}}>
			<PopoverTrigger asChild>
				<button
					type="button"
					aria-label={
						clock
							? `${RUNNING.has(clock.phase) ? `${minuteLabel(clock)} ` : ''}${phaseLabel[clock.phase]()}. ${m.matchClockAdjust()}`
							: m.matchClockAdjust()
					}
					title={m.matchClockAdjust()}
					// The second click of a double click on "Fim", which is gone after the first and leaves the clock under the pointer.
					onClick={(event) => event.detail > 1 && event.preventDefault()}
					className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-xs whitespace-nowrap text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/80 focus-visible:outline-none">
					{clock ? (
						<>
							{RUNNING.has(clock.phase) && (
								<span className="relative flex h-1.5 w-1.5">
									<span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500/60 motion-reduce:animate-none" />
									<span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-500" />
								</span>
							)}
							{RUNNING.has(clock.phase) && <span className="text-sm font-semibold text-foreground tabular-nums">{minuteLabel(clock)}</span>}
							{phaseLabel[clock.phase]()}
						</>
					) : (
						<>
							<Clock className="h-3.5 w-3.5" />
							{phase === 'before' ? m.matchClockUnknown() : phaseLabel[phase]()}
						</>
					)}
					<ChevronDown className="h-3 w-3 opacity-60" />
				</button>
			</PopoverTrigger>
			<PopoverContent align="center" className="w-72 rounded-2xl p-4">
				<form
					onSubmit={(event) => {
						event.preventDefault()
						if (!valid) return
						onSet(draft.phase, minute)
						setOpen(false)
					}}
					className="space-y-3">
					<div className="space-y-1.5">
						<label htmlFor={`${id}-minute`} className="block text-sm font-medium">
							{m.matchClockIs()}
						</label>
						<div className="flex gap-2">
							<Input
								id={`${id}-minute`}
								inputMode="numeric"
								autoFocus
								value={draft.minute}
								aria-invalid={draft.minute !== '' && !valid}
								onFocus={(event) => event.target.select()}
								onChange={(event) => setDraft({ ...draft, minute: event.target.value.replace(/\D/g, '').slice(0, 3) })}
								className="h-10 w-16 text-center tabular-nums"
							/>
							<NativeSelect
								aria-label={m.matchClockPhase()}
								value={draft.phase}
								onChange={(event) => {
									const next = event.target.value as MatchPhase
									setDraft({ phase: next, minute: String(STARTS[next] ?? draft.minute) })
								}}
								className="h-10 min-w-0 flex-1 px-2.5">
								{CLOCK_PHASES.map((option) => (
									<option key={option} value={option}>
										{phaseLabel[option]()}
									</option>
								))}
							</NativeSelect>
						</div>
					</div>
					<Button type="submit" size="sm" disabled={!valid} className="w-full">
						{m.matchClockSet()}
					</Button>
				</form>
			</PopoverContent>
		</Popover>
	)
}
