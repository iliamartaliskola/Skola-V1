import React, { useMemo } from 'react';
import { hasHtmlMarkup, sanitizeRichHtml } from '../utils/richText';

interface RichTextContentProps {
  content: string;
  className?: string;
}

export const RichTextContent: React.FC<RichTextContentProps> = ({ content, className = '' }) => {
  const isHtml = hasHtmlMarkup(content);
  const safeHtml = useMemo(() => (isHtml ? sanitizeRichHtml(content) : ''), [content, isHtml]);

  if (!content) return null;

  if (!isHtml) {
    return <div className={`whitespace-pre-line ${className}`}>{content}</div>;
  }

  return (
    <div
      className={`rich-content ${className}`}
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  );
};
