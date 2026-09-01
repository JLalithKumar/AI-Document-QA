import React from 'react';

/**
 * Lightweight, zero-dependency Markdown Renderer tailored for RAG chat responses.
 * Formats: Headers (##, ###), Bold (**text**), Inline Code (`code`), Bullet Lists (- item), and Paragraphs.
 */
export default function MarkdownRenderer({ content }) {
  if (!content) return null;

  const lines = content.split('\n');
  const elements = [];
  let currentList = [];

  const flushList = (keyPrefix) => {
    if (currentList.length > 0) {
      elements.push(
        <ul key={`${keyPrefix}-list`} className="space-y-1.5 my-2 pl-4 list-disc list-outside text-slate-200">
          {currentList.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item)}
            </li>
          ))}
        </ul>
      );
      currentList = [];
    }
  };

  const renderInline = (text) => {
    // Regex for bold **text**, inline code `code`, and page citations [Page X...]
    const parts = [];
    let remaining = text;
    let index = 0;

    // Pattern to match bold, inline code, or citation badges
    const regex = /(\*\*([^*]+)\*\*|`([^`]+)`|\[(Page\s*\d+[^\]]*)\])/g;
    let match;
    let lastIndex = 0;

    while ((match = regex.exec(text)) !== null) {
      // Text before match
      if (match.index > lastIndex) {
        parts.push(text.substring(lastIndex, match.index));
      }

      if (match[2]) {
        // Bold: **text**
        parts.push(
          <strong key={`bold-${index++}`} className="font-semibold text-white">
            {match[2]}
          </strong>
        );
      } else if (match[3]) {
        // Inline code: `code`
        parts.push(
          <code
            key={`code-${index++}`}
            className="px-1.5 py-0.5 rounded bg-indigo-950/80 border border-indigo-500/30 text-indigo-300 font-mono text-[12px]"
          >
            {match[3]}
          </code>
        );
      } else if (match[4]) {
        // Citation tag: [Page X...]
        parts.push(
          <span
            key={`cite-${index++}`}
            className="inline-flex items-center px-1.5 py-0.2 rounded text-[11px] font-medium bg-cyan-500/10 text-cyan-300 border border-cyan-500/30 ml-1"
          >
            {match[4]}
          </span>
        );
      }

      lastIndex = regex.lastIndex;
    }

    if (lastIndex < text.length) {
      parts.push(text.substring(lastIndex));
    }

    return parts.length > 0 ? parts : text;
  };

  lines.forEach((line, lineIdx) => {
    const trimmed = line.trim();

    if (!trimmed) {
      flushList(`flush-${lineIdx}`);
      return;
    }

    // Header 3: ###
    if (trimmed.startsWith('### ')) {
      flushList(`h3-${lineIdx}`);
      elements.push(
        <h3 key={`h3-${lineIdx}`} className="text-sm font-bold text-indigo-300 mt-3 mb-1">
          {renderInline(trimmed.substring(4))}
        </h3>
      );
      return;
    }

    // Header 2: ##
    if (trimmed.startsWith('## ')) {
      flushList(`h2-${lineIdx}`);
      elements.push(
        <h2 key={`h2-${lineIdx}`} className="text-base font-bold text-white mt-4 mb-1.5 pb-1 border-b border-slate-800/80">
          {renderInline(trimmed.substring(3))}
        </h2>
      );
      return;
    }

    // Header 1: #
    if (trimmed.startsWith('# ')) {
      flushList(`h1-${lineIdx}`);
      elements.push(
        <h1 key={`h1-${lineIdx}`} className="text-lg font-bold text-white mt-4 mb-2">
          {renderInline(trimmed.substring(2))}
        </h1>
      );
      return;
    }

    // Bullet list item: - or *
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      currentList.push(trimmed.substring(2));
      return;
    }

    // Regular paragraph line
    flushList(`p-${lineIdx}`);
    elements.push(
      <p key={`p-${lineIdx}`} className="my-1.5 text-slate-200 leading-relaxed">
        {renderInline(trimmed)}
      </p>
    );
  });

  flushList('final-flush');

  return <div className="space-y-1 text-sm font-sans">{elements}</div>;
}
