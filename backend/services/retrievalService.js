const mongoose = require('mongoose');
const Chunk = require('../models/Chunk');
const { generateSingleEmbedding } = require('./embeddingService');

/**
 * Calculates cosine similarity between two numeric vectors.
 */
function cosineSimilarity(vecA, vecB) {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Retrieves top K relevant text chunks for a question, scoped strictly by user (and optional document).
 * @param {Object} params
 * @param {string} params.question - The user query string
 * @param {string|mongoose.Types.ObjectId} params.userId - Authenticated user ID
 * @param {string|mongoose.Types.ObjectId} [params.documentId] - Optional document ID filter
 * @param {number} [params.topK=5] - Number of top chunks to return
 * @returns {Promise<Array<{chunkId: string, documentId: string, pageNumber: number, text: string, score: number}>>}
 */
async function retrieveContext({ question, userId, documentId = null, topK = 5 }) {
  if (!question || !question.trim()) {
    throw new Error('Question is required for context retrieval');
  }
  if (!userId) {
    throw new Error('User ID is required for scoped retrieval');
  }

  // 1. Embed user question
  const queryVector = await generateSingleEmbedding(question);

  const userObjectId = new mongoose.Types.ObjectId(userId);
  const docObjectId = documentId ? new mongoose.Types.ObjectId(documentId) : null;

  const filter = { user: userObjectId };
  if (docObjectId) {
    filter.document = docObjectId;
  }

  // 2. Execute $vectorSearch query
  try {
    const pipeline = [
      {
        $vectorSearch: {
          index: 'vector_index',
          path: 'embedding',
          queryVector: queryVector,
          numCandidates: topK * 10,
          limit: topK,
          filter: filter,
        },
      },
      {
        $project: {
          _id: 1,
          document: 1,
          user: 1,
          text: 1,
          pageNumber: 1,
          chunkIndex: 1,
          score: { $meta: 'vectorSearchScore' },
        },
      },
    ];

    const results = await Chunk.aggregate(pipeline);

    if (results && results.length > 0) {
      return results.map((r) => ({
        chunkId: r._id.toString(),
        documentId: r.document.toString(),
        pageNumber: r.pageNumber || 1,
        text: r.text,
        score: r.score || 0,
      }));
    }
  } catch (error) {
    // If $vectorSearch is not supported on current standalone Mongo or index is building, use fallback cosine match
    console.warn('Atlas $vectorSearch failed or not supported in current Mongo instance. Using fallback cosine similarity calculation:', error.message);
  }

  // Fallback cosine similarity search for local development / testing
  const chunks = await Chunk.find(filter).lean();
  const scoredChunks = chunks.map((c) => ({
    chunkId: c._id.toString(),
    documentId: c.document.toString(),
    pageNumber: c.pageNumber || 1,
    text: c.text,
    score: cosineSimilarity(queryVector, c.embedding),
  }));

  scoredChunks.sort((a, b) => b.score - a.score);
  return scoredChunks.slice(0, topK);
}

module.exports = {
  retrieveContext,
  cosineSimilarity,
};
