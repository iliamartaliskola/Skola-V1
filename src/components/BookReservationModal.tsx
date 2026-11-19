import React, { useState } from 'react';
import { BookOpen, X } from 'lucide-react';
import { pickLocalized, TRANSLATIONS } from '../locales';
import { submitBookReservation } from '../services/firestoreService';
import { Book, Language, MAX_LENGTHS } from '../types';
import { trackSiteEvent } from '../utils/analytics';

interface BookReservationModalProps {
  lang: Language;
  book: Book | null;
  onClose: () => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

export const BookReservationModal: React.FC<BookReservationModalProps> = ({
  lang,
  book,
  onClose,
  onSuccess,
  onError,
}) => {
  const t = TRANSLATIONS[lang];
  const [parentName, setParentName] = useState('');
  const [studentName, setStudentName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [pickupDate, setPickupDate] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!book) return null;

  const bookTitle = pickLocalized(book as unknown as Record<string, unknown>, 'title', lang);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      parentName.trim().length < 2 ||
      studentName.trim().length < 2 ||
      contactPhone.trim().length < 5 ||
      pickupDate.trim().length < 4
    ) {
      onError(t.validationRequired);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      onError(t.validationEmail);
      return;
    }

    setSubmitting(true);
    try {
      await submitBookReservation({
        bookId: book.id,
        bookTitle,
        parentName,
        studentName,
        contactPhone,
        contactEmail,
        pickupDate,
        notes,
        bookExistsInDb: !book.isSeedOnly,
      });
      trackSiteEvent('book_reservation_submit', {
        item_id: book.id,
        item_name: bookTitle.slice(0, 80),
      });
      onSuccess(t.reserveSuccessMsg);
      onClose();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Reservation failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reserve-modal-title"
    >
      <div className="bg-[#FBF9F5] sm:border sm:border-[#E5DDD0] rounded-none sm:rounded-2xl max-w-lg w-full h-[100dvh] sm:h-auto sm:max-h-[90dvh] flex flex-col overflow-hidden shadow-xl">
        <div className="p-4 sm:p-6 border-b border-[#E5DDD0] flex items-start justify-between gap-4 bg-white shrink-0">
          <div>
            <p className="text-xs font-semibold text-[#8B1E24] mb-1 inline-flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" />
              <span>{t.tabBooks}</span>
            </p>
            <h3 id="reserve-modal-title" className="font-display text-xl font-semibold text-[#1C1917]">
              {t.reserveModalTitle}
            </h3>
            <p className="text-xs text-[#57534E] mt-1">{t.reserveModalSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeBtn}
            className="w-10 h-10 rounded-lg flex items-center justify-center text-[#57534E] hover:bg-[#F3EDE2] hover:text-[#1C1917] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 flex-1 overflow-y-auto">
          <div className="bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg px-4 py-3">
            <div className="text-xs text-[#57534E]">{book.author}</div>
            <div className="font-display font-semibold text-base text-[#1C1917]">{bookTitle}</div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1C1917] mb-1.5">
                {t.parentNameLabel} *
              </label>
              <input
                type="text"
                required
                maxLength={MAX_LENGTHS.name}
                value={parentName}
                onChange={(e) => setParentName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1C1917] mb-1.5">
                {t.studentNameLabel} *
              </label>
              <input
                type="text"
                required
                maxLength={MAX_LENGTHS.name}
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1C1917] mb-1.5">
                {t.phoneLabel} *
              </label>
              <input
                type="tel"
                required
                maxLength={MAX_LENGTHS.phone}
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+34 600 000 000"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1C1917] mb-1.5">
                {t.emailLabel} *
              </label>
              <input
                type="email"
                required
                maxLength={MAX_LENGTHS.email}
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1C1917] mb-1.5">
              {t.pickupDateLabel} *
            </label>
            <input
              type="date"
              required
              maxLength={MAX_LENGTHS.pickupDate}
              value={pickupDate}
              onChange={(e) => setPickupDate(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1C1917] mb-1.5">
              {t.notesLabel}
            </label>
            <textarea
              rows={2}
              maxLength={MAX_LENGTHS.notes}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
            />
          </div>

          <div className="pt-3 flex items-center justify-end gap-3 border-t border-[#E5DDD0]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-[#57534E] hover:text-[#1C1917] bg-[#F3EDE2] rounded-lg cursor-pointer"
            >
              {t.cancelBtn}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {submitting ? t.loadingText : t.submitReserveBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
