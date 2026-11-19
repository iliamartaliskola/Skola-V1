import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { TRANSLATIONS } from '../locales';
import { Language } from '../types';

interface PWAInstallButtonProps {
  lang: Language;
  variant?: 'default' | 'compact' | 'block';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  lang,
  variant = 'default',
}) => {
  const t = TRANSLATIONS[lang];
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const buttonClasses =
    variant === 'block'
      ? 'w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-medium text-[#1C1917] bg-[#F3EDE2] hover:bg-[#EAE1D2] border border-[#E5DDD0] rounded-lg transition-colors cursor-pointer'
      : variant === 'compact'
        ? 'inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-semibold text-[#8B1E24] bg-white hover:bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0'
        : 'inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-medium text-[#1C1917] bg-white hover:bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0';

  if (isInstallable) {
    return (
      <button type="button" onClick={install} className={buttonClasses}>
        <Download className="w-4 h-4 text-[#8B1E24]" />
        <span>{t.installAppBtn}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={buttonClasses}
        >
          <Smartphone className="w-4 h-4 text-[#8B1E24]" />
          <span>{t.installAppBtn}</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full h-[100dvh] sm:h-auto sm:max-w-sm rounded-none sm:rounded-2xl bg-[#FBF9F5] sm:border sm:border-[#E5DDD0] p-6 shadow-xl flex flex-col justify-between"
              onClick={(e) => e.stopPropagation()}
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-[#8B1E24]/10 flex items-center justify-center text-[#8B1E24] shrink-0">
                      <Share className="w-4 h-4" />
                    </div>
                    <h3 className="font-display text-lg font-semibold text-[#1C1917]">
                      {t.installIosGuideTitle}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowIOSGuide(false)}
                    aria-label={t.closeBtn}
                    className="w-10 h-10 rounded-lg flex items-center justify-center text-[#57534E] hover:bg-[#F3EDE2] cursor-pointer shrink-0"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="space-y-2.5 text-sm text-[#57534E] leading-relaxed bg-white border border-[#E5DDD0] rounded-xl p-4">
                  <p>{t.installIosStep1}</p>
                  <p>{t.installIosStep2}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full min-h-[44px] rounded-lg bg-[#8B1E24] hover:bg-[#70161B] py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer"
              >
                {t.closeBtn}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
