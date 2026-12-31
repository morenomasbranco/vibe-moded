import { ArrowLeftRight, ChevronRight } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '~/components/ui/collapsible'
import { Input } from '~/components/ui/input'
import { Switch } from '~/components/ui/switch'
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip'
import { usePersisted } from '~/lib/config-store'
import { squadOf } from '~/lib/match/names'
import { teamProfile } from '~/lib/match/teams'
import type { MatchSetup, Side } from '~/lib/match/types'
import { cn } from '~/lib/style'
import { m } from '~/paraglide/messages.js'
import OfficialsFields from './officials-fields'
import { eyebrow, SHOW_DETAILS } from './parts'
import PrintImport from './print-import'
import SquadsFields from './squads-fields'

const SIDES: Side[] = ['home', 'away']

interface Props {
	setup: MatchSetup
	onChange: (setup: MatchSetup) => void
	disabled?: boolean
	/** The match has begun: its squads are open, and a print of another match is a mistake. */
	started?: boolean
}

/** Who plays, where and for what: the more of it is known, the better the narration is understood. */
export default function MatchSetupForm({ setup, onChange, disabled, started = false }: Props) {
	const id = useId()
	const stadium = setup.home.name.trim() ? teamProfile(setup.home.name).stadium : null
	const players = squadOf(setup.home).length + squadOf(setup.away).length

	const rename = (side: Side, name: string) => onChange({ ...setup, [side]: { ...setup[side], name } })
	const [showDetails, setShowDetails] = usePersisted(SHOW_DETAILS, true)

	return (
		<fieldset disabled={disabled} className="flex w-full min-w-0 flex-col gap-3 text-start">
			<PrintImport setup={setup} onChange={onChange} started={started} />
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
				{SIDES.map((side) => {
					const team = setup[side]
					const name = team.name.trim()
					return (
						<div key={side} className="min-w-0 space-y-1.5">
							<label htmlFor={`${id}-coach-${side}`} className={cn(eyebrow, 'block truncate')}>
								{m.matchCoachOf({ team: name || (side === 'home' ? m.matchHome() : m.matchAway()) })}
							</label>
							<Input
								id={`${id}-coach-${side}`}
								dir="auto"
								value={team.coach ?? ''}
								onChange={(event) => onChange({ ...setup, [side]: { ...team, coach: event.target.value } })}
								placeholder={m.matchOptional()}
								autoComplete="off"
								spellCheck={false}
								className="h-10"
							/>
						</div>
					)
				})}
			</div>
			<label className="flex cursor-pointer items-center justify-between gap-3 text-[13px] text-muted-foreground">
				{m.matchShowDetails()}
				<Switch checked={showDetails} onCheckedChange={setShowDetails} />
			</label>

			<div className="space-y-1.5">
				<Section
					title={m.matchSquads()}
					summary={players > 0 ? m.matchSquadCount({ count: String(players) }) : m.matchOptional().toLowerCase()}
					defaultOpen={started}>
					<SquadsFields setup={setup} onChange={onChange} />
				</Section>
				<Section title={m.matchOfficials()} summary={setup.officials?.referee?.trim() || m.matchOptional().toLowerCase()}>
					<OfficialsFields setup={setup} onChange={onChange} />
				</Section>
			</div>
		</fieldset>
	)
}

/** Folded away, with what is in it beside its name. */
function Section({ title, summary, defaultOpen, children }: { title: string; summary: string; defaultOpen?: boolean; children: ReactNode }) {
	return (
		<Collapsible defaultOpen={defaultOpen}>
			<CollapsibleTrigger className="group -ms-1.5 flex max-w-full cursor-pointer items-center gap-1.5 rounded-lg px-1.5 py-1 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/80 focus-visible:outline-none">
				<ChevronRight className="h-3.5 w-3.5 shrink-0 transition-transform duration-150 group-data-[state=open]:rotate-90 rtl:rotate-180" />
				{title}
				<span className="truncate font-normal text-muted-foreground/80">· {summary}</span>
			</CollapsibleTrigger>
			<CollapsibleContent className="pt-1.5 pb-2">{children}</CollapsibleContent>
		</Collapsible>
	)
}
