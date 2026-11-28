import { $, confirmDialog, html, setHtml, toast, withLoading } from '../lib/dom';
import { mountApp } from '../lib/layout';
import { getImageUrl, getText, MAX_TEXT, resetOverrides, saveImage, saveText, validateImage } from '../lib/site-overrides';

/**
 * "Tampilan Situs": the admin changes the home-page hero photo and texts.
 * Everything is stored only in this browser (see lib/site-overrides.ts); other visitors keep the defaults.
 */
await mountApp('site', ['admin']);

const DEFAULT_IMAGE = '/img/hero.webp';
const TEXT_KEYS = ['hero_title', 'hero_text'] as const;

const preview = $('#hero-preview')!;
const dropzone = $('#hero-dropzone')!;
const fileInput = $<HTMLInputElement>('#hero-file')!;
const fileError = $('#hero-file-error')!;
const form = $<HTMLFormElement>('#text-form')!;
let previewUrl: string | null = null;

async function renderPreview() {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = await getImageUrl('hero');
  setHtml(
    preview,
    html`<img class="preview-img" src="${previewUrl ?? DEFAULT_IMAGE}" alt="Pratinjau foto beranda" />
      <p class="small text-muted mt-2 mb-0">${previewUrl ? 'Foto pilihan Anda (tersimpan di browser ini).' : 'Foto bawaan.'}</p>`,
  );
}

function fillTexts() {
  for (const key of TEXT_KEYS) {
    const field = form.elements.namedItem(key) as HTMLInputElement | HTMLTextAreaElement;
    field.maxLength = MAX_TEXT;
    field.value = getText(key) ?? '';
  }
}

function setFileError(message: string | null) {
  fileInput.classList.toggle('is-invalid', Boolean(message));
  fileError.textContent = message ?? '';
}

async function useFile(file: File | undefined) {
  if (!file) return;
  const error = await validateImage(file);
  if (error) {
    setFileError(error);
    toast(error, 'danger');
    return;
  }
  try {
    await saveImage('hero', file);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Foto gagal disimpan.';
    setFileError(message);
    toast(message, 'danger');
    return;
  }
  setFileError(null);
  fileInput.value = '';
  await renderPreview();
  toast('Foto beranda diperbarui.');
}

fileInput.addEventListener('change', () => void useFile(fileInput.files?.[0]));

// Drag & drop onto the drop zone. A counter keeps the highlight while the pointer moves over child elements.
let dragDepth = 0;
dropzone.addEventListener('dragenter', (e) => {
  e.preventDefault();
  dragDepth++;
  dropzone.classList.add('drag');
});
dropzone.addEventListener('dragover', (e) => e.preventDefault());
dropzone.addEventListener('dragleave', () => {
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) dropzone.classList.remove('drag');
});
dropzone.addEventListener('drop', (e) => {
  e.preventDefault();
  dragDepth = 0;
  dropzone.classList.remove('drag');
  void useFile(e.dataTransfer?.files[0]);
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  await withLoading($<HTMLButtonElement>('#text-submit'), async () => {
    try {
      for (const key of TEXT_KEYS) saveText(key, (form.elements.namedItem(key) as HTMLInputElement).value);
      fillTexts();
      toast('Teks beranda disimpan.');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Teks gagal disimpan.', 'danger');
    }
  });
});

$('#site-reset')!.addEventListener('click', async () => {
  const ok = await confirmDialog({
    title: 'Kembalikan ke bawaan',
    message: 'Foto dan teks beranda yang Anda ubah di browser ini akan dihapus. Lanjutkan?',
    confirmText: 'Kembalikan',
  });
  if (!ok) return;
  await resetOverrides();
  setFileError(null);
  fillTexts();
  await renderPreview();
  toast('Tampilan beranda kembali ke bawaan.');
});

fillTexts();
await renderPreview();

// Stop the browser from opening an image that is dropped outside the dropzone.
for (const type of ['dragover', 'drop'] as const) document.addEventListener(type, (e) => e.preventDefault());
