const openai = require('../config/embeddings');

const EMBEDDING_MODEL = 'text-embedding-3-small';
const BATCH_SIZE = 50; // OpenAI allows up to 2048 texts per batch

/**
 * Generates 1536-dimensional vector embeddings for an array of text strings.
 * @param {Array<string>} textArray 
 * @returns {Promise<Array<Array<number>>>} Array of 1536-dim embedding vectors matching input length
 */
async function generateEmbeddings(textArray) {
  if (!textArray || textArray.length === 0) {
    return [];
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
      throw new Error(`Embedding API failure: ${error.message}`);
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
