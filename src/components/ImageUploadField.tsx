import React, { useEffect, useId, useState } from 'react';
import { Image as ImageIcon, Loader2, Upload } from 'lucide-react';
import { TRANSLATIONS } from '../locales';
import { Language, MAX_LENGTHS } from '../types';
import { checkImgbbStatus, isImgbbConfigured, uploadImageToImgbb } from '../utils/imgbb';

interface ImageUploadFieldProps {
  lang: Language;
  value: string;
  onChange: (url: string) => void;
  label?: string;
  required?: boolean;
  onUploadSuccess?: (msg: string) => void;
  onUploadError?: (msg: string) => void;
}

export const ImageUploadField: React.FC<ImageUploadFieldProps> = ({
  lang,
  value,
  onChange,
  label,
  required = false,
  onUploadSuccess,
  onUploadError,
}) => {
  const t = TRANSLATIONS[lang];
  const inputId = useId();
  const [uploading, setUploading] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [imgbbReady, setImgbbReady] = useState<boolean | null>(() =>
    isImgbbConfigured() ? true : null,
  );

  useEffect(() => {
    let active = true;
    checkImgbbStatus().then((ready) => {
      if (active) setImgbbReady(ready);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploading(true);
    setPreviewFailed(false);
    try {
      const uploadedUrl = await uploadImageToImgbb(file);
      onChange(uploadedUrl);
      setImgbbReady(true);
      onUploadSuccess?.(t.uploadSuccessMsg);
    } catch (err) {
      const msg = err instanceof Error ? err.message : t.uploadErrorMsg;
      onUploadError?.(msg);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-1.5">
      {label && <label className="block text-xs font-medium text-[#57534E]">{label}</label>}

      <div className="bg-[#FBF9F5] border border-[#E5DDD0] rounded-xl p-3 space-y-2.5">
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-3">
          <div className="w-16 h-12 rounded-lg bg-[#F3EDE2] border border-[#E5DDD0] overflow-hidden shrink-0 flex items-center justify-center">
            {value && !previewFailed ? (
              <img
                src={value}
                alt="Preview"
                referrerPolicy="no-referrer"
                onError={() => setPreviewFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <ImageIcon className="w-5 h-5 text-[#8B1E24]" />
            )}
          </div>

          <div className="flex-1 min-w-0 flex flex-wrap items-center gap-2">
            <label
              htmlFor={inputId}
              className={`inline-flex items-center justify-center gap-2 min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                uploading
                  ? 'bg-[#EAE1D2] text-[#57534E] cursor-wait'
                  : 'bg-[#8B1E24] hover:bg-[#70161B] text-white'
              }`}
            >
              {uploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{t.uploadingPhotoText}</span>
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  <span>{t.uploadPhotoBtn}</span>
                </>
              )}
            </label>
            <input
              id={inputId}
              type="file"
              accept="image/*"
              disabled={uploading}
              onChange={handleFileChange}
              className="sr-only"
            />
            {imgbbReady === false && (
              <span className="text-[11px] text-[#8B1E24] leading-snug">
                {t.imgbbMissingKeyHint}
              </span>
            )}
          </div>
        </div>

        <input
          type="text"
          required={required}
          maxLength={MAX_LENGTHS.url}
          placeholder={t.imageUrlPlaceholder}
          value={value}
          onChange={(e) => {
            setPreviewFailed(false);
            onChange(e.target.value);
          }}
          className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
        />
      </div>
    </div>
  );
};
