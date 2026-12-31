import { ChevronRight, RotateCw, Search } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Spinner } from '~/components/ui/spinner'
import { dayOf, groupsOf, isSameMatch, searchFixtures, type Fixture } from '~/lib/match/fixtures/fixtures'
import { loadFixtures, useFixtures } from '~/lib/match/fixtures/site'
import { offerFixture } from '~/lib/match/print/inbox'
import type { MatchSetup } from '~/lib/match/types'
import { cn } from '~/lib/style'
import { m } from '~/paraglide/messages.js'
import { getLocale } from '~/paraglide/runtime.js'
import { ToolButton } from './parts'

const DAY = 24 * 3600e3
/** Up to this many, looking is quicker than searching. */
const FEW = 8

const locale = () => (getLocale().startsWith('pt') ? 'pt-PT' : getLocale())
const clock = (time: number) => new Date(time).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })

/** "sáb 2": in Portuguese the short name of a day is as long as the day itself. */
function shortDay(time: number) {
	const day = new Date(time)
	return `${day.toLocaleDateString(locale(), { weekday: 'long' }).slice(0, 3)} ${day.getDate()}`
}

const PLACES: Record<string, () => string> = {
	'gb-eng': m.matchCountryEngland,
	'gb-sct': m.matchCountryScotland,
	eu: m.matchCountryEurope,
	un: m.matchCountryWorld,
}

function countryName(code: string) {
	if (PLACES[code]) return PLACES[code]()
	try {
		return new Intl.DisplayNames([locale()], { type: 'region' }).of(code.toUpperCase()) ?? code
	} catch {
		return code
	}
}

/**
 * The matches to come, a day at a time: one click puts its teams, its competition and its ground in the form.
 * Beside the form it is as tall as it, and what does not fit scrolls: its place has to be `relative`.
 */
