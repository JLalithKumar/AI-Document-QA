const fs = require('fs');
const pdfParse = require('pdf-parse');
const Document = require('../models/Document');
const Chunk = require('../models/Chunk');
const { chunkText } = require('../services/chunker');
const { generateEmbeddings } = require('../services/embeddingService');

// @desc    Upload PDF document and kick off async RAG ingestion
// @route   POST /api/documents/upload
// @access  Private
const uploadDocument = async (req, res, next) => {
  try {
    if (!req.file) {
      res.status(400);
      throw new Error('Please upload a PDF file');
    }

    const doc = await Document.create({
      user: req.user._id,
      filename: req.file.originalname,
      status: 'processing',
      pageCount: 0,
    });

    // Respond immediately to client so HTTP upload connection is not held open
    res.status(202).json({
      message: 'File uploaded successfully, processing ingestion pipeline in background',
      document: doc,
    });

    // Background Ingestion Job (fire-and-forget)
    processIngestionJob(doc._id, req.user._id, req.file.path).catch((err) => {
      console.error(`Ingestion error for doc ${doc._id}:`, err);
    });

  } catch (error) {
    if (req.file && fs.existsSync(req.file.path)) {
      try { fs.unlinkSync(req.file.path); } catch (e) {}
    }
    next(error);
  }
};

/**
 * Handles PDF extraction, chunking, embedding generation, and Chunk saving.
 */
async function processIngestionJob(documentId, userId, filePath) {
  try {
    if (!fs.existsSync(filePath)) {
      throw new Error(`Uploaded file not found at ${filePath}`);
    }

    const dataBuffer = fs.readFileSync(filePath);
    
    // Parse PDF
    const pdfData = await pdfParse(dataBuffer);
    
    // Clean up temp file immediately after reading
    try {
      fs.unlinkSync(filePath);
    } catch (e) {
      console.warn('Failed to delete temp PDF file:', e.message);
    }

    const extractedText = pdfData.text || '';
    const numPages = pdfData.numpages || 1;

    if (!extractedText.trim()) {
      throw new Error('No readable text content found in PDF');
    }

    // Update document page count
    await Document.findByIdAndUpdate(documentId, { pageCount: numPages });

    // Chunk text
    const chunks = chunkText(extractedText);
    if (chunks.length === 0) {
      throw new Error('Chunker produced zero text chunks');
    }

    // Generate vector embeddings
    const chunkTexts = chunks.map((c) => c.text);
    const embeddings = await generateEmbeddings(chunkTexts);

    if (embeddings.length !== chunks.length) {
      throw new Error('Embedding count mismatch with chunk count');
    }

    // Prepare Chunk collection documents
    const chunkDocuments = chunks.map((c, index) => ({
      document: documentId,
      user: userId,
      text: c.text,
      embedding: embeddings[index],
      pageNumber: c.pageNumber || 1,
      chunkIndex: c.chunkIndex,
    }));

    // Bulk insert into MongoDB Chunk collection
    await Chunk.insertMany(chunkDocuments);

    // Mark document as ready
    await Document.findByIdAndUpdate(documentId, { status: 'ready' });
    console.log(`✓ Document ${documentId} ingestion complete. Created ${chunkDocuments.length} chunks.`);

  } catch (error) {
    console.error(`❌ Document ${documentId} ingestion failed:`, error.message);
    await Document.findByIdAndUpdate(documentId, { status: 'failed' });

    if (filePath && fs.existsSync(filePath)) {
      try { fs.unlinkSync(filePath); } catch (e) {}
    }
  }
}

// @desc    Get user's documents
// @route   GET /api/documents
// @access  Private
const getDocuments = async (req, res, next) => {
  try {
    const documents = await Document.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json(documents);
  } catch (error) {
    next(error);
  }
};

// @desc    Get single document metadata
// @route   GET /api/documents/:id
// @access  Private
const getDocumentById = async (req, res, next) => {
  try {
    const document = await Document.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!document) {
      res.status(404);
      throw new Error('Document not found');
    }

    res.json(document);
  } catch (error) {
    next(error);
  }
};

// @desc    Delete document and cascade delete its chunks
// @route   DELETE /api/documents/:id
// @access  Private
const deleteDocument = async (req, res, next) => {
  try {
    const document = await Document.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!document) {
      res.status(404);
      throw new Error('Document not found');
    }

    // Cascade delete associated chunks
    await Chunk.deleteMany({ document: document._id, user: req.user._id });

    // Delete document record
    await Document.findByIdAndDelete(document._id);

    res.json({ message: 'Document and associated chunks deleted successfully' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  uploadDocument,
  getDocuments,
  getDocumentById,
  deleteDocument,
  processIngestionJob,
};
