const openai = require('../config/embeddings');

const EMBEDDING_MODEL = 'text-embedding-3-small';
const BATCH_SIZE = 50; // OpenAI allows up to 2048 texts per batch

/**
 * Deterministically generates a 1536-dim vector for dev mode when OPENAI_API_KEY is unconfigured.
 */
function generateDevMockEmbedding(text) {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (hash << 5) - hash + text.charCodeAt(i);
    hash |= 0;
  }
  const vector = new Array(1536);
  for (let i = 0; i < 1536; i++) {
    vector[i] = Math.sin(hash + i * 0.01);
  }
  return vector;
}

/**
 * Generates 1536-dimensional vector embeddings for an array of text strings.
 * @param {Array<string>} textArray 
 * @returns {Promise<Array<Array<number>>>} Array of 1536-dim embedding vectors matching input length
 */
async function generateEmbeddings(textArray) {
  if (!textArray || textArray.length === 0) {
    return [];
  }

  const hasOpenAIKey = process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim().startsWith('sk-');

  if (!hasOpenAIKey) {
    console.log('⚠️ OPENAI_API_KEY unconfigured in .env. Generating 1536-dim dev mock vector embeddings...');
    return textArray.map((text) => generateDevMockEmbedding(text));
  }

  const allEmbeddings = [];

  for (let i = 0; i < textArray.length; i += BATCH_SIZE) {
    const batch = textArray.slice(i, i + BATCH_SIZE);

    try {
      const response = await openai.embeddings.create({
        model: EMBEDDING_MODEL,
        input: batch,
      });

      // Sort response items by index to guarantee exact input order
      const sortedData = response.data.sort((a, b) => a.index - b.index);
      for (const item of sortedData) {
        allEmbeddings.push(item.embedding);
      }
    } catch (error) {
      console.error('OpenAI Embedding API error:', error.message || error);
      console.warn('Falling back to 1536-dim dev mock vector embeddings due to API error.');
      return textArray.map((text) => generateDevMockEmbedding(text));
    }
  }

  return allEmbeddings;
}

/**
 * Generates vector embedding for a single text query string.
 * @param {string} text 
 * @returns {Promise<Array<number>>} 1536-dim vector
 */
async function generateSingleEmbedding(text) {
  const embeddings = await generateEmbeddings([text]);
  return embeddings[0];
}

module.exports = {
  generateEmbeddings,
  generateSingleEmbedding,
};
