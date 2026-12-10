import { useState } from 'react';
import { Button, Caption1, Card, MessageBar, MessageBarBody, Spinner, Subtitle1 } from '@fluentui/react-components';
import { ArrowUploadRegular } from '@fluentui/react-icons';
import { useUploadWorkDocument, useWorkDocuments } from '../../api/hooks/useWorks';
import type { WorkDocument, WorkDocumentKind } from '../../types';
import { DocumentButton, DocumentKind, DocumentPreview, FilePicker, type UploadType } from './WorkFiles';

export default function WorkDocuments({ workId }: { workId: number }) {
  const { data: documents = [], isLoading, isError } = useWorkDocuments(workId);
  const upload = useUploadWorkDocument();
  const [files, setFiles] = useState<Record<UploadType, File[]>>({ document: [], image: [] });
  const [kind, setKind] = useState<WorkDocumentKind>('other');
  const [preview, setPreview] = useState<WorkDocument | null>(null);

  const uploadFile = (uploadType: UploadType) => {
    const [file] = files[uploadType];
    if (!file) return;
    upload.mutate({ workId, file, kind, uploadType }, {
      onSuccess: () => setFiles((current) => ({ ...current, [uploadType]: [] })),
    });
  };

  return (
    <Card appearance="outline" className="work-documents">
      <div className="stack">
        <Subtitle1 as="h2">Documentos generales de obra</Subtitle1>
        <div className="upload-fields">
          <DocumentKind value={kind} onChange={setKind} disabled={upload.isPending} />
          <Caption1 className="muted">Hasta 2 MB por archivo</Caption1>
        </div>
        <div className="form-grid">
          {(['document', 'image'] as const).map((type) => (
            <div className="upload-group" key={type}>
              <FilePicker type={type} files={files[type]} onChange={(selected) => setFiles((current) => ({ ...current, [type]: selected }))} disabled={upload.isPending} />
              <Button
                type="button"
                appearance="primary"
                icon={<ArrowUploadRegular />}
                disabled={!files[type].length || upload.isPending}
                onClick={() => uploadFile(type)}
              >
                {type === 'image' ? 'Subir imagen' : 'Subir documento'}
              </Button>
            </div>
          ))}
        </div>
        {isLoading && <Spinner size="small" label="Cargando documentos…" />}
        {isError && <MessageBar intent="error"><MessageBarBody>No se pudieron cargar los documentos.</MessageBarBody></MessageBar>}
        {!isLoading && !isError && !documents.length && <Caption1 className="muted">Todavía no hay documentos generales.</Caption1>}
        {documents.length > 0 && <div className="document-list">
          {documents.map((document) => <DocumentButton key={document.id} document={document} onClick={() => setPreview(document)} />)}
        </div>}
      </div>
      {preview && <DocumentPreview key={preview.id} document={preview} onClose={() => setPreview(null)} />}
    </Card>
  );
}
