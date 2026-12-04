import type { Note, ProcessingStage } from '../lib/database.types'

const STAGES: ProcessingStage[] = ['transcribing', 'distilling', 'painting']

const LABELS: Record<ProcessingStage, string> = {
  transcribing: 'Transcribing',
  distilling: 'Writing the card',
  painting: 'Painting the picture',
}

export function stageLabel(note: Note): string {
  return note.processing_stage ? LABELS[note.processing_stage] : 'Waiting to start'
}

/** Three steps showing how far the server has got with a note. */
export function StageProgress({ note }: { note: Note }) {
  const current = note.processing_stage ? STAGES.indexOf(note.processing_stage) : -1
  return (
    <div role="status" aria-label={stageLabel(note)}>
      <div className="flex gap-1.5" aria-hidden="true">
        {STAGES.map((stage, index) => (
          <span
            key={stage}
            className="stage-step"
            data-state={index < current ? 'done' : index === current ? 'active' : 'todo'}
          />
        ))}
      </div>
      <p className="mt-2 text-xs font-medium text-md3-primary">{stageLabel(note)}…</p>
    </div>
  )
}
