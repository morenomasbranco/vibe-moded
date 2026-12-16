import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { m } from '~/paraglide/messages.js'
import { createClient } from '~/lib/ai'
import {
	engineOf,
	finishedNow,
	readTranslation,
	translateSegments,
	translateSegmentsOffline,
	useTranslationSettings,
	writeTranslation,
	type TranslateProgress,
	type Translation,
	type TranslationSettings,
} from '~/lib/translation'
import { usePreferenceProvider } from '~/providers/preference'
import type { Job, TranscribeQueue } from './use-transcribe-queue'

export interface Translations {
	settings: TranslationSettings
	setSettings: (settings: TranslationSettings) => void
	/** The translation of each job that has one. */
	byJob: Record<string, Translation>
	/** Jobs being translated, with how far along. */
	pending: Record<string, TranslateProgress>
	/** Last failure for a job; cleared when it is tried again. */
	errors: Record<string, string>
	translate: (job: Job, language?: string) => Promise<boolean>
}

function without<T>(record: Record<string, T>, id: string) {
	if (!(id in record)) return record
	const next = { ...record }
	delete next[id]
	return next
}

/**
 * Translates finished transcripts into the language chosen in settings, automatically when the
 * switch is on (only for transcriptions finished in this session, like the auto summary) and on
 * demand from the toolbar. The translation is saved beside the project and read back with it.
 */
export function useTranslations(queue: TranscribeQueue): Translations {
	const preference = usePreferenceProvider()
	const [settings, setSettings] = useTranslationSettings()
	const [byJob, setByJob] = useState<Record<string, Translation>>({})
	const [pending, setPending] = useState<Record<string, TranslateProgress>>({})
	const [errors, setErrors] = useState<Record<string, string>>({})
	const inFlight = useRef<Set<string>>(new Set())
	const autoAttempted = useRef<Set<string>>(new Set())
	const previousStatuses = useRef<Map<string, Job['status']>>(new Map())
	/** Saved paths already looked at for a stored translation. */
	const loaded = useRef<Set<string>>(new Set())
	/** Translations made before their job was saved, written once it is. */
	const unsaved = useRef<Map<string, Translation>>(new Map())
	const jobsRef = useRef(queue.jobs)
	jobsRef.current = queue.jobs
	const connectionRef = useRef(preference.ai.connection)
	connectionRef.current = preference.ai.connection

	const save = useCallback(async (jobId: string, translation: Translation) => {
		const savedPath = jobsRef.current.find((job) => job.id === jobId)?.savedPath
		if (savedPath && (await writeTranslation(savedPath, translation))) unsaved.current.delete(jobId)
		else unsaved.current.set(jobId, translation)
	}, [])

	const translate = useCallback(
		async (job: Job, language?: string) => {
			const target = (language ?? settings.targetLanguage).trim()
			if (!target || !job.segments.length || inFlight.current.has(job.id)) return false
			inFlight.current.add(job.id)
			setErrors((previous) => without(previous, job.id))
			setPending((previous) => ({ ...previous, [job.id]: { done: 0, total: 1 } }))
			try {
				const connection = connectionRef.current
				const onProgress = (progress: TranslateProgress) => setPending((previous) => ({ ...previous, [job.id]: progress }))
				const translation =
					engineOf(settings) === 'offline'
						? await translateSegmentsOffline(job.segments, target, onProgress)
						: await translateSegments(createClient(connection), job.segments, target, connection.contextTokens, onProgress)
				setByJob((previous) => ({ ...previous, [job.id]: translation }))
				await save(job.id, translation)
				return true
			} catch (error) {
				console.error('translation failed:', error)
				setErrors((previous) => ({ ...previous, [job.id]: String(error instanceof Error ? error.message : error) }))
				toast.error(m.translationFailed(), { position: 'bottom-center' })
				return false
			} finally {
				inFlight.current.delete(job.id)
				setPending((previous) => without(previous, job.id))
			}
		},
		[settings, save],
	)

	// Stored translations come back with their projects; unsaved ones are written once saved.
	useEffect(() => {
		for (const job of queue.jobs) {
			if (!job.savedPath) continue
			const waiting = unsaved.current.get(job.id)
			if (waiting) {
				void save(job.id, waiting)
				continue
			}
			if (loaded.current.has(job.savedPath)) continue
			loaded.current.add(job.savedPath)
			const id = job.id
			void readTranslation(job.savedPath).then((translation) => {
				if (translation) setByJob((previous) => (previous[id] ? previous : { ...previous, [id]: translation }))
			})
		}
	}, [queue.jobs, save])

	// Auto-translate only on a real finish in this session, never when a project is merely opened.
	useEffect(() => {
		const completed: Job[] = []
		const liveIds = new Set<string>()
		for (const job of queue.jobs) {
			liveIds.add(job.id)
			const previous = previousStatuses.current.get(job.id)
			if (finishedNow(job, previous)) completed.push(job)
			previousStatuses.current.set(job.id, job.status)
		}
		for (const id of previousStatuses.current.keys()) {
			if (!liveIds.has(id)) previousStatuses.current.delete(id)
		}
		if (!settings.auto) return
		for (const job of completed) {
			const key = `${job.id}:${job.segments.length}:${job.seconds ?? ''}`
			if (autoAttempted.current.has(key)) continue
			autoAttempted.current.add(key)
			void translate(job)
		}
	}, [settings.auto, queue.jobs, translate])

	return { settings, setSettings, byJob, pending, errors, translate }
}
