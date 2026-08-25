const mongoose = require('mongoose');
const dotenv = require('dotenv');
dotenv.config();

const User = require('./models/User');
const Document = require('./models/Document');
const Chunk = require('./models/Chunk');
const { chunkText } = require('./services/chunker');

async function testPhase2() {
  console.log('--- Starting Phase 2 Ingestion & Chunk Model Verification ---');

  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ai-docqa-mern';
  try {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 3000 });
    console.log('✓ Connected to MongoDB');

    const testEmail = 'phase2_tester@example.com';
    await User.deleteOne({ email: testEmail });

    const user = await User.create({
      name: 'Phase 2 Tester',
      email: testEmail,
      password: 'password123',
    });
    console.log('✓ Test user created with ID:', user._id.toString());

    // 1. Create Document
    const doc = await Document.create({
      user: user._id,
      filename: 'sample_rag_manual.pdf',
      status: 'processing',
      pageCount: 2,
    });
    console.log('✓ Document created with status "processing", ID:', doc._id.toString());

    // 2. Generate chunks using chunker
    const sampleText = `MongoDB Atlas Vector Search enables full-text and vector search directly inside MongoDB. Each chunk document holds a high-dimensional vector array matching the output of the embedding model.

    For text-embedding-3-small, the vector length is exactly 1536 floating point numbers. We filter by user ID to enforce tenant data isolation.`;

    const chunks = chunkText(sampleText);
    console.log(`✓ Chunker produced ${chunks.length} chunk(s)`);

    // 3. Create mock 1536-dim vector embedding (simulating OpenAI output)
    const mockVector = new Array(1536).fill(0).map((_, i) => Math.sin(i * 0.1));

    const chunkDocs = chunks.map((c) => ({
      document: doc._id,
      user: user._id,
      text: c.text,
      embedding: mockVector,
      pageNumber: c.pageNumber,
      chunkIndex: c.chunkIndex,
    }));

    await Chunk.insertMany(chunkDocs);
    await Document.findByIdAndUpdate(doc._id, { status: 'ready' });
    console.log('✓ Chunks inserted into MongoDB collection.');

    // 4. Query back from MongoDB and verify embedding length
    const savedChunks = await Chunk.find({ document: doc._id });
    console.log(`✓ Retrieved ${savedChunks.length} Chunk document(s) from MongoDB.`);

    const firstChunk = savedChunks[0];
    console.log(`✓ Chunk ID: ${firstChunk._id}`);
    console.log(`✓ Associated Document ID: ${firstChunk.document}`);
    console.log(`✓ User ID: ${firstChunk.user}`);
    console.log(`✓ Text length: ${firstChunk.text.length} chars`);
    console.log(`✓ Embedding Array Length: ${firstChunk.embedding.length} (Target: 1536)`);

    if (
      savedChunks.length > 0 &&
      firstChunk.embedding.length === 1536 &&
      firstChunk.user.toString() === user._id.toString()
    ) {
      console.log('\n✅ PHASE 2 VERIFICATION PASSED: Chunk documents correctly structured with 1536-dimensional embeddings!');
    } else {
      console.error('\n❌ PHASE 2 VERIFICATION FAILED: Embedding dimension or schema mismatch.');
    }

    // Cleanup
    await Chunk.deleteMany({ user: user._id });
    await Document.deleteOne({ _id: doc._id });
    await User.deleteOne({ _id: user._id });
    console.log('✓ Cleanup complete.');

  } catch (error) {
    console.error('❌ Phase 2 Test Failed:', error.message);
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
}

testPhase2();
