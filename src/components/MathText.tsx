import React, { useMemo } from 'react';
import katex from 'katex';

interface MathTextProps {
  text: string;
  className?: string;
}

interface Segment {
  type: 'text' | 'inline' | 'display';
  content: string;
}

function tokenizeLatex(input: string): Segment[] {
  if (!input) return [];

  // Protect escaped literal dollar signs `\$` temporarily
  const ESCAPED_DOLLAR = '\uE000';
  const normalized = input
    .replace(/\\\$/g, ESCAPED_DOLLAR)
    .replace(/\\\[([\s\S]*?)\\\]/g, '$$$$$1$$$$')
    .replace(/\\\(([\s\S]*?)\\\)/g, '$$$1$$');

  const segments: Segment[] = [];
  // Match $$...$$ first, then $...$ (non-greedy, allowing newlines inside $$...$$)
  const regex = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        type: 'text',
        content: normalized.slice(lastIndex, match.index).replaceAll(ESCAPED_DOLLAR, '$'),
      });
    }
    if (match[1] !== undefined) {
      segments.push({
        type: 'display',
        content: match[1].trim().replaceAll(ESCAPED_DOLLAR, '$'),
      });
    } else if (match[2] !== undefined) {
      segments.push({
        type: 'inline',
        content: match[2].trim().replaceAll(ESCAPED_DOLLAR, '$'),
      });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < normalized.length) {
    segments.push({
      type: 'text',
      content: normalized.slice(lastIndex).replaceAll(ESCAPED_DOLLAR, '$'),
    });
  }

  return segments;
}

export const MathText: React.FC<MathTextProps> = ({ text, className = '' }) => {
  const renderedParts = useMemo(() => {
    const segments = tokenizeLatex(text);
    return segments.map((seg, idx) => {
      if (seg.type === 'text') {
        return { key: idx, type: 'text' as const, html: '', raw: seg.content };
      }
      try {
        const html = katex.renderToString(seg.content, {
          displayMode: seg.type === 'display',
          throwOnError: false,
          strict: false,
          output: 'htmlAndMathml',
        });
        return { key: idx, type: seg.type, html, raw: seg.content };
      } catch {
        return { key: idx, type: 'text' as const, html: '', raw: seg.content };
      }
    });
  }, [text]);

  return (
    <span className={className}>
      {renderedParts.map((part) => {
        if (part.type === 'text') {
          return <React.Fragment key={part.key}>{part.raw}</React.Fragment>;
        }
        if (part.type === 'display') {
          return (
            <span
              key={part.key}
              className="block my-3 overflow-x-auto"
              dangerouslySetInnerHTML={{ __html: part.html }}
            />
          );
        }
        return (
          <span
            key={part.key}
            className="inline-block align-baseline"
            dangerouslySetInnerHTML={{ __html: part.html }}
          />
        );
      })}
    </span>
  );
};
