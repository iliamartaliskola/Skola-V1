import React, { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  Bold,
  Code2,
  GripHorizontal,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Maximize2,
  Minimize2,
  Pilcrow,
  Quote,
  RemoveFormatting,
  Strikethrough,
  Underline,
  Unlink,
} from 'lucide-react';
import { TRANSLATIONS } from '../locales';
import { Language } from '../types';
import { uploadImageToImgbb } from '../utils/imgbb';
import {
  buildEmbedHtml,
  normalizeLinkUrl,
  parseEmbedInput,
  sanitizeRichHtml,
} from '../utils/richText';

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  editorKey: string;
  uiLang: Language;
  placeholder?: string;
  maxLength?: number;
  minHeightClass?: string;
  defaultHeight?: number;
  label?: string;
}

function hasVisibleRichContent(html: string): boolean {
  if (!html) return false;
  if (html.replace(/<[^>]*>/g, '').trim().length > 0) return true;
  return /<(img|iframe|br|ul|ol|blockquote|h2|h3)/i.test(html);
}

function inferHeightFromClass(minHeightClass: string): number {
  const match = minHeightClass.match(/(\d+)px/);
  if (match) {
    const parsed = parseInt(match[1], 10);
    if (Number.isFinite(parsed) && parsed >= 90) {
      return parsed;
    }
  }
  return 160;
}

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  value,
  onChange,
  editorKey,
  uiLang,
  placeholder = '',
  maxLength,
  minHeightClass = 'min-h-[160px]',
  defaultHeight,
  label,
}) => {
  const t = TRANSLATIONS[uiLang];
  const initialHeight = defaultHeight ?? inferHeightFromClass(minHeightClass);
  const editorRef = useRef<HTMLDivElement>(null);
  const imageFileInputRef = useRef<HTMLInputElement>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const isFocusedRef = useRef(false);

  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [showEmbedInput, setShowEmbedInput] = useState(false);
  const [embedCode, setEmbedCode] = useState('');
  const [embedError, setEmbedError] = useState('');
  const [uploadingInlineImage, setUploadingInlineImage] = useState(false);
  const [inlineImageError, setInlineImageError] = useState('');
  const [isEmpty, setIsEmpty] = useState(() => !hasVisibleRichContent(value || ''));

  const [editorHeight, setEditorHeight] = useState<number>(initialHeight);
  const [isDraggingHeight, setIsDraggingHeight] = useState(false);

  // Sync DOM only when editorKey changes (switching language or item) or when value resets externally while unfocused
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const sanitized = sanitizeRichHtml(value || '');
    if (el.innerHTML !== sanitized && !isFocusedRef.current) {
      el.innerHTML = sanitized;
    }
    setIsEmpty(!hasVisibleRichContent(sanitized));
  }, [editorKey, value]);

  // Also force reset when editorKey explicitly switches
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const sanitized = sanitizeRichHtml(value || '');
    el.innerHTML = sanitized;
    setIsEmpty(!hasVisibleRichContent(sanitized));
    setShowLinkInput(false);
    setLinkUrl('');
    setShowEmbedInput(false);
    setEmbedCode('');
    setEmbedError('');
    setInlineImageError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editorKey]);

  const emitChange = () => {
    const el = editorRef.current;
    if (!el) return;
    let html = el.innerHTML;
    const plain = (el.textContent || '').trim();
    if (!plain && !/<(img|iframe|br|ul|ol|blockquote|h2|h3)/i.test(html)) {
      html = '';
    }
    const sanitized = sanitizeRichHtml(html);
    setIsEmpty(!plain && !hasVisibleRichContent(sanitized));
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
    setShowEmbedInput(false);
    setEmbedError('');
    setShowLinkInput((prev) => !prev);
  };

  const handleOpenEmbedPopover = () => {
    saveSelection();
    setShowLinkInput(false);
    setEmbedError('');
    setShowEmbedInput((prev) => !prev);
  };

  const handleStartDragResize = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startY = e.clientY;
    const currentBoxHeight = editorRef.current?.offsetHeight || editorHeight;
    setIsDraggingHeight(true);

    const onPointerMove = (moveEvent: PointerEvent) => {
      const delta = moveEvent.clientY - startY;
      const maxH = Math.max(480, Math.min(window.innerHeight * 0.8, 900));
      const nextHeight = Math.max(96, Math.min(maxH, currentBoxHeight + delta));
      setEditorHeight(Math.round(nextHeight));
    };

    const onPointerUp = () => {
      setIsDraggingHeight(false);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
  };

  const isExpanded = editorHeight >= 460;
  const handleToggleExpand = () => {
    setEditorHeight(isExpanded ? initialHeight : Math.max(480, initialHeight + 220));
  };

  const insertEmbedFromRaw = (rawInput: string): boolean => {
    const parsed = parseEmbedInput(rawInput);
    if (!parsed) {
      setEmbedError(t.richTextEmbedInvalid);
      return false;
    }

    const el = editorRef.current;
    if (!el) return false;
    el.focus();
    restoreSelection();

    const embedMarkup = `${buildEmbedHtml(parsed)}<p><br></p>`;
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && el.contains(sel.getRangeAt(0).commonAncestorContainer)) {
      document.execCommand('insertHTML', false, embedMarkup);
    } else {
      el.insertAdjacentHTML('beforeend', embedMarkup);
    }

    emitChange();
    setEmbedCode('');
    setEmbedError('');
    setShowEmbedInput(false);
    savedRangeRef.current = null;
    return true;
  };

  const handleInlineImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setInlineImageError('');
    setUploadingInlineImage(true);
    try {
      const uploadedUrl = await uploadImageToImgbb(file);
      const el = editorRef.current;
      if (el) {
        el.focus();
        restoreSelection();
        const safeUrl = uploadedUrl.replace(/"/g, '&quot;');
        const imgMarkup = `<p><img src="${safeUrl}" alt="" loading="lazy" /></p><p><br></p>`;
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0 && el.contains(sel.getRangeAt(0).commonAncestorContainer)) {
          document.execCommand('insertHTML', false, imgMarkup);
        } else {
          el.insertAdjacentHTML('beforeend', imgMarkup);
        }
        emitChange();
        savedRangeRef.current = null;
      }
    } catch (err) {
      setInlineImageError(err instanceof Error ? err.message : t.uploadErrorMsg);
    } finally {
      setUploadingInlineImage(false);
    }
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
            title={t.richTextEmbedBtn}
            aria-label={t.richTextEmbedBtn}
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleOpenEmbedPopover}
            className={`h-9 sm:h-8 px-2 rounded-md inline-flex items-center gap-1 text-xs font-medium transition-colors cursor-pointer ${
              showEmbedInput
                ? 'bg-[#8B1E24] text-white'
                : 'text-[#1C1917] hover:bg-white hover:text-[#8B1E24]'
            }`}
          >
            <Code2 className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Iframe</span>
          </button>

          <button
            type="button"
            title={t.richTextInsertImageBtn}
            aria-label={t.richTextInsertImageBtn}
            disabled={uploadingInlineImage}
            onMouseDown={(e) => {
              e.preventDefault();
              saveSelection();
            }}
            onClick={() => imageFileInputRef.current?.click()}
            className="w-9 h-9 sm:w-8 sm:h-8 rounded-md flex items-center justify-center text-[#1C1917] hover:bg-white hover:text-[#8B1E24] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {uploadingInlineImage ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ImagePlus className="w-4 h-4" />
            )}
          </button>
          <input
            ref={imageFileInputRef}
            type="file"
            accept="image/*"
            onChange={handleInlineImageFile}
            className="sr-only"
          />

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

          <button
            type="button"
            title={isExpanded ? t.richTextCollapseLabel : t.richTextExpandLabel}
            aria-label={isExpanded ? t.richTextCollapseLabel : t.richTextExpandLabel}
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleToggleExpand}
            className={`ml-auto w-9 h-9 sm:w-8 sm:h-8 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
              isExpanded
                ? 'bg-[#8B1E24] text-white'
                : 'text-[#57534E] hover:bg-white hover:text-[#8B1E24]'
            }`}
          >
            {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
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

        {/* Inline Iframe / Facebook Embed Popover */}
        {showEmbedInput && (
          <div className="bg-white border-b border-[#E5DDD0] px-3 py-2.5 space-y-2">
            <textarea
              rows={2}
              value={embedCode}
              onChange={(e) => {
                setEmbedCode(e.target.value);
                if (embedError) setEmbedError('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setShowEmbedInput(false);
                  setEmbedError('');
                }
              }}
              placeholder={t.richTextEmbedPlaceholder}
              className="w-full px-3 py-2 text-xs font-mono bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24] resize-y"
            />
            {embedError && <p className="text-xs text-[#8B1E24]">{embedError}</p>}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-[#78716C]">{t.richTextEmbedHint}</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => insertEmbedFromRaw(embedCode)}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] rounded-lg cursor-pointer"
                >
                  {t.richTextApplyLink}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowEmbedInput(false);
                    setEmbedError('');
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-[#57534E] bg-[#F3EDE2] hover:bg-[#EAE1D2] rounded-lg cursor-pointer"
                >
                  {t.cancelBtn}
                </button>
              </div>
            </div>
          </div>
        )}

        {inlineImageError && (
          <div className="bg-red-50 border-b border-red-200 px-3 py-2 text-xs text-[#8B1E24]">
            {inlineImageError}
          </div>
        )}

        {/* Editable Resizable Area */}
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
            style={{ height: `${editorHeight}px` }}
            onFocus={() => {
              isFocusedRef.current = true;
            }}
            onBlur={() => {
              isFocusedRef.current = false;
              emitChange();
            }}
            onInput={emitChange}
            onPaste={(e) => {
              const pastedText = e.clipboardData?.getData('text/plain') || '';
              if (/<iframe\b[^>]*>/i.test(pastedText)) {
                e.preventDefault();
                saveSelection();
                const ok = insertEmbedFromRaw(pastedText);
                if (!ok) {
                  setEmbedCode(pastedText);
                  setShowEmbedInput(true);
                }
              }
            }}
            onClick={(e) => {
              const target = e.target as HTMLElement;
              if (target.tagName === 'A' && !(e.ctrlKey || e.metaKey)) {
                e.preventDefault();
              }
            }}
            className="rich-content w-full px-3.5 py-3 text-sm text-[#1C1917] leading-relaxed outline-none overflow-y-auto"
          />
        </div>

        {/* Bottom Drag-to-Resize Handle (Desktop Mouse + Mobile Touch) */}
        <div
          role="separator"
          aria-orientation="horizontal"
          title={t.richTextResizeHint}
          onPointerDown={handleStartDragResize}
          className={`h-5 border-t border-[#E5DDD0] flex items-center justify-center gap-2 cursor-ns-resize touch-none select-none transition-colors ${
            isDraggingHeight ? 'bg-[#EAE1D2]' : 'bg-[#F3EDE2]/70 hover:bg-[#F3EDE2]'
          }`}
        >
          <GripHorizontal className="w-4 h-4 text-[#78716C]" />
          <span className="text-[10px] text-[#78716C] hidden sm:inline">{t.richTextResizeHint}</span>
        </div>
      </div>
    </div>
  );
};
