import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { deleteDocument } from '../redux/slices/documentSlice';
import { createSession } from '../redux/slices/chatSlice';
import { FileText, MessageSquare, Trash2, Clock, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';

export default function DocumentCard({ doc }) {
  const [deleting, setDeleting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const dispatch = useDispatch();
  const navigate = useNavigate();

  const handleDelete = () => {
    setDeleting(true);
    dispatch(deleteDocument(doc._id)).finally(() => {
      setDeleting(false);
      setShowConfirm(false);
    });
  };

  const handleStartSingleDocChat = () => {
    dispatch(createSession({ documentId: doc._id })).then((res) => {
      if (!res.error && res.payload) {
        navigate(`/chat/${res.payload._id}`);
      }
    });
  };

  const renderStatusBadge = () => {
    switch (doc.status) {
      case 'ready':
        return (
          <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Ready</span>
          </span>
        );
      case 'processing':
        return (
          <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20 animate-pulse">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Embedding...</span>
          </span>
        );
      case 'failed':
        return (
          <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Failed</span>
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="glass-card rounded-2xl p-5 border border-slate-800 hover:border-slate-700 transition-all duration-200 flex flex-col justify-between group">
      <div>
        <div className="flex items-start justify-between space-x-3 mb-3">
          <div className="p-2.5 rounded-xl bg-indigo-600/10 text-indigo-400 border border-indigo-500/20 group-hover:scale-105 transition-transform duration-200">
            <FileText className="w-5 h-5" />
          </div>
          {renderStatusBadge()}
        </div>

        <h3 className="text-sm font-semibold text-white truncate mb-1" title={doc.filename}>
          {doc.filename}
        </h3>

        <div className="flex items-center space-x-3 text-[11px] text-slate-400 mb-4">
          <span>{doc.pageCount ? `${doc.pageCount} Pages` : 'Extracting...'}</span>
          <span>•</span>
          <span className="flex items-center space-x-1">
            <Clock className="w-3 h-3 text-slate-500" />
            <span>{new Date(doc.createdAt).toLocaleDateString()}</span>
          </span>
        </div>
      </div>

      {/* Card Actions */}
      <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between">
        {doc.status === 'ready' ? (
          <button
            onClick={handleStartSingleDocChat}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 text-xs font-semibold border border-indigo-500/30 transition-all"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Chat Document</span>
          </button>
        ) : (
          <span className="text-[11px] text-slate-500 italic">Processing chunks...</span>
        )}

        {showConfirm ? (
          <div className="flex items-center space-x-1">
            <button
              onClick={handleDelete}
              disabled={deleting}
              className="px-2.5 py-1 rounded-md bg-rose-600 text-white text-[11px] font-semibold hover:bg-rose-500 transition-colors"
            >
              {deleting ? '...' : 'Confirm'}
            </button>
            <button
              onClick={() => setShowConfirm(false)}
              className="px-2 py-1 rounded-md text-slate-400 text-[11px] hover:text-white"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            onClick={() => setShowConfirm(true)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
            title="Delete Document & Chunks"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
