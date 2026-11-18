import React, { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  Bold,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Pilcrow,
  Quote,
  RemoveFormatting,
  Strikethrough,
  Underline,
  Unlink,
} from 'lucide-react';
import { TRANSLATIONS } from '../locales';
import { Language } from '../types';
import { normalizeLinkUrl, sanitizeRichHtml } from '../utils/richText';

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  editorKey: string;
  uiLang: Language;
  placeholder?: string;
  maxLength?: number;
  minHeightClass?: string;
  label?: string;
}

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  value,
  onChange,
  editorKey,
  uiLang,
  placeholder = '',
  maxLength,
  minHeightClass = 'min-h-[140px]',
  label,
}) => {
  const t = TRANSLATIONS[uiLang];
  const editorRef = useRef<HTMLDivElement>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const isFocusedRef = useRef(false);

  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [isEmpty, setIsEmpty] = useState(() => !value || value.replace(/<[^>]*>/g, '').trim().length === 0);

  // Sync DOM only when editorKey changes (switching language or item) or when value resets externally while unfocused
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const sanitized = sanitizeRichHtml(value || '');
    if (el.innerHTML !== sanitized && !isFocusedRef.current) {
      el.innerHTML = sanitized;
    }
    setIsEmpty(!sanitized || sanitized.replace(/<[^>]*>/g, '').trim().length === 0);
  }, [editorKey, value]);

  // Also force reset when editorKey explicitly switches
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const sanitized = sanitizeRichHtml(value || '');
    el.innerHTML = sanitized;
    setIsEmpty(!sanitized || sanitized.replace(/<[^>]*>/g, '').trim().length === 0);
    setShowLinkInput(false);
    setLinkUrl('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editorKey]);

  const emitChange = () => {
    const el = editorRef.current;
    if (!el) return;
    let html = el.innerHTML;
    const plain = (el.textContent || '').trim();
    if (!plain && !/<(img|br|ul|ol|blockquote|h2|h3)/i.test(html)) {
      html = '';
    }
    const sanitized = sanitizeRichHtml(html);
    setIsEmpty(!plain && !sanitized);
    onChange(maxLength ? sanitized.slice(0, maxLength) : sanitized);
  };

  const execCmd = (command: string, val?: string) => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    document.execCommand(command, false, val);
    emitChange();
  };

  const saveSelection = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      if (editorRef.current && editorRef.current.contains(range.commonAncestorContainer)) {
        savedRangeRef.current = range.cloneRange();
      }
    }
  };

  const restoreSelection = () => {
    const sel = window.getSelection();
    if (sel && savedRangeRef.current) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
  };

  const handleOpenLinkPopover = () => {
    saveSelection();
    setShowLinkInput((prev) => !prev);
  };

  const handleApplyLink = () => {
    const normalized = normalizeLinkUrl(linkUrl);
    if (!normalized) {
      setShowLinkInput(false);
      return;
    }
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    restoreSelection();

    const sel = window.getSelection();
    if (sel && sel.isCollapsed) {
      // Insert clickable link using URL as text if nothing was highlighted
      const a = document.createElement('a');
      a.href = normalized;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = linkUrl.trim();
      const range = sel.rangeCount > 0 ? sel.getRangeAt(0) : null;
      if (range) {
        range.insertNode(a);
        range.setStartAfter(a);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
      } else {
        el.appendChild(a);
      }
    } else {
      document.execCommand('createLink', false, normalized);
    }

    emitChange();
    setLinkUrl('');
    setShowLinkInput(false);
    savedRangeRef.current = null;
  };

  const toolbarButtons = [
    {
      title: 'ტექსტი / Paragraph',
      icon: Pilcrow,
      onClick: () => execCmd('formatBlock', 'P'),
    },
    {
      title: 'სათაური H2',
      icon: Heading2,
      onClick: () => execCmd('formatBlock', 'H2'),
    },
    {
      title: 'ქვესათაური H3',
      icon: Heading3,
      onClick: () => execCmd('formatBlock', 'H3'),
    },
    {
      title: 'გამუქება / Bold',
      icon: Bold,
      onClick: () => execCmd('bold'),
    },
    {
      title: 'დახრა / Italic',
      icon: Italic,
      onClick: () => execCmd('italic'),
    },
    {
      title: 'ხაზგასმა / Underline',
      icon: Underline,
      onClick: () => execCmd('underline'),
    },
    {
      title: 'გადახაზვა / Strikethrough',
      icon: Strikethrough,
      onClick: () => execCmd('strikeThrough'),
    },
    {
      title: 'სია / Bullet List',
      icon: List,
      onClick: () => execCmd('insertUnorderedList'),
    },
    {
      title: 'დანომრილი სია / Numbered List',
      icon: ListOrdered,
      onClick: () => execCmd('insertOrderedList'),
    },
    {
      title: 'ციტატა / Blockquote',
      icon: Quote,
      onClick: () => execCmd('formatBlock', 'BLOCKQUOTE'),
    },
    {
      title: 'მარცხნივ სწორება / Align Left',
      icon: AlignLeft,
      onClick: () => execCmd('justifyLeft'),
    },
    {
      title: 'ცენტრში სწორება / Align Center',
      icon: AlignCenter,
      onClick: () => execCmd('justifyCenter'),
    },
  ];

  const currentLength = value.length;
  const nearLimit = maxLength ? currentLength > maxLength * 0.88 : false;

  return (
    <div className="space-y-1.5">
      {label && (
        <div className="flex items-center justify-between gap-2">
          <label className="block text-xs font-medium text-[#57534E]">{label}</label>
          {maxLength && (
            <span
              className={`text-[11px] tabular-nums ${
                nearLimit ? 'text-[#8B1E24] font-semibold' : 'text-[#78716C]'
              }`}
            >
              {currentLength}/{maxLength}
            </span>
          )}
        </div>
      )}

      <div className="border border-[#E5DDD0] rounded-xl bg-[#FBF9F5] overflow-hidden focus-within:border-[#8B1E24] transition-colors">
        {/* Formatting Toolbar */}
        <div className="bg-[#F3EDE2] border-b border-[#E5DDD0] px-2 py-1.5 flex flex-wrap items-center gap-1">
          {toolbarButtons.map((btn, idx) => {
            const Icon = btn.icon;
            return (
              <button
                key={idx}
                type="button"
                title={btn.title}
                aria-label={btn.title}
                onMouseDown={(e) => e.preventDefault()}
                onClick={btn.onClick}
                className="w-9 h-9 sm:w-8 sm:h-8 rounded-md flex items-center justify-center text-[#1C1917] hover:bg-white hover:text-[#8B1E24] transition-colors cursor-pointer"
              >
                <Icon className="w-4 h-4" />
              </button>
            );
          })}

          <span aria-hidden="true" className="w-px h-5 bg-[#D6CEBE] mx-0.5" />

          <button
            type="button"
            title="ბმულის ჩასმა / Link"
            aria-label="Insert link"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleOpenLinkPopover}
            className={`w-9 h-9 sm:w-8 sm:h-8 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
              showLinkInput
                ? 'bg-[#8B1E24] text-white'
                : 'text-[#1C1917] hover:bg-white hover:text-[#8B1E24]'
            }`}
          >
            <Link2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            title={t.richTextRemoveLink}
            aria-label={t.richTextRemoveLink}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCmd('unlink')}
            className="w-9 h-9 sm:w-8 sm:h-8 rounded-md flex items-center justify-center text-[#1C1917] hover:bg-white hover:text-[#8B1E24] transition-colors cursor-pointer"
          >
            <Unlink className="w-4 h-4" />
          </button>

          <button
            type="button"
            title={t.richTextClearFormat}
            aria-label={t.richTextClearFormat}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCmd('removeFormat')}
            className="w-9 h-9 sm:w-8 sm:h-8 rounded-md flex items-center justify-center text-[#57534E] hover:bg-white hover:text-[#8B1E24] transition-colors cursor-pointer"
          >
            <RemoveFormatting className="w-4 h-4" />
          </button>
        </div>

        {/* Inline Link Insertion Popover */}
        {showLinkInput && (
          <div className="bg-white border-b border-[#E5DDD0] px-3 py-2 flex flex-wrap sm:flex-nowrap items-center gap-2">
            <input
              type="url"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleApplyLink();
                } else if (e.key === 'Escape') {
                  setShowLinkInput(false);
                }
              }}
              placeholder={t.richTextLinkPlaceholder}
              className="flex-1 min-w-[180px] px-3 py-2 text-xs sm:text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
            />
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleApplyLink}
                className="px-3 py-2 text-xs font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] rounded-lg cursor-pointer"
              >
                {t.richTextApplyLink}
              </button>
              <button
                type="button"
                onClick={() => setShowLinkInput(false)}
                className="px-3 py-2 text-xs font-medium text-[#57534E] bg-[#F3EDE2] hover:bg-[#EAE1D2] rounded-lg cursor-pointer"
              >
                {t.cancelBtn}
              </button>
            </div>
          </div>
        )}

        {/* Editable Area */}
        <div className="relative bg-white">
          {isEmpty && placeholder && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-3 left-3.5 right-3.5 text-sm text-[#78716C] select-none"
            >
              {placeholder}
            </div>
          )}
          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            onFocus={() => {
              isFocusedRef.current = true;
            }}
            onBlur={() => {
              isFocusedRef.current = false;
              emitChange();
            }}
            onInput={emitChange}
            onClick={(e) => {
              const target = e.target as HTMLElement;
              if (target.tagName === 'A' && !(e.ctrlKey || e.metaKey)) {
                e.preventDefault();
              }
            }}
            className={`rich-content w-full px-3.5 py-3 text-sm text-[#1C1917] leading-relaxed outline-none ${minHeightClass}`}
          />
        </div>
      </div>
    </div>
  );
};
