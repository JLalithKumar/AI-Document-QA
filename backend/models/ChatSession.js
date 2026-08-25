const mongoose = require('mongoose');

const sourceCitationSchema = mongoose.Schema(
  {
    chunkId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Chunk',
    },
    pageNumber: {
      type: Number,
      default: 1,
    },
    snippet: {
      type: String,
      required: true,
    },
  },
  { _id: false }
);

const messageSchema = mongoose.Schema(
  {
    role: {
      type: String,
      enum: ['user', 'assistant'],
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
    sources: [sourceCitationSchema],
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const chatSessionSchema = mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    document: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Document',
      default: null, // null means "chat across all documents"
    },
    title: {
      type: String,
      default: 'New Chat Session',
    },
    messages: [messageSchema],
  },
  {
    timestamps: true,
  }
);

const ChatSession = mongoose.model('ChatSession', chatSessionSchema);

module.exports = ChatSession;
