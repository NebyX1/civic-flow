import { useEffect, useRef, useState } from 'react';
import { Button, Caption1, Image, MessageBar, MessageBarBody, Select, Spinner } from '@fluentui/react-components';
import { DocumentRegular, ImageRegular } from '@fluentui/react-icons';
import api from '../../api/axios';
import type { WorkDocument, WorkDocumentKind } from '../../types';
import FormField from '../common/FormField';
import Modal from '../common/Modal';
import { workDocumentLabels } from './workLabels';

export type UploadType = 'document' | 'image';
type FileInfo = Pick<WorkDocument, 'original_name' | 'mime_type' | 'download_url' | 'size_bytes'>;

const accept = {
  document: '.pdf,.doc,.docx,.xls,.xlsx,.txt',
  image: 'image/webp,image/jpeg,image/png,image/gif',
};

export function FilePicker({ type, files, onChange, multiple = false, disabled = false }: {
  type: UploadType;
  files: File[];
  onChange: (files: File[]) => void;
  multiple?: boolean;
  disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="file-picker">
      <input
        ref={input}
        type="file"
        aria-label={type === 'image' ? 'Archivos de imagen' : 'Archivos de documento'}
        accept={accept[type]}
        hidden
        multiple={multiple}
        disabled={disabled}
        onChange={(event) => {
          onChange(Array.from(event.currentTarget.files ?? []));
          event.currentTarget.value = '';
        }}
      />
      <Button
        type="button"
        icon={type === 'image' ? <ImageRegular /> : <DocumentRegular />}
        onClick={() => input.current?.click()}
        disabled={disabled}
      >
        {type === 'image' ? 'Seleccionar imagen' : 'Seleccionar documento'}
      </Button>
      <Caption1 className="muted" aria-live="polite">{files.length ? files.map(({ name }) => name).join(', ') : 'Sin archivo seleccionado'}</Caption1>
    </div>
  );
}

export function DocumentKind({ value, onChange, disabled }: {
  value: WorkDocumentKind;
  onChange: (kind: WorkDocumentKind) => void;
  disabled?: boolean;
}) {
  return (
    <FormField label="Tipo de adjunto">
      <Select value={value} onChange={(_, data) => onChange(data.value as WorkDocumentKind)} disabled={disabled}>
        {Object.entries(workDocumentLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </Select>
    </FormField>
  );
}

export function DocumentButton({ document, onClick }: { document: FileInfo; onClick: () => void }) {
  return (
    <Button className="document-button" type="button" appearance="secondary" icon={document.mime_type.startsWith('image/') ? <ImageRegular /> : <DocumentRegular />} onClick={onClick}>
      {document.original_name} <Caption1 className="muted">({(document.size_bytes / 1024).toFixed(1)} KB)</Caption1>
    </Button>
  );
}

export function DocumentPreview({ document, onClose }: { document: FileInfo; onClose: () => void }) {
  const [url, setUrl] = useState<string>();
  const [failed, setFailed] = useState(false);
  const { download_url, mime_type, original_name } = document;

  useEffect(() => {
    const request = new AbortController();
    let objectUrl: string | undefined;

    const path = download_url.replace(/^\/api(?=\/)/, '');
    api.get<Blob>(path, { responseType: 'blob', signal: request.signal }).then(({ data }) => {
      if (!request.signal.aborted) {
        objectUrl = URL.createObjectURL(data);
        setUrl(objectUrl);
      }
    }).catch(() => {
      if (!request.signal.aborted) setFailed(true);
    });

    return () => {
      request.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [download_url]);

  const isImage = mime_type.startsWith('image/');
  const canEmbed = mime_type === 'application/pdf' || mime_type === 'text/plain';

  return (
    <Modal title={original_name} onClose={onClose} actions={
      <>
        <Button onClick={onClose}>Cerrar</Button>
        {url && <Button as="a" href={url} download={original_name} appearance="primary">Descargar</Button>}
      </>
    }>
      {failed && <MessageBar intent="error"><MessageBarBody>No se pudo abrir el archivo.</MessageBarBody></MessageBar>}
      {!failed && !url && <Spinner size="small" label="Cargando archivo…" />}
      {url && isImage && <Image src={url} alt={original_name} fit="contain" className="document-image" />}
      {url && canEmbed && <iframe src={url} title={original_name} sandbox="" className="document-preview" />}
      {url && !isImage && !canEmbed && <Caption1>Descarga el archivo para abrirlo.</Caption1>}
    </Modal>
  );
}
