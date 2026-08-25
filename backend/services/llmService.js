const anthropic = require('../config/anthropic');

const CLAUDE_MODEL = 'claude-3-5-sonnet-20241022';

/**
 * Constructs system prompt enforcing grounding in document context.
 */
function buildSystemPrompt(contextChunks) {
  let contextText = '';
  
  if (contextChunks && contextChunks.length > 0) {
    contextText = contextChunks
      .map((c, i) => `[Source ${i + 1} - Page ${c.pageNumber}]:\n${c.text}`)
      .join('\n\n');
  } else {
    contextText = 'No relevant context found in documents.';
  }

  return `You are an AI assistant grounded strictly in the user's uploaded documents.
Your task is to answer user questions using ONLY the provided document context below.

CRITICAL INSTRUCTIONS:
1. Ground every statement in the provided context sources.
2. If the user's question cannot be answered using the provided context, state explicitly: "I don't know based on the provided documents." Do NOT make up information or use outside knowledge.
3. Cite your sources using [Page X] or [Source X] inline when providing factual information.

DOCUMENT CONTEXT:
${contextText}`;
}

/**
 * Formats conversation history into Anthropic API message objects.
 */
function formatChatHistory(messages = [], limit = 6) {
  const recent = messages.slice(-limit);
  return recent.map((m) => ({
    role: m.role === 'assistant' ? 'assistant' : 'user',
    content: m.content,
  }));
}

/**
 * Streams Claude completion for user question grounded in retrieved chunks.
 * @param {Object} params
 * @param {string} params.question - Current user question
 * @param {Array} params.contextChunks - Retrieved chunks with text and pageNumber
 * @param {Array} params.chatHistory - Previous chat messages array
 * @param {Function} params.onToken - Callback function called on each text delta token
 * @returns {Promise<string>} The full accumulated response text
 */
async function streamAnswer({ question, contextChunks, chatHistory = [], onToken }) {
  const systemPrompt = buildSystemPrompt(contextChunks);
  const formattedHistory = formatChatHistory(chatHistory, 6);

  // Append current user question to message history
  const apiMessages = [
    ...formattedHistory,
    { role: 'user', content: question },
  ];

  try {
    let fullResponseText = '';

    const stream = anthropic.messages.stream({
      model: CLAUDE_MODEL,
      max_tokens: 1024,
      system: systemPrompt,
      messages: apiMessages,
    });

    for await (const chunk of stream) {
      if (
        chunk.type === 'content_block_delta' &&
        chunk.delta &&
        chunk.delta.type === 'text_delta'
      ) {
        const token = chunk.delta.text;
        fullResponseText += token;
        if (onToken) {
          onToken(token);
        }
      }
    }

    return fullResponseText;
  } catch (error) {
    console.error('Anthropic API Streaming Error:', error.message || error);
    throw new Error(`LLM Generation error: ${error.message}`);
  }
}

module.exports = {
  buildSystemPrompt,
  formatChatHistory,
  streamAnswer,
};
