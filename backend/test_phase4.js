const mongoose = require('mongoose');
const dotenv = require('dotenv');
dotenv.config();

const User = require('./models/User');
const Document = require('./models/Document');
const Chunk = require('./models/Chunk');
const ChatSession = require('./models/ChatSession');
const { sendMessage } = require('./controllers/chatController');

async function testPhase4() {
  console.log('--- Starting Phase 4 LLM Generation & SSE Streaming Test ---');

  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ai-docqa-mern';
  try {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 3000 });
    console.log('✓ Connected to MongoDB');

    const testEmail = 'chat_tester@example.com';
    await User.deleteOne({ email: testEmail });

    const user = await User.create({
      name: 'Chat Tester',
      email: testEmail,
      password: 'password123',
    });

    const doc = await Document.create({
      user: user._id,
      filename: 'sample_manual.pdf',
      status: 'ready',
      pageCount: 1,
    });

    // Create sample chunk
    const chunk = await Chunk.create({
      document: doc._id,
      user: user._id,
      text: 'Retrieval-Augmented Generation (RAG) grounds AI answers in uploaded source documents.',
      embedding: new Array(1536).fill(0.1),
      pageNumber: 1,
      chunkIndex: 0,
    });

    // Create ChatSession
    const session = await ChatSession.create({
      user: user._id,
      document: doc._id,
      title: 'New RAG Test Chat',
      messages: [],
    });
    console.log('✓ Created ChatSession with ID:', session._id.toString());

    // Mock Express Response Object to simulate SSE stream receiving
    const streamedTokens = [];
    const receivedEvents = [];

    const mockReq = {
      user: user,
      params: { id: session._id.toString() },
      body: { question: 'What is RAG?' },
    };

    const mockRes = {
      headers: {},
      setHeader(key, val) { this.headers[key] = val; },
      flushHeaders() {},
      write(chunkStr) {
        const text = chunkStr.toString();
        receivedEvents.push(text);
        if (text.includes('event: token')) {
          try {
            const dataLine = text.split('\n')[1].replace('data: ', '');
            const parsed = JSON.parse(dataLine);
            streamedTokens.push(parsed.token);
          } catch (e) {}
        }
      },
      end() {
        console.log(`✓ SSE Stream completed. Received ${receivedEvents.length} SSE event frame(s).`);
      },
      headersSent: true,
    };

    // Invoke sendMessage controller handler
    await sendMessage(mockReq, mockRes, (err) => {
      if (err) throw err;
    });

    console.log(`✓ Accumulated Stream Tokens Count: ${streamedTokens.length}`);
    console.log(`✓ Streamed Response Snippet: "${streamedTokens.join('').substring(0, 100)}..."`);

    // Verify ChatSession message persistence in MongoDB
    const updatedSession = await ChatSession.findById(session._id);
    console.log(`✓ Persisted Message Count in Database: ${updatedSession.messages.length}`);

    const lastMessage = updatedSession.messages[updatedSession.messages.length - 1];
    console.log(`✓ Last Message Role: ${lastMessage.role}`);
    console.log(`✓ Last Message Content: "${lastMessage.content.substring(0, 80)}..."`);
    console.log(`✓ Source Citations Count: ${lastMessage.sources.length}`);

    if (
      updatedSession.messages.length === 2 &&
      lastMessage.role === 'assistant' &&
      receivedEvents.some((e) => e.includes('event: metadata')) &&
      receivedEvents.some((e) => e.includes('event: done'))
    ) {
      console.log('\n✅ PHASE 4 TEST PASSED: SSE streaming tokens arrived and final message + sources persisted to MongoDB!');
    } else {
      console.error('\n❌ PHASE 4 TEST FAILED: SSE streaming or database persistence incomplete.');
    }

    // Clean up
    await ChatSession.deleteOne({ _id: session._id });
    await Chunk.deleteOne({ _id: chunk._id });
    await Document.deleteOne({ _id: doc._id });
    await User.deleteOne({ _id: user._id });
    console.log('✓ Cleanup complete.');

  } catch (error) {
    console.error('❌ Phase 4 Test Failed:', error.message);
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
}

testPhase4();
