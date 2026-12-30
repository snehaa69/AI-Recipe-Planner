import path from 'node:path';
import JSZip from 'jszip';
import * as XLSX from 'xlsx';
import { db, tokenizeForIndex, buildTermFreq, generateId } from './db.ts';
import { extractPdfTextWithGemini } from './ai.ts';

export interface RagCitation {
  documentId: string;
  documentName: string;
  category: string;
  chunkIndex: number;
  excerpt: string;
  score: number;
}

const ALLOWED_EXTS = new Set(['.pdf', '.docx', '.txt', '.md', '.csv', '.xlsx', '.xls', '.pptx']);

export function validateUploadFile(originalName: string, sizeBytes: number) {
  const ext = path.extname(originalName).toLowerCase();
  if (!ALLOWED_EXTS.has(ext)) {
    throw new Error(
      `Unsupported file format (${ext || 'unknown'}). Allowed: PDF, DOCX, TXT, CSV, XLSX, XLS, PPTX.`
    );
  }
  if (sizeBytes === 0) {
    throw new Error('Uploaded file is empty.');
  }
  if (sizeBytes > 10 * 1024 * 1024) {
    throw new Error('File exceeds the 10 MB upload limit.');
  }
  return ext;
}

function stripXmlText(xml: string): string {
  return xml
    .replace(/<\/w:p>/g, '\n')
    .replace(/<\/a:p>/g, '\n')
    .replace(/<w:br[^>]*\/>/g, '\n')
    .replace(/<a:br[^>]*\/>/g, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function extractDocumentText(
  buffer: Buffer,
  originalName: string,
  mimeType: string
): Promise<string> {
  const ext = path.extname(originalName).toLowerCase();

  if (ext === '.txt' || ext === '.md') {
    return buffer.toString('utf8').trim();
  }

  if (ext === '.csv' || ext === '.xlsx' || ext === '.xls') {
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const sections: string[] = [];
    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      const csv = XLSX.utils.sheet_to_csv(sheet).trim();
      if (csv) {
        sections.push(`Sheet: ${sheetName}\n${csv}`);
      }
    }
    return sections.join('\n\n').trim();
  }

  if (ext === '.docx') {
    const zip = await JSZip.loadAsync(buffer);
    const docXml = await zip.file('word/document.xml')?.async('text');
    if (!docXml) {
      throw new Error('Could not find readable content in the DOCX archive.');
    }
    return stripXmlText(docXml);
  }

  if (ext === '.pptx') {
    const zip = await JSZip.loadAsync(buffer);
    const slideFiles = Object.keys(zip.files)
      .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
      .sort((a, b) => {
        const na = Number(a.match(/\d+/)?.[0] || 0);
        const nb = Number(b.match(/\d+/)?.[0] || 0);
        return na - nb;
      });
    const texts: string[] = [];
    for (const sf of slideFiles) {
      const xml = await zip.file(sf)?.async('text');
      if (xml) {
        const cleaned = stripXmlText(xml);
        if (cleaned) {
          texts.push(`Slide ${sf.match(/\d+/)?.[0] || ''}: ${cleaned}`);
        }
      }
    }
    return texts.join('\n\n').trim();
  }

  if (ext === '.pdf') {
    return extractPdfTextWithGemini(buffer.toString('base64'), mimeType || 'application/pdf');
  }

  throw new Error(`Unsupported file extension: ${ext}`);
}

export function chunkText(text: string, chunkSize = 850, overlap = 140): string[] {
  const normalized = text.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!normalized) return [];
  if (normalized.length <= chunkSize) return [normalized];

  const chunks: string[] = [];
  let start = 0;
  while (start < normalized.length) {
    let end = Math.min(normalized.length, start + chunkSize);
    if (end < normalized.length) {
      const breakIdx = normalized.lastIndexOf('\n', end);
      const periodIdx = normalized.lastIndexOf('. ', end);
      const candidate = Math.max(breakIdx, periodIdx);
      if (candidate > start + chunkSize * 0.5) {
        end = candidate + 1;
      }
    }
    const piece = normalized.slice(start, end).trim();
    if (piece.length > 20) chunks.push(piece);
    if (end >= normalized.length) break;
    start = Math.max(0, end - overlap);
  }
  return chunks;
}

