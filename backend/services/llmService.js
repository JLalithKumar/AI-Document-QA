const openrouter = require('../config/openrouter');
const anthropic = require('../config/anthropic');

const DEFAULT_OPENROUTER_MODEL = process.env.OPENROUTER_MODEL || 'openrouter/free';
const CLAUDE_MODEL = 'claude-3-5-sonnet-20241022';

/**
 * Constructs system prompt enforcing strict grounding in document context.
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
 * Formats conversation history into message objects.
 */
function formatChatHistory(messages = [], limit = 6) {
  const recent = messages.slice(-limit);
  return recent.map((m) => ({
    role: m.role === 'assistant' ? 'assistant' : 'user',
    content: m.content || '',
  }));
}

/**
 * Streams LLM completion (via OpenRouter or Anthropic Claude) grounded in retrieved chunks.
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

  const hasOpenRouterKey =
    process.env.OPENROUTER_API_KEY &&
    process.env.OPENROUTER_API_KEY.trim().length > 10;

  const hasAnthropicKey =
    process.env.ANTHROPIC_API_KEY &&
    process.env.ANTHROPIC_API_KEY.trim().startsWith('sk-ant-');

  // Option 1: OpenRouter (Free models or any chosen model)
  if (hasOpenRouterKey) {
    try {
      console.log(`✓ Streaming from OpenRouter using model: ${DEFAULT_OPENROUTER_MODEL}`);
      let fullResponseText = '';

      const messages = [
        { role: 'system', content: systemPrompt },
        ...formattedHistory,
        { role: 'user', content: question },
      ];

      const stream = await openrouter.chat.completions.create({
        model: DEFAULT_OPENROUTER_MODEL,
        messages: messages,
        stream: true,
        max_tokens: 1024,
      });

      for await (const chunk of stream) {
        const token = chunk.choices[0]?.delta?.content || '';
        if (token) {
          fullResponseText += token;
          if (onToken) {
            onToken(token);
          }
        }
      }

      if (fullResponseText.trim().length > 0) {
        return fullResponseText;
      }
      console.warn('OpenRouter returned empty response, falling back to context summary...');
    } catch (error) {
      console.error('OpenRouter Streaming Error:', error.message || error);
      console.warn('Falling back to local grounded response due to OpenRouter error.');
    }
  }

  // Option 2: Anthropic Claude
  if (hasAnthropicKey) {
    try {
      console.log(`✓ Streaming from Anthropic Claude: ${CLAUDE_MODEL}`);
      let fullResponseText = '';

      const apiMessages = [
        ...formattedHistory,
        { role: 'user', content: question },
      ];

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

      if (fullResponseText.trim().length > 0) {
        return fullResponseText;
      }
    } catch (error) {
      console.error('Anthropic API Streaming Error:', error.message || error);
    }
  }

  // Option 3: Fallback simulated stream when no API keys are provided or network errors occur
  console.log('Streaming local grounded context response...');
  let mockText = '';
  if (contextChunks && contextChunks.length > 0) {
    mockText = `Based on the provided document context [Page ${contextChunks[0].pageNumber}]:\n\n${contextChunks[0].text}`;
  } else {
    mockText = "I don't know based on the provided documents.";
  }

  let fullResponseText = '';
  const words = mockText.split(' ');
  for (const word of words) {
    const token = word + ' ';
    fullResponseText += token;
    if (onToken) {
      onToken(token);
    }
    await new Promise((resolve) => setTimeout(resolve, 30));
  }
  return fullResponseText || "I don't know based on the provided documents.";
}

module.exports = {
  buildSystemPrompt,
  formatChatHistory,
  streamAnswer,
};
