import type { Note, ProcessingStage } from '../lib/database.types'

const STAGES: ProcessingStage[] = ['transcribing', 'distilling', 'painting']

const LABELS: Record<ProcessingStage, string> = {
  transcribing: 'Transcribing',
  distilling: 'Writing it up',
  painting: 'Painting the picture',
}

export function stageLabel(note: Note): string {
  return note.processing_stage ? LABELS[note.processing_stage] : 'Waiting to start'
}

/**
 * The three steps of a write-up, with a line saying what is happening now.
 * `current` is the step in progress; -1 means none has started. Pass
 * `labelHidden` when the label is already shown as the card's heading.
 */
export function Steps({ current, label, labelHidden = false }: { current: number; label: string; labelHidden?: boolean }) {
  return (
    <div role="status" aria-label={label}>
      <div className="flex gap-1.5" aria-hidden="true">
        {STAGES.map((stage, index) => (
          <span
            key={stage}
            className="stage-step"
            data-state={index < current ? 'done' : index === current ? 'active' : 'todo'}
          />
        ))}
      </div>
      {!labelHidden && <p className="mt-2 text-xs font-medium text-md3-primary">{label}</p>}
    </div>
  )
}

/** How far the server has got with a note. */
export function StageProgress({ note, labelHidden = false }: { note: Note; labelHidden?: boolean }) {
  const current = note.processing_stage ? STAGES.indexOf(note.processing_stage) : -1
  return <Steps current={current} label={`${stageLabel(note)}…`} labelHidden={labelHidden} />
}
