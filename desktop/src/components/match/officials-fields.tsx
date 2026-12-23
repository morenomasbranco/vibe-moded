import { useId } from 'react'
import { Input } from '~/components/ui/input'
import type { MatchSetup, OfficialRole } from '~/lib/match/types'
import { m } from '~/paraglide/messages.js'
import { eyebrow } from './parts'

const ROLES: [OfficialRole, () => string][] = [
	['referee', m.matchReferee],
	['fourth', m.matchFourthOfficial],
	['assistant1', m.matchAssistant1],
	['assistant2', m.matchAssistant2],
	['var', () => 'VAR'],
	['avar', () => 'AVAR'],
]

/** Who referees. Their names are heard all through a match, and are nobody's to score with. */
export default function OfficialsFields({ setup, onChange }: { setup: MatchSetup; onChange: (setup: MatchSetup) => void }) {
	const id = useId()
	return (
		<div className="grid grid-cols-2 gap-3">
			{ROLES.map(([role, label]) => (
				<div key={role} className="min-w-0 space-y-1.5">
					<label htmlFor={`${id}-${role}`} className={eyebrow}>
						{label()}
					</label>
					<Input
						id={`${id}-${role}`}
						dir="auto"
						value={setup.officials?.[role] ?? ''}
						onChange={(event) => onChange({ ...setup, officials: { ...setup.officials, [role]: event.target.value } })}
						placeholder={m.matchOptional()}
						autoComplete="off"
						spellCheck={false}
						className="h-10"
					/>
				</div>
			))}
		</div>
	)
}
