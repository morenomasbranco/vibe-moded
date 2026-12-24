import { useId, useState } from 'react'
import { Textarea } from '~/components/ui/textarea'
import { parseSquad, squadText } from '~/lib/match/squad'
import type { MatchSetup, Side } from '~/lib/match/types'
import { cn } from '~/lib/style'
import { m } from '~/paraglide/messages.js'
import { eyebrow } from './parts'

interface Props {
	setup: MatchSetup
	onChange: (setup: MatchSetup) => void
}

/** The elevens side by side, and the substitutes under them. */
export default function SquadsFields({ setup, onChange }: Props) {
	const field = (side: Side, part: 'players' | 'bench') => {
		const team = setup[side]
		const name = team.name.trim() || (side === 'home' ? m.matchHome() : m.matchAway())
		return (
			<Names
				label={part === 'players' ? m.matchSquadOf({ team: name }) : m.matchBenchOf({ team: name })}
				names={team[part] ?? []}
				onChange={(names) => onChange({ ...setup, [side]: { ...team, [part]: names } })}
				className={part === 'players' ? 'h-36' : 'h-28'}
			/>
		)
	}
	return (
		<>
			<p className="mb-2.5 text-xs leading-relaxed text-muted-foreground">{m.matchSquadsHint()}</p>
			<div className="grid grid-cols-2 gap-3">
				{field('home', 'players')}
				{field('away', 'players')}
				{field('home', 'bench')}
				{field('away', 'bench')}
			</div>
		</>
	)
}

const sameNames = (a: string[], b: string[]) => a.length === b.length && a.every((name, index) => name === b[index])

function Names({ label, names, onChange, className }: { label: string; names: string[]; onChange: (names: string[]) => void; className: string }) {
	const id = useId()
	const [typed, setTyped] = useState(() => squadText(names))
	// What was pasted stays as pasted while it still says the same names; swapping the teams shows the other squad.
	const text = sameNames(parseSquad(typed), names) ? typed : squadText(names)

	return (
		<div className="min-w-0 space-y-1.5">
			<label htmlFor={id} className={cn(eyebrow, 'flex items-baseline justify-between gap-2')}>
				<span className="truncate">{label}</span>
				{names.length > 0 && <span className="shrink-0 tabular-nums">{names.length}</span>}
			</label>
			<Textarea
				id={id}
				dir="auto"
				value={text}
				onChange={(event) => {
					setTyped(event.target.value)
					onChange(parseSquad(event.target.value))
				}}
				placeholder={m.matchSquadPlaceholder()}
				spellCheck={false}
				className={cn(
					'resize-none rounded-xl border-input/60 bg-muted/40 px-3.5 py-2 text-sm leading-5 shadow-xs focus-visible:bg-card focus-visible:ring-2 focus-visible:ring-ring/80 disabled:opacity-50',
					className,
				)}
			/>
		</div>
	)
}
