/**
 * Sentence and paragraph aware text chunker
 * Target: ~500 tokens (~2000 chars) per chunk with ~50 tokens (~200 chars) overlap.
 */

// Approximate token calculation (1 token ~ 4 characters in English)
const CHARS_PER_TOKEN = 4;
const TARGET_CHUNK_TOKENS = 500;
const OVERLAP_TOKENS = 50;

const MAX_CHUNK_CHARS = TARGET_CHUNK_TOKENS * CHARS_PER_TOKEN; // ~2000 chars
const OVERLAP_CHARS = OVERLAP_TOKENS * CHARS_PER_TOKEN;       // ~200 chars

/**
 * Splits document text into page-aware or recursive sentence chunks.
 * @param {Array<{pageNumber: number, text: string}> | string} input 
 * @returns {Array<{text: string, pageNumber: number, chunkIndex: number}>}
 */
function chunkText(input) {
  let pages = [];

  if (typeof input === 'string') {
    pages = [{ pageNumber: 1, text: input }];
  } else if (Array.isArray(input)) {
    pages = input;
  } else {
    throw new Error('Invalid input to chunkText: expected string or array of pages');
  }

  const chunks = [];
  let globalChunkIndex = 0;
  let carryoverOverlap = '';

  for (const page of pages) {
    const pageText = page.text ? page.text.trim() : '';
    if (!pageText) continue;

    // Split page text into sentences / semantic units
    const sentences = splitIntoSentences(pageText);
    let currentChunkSentences = [];
    let currentChunkCharLength = 0;

    if (carryoverOverlap) {
      currentChunkSentences.push(carryoverOverlap);
      currentChunkCharLength += carryoverOverlap.length;
      carryoverOverlap = '';
    }

    for (let i = 0; i < sentences.length; i++) {
      const sentence = sentences[i];
      const sentenceLen = sentence.length;

      // If single sentence exceeds MAX_CHUNK_CHARS, sub-split it by spaces
      if (sentenceLen > MAX_CHUNK_CHARS) {
        if (currentChunkSentences.length > 0) {
          const chunkStr = currentChunkSentences.join(' ').trim();
          chunks.push({
            text: chunkStr,
            pageNumber: page.pageNumber,
            chunkIndex: globalChunkIndex++,
          });
          carryoverOverlap = getOverlapTail(chunkStr, OVERLAP_CHARS);
          currentChunkSentences = carryoverOverlap ? [carryoverOverlap] : [];
          currentChunkCharLength = carryoverOverlap ? carryoverOverlap.length : 0;
        }

        const subParts = subSplitLongText(sentence, MAX_CHUNK_CHARS);
        for (const subPart of subParts) {
          chunks.push({
            text: subPart,
            pageNumber: page.pageNumber,
            chunkIndex: globalChunkIndex++,
          });
        }
        carryoverOverlap = getOverlapTail(subParts[subParts.length - 1], OVERLAP_CHARS);
        if (carryoverOverlap) {
          currentChunkSentences = [carryoverOverlap];
          currentChunkCharLength = carryoverOverlap.length;
        }
        continue;
      }

      if (currentChunkCharLength + sentenceLen + 1 > MAX_CHUNK_CHARS && currentChunkSentences.length > 0) {
        const chunkStr = currentChunkSentences.join(' ').trim();
        chunks.push({
          text: chunkStr,
          pageNumber: page.pageNumber,
          chunkIndex: globalChunkIndex++,
        });

        carryoverOverlap = getOverlapTail(chunkStr, OVERLAP_CHARS);
        currentChunkSentences = carryoverOverlap ? [carryoverOverlap, sentence] : [sentence];
        currentChunkCharLength = currentChunkSentences.join(' ').length;
      } else {
        currentChunkSentences.push(sentence);
        currentChunkCharLength += sentenceLen + 1;
      }
    }

    if (currentChunkSentences.length > 0) {
      const chunkStr = currentChunkSentences.join(' ').trim();
      if (chunkStr.length > 30) { // filter tiny noise chunks
        chunks.push({
          text: chunkStr,
          pageNumber: page.pageNumber,
          chunkIndex: globalChunkIndex++,
        });
        carryoverOverlap = getOverlapTail(chunkStr, OVERLAP_CHARS);
      }
    }
  }

  return chunks;
}

/**
 * Splits text by paragraphs and sentence boundaries.
 */
function splitIntoSentences(text) {
  // Normalize newlines
  const normalized = text.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n');
  
  // Split by double newline or sentence terminators (. ! ? \n)
  const rawUnits = normalized.split(/(?<=[.!?\n])\s+/);
  const result = [];

  for (const unit of rawUnits) {
    const trimmed = unit.trim();
    if (trimmed) {
      result.push(trimmed);
    }
  }

  return result;
}

/**
 * Takes the last `maxChars` characters of a text as overlap context.
 */
function getOverlapTail(text, maxChars) {
  if (!text || text.length <= maxChars) return text;
  const rawTail = text.slice(-maxChars);
  // Find first space to avoid cutting word in half
  const spaceIdx = rawTail.indexOf(' ');
  return spaceIdx !== -1 ? rawTail.slice(spaceIdx + 1) : rawTail;
}

/**
 * Hard splits an oversized sentence on word boundaries.
 */
function subSplitLongText(text, maxChars) {
  const words = text.split(/\s+/);
  const parts = [];
  let current = [];
  let currentLen = 0;

  for (const word of words) {
    if (currentLen + word.length + 1 > maxChars && current.length > 0) {
      parts.push(current.join(' '));
      current = [word];
      currentLen = word.length;
    } else {
      current.push(word);
      currentLen += word.length + 1;
    }
  }
  if (current.length > 0) {
    parts.push(current.join(' '));
  }
  return parts;
}

module.exports = {
  chunkText,
  splitIntoSentences,
};
