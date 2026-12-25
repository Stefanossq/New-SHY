/** Prepara a foto no próprio aparelho: reduz, converte para JPEG e, com isso, descarta localização e outros dados. */
import { PHOTO_TYPES, type Photo } from '../../shared/scan';

const MAX_SIDE = 2000;
const MAX_RAW = 7 * 1024 * 1024;

const toBase64 = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(new Error('Não consegui abrir essa foto.'));
    reader.readAsDataURL(blob);
  });

export const readPhoto = async (file: File): Promise<Photo> => {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    // HEIC não abre na maioria dos navegadores, mas a IA lê direto.
    const mimeType = file.type || (/\.hei[cf]$/i.test(file.name) ? 'image/heic' : '');
    if (!PHOTO_TYPES.includes(mimeType) || !mimeType.startsWith('image/he')) throw new Error('Não consegui abrir esse arquivo. Envie uma foto em JPG, PNG, WebP ou HEIC.');
    if (file.size > MAX_RAW) throw new Error('Foto grande demais. Use uma de até 7 MB.');
    return { mimeType, base64: await toBase64(file) };
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const paint = canvas.getContext('2d')!;
  // PNG transparente ficaria com fundo preto em JPEG.
  paint.fillStyle = '#fff';
  paint.fillRect(0, 0, canvas.width, canvas.height);
  paint.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.88));
  if (!blob) throw new Error('Não consegui abrir essa foto.');
  return { mimeType: 'image/jpeg', base64: await toBase64(blob) };
};
