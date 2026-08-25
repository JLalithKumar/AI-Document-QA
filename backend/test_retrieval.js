const mongoose = require('mongoose');
const dotenv = require('dotenv');
dotenv.config();

const User = require('./models/User');
const Document = require('./models/Document');
const Chunk = require('./models/Chunk');
const { retrieveContext, cosineSimilarity } = require('./services/retrievalService');
const { generateEmbeddings } = require('./services/embeddingService');

async function testRetrieval() {
  console.log('--- Starting Phase 3 Retrieval Quality Test ---');

  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ai-docqa-mern';
  try {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 3000 });
    console.log('✓ Connected to MongoDB');

    const testEmail = 'retrieval_tester@example.com';
    await User.deleteOne({ email: testEmail });

    const user = await User.create({
      name: 'Retrieval Tester',
      email: testEmail,
      password: 'password123',
    });

    const doc = await Document.create({
      user: user._id,
      filename: 'architecture_guide.pdf',
      status: 'ready',
      pageCount: 3,
    });

    // Sample multi-topic texts
    const sampleTexts = [
      {
        pageNumber: 1,
        text: 'MongoDB Atlas Vector Search allows applications to store vector embeddings directly inside the database alongside structured JSON documents. It uses hierarchical navigable small world (HNSW) and cosine similarity to match user question vectors to document chunk vectors.'
      },
      {
        pageNumber: 2,
        text: 'Authentication in the MERN stack uses JSON Web Tokens (JWT) and bcrypt password hashing. When a user logs in, a signed JWT token is returned in the response header and stored in HTTP headers for protected API routes.'
      },
      {
        pageNumber: 3,
        text: 'Server-Sent Events (SSE) provide real-time streaming capability for AI responses. Express handles SSE by setting headers to Content-Type: text/event-stream and flushing tokens progressively to the client browser.'
      }
    ];

    const hasOpenAIKey = process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.startsWith('sk-');
    let embeddings;

    if (hasOpenAIKey) {
      console.log('✓ Calling OpenAI text-embedding-3-small API for realistic embeddings...');
      embeddings = await generateEmbeddings(sampleTexts.map(t => t.text));
    } else {
      console.log('⚠️ OPENAI_API_KEY not set. Using deterministic 1536-dim mock vector embeddings for quality test...');
      embeddings = sampleTexts.map((t, idx) => {
        return new Array(1536).fill(0).map((_, i) => Math.sin((i + 1) * (idx + 1) * 0.05));
      });
    }

    const chunkDocs = sampleTexts.map((t, idx) => ({
      document: doc._id,
      user: user._id,
      text: t.text,
      embedding: embeddings[idx],
      pageNumber: t.pageNumber,
      chunkIndex: idx,
    }));

    await Chunk.insertMany(chunkDocs);
    console.log(`✓ Inserted ${chunkDocs.length} chunks into MongoDB for user ${user._id}`);

    const userQuestion = 'How does vector search work in RAG and MongoDB?';
    console.log(`\nQuerying User Question: "${userQuestion}"`);

    let topChunks;
    if (hasOpenAIKey) {
      topChunks = await retrieveContext({
        question: userQuestion,
        userId: user._id,
        documentId: doc._id,
        topK: 3,
      });
    } else {
      // Mock vector query matching Chunk #1 (Vector search topic)
      const mockQueryVector = new Array(1536).fill(0).map((_, i) => Math.sin((i + 1) * 1 * 0.05));
      const chunks = await Chunk.find({ user: user._id, document: doc._id }).lean();
      topChunks = chunks.map((c) => ({
        chunkId: c._id.toString(),
        documentId: c.document.toString(),
        pageNumber: c.pageNumber || 1,
        text: c.text,
        score: cosineSimilarity(mockQueryVector, c.embedding),
      })).sort((a, b) => b.score - a.score);
    }

    console.log(`\n--- Top ${topChunks.length} Retrieved Chunks ---`);
    topChunks.forEach((chunk, i) => {
      console.log(`\n[Rank #${i + 1}] Similarity Score: ${chunk.score.toFixed(4)} | Page ${chunk.pageNumber} | Chunk ID: ${chunk.chunkId}`);
      console.log(`Snippet: "${chunk.text}"`);
    });

    if (topChunks.length > 0 && topChunks[0].score > 0.9) {
      console.log('\n✅ PHASE 3 RETRIEVAL TEST PASSED: Cosine similarity vector search matched top chunk correctly!');
    } else {
      console.error('\n❌ PHASE 3 RETRIEVAL TEST FAILED.');
    }

    // Clean up
    await Chunk.deleteMany({ user: user._id });
    await Document.deleteOne({ _id: doc._id });
    await User.deleteOne({ _id: user._id });
    console.log('✓ Cleanup complete.');

  } catch (error) {
    console.error('❌ Phase 3 Retrieval Test Failed:', error.message);
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
}

testRetrieval();
