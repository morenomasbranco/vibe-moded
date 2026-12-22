import { useId, useState, type ReactNode } from 'react'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { Input } from '~/components/ui/input'
import { NativeSelect } from '~/components/ui/native-select'
import type { Manner, MatchEventKind, ShotOutcome, Side, VarDecision } from '~/lib/match/types'
import { cn } from '~/lib/style'
import { m } from '~/paraglide/messages.js'
import { hasField, opposite, type EventField, type EventValues } from './corrections'
import { COURSE_KINDS, PLAY_KINDS, decisionLabel, kindLabel, mannerLabel, outcomeLabel } from './labels'
import SideMark from './side-mark'
import SuggestInput from './suggest-input'

interface Props {
	/** What the fields hold to begin with. */
	initial: EventValues
	/** The words the event was read from; empty for a new one. */
	quote: string
	adding: boolean
	/** Names to suggest, by side. */
	names: Record<Side, string[]>
	teams: Record<Side, string>
	onSave: (values: EventValues) => void
	onClose: () => void
}

function Field({ label, htmlFor, className, children }: { label: string; htmlFor?: string; className?: string; children: ReactNode }) {
	return (
		<div className={cn('min-w-0 space-y-1.5', className)}>
			<label htmlFor={htmlFor} className="block text-[13px] leading-4 font-medium text-foreground">
				{label}
			</label>
			{children}
		</div>
	)
}

/** An optional choice among names from a list; the first option is "not said". */
function Choice<Value extends string>({
	id,
	value,
	labels,
	onChange,
}: {
	id: string
	value: Value | undefined
	labels: Record<Value, () => string>
	onChange: (value: Value | undefined) => void
}) {
	return (
		<NativeSelect id={id} value={value ?? ''} onChange={(event) => onChange((event.target.value || undefined) as Value | undefined)} className="h-10">
			<option value="">{m.matchNotSaid()}</option>
			{(Object.keys(labels) as Value[]).map((option) => (
				<option key={option} value={option}>
					{labels[option]()}
				</option>
			))}
		</NativeSelect>
	)
}