export async function ingestDocument(opts: {
  uploadedBy: string;
  originalName: string;
  mimeType: string;
  buffer: Buffer;
  category: string;
}) {
  validateUploadFile(opts.originalName, opts.buffer.length);
  const extracted = await extractDocumentText(opts.buffer, opts.originalName, opts.mimeType);
  if (!extracted || extracted.trim().length < 15) {
    throw new Error('No readable text could be extracted from this file.');
  }

  const chunks = chunkText(extracted);
  const docId = generateId('doc');
  const now = new Date().toISOString();
  const safeName = path.basename(opts.originalName).slice(0, 180);

  db.prepare(`
    INSERT INTO documents (id, uploaded_by, original_name, mime_type, file_size, chunk_count, category, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(docId, opts.uploadedBy, safeName, opts.mimeType, opts.buffer.length, chunks.length, opts.category || 'Culinary Reference', now);

  const insertChunk = db.prepare(`
    INSERT INTO document_chunks (id, document_id, chunk_index, content, token_count, keywords_json)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  chunks.forEach((content, idx) => {
    const tokens = tokenizeForIndex(content);
    insertChunk.run(
      `${docId}-chunk-${idx}`,
      docId,
      idx,
      content,
      tokens.length,
      JSON.stringify(buildTermFreq(tokens))
    );
  });

  return {
    id: docId,
    original_name: safeName,
    mime_type: opts.mimeType,
    file_size: opts.buffer.length,
    chunk_count: chunks.length,
    category: opts.category || 'Culinary Reference',
    created_at: now,
  };
}

export function retrieveRelevantChunks(query: string, topK = 4): RagCitation[] {
  const queryTokens = tokenizeForIndex(query);
  if (queryTokens.length === 0) return [];

  const rows = db
    .prepare(
      `SELECT c.id, c.document_id, c.chunk_index, c.content, c.token_count, c.keywords_json,
              d.original_name, d.category
       FROM document_chunks c
       JOIN documents d ON d.id = c.document_id`
    )
    .all() as Array<{
      id: string;
      document_id: string;
      chunk_index: number;
      content: string;
      token_count: number;
      keywords_json: string;
      original_name: string;
      category: string;
    }>;

  if (rows.length === 0) return [];

  const docCount = rows.length;
  const avgLen = rows.reduce((acc, r) => acc + Math.max(1, r.token_count), 0) / docCount;
  const parsed = rows.map((r) => ({
    row: r,
    tf: JSON.parse(r.keywords_json || '{}') as Record<string, number>,
  }));

  const uniqueQuery = Array.from(new Set(queryTokens));
  const df: Record<string, number> = {};
  for (const term of uniqueQuery) {
    let count = 0;
    for (const p of parsed) {
      if (p.tf[term]) count++;
    }
    df[term] = count;
  }

  const k1 = 1.2;
  const b = 0.75;
  const lowerQuery = query.toLowerCase();

  const scored: RagCitation[] = [];
  for (const p of parsed) {
    let score = 0;
    const dl = Math.max(1, p.row.token_count);
    for (const term of uniqueQuery) {
      const freq = p.tf[term] || 0;
      if (!freq) continue;
      const docFreq = df[term] || 1;
      const idf = Math.log(1 + (docCount - docFreq + 0.5) / (docFreq + 0.5));
      const num = freq * (k1 + 1);
      const den = freq + k1 * (1 - b + b * (dl / avgLen));
      score += idf * (num / den);
    }
    // Bonus if the query shares a direct short phrase with the chunk
    if (lowerQuery.length >= 6 && p.row.content.toLowerCase().includes(lowerQuery.slice(0, 18))) {
      score += 0.8;
    }

    if (score > 0.25) {
      const snippet = p.row.content.length > 320 ? `${p.row.content.slice(0, 320).trim()}…` : p.row.content;
      scored.push({
        documentId: p.row.document_id,
        documentName: p.row.original_name,
        category: p.row.category,
        chunkIndex: p.row.chunk_index,
        excerpt: snippet,
        score: Math.round(score * 100) / 100,
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK);
}
