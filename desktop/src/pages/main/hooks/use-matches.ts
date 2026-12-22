import { useCallback, useEffect, useRef, useState } from 'react'
import { changeMatch, readMatch, useMatchSession, writeMatch } from '~/lib/match/session'
import type { MatchDocument } from '~/lib/match/types'
import type { Job, TranscribeQueue } from './use-transcribe-queue'

export interface Matches {
	/** The match of a job recorded in the "Jogo" mode. */
	of: (job: Job | null) => MatchDocument | null
	change: (job: Job, document: MatchDocument) => void
}

const SAVE_DELAY_MS = 800

/**
 * Added: the matches of the open projects, read from beside their transcripts. The one recorded
 * last is still the live session's, which takes the final sentences and saves itself.
 */
export function useMatches(queue: TranscribeQueue): Matches {
	const session = useMatchSession()
	const [byPath, setByPath] = useState<Record<string, MatchDocument>>({})
	const loaded = useRef<Set<string>>(new Set())
	const saving = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())

	// Read when a project opens, and again once the live session lets go of its match.
	useEffect(() => {
		for (const { savedPath } of queue.jobs) {
			if (!savedPath || savedPath === session.savedPath || loaded.current.has(savedPath)) continue
			loaded.current.add(savedPath)
			void readMatch(savedPath).then((document) => {
				if (document) setByPath((previous) => (previous[savedPath] ? previous : { ...previous, [savedPath]: document }))
			})
		}
	}, [queue.jobs, session.savedPath])

	const of = useCallback(
		(job: Job | null) => {
			if (!job?.savedPath) return null
			return job.savedPath === session.savedPath ? session.document : (byPath[job.savedPath] ?? null)
		},
		[byPath, session.savedPath, session.document],
	)

	const change = useCallback(
		(job: Job, document: MatchDocument) => {
			const path = job.savedPath
			if (!path) return
			if (path === session.savedPath) {
				changeMatch(document)
				return
			}
			setByPath((previous) => ({ ...previous, [path]: document }))
			clearTimeout(saving.current.get(path))
			saving.current.set(
				path,
				setTimeout(() => void writeMatch(path, document), SAVE_DELAY_MS),
			)
		},
		[session.savedPath],
	)

	return { of, change }
}
