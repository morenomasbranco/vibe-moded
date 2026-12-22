import { Mic } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { m } from '~/paraglide/messages.js'
import AudioDeviceInput from '~/components/audio-device-input'
import { Button } from '~/components/ui/button'
import { Spinner } from '~/components/ui/spinner'
import { cn } from '~/lib/style'
import { useRecordingController } from '~/providers/recording'
import { useSession } from '../session'

/** Mounted while a panel with the recording's controls is on screen; elsewhere the compact bar has them. */
export function useRecordingPanel() {
	const { preference } = useSession()
	const controller = useRecordingController()
	useEffect(() => {
		// The recording hook loads audio devices for this tab only.
		preference.setHomeTab('record')
		controller.setPanelVisible(true)
		return () => controller.setPanelVisible(false)
	}, [])
}

/** Which devices to record, and the button. The match tab puts its own fields above them. */
export default function RecordForm({ onStart, children }: { onStart: () => void; children?: ReactNode }) {
	const { recording, preference } = useSession()
	return (
		// Device labels become eyebrows and the triggers drop to h-10 so the panel stays a compact
		// tool row instead of a form. Restyled from here to keep AudioDeviceInput's API untouched.
		<div className={cn('flex w-full flex-col gap-5', children ? 'py-6' : 'py-2.5')}>
			{children}
			<div
				className={cn(
					'grid grid-cols-1 gap-3 sm:grid-cols-2 [&>div]:space-y-1.5 [&_button]:h-10 [&_button]:rounded-xl',
					'[&_label]:text-[11px] [&_label]:font-medium [&_label]:tracking-[0.08em] [&_label]:text-muted-foreground [&_label]:uppercase',
				)}>
				<AudioDeviceInput type="input" devices={recording.devices} device={recording.inputDevice} setDevice={recording.setInputDevice} />
				<AudioDeviceInput
					type="output"
					devices={recording.devices}
					device={recording.outputDevice}
					setDevice={recording.setOutputDevice}
					disabled={recording.systemAudioUnavailable}
					hint={recording.systemAudioUnavailable ? m.recordingSystemAudioNeedsSoundServer() : undefined}
				/>
			</div>
			<Button
				onClick={onStart}
				disabled={!preference.modelPath || recording.phase !== 'idle' || (!recording.inputDevice && !recording.outputDevice)}
				className="h-10 w-full rounded-xl disabled:opacity-40">
				{recording.phase === 'starting' ? <Spinner className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
				{m.startRecord()}
			</Button>
		</div>
	)
}
