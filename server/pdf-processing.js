import { createCanvas } from '@napi-rs/canvas';
import { createWorker } from 'tesseract.js';

let pdfjs;

async function getPdfJs() {
  if (!globalThis.DOMMatrix) {
    const canvas = await import('@napi-rs/canvas');
    globalThis.DOMMatrix = canvas.DOMMatrix;
    globalThis.ImageData = canvas.ImageData;
    globalThis.Path2D = canvas.Path2D;
  }
  if (!pdfjs) pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  return pdfjs;
}

export async function inspectPdf(buffer, maxPages = 120) {
  const lib = await getPdfJs();
  const loadingTask = lib.getDocument({
    data: new Uint8Array(buffer),
    isEvalSupported: false,
    useSystemFonts: true,
  });
  const document = await loadingTask.promise;
  if (document.numPages > maxPages) {
    const pageCount = document.numPages;
    await loadingTask.destroy();
    const error = new Error(`This PDF has ${pageCount} pages. The current limit is ${maxPages} pages.`);
    error.status = 413;
    throw error;
  }

  const pages = [];
  try {
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber++) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      pages.push(content.items.map((item) => item.str || '').join(' ').replace(/\s+/g, ' ').trim());
    }
  } finally {
    await loadingTask.destroy();
  }
  return pages;
}

export async function recognizePdfPages(buffer, pageNumbers, language) {
  const lib = await getPdfJs();
  const languageCode = ({ English: 'eng', Hindi: 'hin', Gujarati: 'guj' })[language];
  if (!languageCode) {
    const error = new Error('Choose English, Hindi, or Gujarati before using OCR.');
    error.status = 400;
    throw error;
  }

  const loadingTask = lib.getDocument({
    data: new Uint8Array(buffer),
    isEvalSupported: false,
    useSystemFonts: true,
  });
  const document = await loadingTask.promise;
  let worker;
  try {
    worker = await createWorker(languageCode);
    const pages = {};
    for (const pageNumber of pageNumbers) {
      if (pageNumber < 1 || pageNumber > document.numPages) continue;
      const page = await document.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1.5 });
      const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
      const context = canvas.getContext('2d');
      await page.render({ canvas, canvasContext: context, viewport }).promise;
      const result = await worker.recognize(canvas.toBuffer('image/png'));
      pages[pageNumber - 1] = (result.data.text || '').replace(/\s+/g, ' ').trim();
      canvas.width = 0;
      canvas.height = 0;
    }
    return pages;
  } finally {
    if (worker) await worker.terminate();
    await loadingTask.destroy();
  }
}

export function normalizeSourceText(value) {
  return String(value || '').normalize('NFKC').replace(/\s+/g, ' ').trim().toLocaleLowerCase();
}
