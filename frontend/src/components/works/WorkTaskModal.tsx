import { useState } from 'react';
import { Caption1, Input, Select, Subtitle2, Textarea } from '@fluentui/react-components';
import {
  useCreateWorkTask, useUpdateWorkTask, useUploadWorkTaskDocument, useWorkTaskDocuments,
} from '../../api/hooks/useWorks';
import type { CreateWorkTaskInput, WorkDocumentKind, WorkTask, WorkTaskDocument, WorkTaskPriority, WorkTaskStatus } from '../../types';
import FormField from '../common/FormField';
import FormModal from '../common/FormModal';
import { ScheduleFields } from '../planning/ScheduleTask';
import { DocumentButton, DocumentKind, DocumentPreview, FilePicker, type UploadType } from './WorkFiles';
import { workTaskPriorityLabels, workTaskStatusLabels } from './workLabels';

export default function WorkTaskModal({ workId, task, status, canPlan, onClose }: {
  workId: number;
  task?: WorkTask;
  status: WorkTaskStatus;
  canPlan?: boolean;
  onClose: () => void;
}) {
  const create = useCreateWorkTask();
  const update = useUpdateWorkTask();
  const upload = useUploadWorkTaskDocument();
  const [savedId, setSavedId] = useState(task?.id);
  const [requestKey] = useState(() => crypto.randomUUID());
  const [schedule, setSchedule] = useState({ from: '', to: '' });
  const { data: existingDocs = [] } = useWorkTaskDocuments(workId, savedId);
  const [files, setFiles] = useState<Record<UploadType, File[]>>({ document: [], image: [] });
  const [kind, setKind] = useState<WorkDocumentKind>('task_attachment');
  const [busy, setBusy] = useState(false);
  const [titleError, setTitleError] = useState<string>();
  const [preview, setPreview] = useState<WorkTaskDocument | null>(null);
  const [data, setData] = useState<CreateWorkTaskInput>(() => ({
    title: task?.title ?? '',
    description: task?.description ?? '',
    status,
    priority: task?.priority ?? 'medium',
    responsible: task?.responsible ?? '',
    due_date: task?.due_date ?? '',
    progress: task?.progress ?? (status === 'done' ? 100 : 0),
  }));

  const submit = async () => {
    const title = data.title.trim();
    if (!title) {
      setTitleError('Ingresa el título de la tarea');
      return;
    }
    if (busy) return;

    const payload = { ...data, title, description: data.description?.trim(), responsible: data.responsible?.trim() };
    setBusy(true);
    try {
      let taskId = savedId;
      if (taskId) {
        await update.mutateAsync({ workId, taskId, payload });
      } else {
        const saved = await create.mutateAsync({
          workId, requestKey,
          payload: { ...payload, ...(schedule.from || schedule.to ? { planned_start: schedule.from, planned_end: schedule.to } : {}) },
        });
        taskId = saved.id;
        setSavedId(taskId);
      }

      for (const uploadType of ['document', 'image'] as const) {
        for (const file of files[uploadType]) {
          await upload.mutateAsync({ workId, taskId, file, kind, uploadType });
          setFiles((current) => ({ ...current, [uploadType]: current[uploadType].filter((pending) => pending !== file) }));
        }
      }
      onClose();
    } catch {
      // The mutation shows the error. Keep unsent attachments available for retry.
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <FormModal
        title={task ? 'Editar tarea de obra' : 'Nueva tarea de obra'}
        submitLabel={busy ? 'Guardando…' : 'Guardar tarea'}
        busy={busy}
        onClose={onClose}
        onSubmit={(event) => { event.preventDefault(); void submit(); }}
      >
        <FormField label="Título de tarea" required error={titleError}>
          <Input value={data.title} onChange={(_, { value }) => { setTitleError(undefined); setData({ ...data, title: value }); }} />
        </FormField>
        <FormField label="Responsable">
          <Input value={data.responsible} onChange={(_, { value }) => setData({ ...data, responsible: value })} />
        </FormField>
        <div className="form-grid">
          <FormField label="Estado">
            <Select value={data.status} onChange={(_, { value }) => setData({ ...data, status: value as WorkTaskStatus })}>
              {Object.entries(workTaskStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </Select>
          </FormField>
          <FormField label="Prioridad">
            <Select value={data.priority} onChange={(_, { value }) => setData({ ...data, priority: value as WorkTaskPriority })}>
              {Object.entries(workTaskPriorityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </Select>
          </FormField>
          <FormField label="Fecha de vencimiento">
            <Input type="date" value={data.due_date} onChange={(_, { value }) => setData({ ...data, due_date: value })} />
          </FormField>
          <FormField label="Avance (%)">
            <Input type="number" min={0} max={100} value={String(data.progress ?? 0)} onChange={(_, { value }) => setData({ ...data, progress: Number(value) })} />
          </FormField>
        </div>
        <FormField label="Descripción técnica">
          <Textarea value={data.description} rows={3} resize="vertical" onChange={(_, { value }) => setData({ ...data, description: value })} />
        </FormField>
        {canPlan && !savedId && <details className="planning-options">
          <summary>Programar trabajo</summary>
          <ScheduleFields range={schedule} onChange={setSchedule} />
        </details>}
        <div className="upload-section">
          <Subtitle2 as="h3">Adjuntos de tarea</Subtitle2>
          <Caption1 className="muted">Hasta 2 MB por archivo</Caption1>
          <DocumentKind value={kind} onChange={setKind} disabled={busy} />
          <div className="form-grid">
            {(['document', 'image'] as const).map((type) => (
              <FilePicker key={type} type={type} files={files[type]} onChange={(selected) => setFiles((current) => ({ ...current, [type]: selected }))} multiple disabled={busy} />
            ))}
          </div>
          {existingDocs.length > 0 && <div className="document-list">
            {existingDocs.map((document) => <DocumentButton key={document.id} document={document} onClick={() => setPreview(document)} />)}
          </div>}
        </div>
      </FormModal>
      {preview && <DocumentPreview key={preview.id} document={preview} onClose={() => setPreview(null)} />}
    </>
  );
}
