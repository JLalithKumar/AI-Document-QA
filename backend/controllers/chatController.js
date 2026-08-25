const ChatSession = require('../models/ChatSession');
const Document = require('../models/Document');
const { retrieveContext } = require('../services/retrievalService');
const { streamAnswer } = require('../services/llmService');

// @desc    Create a new chat session (optionally scoped to a document)
// @route   POST /api/chat/sessions
// @access  Private
const createSession = async (req, res, next) => {
  try {
    const { documentId } = req.body;

    if (documentId) {
      const docExists = await Document.findOne({ _id: documentId, user: req.user._id });
      if (!docExists) {
        res.status(404);
        throw new Error('Document not found');
      }
    }

    const session = await ChatSession.create({
      user: req.user._id,
      document: documentId || null,
      title: 'New Chat Session',
      messages: [],
    });

    res.status(201).json(session);
  } catch (error) {
    next(error);
  }
};

// @desc    Get user's chat sessions
// @route   GET /api/chat/sessions
// @access  Private
const getSessions = async (req, res, next) => {
  try {
    const sessions = await ChatSession.find({ user: req.user._id })
      .populate('document', 'filename status')
      .sort({ updatedAt: -1 });

    res.json(sessions);
  } catch (error) {
    next(error);
  }
};

// @desc    Get single chat session with message history
// @route   GET /api/chat/sessions/:id
// @access  Private
const getSessionById = async (req, res, next) => {
  try {
    const session = await ChatSession.findOne({
      _id: req.params.id,
      user: req.user._id,
    }).populate('document', 'filename status');

    if (!session) {
      res.status(404);
      throw new Error('Chat session not found');
    }

    res.json(session);
  } catch (error) {
    next(error);
  }
};

// @desc    Send message & stream response via Server-Sent Events (SSE)
// @route   POST /api/chat/sessions/:id/message
// @access  Private
const sendMessage = async (req, res, next) => {
  try {
    const { question } = req.body;
    const sessionId = req.params.id;

    if (!question || !question.trim()) {
      res.status(400);
      throw new Error('Question string is required');
    }

    const session = await ChatSession.findOne({
      _id: sessionId,
      user: req.user._id,
    });

    if (!session) {
      res.status(404);
      throw new Error('Chat session not found');
    }

    // Set SSE Headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    // 1. Retrieve top 5 relevant chunks
    let contextChunks = [];
    try {
      contextChunks = await retrieveContext({
        question: question.trim(),
        userId: req.user._id,
        documentId: session.document,
        topK: 5,
      });
    } catch (retrievalErr) {
      console.warn('Retrieval warning during stream setup:', retrievalErr.message);
    }

    // Format sources citations
    const sources = contextChunks.map((c) => ({
      chunkId: c.chunkId,
      pageNumber: c.pageNumber,
      snippet: c.text.substring(0, 200),
    }));

    // Send initial metadata SSE payload
    res.write(`event: metadata\ndata: ${JSON.stringify({ sources })}\n\n`);

    // Fallback response if Anthropic API key is not configured in local environment
    const hasAnthropicKey = process.env.ANTHROPIC_API_KEY && process.env.ANTHROPIC_API_KEY.startsWith('sk-ant-');

    let fullAssistantResponse = '';

    if (hasAnthropicKey) {
      fullAssistantResponse = await streamAnswer({
        question: question.trim(),
        contextChunks: contextChunks,
        chatHistory: session.messages,
        onToken: (token) => {
          res.write(`event: token\ndata: ${JSON.stringify({ token })}\n\n`);
        },
      });
    } else {
      // Mock streaming tokens for local testing when API key is pending
      console.log('⚠️ ANTHROPIC_API_KEY not configured. Streaming mock response tokens...');
      let mockText = '';
      if (contextChunks.length > 0) {
        mockText = `Based on the provided document context [Page ${contextChunks[0].pageNumber}], here is the answer: ${contextChunks[0].text.substring(0, 150)}...`;
      } else {
        mockText = "I don't know based on the provided documents.";
      }

      const words = mockText.split(' ');
      for (const word of words) {
        const token = word + ' ';
        fullAssistantResponse += token;
        res.write(`event: token\ndata: ${JSON.stringify({ token })}\n\n`);
        await new Promise((resolve) => setTimeout(resolve, 40));
      }
    }

    // 2. Save user message and assistant message to MongoDB ChatSession
    session.messages.push({
      role: 'user',
      content: question.trim(),
      sources: [],
    });

    session.messages.push({
      role: 'assistant',
      content: fullAssistantResponse,
      sources: sources,
    });

    if (session.messages.length <= 2 || session.title === 'New Chat Session') {
      session.title = question.trim().substring(0, 35) + (question.length > 35 ? '...' : '');
    }

    await session.save();

    // Send final done SSE payload
    res.write(`event: done\ndata: ${JSON.stringify({ success: true, messageCount: session.messages.length })}\n\n`);
    res.end();

  } catch (error) {
    console.error('Send message error:', error.message);
    if (!res.headersSent) {
      next(error);
    } else {
      res.write(`event: error\ndata: ${JSON.stringify({ message: error.message })}\n\n`);
      res.end();
    }
  }
};

module.exports = {
  createSession,
  getSessions,
  getSessionById,
  sendMessage,
};
