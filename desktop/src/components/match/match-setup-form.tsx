import { ArrowLeftRight, ChevronRight } from 'lucide-react'
import { useId, useState } from 'react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '~/components/ui/collapsible'
import { Input } from '~/components/ui/input'
import { Textarea } from '~/components/ui/textarea'
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip'
import { teamProfile } from '~/lib/match/teams'
import type { MatchSetup, Side } from '~/lib/match/types'
import { cn } from '~/lib/style'
import { m } from '~/paraglide/messages.js'
import { parseSquad, squadText } from './squad'

const eyebrow = 'block text-[11px] leading-4 font-medium tracking-[0.08em] text-muted-foreground uppercase'

interface Props {
	setup: MatchSetup
	onChange: (setup: MatchSetup) => void
	disabled?: boolean
	/** The squads are folded away unless they are what one came for. */
	showSquads?: boolean
}

/** Who plays, where and for what: the more of it is known, the better the narration is understood. */
export default function MatchSetupForm({ setup, onChange, disabled, showSquads = false }: Props) {
	const id = useId()
	const [squadsOpen, setSquadsOpen] = useState(showSquads)
	const stadium = setup.home.name.trim() ? teamProfile(setup.home.name).stadium : null
	const players = setup.home.players.length + setup.away.players.length

	const rename = (side: Side, name: string) => onChange({ ...setup, [side]: { ...setup[side], name } })

	return (
		<fieldset disabled={disabled} className="flex w-full min-w-0 flex-col gap-3 text-start">
			<div className="grid grid-cols-[minmax(0,1fr)_2.5rem_minmax(0,1fr)] items-end gap-x-1.5">
				<div className="space-y-1.5">
					<label htmlFor={`${id}-home`} className={eyebrow}>
						{m.matchHome()}
					</label>
					<Input
						id={`${id}-home`}
						dir="auto"
						value={setup.home.name}
						onChange={(event) => rename('home', event.target.value)}
						placeholder={m.matchTeamExample({ team: 'Benfica' })}
						autoComplete="off"
						spellCheck={false}
						className="h-10"
					/>
				</div>
				<div className="flex flex-col items-center gap-1.5">
					<span aria-hidden className="text-xs leading-4 text-muted-foreground">
						{m.matchVersus()}
					</span>
					<Tooltip>
						<TooltipTrigger asChild>
							<button
								type="button"
								aria-label={m.matchSwapTeams()}
								onClick={() => onChange({ ...setup, home: setup.away, away: setup.home })}
								className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/80 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50">
								<ArrowLeftRight className="h-4 w-4" />
							</button>
						</TooltipTrigger>
						<TooltipContent side="bottom">{m.matchSwapTeams()}</TooltipContent>
					</Tooltip>
				</div>
				<div className="space-y-1.5">
					<label htmlFor={`${id}-away`} className={eyebrow}>
						{m.matchAway()}
					</label>
					<Input
						id={`${id}-away`}
						dir="auto"
						value={setup.away.name}
						onChange={(event) => rename('away', event.target.value)}
						placeholder={m.matchTeamExample({ team: 'Sporting' })}
						autoComplete="off"
						spellCheck={false}
						className="h-10"
					/>
				</div>
			</div>

			<div className="grid grid-cols-2 gap-3">
				<div className="min-w-0 space-y-1.5">
					<label htmlFor={`${id}-competition`} className={eyebrow}>
						{m.matchCompetition()}
					</label>
					<Input
						id={`${id}-competition`}
						dir="auto"
						value={setup.competition}
						onChange={(event) => onChange({ ...setup, competition: event.target.value })}
						placeholder={m.matchOptional()}
						autoComplete="off"
						className="h-10"
					/>
				</div>
				<div className="min-w-0 space-y-1.5">
					<label htmlFor={`${id}-stadium`} className={eyebrow}>
						{m.matchStadium()}
					</label>
					<Input
						id={`${id}-stadium`}
						dir="auto"
						value={setup.stadium}
						onChange={(event) => onChange({ ...setup, stadium: event.target.value })}
						placeholder={stadium ?? m.matchOptional()}
						autoComplete="off"
						className="h-10"
					/>
				</div>
			</div>

			<Collapsible open={squadsOpen} onOpenChange={setSquadsOpen}>
				<CollapsibleTrigger className="group -ms-1.5 flex cursor-pointer items-center gap-1.5 rounded-lg px-1.5 py-1 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/80 focus-visible:outline-none">
					<ChevronRight className="h-3.5 w-3.5 transition-transform duration-150 group-data-[state=open]:rotate-90 rtl:rotate-180" />
					{m.matchSquads()}
					<span className="font-normal text-muted-foreground/80">
						· {players > 0 ? m.matchSquadCount({ count: String(players) }) : m.matchOptional().toLowerCase()}
					</span>
				</CollapsibleTrigger>
				<CollapsibleContent className="pt-1.5">
					<p className="mb-2.5 text-xs leading-relaxed text-muted-foreground">{m.matchSquadsHint()}</p>
					<div className="grid grid-cols-2 gap-3">
						<Squad side="home" setup={setup} onChange={onChange} />
						<Squad side="away" setup={setup} onChange={onChange} />
					</div>
				</CollapsibleContent>
			</Collapsible>
		</fieldset>
	)
}

const sameNames = (a: string[], b: string[]) => a.length === b.length && a.every((name, index) => name === b[index])

function Squad({ side, setup, onChange }: { side: Side; setup: MatchSetup; onChange: (setup: MatchSetup) => void }) {
	const id = useId()
	const team = setup[side]
	const [typed, setTyped] = useState(() => squadText(team.players))
	// What was pasted stays as pasted while it still says the same names; swapping the teams shows the other squad.
	const text = sameNames(parseSquad(typed), team.players) ? typed : squadText(team.players)
	const name = team.name.trim() || (side === 'home' ? m.matchHome() : m.matchAway())

	return (
		<div className="min-w-0 space-y-1.5">
			<label htmlFor={id} className={cn(eyebrow, 'flex items-baseline justify-between gap-2')}>
				<span className="truncate">{m.matchSquadOf({ team: name })}</span>
				{team.players.length > 0 && <span className="shrink-0 tabular-nums">{team.players.length}</span>}
			</label>
			<Textarea
				id={id}
				dir="auto"
				value={text}
				onChange={(event) => {
					setTyped(event.target.value)
					onChange({ ...setup, [side]: { ...team, players: parseSquad(event.target.value) } })
				}}
				placeholder={m.matchSquadPlaceholder()}
				spellCheck={false}
				className="h-28 resize-none rounded-xl border-input/60 bg-muted/40 px-3.5 py-2 text-sm leading-5 shadow-xs focus-visible:bg-card focus-visible:ring-2 focus-visible:ring-ring/80 disabled:opacity-50"
			/>
		</div>
	)
}
