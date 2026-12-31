import { m } from '~/paraglide/messages.js'
import FixtureList from '~/components/match/fixture-list'
import MatchSetupForm from '~/components/match/match-setup-form'
import { Button } from '~/components/ui/button'
import { SoccerBall } from '~/icons/soccer-ball'
import { usePersisted } from '~/lib/config-store'
import { remember } from '~/lib/match/print/known'
import { adoptRecording, armMatch, disarmMatch, emptySetup, matchName, useMatchSession } from '~/lib/match/session'
import type { MatchSetup } from '~/lib/match/types'
import { cn } from '~/lib/style'
import { useRecordingState } from '~/providers/recording'
import { useSession } from '../session'
import RecordForm, { useRecordingPanel } from './record-panel'

/** The matches to come beside the form when there is room, and above it when there is not. */
const BESIDE = 'mx-auto grid w-full max-w-xl gap-5 @4xl:max-w-none @4xl:grid-cols-[minmax(0,1fr)_20rem]'
const CARD = 'flex min-h-[220px] w-full min-w-0 flex-col justify-center rounded-[1.25rem] border border-border bg-muted/30 px-7 @4xl:order-first'

/**
 * Added: the "Jogo" tab before the match: who plays, which devices to listen to, and the same
 * button as the Record tab. The teams help tell the players apart, and none is required.
 */
export default function MatchPanel() {
	const { recording } = useSession()
	const { phase, sessionId } = useRecordingState()
	const match = useMatchSession()
	const [setup, setSetup] = usePersisted<MatchSetup>('match.setup', emptySetup())
	useRecordingPanel()

	async function start() {
		remember(setup)
		armMatch(setup)
		if (!(await recording.startRecord(matchName(setup)))) disarmMatch()
	}

	// A recording is under way that is not a match: it can still become one.
	if (phase === 'recording' && sessionId && match.sessionId !== sessionId) {
		return (
			<div className={BESIDE}>
				<div className="relative min-w-0">
					<FixtureList setup={setup} />
				</div>
				<div className={cn(CARD, 'gap-5 py-6')}>
					<MatchSetupForm setup={setup} onChange={setSetup} />
					<Button
						onClick={() => {
							remember(setup)
							adoptRecording(sessionId, setup)
						}}
						className="h-10 w-full rounded-xl">
						<SoccerBall className="h-4 w-4" />
						{m.matchFollowRecording()}
					</Button>
				</div>
			</div>
		)
	}

	return (
		<div className={BESIDE}>
			<div className="relative min-w-0">
				<FixtureList setup={setup} disabled={phase === 'starting'} />
			</div>
			<div className={CARD}>
				<RecordForm onStart={() => void start()}>
					<MatchSetupForm setup={setup} onChange={setSetup} disabled={phase === 'starting'} />
				</RecordForm>
			</div>
		</div>
	)
}