export default function FixtureList({ setup, disabled }: { setup: MatchSetup; disabled?: boolean }) {
	const id = useId()
	const { state, fixtures } = useFixtures()
	const [open, setOpen] = useState(false)
	const [picked, setPicked] = useState<string | null>(null)
	const [search, setSearch] = useState('')

	const today = dayOf(Date.now())
	const days = useMemo(() => {
		const byDay = new Map<string, Fixture[]>()
		for (const fixture of fixtures) byDay.set(dayOf(fixture.start), [...(byDay.get(dayOf(fixture.start)) ?? []), fixture])
		return [...byDay].map(([day, matches]) => ({ day, matches }))
	}, [fixtures])
	// Today, or the first day with a match in it.
	const day = days.find((one) => one.day === picked) ?? days.find((one) => one.day >= today) ?? days[0]
	const searching = search.trim().length > 0
	const shown = useMemo(() => (searching ? searchFixtures(fixtures, search) : (day?.matches ?? [])), [searching, fixtures, search, day])
	const groups = useMemo(() => groupsOf(shown, countryName), [shown])

	const dayName = (time: number) => {
		if (dayOf(time) === today) return m.matchFixturesToday()
		return dayOf(time) === dayOf(Date.now() + DAY) ? m.matchFixturesTomorrow() : shortDay(time)
	}

	return (
		<section
			aria-label={m.matchFixtures()}
			className="flex min-h-0 min-w-0 flex-col rounded-[1.25rem] border border-border bg-muted/30 @4xl:absolute @4xl:inset-0">
			<div className="flex items-center gap-1 py-2.5 ps-5 pe-3">
				{/* In a narrow window it is above the form and folded away; beside the form it is always open. */}
				<button
					type="button"
					aria-expanded={open}
					aria-controls={`${id}-list`}
					onClick={() => setOpen(!open)}
					className="flex h-7 min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded-lg text-start text-sm font-medium text-foreground focus-visible:ring-2 focus-visible:ring-ring/80 focus-visible:outline-none @4xl:hidden">
					<ChevronRight className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-150', open && 'rotate-90')} />
					<span className="truncate">{m.matchFixtures()}</span>
					{day && (
						<span className="shrink-0 font-normal text-muted-foreground tabular-nums">
							· {dayName(day.matches[0].start)} ({day.matches.length})
						</span>
					)}
				</button>
				<h2 className="hidden min-w-0 flex-1 truncate text-sm font-medium text-foreground @4xl:block">{m.matchFixtures()}</h2>
				<ToolButton label={m.matchFixturesRefresh()} disabled={state === 'loading'} onClick={() => void loadFixtures(true)}>
					{state === 'loading' ? <Spinner className="h-3.5 w-3.5" /> : <RotateCw className="h-3.5 w-3.5" />}
				</ToolButton>
			</div>

			<div id={`${id}-list`} className={cn('min-h-0 flex-1 flex-col gap-3 px-5 pb-5 @4xl:flex', open ? 'flex' : 'hidden')}>
				{state === 'failed' && (
					<p role="alert" className="text-xs leading-relaxed text-amber-700 dark:text-amber-400">
						{m.matchFixturesFailed()}{' '}
						<button
							type="button"
							onClick={() => void loadFixtures(true)}
							className="cursor-pointer rounded font-medium text-foreground underline underline-offset-2 hover:no-underline focus-visible:ring-2 focus-visible:ring-ring/80 focus-visible:outline-none">
							{m.matchFixturesRetry()}
						</button>
					</p>
				)}
				{fixtures.length === 0 && state !== 'failed' && (
					<p className="text-xs text-muted-foreground">{state === 'loading' ? m.matchFixturesLoading() : m.matchFixturesNone()}</p>
				)}

				{fixtures.length > FEW && (
					<div className="relative">
						<Search aria-hidden className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
						<Input
							value={search}
							onChange={(event) => setSearch(event.target.value)}
							placeholder={m.matchFixturesSearch()}
							aria-label={m.matchFixturesSearch()}
							autoComplete="off"
							spellCheck={false}
							className="h-9 ps-8 text-[13px]"
						/>
					</div>
				)}
				{!searching && days.length > 1 && (
					<div role="group" aria-label={m.matchFixturesDay()} className="flex flex-wrap gap-1">
						{days.map(({ day: name, matches }) => (
							<button
								key={name}
								type="button"
								aria-pressed={name === day?.day}
								onClick={() => setPicked(name)}
								className={cn(
									'cursor-pointer rounded-full px-2.5 py-1 text-xs whitespace-nowrap transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring/80 focus-visible:outline-none',
									name === day?.day
										? 'bg-foreground font-medium text-background'
										: 'text-muted-foreground hover:bg-muted hover:text-foreground',
								)}>
								{dayName(matches[0].start)}
							</button>
						))}
					</div>
				)}

				{fixtures.length > 0 && shown.length === 0 && <p className="text-xs text-muted-foreground">{m.matchFixturesNoMatch()}</p>}
				{groups.length > 0 && (
					<div className="-mx-2 max-h-80 min-h-0 space-y-3 overflow-y-auto overscroll-contain px-2 @4xl:max-h-none">
						{groups.map(({ key, competition, country, fixtures: matches }) => (
							<div key={key}>
								<h3 className="px-2 pb-1 text-xs text-muted-foreground">
									<span className="font-medium text-foreground/85">{competition ?? m.matchFixturesOther()}</span>
									{country && ` · ${countryName(country)}`}
								</h3>
								<ul>
									{matches.map((fixture) => (
										<li key={fixture.id}>
											<Button
												type="button"
												variant="ghost"
												disabled={disabled}
												aria-pressed={isSameMatch(fixture, setup)}
												onClick={() => {
													offerFixture(fixture)
													setOpen(false)
												}}
												className={cn(
													'h-auto min-h-8 w-full justify-start gap-3 rounded-lg px-2 py-1.5 text-start text-[13px] font-normal whitespace-normal',
													isSameMatch(fixture, setup) && 'bg-muted font-medium',
												)}>
												<span className="w-9 shrink-0 text-xs text-muted-foreground tabular-nums">
													{searching ? shortDay(fixture.start) : fixture.timed ? clock(fixture.start) : '—'}
												</span>
												<span className="min-w-0 flex-1 leading-snug">
													{fixture.home} – {fixture.away}
												</span>
											</Button>
										</li>
									))}
								</ul>
							</div>
						))}
					</div>
				)}
				{fixtures.length > 0 && <p className="text-[11px] text-muted-foreground/80">{m.matchFixturesCredit()}</p>}
			</div>
		</section>
	)
}
