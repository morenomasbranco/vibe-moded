import * as clipboard from '@tauri-apps/plugin-clipboard-manager'
import { downloadDir, join } from '@tauri-apps/api/path'
import * as dialog from '@tauri-apps/plugin-dialog'
import * as fs from '@tauri-apps/plugin-fs'
import { motion, useReducedMotion } from 'framer-motion'
import { Check, Copy, Download, RefreshCw } from 'lucide-react'
import { memo, useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { chronicleText } from '~/lib/match/chronicle/text'
import type { Chronicle } from '~/lib/match/types'
import { cn } from '~/lib/style'
import { m } from '~/paraglide/messages.js'
import { JumpToNewest, ToolButton } from './parts'
import { useFollow } from './use-follow'

interface Props {
	chronicle: Chronicle
	rerolls: Record<string, number>
	/** The name of the file it is saved in, without extension. */
	fileName: string
	live: boolean
	/** What the header begins with when there is room for one column only. */
	switcher: ReactNode
	/** Other words for everything. */
	onRewrite: () => void
	/** Other words for one paragraph, or for `title` or `lead`. */
	onReword: (id: string) => void
	className?: string
}

/** A piece of the text with, beside it, the button that asks for other words. */
function Piece({
	id,
	label,
	hint,
	onReword,
	children,
}: {
	id: string
	label?: string | null
	hint: string
	onReword: (id: string) => void
	children: ReactNode
}) {
	return (
		<div data-anchor={id} className="group relative grid grid-cols-[3.25rem_minmax(0,1fr)_1.75rem] gap-x-2.5">
			<span className="pt-[0.3em] text-end text-xs leading-5 text-muted-foreground tabular-nums">{label}</span>
			{children}
			<button
				type="button"
				aria-label={label ? `${hint} (${label})` : hint}
				title={hint}
				onClick={() => onReword(id)}
				className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-muted-foreground opacity-0 transition-[opacity,background-color,color] duration-150 group-hover:opacity-100 hover:bg-muted hover:text-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring/80 focus-visible:outline-none">
				<RefreshCw className="h-3.5 w-3.5" />
			</button>
		</div>
	)
}

/** "Crónica": the match told in prose. It is written in Portuguese whatever language the app is in. */
export default memo(function ChronicleView({ chronicle, rerolls, fileName, live, switcher, onRewrite, onReword, className }: Props) {
	const [copied, setCopied] = useState(false)
	const scrollRef = useRef<HTMLDivElement>(null)
	const { onScroll, away, follow } = useFollow(scrollRef, 'bottom', live, chronicle)
	const reducedMotion = useReducedMotion()
	// What was there when this opened is simply there; only what is written after fades in.
	const [opening] = useState(() => new Set(chronicle.paragraphs.map((paragraph) => paragraph.id)))
	const empty = chronicle.paragraphs.length === 0 && !chronicle.lead

	const version = (id: string) => `${id}:${rerolls[id] ?? 0}`
	/** New, or in other words: either way it comes in softly. A paragraph that grows does not blink. */
	const entrance = (id: string) => ({
		initial: reducedMotion || (opening.has(id) && !rerolls[id]) ? (false as const) : { opacity: 0, y: 4 },
		animate: { opacity: 1, y: 0 },
		transition: { duration: 0.45, ease: 'easeOut' as const },
	})

	async function copy() {
		await clipboard.writeText(chronicleText(chronicle))
		setCopied(true)
		window.setTimeout(() => setCopied(false), 1500)
	}

	async function save() {
		try {
			let directory: string | null = null
			try {
				directory = await downloadDir()
			} catch {
				// No Downloads folder here; the dialog picks its own.
			}
			const name = `${fileName.replace(/[\\/:*?"<>|]+/g, '_')}.txt`
			const target = await dialog.save({
				filters: [{ name: '', extensions: ['txt'] }],
				canCreateDirectories: true,
				defaultPath: directory ? await join(directory, name) : name,
			})
			if (!target) return
			await fs.writeTextFile(target, chronicleText(chronicle))
			toast.success(m.saveSuccess(), { description: name, position: 'bottom-center' })
		} catch (failure) {
			console.error('saving the chronicle failed:', failure)
			toast.error(String(failure instanceof Error ? failure.message : failure), { position: 'bottom-center' })
		}
	}

	return (
		<section aria-label={m.matchChronicle()} className={cn('min-w-0 flex-col', live && 'min-h-0', className)}>
			<header className="flex h-10 shrink-0 items-center gap-1 pb-2">
				<h3 className="me-auto hidden text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase @[900px]/match:block">
					{m.matchChronicle()}
				</h3>
				<div className="me-auto @[900px]/match:hidden">{switcher}</div>
				<ToolButton label={m.matchAnotherVersion()} onClick={onRewrite} disabled={empty}>
					<RefreshCw className="h-3.5 w-3.5" />
					{m.matchAnotherVersion()}
				</ToolButton>
				<ToolButton label={m.copy()} onClick={() => void copy()} disabled={empty}>
					{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
				</ToolButton>
				<ToolButton label={m.matchSaveText()} onClick={() => void save()} disabled={empty}>
					<Download className="h-4 w-4" />
				</ToolButton>
			</header>
			<div className={cn('relative', live && 'flex min-h-0 flex-1 flex-col')}>
				<JumpToNewest shown={away} edge="bottom" onClick={follow} />
				<div ref={scrollRef} onScroll={onScroll} className={cn(live && 'min-h-0 flex-1 overflow-y-auto overscroll-contain [overflow-anchor:none]')}>
					{empty ? (
						<p className="py-3 text-sm leading-relaxed text-muted-foreground">{live ? m.matchChronicleEmptyLive() : m.matchChronicleEmpty()}</p>
					) : (
						<article lang="pt-PT" dir="ltr" className="max-w-[43rem] space-y-4 pb-4 text-start">
							<Piece id="title" hint={m.matchRewordTitle()} onReword={onReword}>
								<motion.h4
									key={version('title')}
									{...entrance('title')}
									className="text-xl leading-7 font-semibold tracking-[-0.02em] text-pretty text-foreground">
									{chronicle.title}
								</motion.h4>
							</Piece>
							{chronicle.lead && (
								<Piece id="lead" hint={m.matchRewordLead()} onReword={onReword}>
									<motion.p key={version('lead')} {...entrance('lead')} className="text-[15px] leading-7 font-medium text-foreground">
										{chronicle.lead}
									</motion.p>
								</Piece>
							)}
							{chronicle.paragraphs.map((paragraph) => (
								<Piece key={paragraph.id} id={paragraph.id} label={paragraph.label} hint={m.matchRewordParagraph()} onReword={onReword}>
									<motion.p
										key={version(paragraph.id)}
										{...entrance(paragraph.id)}
										className={cn(
											'text-[15px] leading-7 text-pretty',
											live && paragraph.open ? 'text-foreground/65' : 'text-foreground/90',
										)}>
										{paragraph.text}
									</motion.p>
								</Piece>
							))}
						</article>
					)}
				</div>
			</div>
		</section>
	)
})
