/** Entrega do projeto: no navegador, baixado como .zip; no desktop, gravado direto numa pasta. */
import { saveAs } from 'file-saver';
import type { FileMap } from '../../shared/compose';
import { buildZipBytes } from '../../shared/zip';
import { callDesktop, isDesktop } from './platform';

const buildZip = async (files: FileMap, rootFolder: string): Promise<Blob> =>
  new Blob([await buildZipBytes(files, rootFolder)], { type: 'application/zip' });

type ExportResult = { kind: 'zip'; name: string } | { kind: 'folder'; path: string } | { kind: 'cancelled' };

export const exportProject = async (files: FileMap, slug: string): Promise<ExportResult> => {
  if (isDesktop()) {
    const payload = Object.entries(files).map(([path, content]) =>
      typeof content === 'string' ? { path, content, base64: false } : { path, content: content.base64, base64: true },
    );
    const written = await callDesktop<string | null>('save_project', { folderName: slug, files: payload });
    return written ? { kind: 'folder', path: written } : { kind: 'cancelled' };
  }
  const name = `${slug}.zip`;
  saveAs(await buildZip(files, slug), name);
  return { kind: 'zip', name };
};
