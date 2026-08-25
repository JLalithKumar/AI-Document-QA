import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchDocuments } from '../redux/slices/documentSlice';
import UploadDropzone from '../components/UploadDropzone';
import DocumentCard from '../components/DocumentCard';
import Loader from '../components/Loader';
import { FileText, Sparkles, FolderOpen } from 'lucide-react';

export default function Dashboard() {
  const dispatch = useDispatch();
  const { documents, loading, error } = useSelector((state) => state.documents);

  useEffect(() => {
    dispatch(fetchDocuments());
  }, [dispatch]);

  // Status Polling: If any document status is 'processing', refetch every 2.5s
  useEffect(() => {
    const hasProcessing = documents.some((doc) => doc.status === 'processing');
    if (!hasProcessing) return;

    const interval = setInterval(() => {
      dispatch(fetchDocuments());
    }, 2500);

    return () => clearInterval(interval);
  }, [documents, dispatch]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 glass-card p-6 rounded-2xl border border-slate-800">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center space-x-2">
            <Sparkles className="w-5 h-5 text-indigo-400" />
            <span>Document Knowledge Base</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Upload PDFs to automatically extract text, generate 1536-dim vector embeddings, and index into MongoDB Atlas Vector Search.
          </p>
        </div>
      </div>

      {/* Upload Dropzone */}
      <UploadDropzone />

      {/* Document List Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-200 flex items-center space-x-2">
            <FileText className="w-4 h-4 text-indigo-400" />
            <span>Your Uploaded Documents ({documents.length})</span>
          </h2>
        </div>

        {loading && documents.length === 0 ? (
          <Loader label="Fetching knowledge base documents..." />
        ) : documents.length === 0 ? (
          <div className="glass-card rounded-2xl p-12 text-center border border-slate-800 space-y-3">
            <div className="w-12 h-12 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center mx-auto text-slate-500">
              <FolderOpen className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-semibold text-white">No documents uploaded yet</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Upload your first PDF document above to start indexing vector embeddings for grounded AI chat answers.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {documents.map((doc) => (
              <DocumentCard key={doc._id} doc={doc} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