function CheckField({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
	return (
		<label className="col-span-2 flex w-fit cursor-pointer items-center gap-2 text-sm">
			<input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="h-4 w-4 cursor-pointer accent-primary" />
			{label}
		</label>
	)
}

const digits = (text: string) => {
	const number = Number.parseInt(text.replace(/\D/g, ''), 10)
	return Number.isNaN(number) ? null : number
}

function playerLabel(kind: MatchEventKind) {
	if (kind === 'goal') return m.matchFieldScorer()
	if (kind === 'penaltyAwarded' || kind === 'penaltyMissed') return m.matchFieldTaker()
	return kind === 'substitution' ? m.matchFieldIn() : m.matchFieldPlayer()
}

function otherLabel(kind: MatchEventKind) {
	if (kind === 'goal') return m.matchFieldAssist()
	return kind === 'substitution' ? m.matchFieldOut() : m.matchFieldGoalkeeper()
}

/** Puts an event right, or adds one the narration missed. */
export default function EventEditor({ initial, quote, adding, names, teams, onSave, onClose }: Props) {
	const id = useId()
	const [values, setValues] = useState(initial)
	const set = (patch: Partial<EventValues>) => setValues((current) => ({ ...current, ...patch }))
	const has = (field: EventField) => hasField(values.kind, field, values.outcome)
	/** Own side first; without a side, everyone. */
	const suggest = (side: Side | null) => (side ? [...names[side], ...names[opposite(side)]] : [...names.home, ...names.away])
	const scorerSide = values.side && values.ownGoal && values.kind === 'goal' ? opposite(values.side) : values.side
	const secondSide = values.side && has('outcome') ? opposite(values.side) : values.side

	return (
		<Dialog open onOpenChange={(open) => !open && onClose()}>
			<DialogContent className="max-w-md rounded-2xl" {...(quote ? {} : { 'aria-describedby': undefined })}>
				<DialogHeader>
					<DialogTitle>{adding ? m.matchAddEvent() : m.matchEditEvent()}</DialogTitle>
					{quote && (
						<DialogDescription lang="pt-PT" className="line-clamp-3 pt-1 text-[13px]">
							«{quote}»
						</DialogDescription>
					)}
				</DialogHeader>
				<form
					onSubmit={(event) => {
						event.preventDefault()
						onSave(values)
					}}>
					<div className="grid grid-cols-2 gap-x-3 gap-y-4">
						<Field label={m.matchFieldKind()} htmlFor={`${id}-kind`}>
							<NativeSelect
								id={`${id}-kind`}
								value={values.kind}
								onChange={(event) => set({ kind: event.target.value as MatchEventKind })}
								className="h-10">
								<optgroup label={m.matchGroupPlay()}>
									{PLAY_KINDS.map((kind) => (
										<option key={kind} value={kind}>
											{kindLabel[kind]()}
										</option>
									))}
								</optgroup>
								<optgroup label={m.matchGroupPhases()}>
									{COURSE_KINDS.map((kind) => (
										<option key={kind} value={kind}>
											{kindLabel[kind]()}
										</option>
									))}
								</optgroup>
							</NativeSelect>
						</Field>
						<Field label={m.matchFieldMinute()} htmlFor={`${id}-minute`}>
							<div className="flex items-center gap-1.5">
								<Input
									id={`${id}-minute`}
									inputMode="numeric"
									maxLength={3}
									value={values.minute ?? ''}
									onChange={(event) => set({ minute: digits(event.target.value) })}
									className="h-10 px-2 text-center tabular-nums"
								/>
								<span aria-hidden className="text-sm text-muted-foreground">
									+
								</span>
								<Input
									aria-label={m.matchFieldAdded()}
									title={m.matchFieldAdded()}
									inputMode="numeric"
									maxLength={2}
									disabled={values.minute === null}
									value={values.added ?? ''}
									onChange={(event) => set({ added: digits(event.target.value) })}
									className="h-10 px-2 text-center tabular-nums"
								/>
							</div>
						</Field>

						{has('side') && (
							<fieldset className="col-span-2 min-w-0 space-y-1.5">
								<legend className="mb-1.5 text-[13px] leading-4 font-medium">
									{values.kind === 'goal' ? m.matchFieldGoalFor() : m.matchFieldTeam()}
								</legend>
								<div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-1 rounded-xl border border-input/60 bg-muted/40 p-1">
									{(
										[
											['home', teams.home],
											['away', teams.away],
											[null, m.matchNoTeam()],
										] as const
									).map(([side, name]) => (
										<label
											key={side ?? 'none'}
											className="flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2.5 text-sm text-muted-foreground transition-colors hover:text-foreground has-checked:bg-background has-checked:font-medium has-checked:text-foreground has-checked:shadow-sm has-focus-visible:ring-2 has-focus-visible:ring-ring/80 dark:has-checked:bg-accent">
											<input
												type="radio"
												name={`${id}-side`}
												checked={values.side === side}
												onChange={() => set({ side })}
												className="sr-only"
											/>
											{side && <SideMark side={side} />}
											<span className="truncate">{name}</span>
										</label>
									))}
								</div>
							</fieldset>
						)}

						{has('player') && (
							<Field label={playerLabel(values.kind)} htmlFor={`${id}-player`} className={EDITS_TWO.has(values.kind) ? undefined : 'col-span-2'}>
								<SuggestInput
									id={`${id}-player`}
									lang="pt-PT"
									value={values.player ?? ''}
									onChange={(player) => set({ player: player || null })}
									suggestions={suggest(scorerSide)}
									className="h-10"
								/>
							</Field>
						)}
						{EDITS_TWO.has(values.kind) && has('otherPlayer') && (
							<Field label={otherLabel(values.kind)} htmlFor={`${id}-other`}>
								<SuggestInput
									id={`${id}-other`}
									lang="pt-PT"
									value={values.otherPlayer ?? ''}
									onChange={(otherPlayer) => set({ otherPlayer: otherPlayer || null })}
									suggestions={suggest(values.side)}
									disabled={values.kind === 'goal' && values.ownGoal}
									className="h-10"
								/>
							</Field>
						)}
						{has('manner') && (
							<Field label={m.matchFieldManner()} htmlFor={`${id}-manner`} className={has('outcome') ? undefined : 'col-span-2'}>
								<Choice<Manner> id={`${id}-manner`} value={values.manner} labels={mannerLabel} onChange={(manner) => set({ manner })} />
							</Field>
						)}
						{has('outcome') && (
							<Field
								label={m.matchFieldOutcome()}
								htmlFor={`${id}-outcome`}
								className={has('manner') || has('otherPlayer') ? undefined : 'col-span-2'}>
								<Choice<ShotOutcome>
									id={`${id}-outcome`}
									value={values.outcome}
									labels={outcomeLabel}
									onChange={(outcome) => set({ outcome })}
								/>
							</Field>
						)}
						{!EDITS_TWO.has(values.kind) && has('otherPlayer') && (
							<Field label={otherLabel(values.kind)} htmlFor={`${id}-other`} className={has('manner') ? 'col-span-2' : undefined}>
								<SuggestInput
									id={`${id}-other`}
									lang="pt-PT"
									value={values.otherPlayer ?? ''}
									onChange={(otherPlayer) => set({ otherPlayer: otherPlayer || null })}
									suggestions={suggest(secondSide)}
									className="h-10"
								/>
							</Field>
						)}
						{has('decision') && (
							<Field label={m.matchFieldDecision()} htmlFor={`${id}-decision`} className="col-span-2">
								<Choice<VarDecision>
									id={`${id}-decision`}
									value={values.decision}
									labels={decisionLabel}
									onChange={(decision) => set({ decision })}
								/>
							</Field>
						)}
						{has('count') && (
							<Field
								label={values.kind === 'addedTime' ? m.matchFieldMinutesGiven() : m.matchFieldSpectators()}
								htmlFor={`${id}-count`}
								className="col-span-2">
								<Input
									id={`${id}-count`}
									inputMode="numeric"
									maxLength={7}
									value={values.count ?? ''}
									onChange={(event) => set({ count: digits(event.target.value) ?? undefined })}
									className="h-10 tabular-nums"
								/>
							</Field>
						)}
						{has('ownGoal') && (
							<CheckField
								label={m.matchFieldOwnGoal()}
								checked={Boolean(values.ownGoal)}
								onChange={(ownGoal) => set({ ownGoal, ...(ownGoal ? { otherPlayer: null } : {}) })}
							/>
						)}
						{has('secondYellow') && (
							<CheckField
								label={m.matchFieldSecondYellow()}
								checked={Boolean(values.secondYellow)}
								onChange={(secondYellow) => set({ secondYellow })}
							/>
						)}
					</div>
					<DialogFooter className="mt-6">
						<Button type="button" variant="ghost" size="sm" onClick={onClose}>
							{m.cancel()}
						</Button>
						<Button type="submit" size="sm">
							{adding ? m.matchAdd() : m.matchSave()}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	)
}

/** Kinds that are about two players of the same side: scorer and assist, on and off. */
const EDITS_TWO = new Set<MatchEventKind>(['goal', 'substitution'])
