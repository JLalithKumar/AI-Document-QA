import React, { useState, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { uploadDocument } from '../redux/slices/documentSlice';
import { UploadCloud, FileText, AlertCircle, CheckCircle } from 'lucide-react';
import Loader from './Loader';

export default function UploadDropzone() {
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const fileInputRef = useRef(null);

  const dispatch = useDispatch();
  const { uploading, error } = useSelector((state) => state.documents);

  const validateAndSetFile = (file) => {
    setFileError('');
    if (!file) return;

    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setFileError('Only PDF files (.pdf) are allowed.');
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      setFileError('File size exceeds maximum limit of 20MB.');
      return;
    }

    setSelectedFile(file);
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  const handleUploadSubmit = () => {
    if (!selectedFile) return;

    const formData = new FormData();
    formData.append('file', selectedFile);

    dispatch(uploadDocument(formData)).then((res) => {
      if (!res.error) {
        setSelectedFile(null);
      }
    });
  };

  return (
    <div className="glass-card rounded-2xl p-6 border border-slate-800 shadow-xl">
      <h2 className="text-sm font-semibold text-slate-200 mb-4 flex items-center space-x-2">
        <UploadCloud className="w-4 h-4 text-indigo-400" />
        <span>Upload Document for Ingestion</span>
      </h2>

      {(fileError || error) && (
        <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center space-x-2 text-red-400 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{fileError || error}</span>
        </div>
      )}

      {/* Drag & Drop Box */}
      <div
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200 ${
          dragActive
            ? 'border-indigo-400 bg-indigo-600/10 scale-[1.01]'
            : 'border-slate-800 hover:border-slate-700 bg-slate-900/40 hover:bg-slate-900/60'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          onChange={handleFileChange}
          className="hidden"
        />

        {selectedFile ? (
          <div className="flex flex-col items-center justify-center space-y-2">
            <div className="p-3 rounded-full bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
              <FileText className="w-8 h-8" />
            </div>
            <p className="text-sm font-medium text-white">{selectedFile.name}</p>
            <p className="text-xs text-slate-400">
              {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • Ready to upload
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center space-y-3">
            <div className="p-3.5 rounded-2xl bg-indigo-600/10 text-indigo-400 border border-indigo-500/20">
              <UploadCloud className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-200">
                Drag and drop your PDF here, or <span className="text-indigo-400 underline">browse</span>
              </p>
              <p className="text-[11px] text-slate-500 mt-1">Supports PDF documents up to 20MB</p>
            </div>
          </div>
        )}
      </div>

      {selectedFile && (
        <div className="mt-4 flex items-center justify-end space-x-3">
          <button
            type="button"
            onClick={() => setSelectedFile(null)}
            disabled={uploading}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleUploadSubmit}
            disabled={uploading}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/25 flex items-center space-x-2 transition-all disabled:opacity-50"
          >
            {uploading ? (
              <Loader size="sm" label="Ingesting..." />
            ) : (
              <>
                <CheckCircle className="w-4 h-4" />
                <span>Start Ingestion</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
