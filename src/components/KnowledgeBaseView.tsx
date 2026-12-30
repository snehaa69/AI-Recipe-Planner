import React, { useState, useEffect } from 'react';
import { Upload, Trash2, Search, FileText, Loader2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { KnowledgeDoc, RagCitation } from '../types';

export function KnowledgeBaseView() {
  const [docs, setDocs] = useState<KnowledgeDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [category, setCategory] = useState('Nutrition Guide');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [citations, setCitations] = useState<RagCitation[] | null>(null);

  const loadDocs = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ documents: KnowledgeDoc[] }>('/api/rag/documents');
      setDocs(res.documents);
    } catch {
      // Quietly handle
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDocs();
  }, []);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setNotice('');
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('category', category);
      const res = await apiRequest<{ document: KnowledgeDoc }>('/api/rag/upload', {
        method: 'POST',
        body: fd,
      });
      setDocs((prev) => [res.document, ...prev]);
      setNotice(`Indexed "${res.document.original_name}" into ${res.document.chunk_count} searchable excerpts.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleDelete = async (id: string) => {
    setError('');
    try {
      await apiRequest(`/api/rag/documents/${id}`, { method: 'DELETE' });
      setDocs((prev) => prev.filter((d) => d.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove document.');
    }
  };

  const handleTestQuery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setError('');
    try {
      const res = await apiRequest<{ citations: RagCitation[] }>('/api/rag/query', {
        method: 'POST',
        body: JSON.stringify({ query }),
      });
      setCitations(res.citations);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed.');
    } finally {
      setSearching(false);
    }
  };

  const formatBytes = (b: number) =>
    b < 1024 ? `${b} B` : b < 1024 * 1024 ? `${(b / 1024).toFixed(1)} KB` : `${(b / (1024 * 1024)).toFixed(2)} MB`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#1C241E]">Culinary Knowledge Base</h1>
        <p className="mt-1.5 text-sm text-[#4F5A51]">
          Upload cookbooks, nutrition guides, or seasonal produce references (PDF, DOCX, TXT, CSV, XLSX, PPTX) to ground AI responses with real document citations.
        </p>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-lg bg-[#FDF2EE] border border-[#F0C8B8] text-sm text-[#9B3409]">
          {error}
        </div>
      )}
      {notice && (
        <div className="px-4 py-3 rounded-lg bg-[#E8F1E8] border border-[#C6DEC8] text-sm text-[#1E4D38]">
          {notice}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Upload Card */}
        <section className="lg:col-span-5 bg-white border border-[#E3DFD3] rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#1C241E]">Add reference document</h2>
          <div>
            <label className="block text-xs font-medium text-[#1C241E] mb-1.5">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg bg-[#FAF8F2] border border-[#E3DFD3]"
            >
              <option value="Nutrition Guide">Nutrition Guide</option>
              <option value="Cookbook">Cookbook</option>
              <option value="Seasonal Produce">Seasonal Produce</option>
              <option value="Cooking Reference">Cooking Reference</option>
            </select>
          </div>

          <label className="flex flex-col items-center justify-center border border-dashed border-[#BFCAB8] hover:border-[#2D6A4F] bg-[#FAF8F2] rounded-xl p-8 text-center cursor-pointer transition-colors">
            {uploading ? (
              <Loader2 className="w-6 h-6 text-[#2D6A4F] animate-spin mb-2" />
            ) : (
              <Upload className="w-6 h-6 text-[#2D6A4F] mb-2" />
            )}
            <span className="text-sm font-medium text-[#1C241E]">
              {uploading ? 'Extracting & indexing text…' : 'Choose a file to upload'}
            </span>
            <span className="text-xs text-[#6B756D] mt-1">
              PDF, DOCX, TXT, CSV, XLSX, PPTX · max 10 MB
            </span>
            <input
              type="file"
              accept=".pdf,.docx,.txt,.md,.csv,.xlsx,.xls,.pptx"
              onChange={handleUpload}
              disabled={uploading}
              className="sr-only"
            />
          </label>
        </section>

        {/* Live Retrieval Test */}
        <section className="lg:col-span-7 bg-white border border-[#E3DFD3] rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#1C241E]">Test citation retrieval</h2>
          <form onSubmit={handleTestQuery} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#6B756D] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. protein synergy, monsoon foods, Jain substitution"
                className="w-full pl-10 pr-4 py-2 text-sm rounded-lg bg-[#FAF8F2] border border-[#E3DFD3]"
              />
            </div>
            <button
              type="submit"
              disabled={searching}
              className="px-4 py-2 rounded-lg bg-[#1E4D38] hover:bg-[#163A2A] text-white text-sm font-medium whitespace-nowrap"
            >
              {searching ? 'Searching…' : 'Search excerpts'}
            </button>
          </form>

          {citations !== null && (
            <div className="space-y-3 pt-2">
              {citations.length === 0 ? (
                <p className="text-xs text-[#6B756D]">No matching excerpts found for this query.</p>
              ) : (
                citations.map((c, idx) => (
                  <div key={idx} className="p-3.5 rounded-xl bg-[#FAF8F2] border border-[#EAE6DA] space-y-1.5">
                    <p className="text-xs font-medium text-[#1E4D38]">
                      {c.documentName} · excerpt {c.chunkIndex + 1} · {c.category}
                    </p>
                    <p className="text-xs text-[#4F5A51] leading-relaxed">{c.excerpt}</p>
                  </div>
                ))
              )}
            </div>
          )}
        </section>
      </div>

      {/* Document Table */}
      <div className="bg-white border border-[#E3DFD3] rounded-2xl overflow-hidden">
        <div className="px-6 py-4 bg-[#F4F2EA] border-b border-[#E3DFD3]">
          <h3 className="font-display text-lg font-semibold text-[#1C241E]">Indexed documents</h3>
        </div>
        {loading ? (
          <p className="p-6 text-sm text-[#6B756D]">Loading documents…</p>
        ) : docs.length === 0 ? (
          <p className="p-8 text-sm text-[#6B756D] text-center">No documents indexed yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#FAF8F2] border-b border-[#E3DFD3] text-xs text-[#4F5A51]">
                <tr>
                  <th className="py-3 px-4 font-medium">Document</th>
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium text-right">Excerpts</th>
                  <th className="py-3 px-4 font-medium text-right">Size</th>
                  <th className="py-3 px-4" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECE0] tabular-nums">
                {docs.map((doc) => (
                  <tr key={doc.id}>
                    <td className="py-3 px-4 font-medium text-[#1C241E] flex items-center gap-2">
                      <FileText className="w-4 h-4 text-[#2D6A4F] shrink-0" />
                      <span className="truncate max-w-[320px]">{doc.original_name}</span>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#4F5A51]">{doc.category}</td>
                    <td className="py-3 px-4 text-right font-mono text-xs">{doc.chunk_count}</td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-[#6B756D]">
                      {formatBytes(doc.file_size)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(doc.id)}
                        aria-label="Delete document"
                        className="p-1.5 rounded hover:bg-[#FDF2EE] text-[#9B3409]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
