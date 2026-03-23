import React, { useState, useEffect, useRef } from 'react';
import { Upload, Trash2, FileText, RefreshCw, X, CheckCircle, AlertCircle } from 'lucide-react';
import axios from 'axios';

const FILE_ICONS = {
  pdf:  { icon: '📄', color: 'text-red-500' },
  docx: { icon: '📝', color: 'text-blue-500' },
  txt:  { icon: '📃', color: 'text-gray-500' },
  md:   { icon: '📋', color: 'text-purple-500' },
  json: { icon: '🗂️', color: 'text-yellow-500' },
};

export default function ContextManager({ onClose }) {
  const [files, setFiles]         = useState([]);
  const [loading, setLoading]     = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage]     = useState(null); // { type: 'success'|'error', text }
  const [contextLen, setContextLen] = useState(0);
  const [dragging, setDragging]   = useState(false);
  const fileInputRef = useRef(null);

  const fetchFiles = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/api/context/files');
      setFiles(res.data.files || []);
      setContextLen(res.data.contextLength || 0);
    } catch {
      setMessage({ type: 'error', text: 'Could not load context files.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchFiles(); }, []);

  const showMsg = (type, text) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 4000);
  };

  const handleUpload = async (fileList) => {
    if (!fileList || fileList.length === 0) return;
    const formData = new FormData();
    Array.from(fileList).forEach(f => formData.append('files', f));
    setUploading(true);
    try {
      const res = await axios.post('/api/context/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      showMsg('success', `✅ ${res.data.uploaded.join(', ')} added to context`);
      fetchFiles();
    } catch (err) {
      showMsg('error', err.response?.data?.error || 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (filename) => {
    if (!window.confirm(`Remove "${filename}" from context?`)) return;
    try {
      await axios.delete(`/api/context/files/${encodeURIComponent(filename)}`);
      showMsg('success', `"${filename}" removed from context`);
      fetchFiles();
    } catch (err) {
      showMsg('error', err.response?.data?.error || 'Delete failed.');
    }
  };

  const handleReload = async () => {
    setLoading(true);
    try {
      const res = await axios.post('/api/context/reload');
      showMsg('success', `Context reloaded — ${res.data.contextLength} chars active`);
      fetchFiles();
    } catch {
      showMsg('error', 'Reload failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    handleUpload(e.dataTransfer.files);
  };

  const getExt = (filename) => filename.split('.').pop().toLowerCase();

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Context File Manager</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Files here are injected into GPT-4o's system prompt for every request
            </p>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-gray-100 transition-all">
            <X size={18} className="text-gray-500" />
          </button>
        </div>

        {/* Status bar */}
        <div className="px-6 py-2.5 bg-gray-50 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-4 text-xs text-gray-500">
            <span>📂 <strong>{files.length}</strong> file(s) loaded</span>
            <span>🧠 <strong>{(contextLen / 1000).toFixed(1)}k</strong> chars in context</span>
          </div>
          <button
            onClick={handleReload}
            disabled={loading}
            className="flex items-center gap-1.5 text-xs text-brand-600 hover:text-brand-700 font-medium px-3 py-1.5 rounded-lg hover:bg-brand-50 transition-all"
          >
            <RefreshCw size={12} className={loading ? 'spinner' : ''} />
            Reload Context
          </button>
        </div>

        {/* Toast message */}
        {message && (
          <div className={`mx-6 mt-3 px-4 py-2.5 rounded-lg text-sm flex items-center gap-2
            ${message.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
            {message.type === 'success'
              ? <CheckCircle size={14} />
              : <AlertCircle size={14} />}
            {message.text}
          </div>
        )}

        {/* Drop zone */}
        <div className="px-6 pt-4">
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all
              ${dragging
                ? 'border-brand-400 bg-brand-50'
                : 'border-gray-200 hover:border-brand-300 hover:bg-gray-50'}`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".txt,.pdf,.docx,.md,.json"
              className="hidden"
              onChange={(e) => handleUpload(e.target.files)}
            />
            {uploading ? (
              <div className="flex items-center justify-center gap-2 text-brand-600">
                <svg className="spinner w-5 h-5" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeDasharray="30 70" strokeLinecap="round"/>
                </svg>
                <span className="text-sm font-medium">Uploading & processing…</span>
              </div>
            ) : (
              <>
                <Upload size={24} className={`mx-auto mb-2 ${dragging ? 'text-brand-500' : 'text-gray-400'}`} />
                <p className="text-sm font-medium text-gray-700">
                  {dragging ? 'Drop files here' : 'Drop files here or click to browse'}
                </p>
                <p className="text-xs text-gray-400 mt-1">
                  Supported: .txt &nbsp;•&nbsp; .pdf &nbsp;•&nbsp; .docx &nbsp;•&nbsp; .md &nbsp;•&nbsp; .json
                  &nbsp;&nbsp;|&nbsp;&nbsp; Max 20 MB per file
                </p>
              </>
            )}
          </div>
        </div>

        {/* File list */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-2">
          {loading && files.length === 0 ? (
            <div className="text-center py-8 text-gray-400 text-sm">Loading files…</div>
          ) : files.length === 0 ? (
            <div className="text-center py-8">
              <FileText size={32} className="mx-auto text-gray-200 mb-3" />
              <p className="text-sm text-gray-400">No context files yet.</p>
              <p className="text-xs text-gray-300 mt-1">Upload files above to enhance AI responses.</p>
            </div>
          ) : (
            files.map((file) => {
              const ext  = getExt(file.name);
              const meta = FILE_ICONS[ext] || { icon: '📄', color: 'text-gray-400' };
              return (
                <div key={file.name}
                  className="flex items-center gap-3 p-3 rounded-xl border border-gray-100 hover:border-gray-200 hover:bg-gray-50 transition-all group"
                >
                  <span className="text-xl flex-shrink-0">{meta.icon}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-800 truncate">{file.name}</p>
                    <p className="text-xs text-gray-400">
                      {file.size} &nbsp;•&nbsp; Added {new Date(file.uploadedAt).toLocaleDateString()}
                    </p>
                  </div>
                  <span className={`text-xs font-semibold uppercase px-2 py-0.5 rounded-full bg-gray-100 ${meta.color}`}>
                    {ext}
                  </span>
                  <button
                    onClick={() => handleDelete(file.name)}
                    className="p-1.5 rounded-lg text-gray-300 hover:text-red-500 hover:bg-red-50 transition-all opacity-0 group-hover:opacity-100"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Security warning */}
        <div className="px-6 pb-2">
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800">
            <p className="font-semibold mb-1">⚠️ Data Privacy Notice</p>
            <p>Files uploaded here are sent to <strong>OpenAI's servers (USA)</strong> as part of the AI prompt.
            Do <strong>not</strong> upload files containing customer PII, real transaction data,
            UPI PINs, or anything marked "Strictly Confidential".</p>
          </div>
        </div>

        {/* What works best box */}
        <div className="px-6 pb-4">
          <div className="bg-brand-50 border border-brand-100 rounded-xl p-4 text-xs text-gray-600 space-y-1">
            <p className="font-semibold text-brand-700 mb-2">💡 What works best as context files:</p>
            <div className="grid grid-cols-2 gap-1">
              <span>📄 NPCI UPI Circulars (PDF/TXT)</span>
              <span>📝 RBI Master Directions (DOCX)</span>
              <span>📋 Existing Product Canvases</span>
              <span>🗂️ UPI API Specs (JSON)</span>
              <span>📃 Competitor Analysis Docs</span>
              <span>📋 Internal Policy Documents</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
