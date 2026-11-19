import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  Youtube,
} from 'lucide-react';
import { pickLocalized, TRANSLATIONS } from '../locales';
import { submitContactMessage, submitStudentRegistration } from '../services/firestoreService';
import { Language, MAX_LENGTHS, Partner, SchoolSettings } from '../types';
import { trackSiteEvent } from '../utils/analytics';
import { isSafeHref, normalizeLinkUrl } from '../utils/richText';
import { RichTextContent } from './RichTextContent';

interface PartnersAndFormsSectionProps {
  lang: Language;
  partners: Partner[];
  settings: SchoolSettings;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

export const PartnersAndFormsSection: React.FC<PartnersAndFormsSectionProps> = ({
  lang,
  partners,
  settings,
  onSuccess,
  onError,
}) => {
  const t = TRANSLATIONS[lang];
  const [activeForm, setActiveForm] = useState<'register' | 'contact'>(
    settings.registrationOpen ? 'register' : 'contact',
  );

  useEffect(() => {
    if (!settings.registrationOpen) {
      setActiveForm('contact');
    }
  }, [settings.registrationOpen]);

  const partnersTrackRef = useRef<HTMLDivElement>(null);
  const userScrolledPartnersRef = useRef(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updatePartnerScrollState = useCallback(() => {
    const el = partnersTrackRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const el = partnersTrackRef.current;
    if (!el) return;
    const resetInstantToStart = () => {
      if (userScrolledPartnersRef.current || el.scrollLeft === 0) return;
      const prevBehavior = el.style.scrollBehavior;
      el.style.scrollBehavior = 'auto';
      el.scrollLeft = 0;
      el.style.scrollBehavior = prevBehavior;
    };
    resetInstantToStart();
    const rafId = window.requestAnimationFrame(() => {
      resetInstantToStart();
      updatePartnerScrollState();
    });
    const timerId = window.setTimeout(() => {
      resetInstantToStart();
      updatePartnerScrollState();
    }, 120);
    el.addEventListener('scroll', updatePartnerScrollState, { passive: true });
    window.addEventListener('resize', updatePartnerScrollState);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(updatePartnerScrollState);
      ro.observe(el);
    }
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      el.removeEventListener('scroll', updatePartnerScrollState);
      window.removeEventListener('resize', updatePartnerScrollState);
      if (ro) ro.disconnect();
    };
  }, [partners, updatePartnerScrollState]);

  const scrollPartnersBy = (direction: 'left' | 'right') => {
    const el = partnersTrackRef.current;
    if (!el) return;
    userScrolledPartnersRef.current = true;
    const step = Math.max(280, Math.round(el.clientWidth * 0.72));
    el.scrollBy({
      left: direction === 'left' ? -step : step,
      behavior: 'smooth',
    });
  };

  const addressDisplay = settings.address || t.addressValue;
  const phoneDisplay = settings.phone || t.phoneValue;
  const emailDisplay = settings.email || t.emailValue;
  const scheduleDisplay =
    pickLocalized(settings as unknown as Record<string, unknown>, 'schedule', lang) || t.hoursValue;
  const facebookUrl = settings.facebookUrl || 'https://www.facebook.com/ilia.martali.skola';
  const youtubeUrl = settings.youtubeUrl || 'https://www.youtube.com/@iliamartaliskola';
  const closedNotice =
    pickLocalized(settings as unknown as Record<string, unknown>, 'registrationNotice', lang) ||
    t.registrationClosedDefaultMsg;

  // Student Registration Form State
  const [studentName, setStudentName] = useState('');
  const [age, setAge] = useState('8');
  const [georgianLevel, setGeorgianLevel] = useState<'beginner' | 'intermediate' | 'fluent'>('beginner');
  const [parentName, setParentName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [regNotes, setRegNotes] = useState('');
  const [consent, setConsent] = useState(false);
  const [regLoading, setRegLoading] = useState(false);
  const [regDone, setRegDone] = useState(false);

  // Contact Form State
  const [senderName, setSenderName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [contactLoading, setContactLoading] = useState(false);
  const [contactDone, setContactDone] = useState(false);

  const handleRegistrationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAge = parseInt(age, 10);
    if (
      studentName.trim().length < 2 ||
      parentName.trim().length < 2 ||
      phone.trim().length < 5
    ) {
      onError(t.validationRequired);
      return;
    }
    if (Number.isNaN(parsedAge) || parsedAge < 3 || parsedAge > 18) {
      onError(t.validationAge);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      onError(t.validationEmail);
      return;
    }
    if (!consent) {
      onError(t.validationConsent);
      return;
    }

    setRegLoading(true);
    try {
      await submitStudentRegistration({
        studentName,
        age: parsedAge,
        georgianLevel,
        parentName,
        phone,
        email,
        notes: regNotes,
        consent,
      });
      trackSiteEvent('student_registration_submit', {
        georgian_level: georgianLevel,
        student_age: parsedAge,
      });
      setRegDone(true);
      setStudentName('');
      setParentName('');
      setPhone('');
      setEmail('');
      setRegNotes('');
      setConsent(false);
      onSuccess(t.registerSuccessMsg);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Registration error');
    } finally {
      setRegLoading(false);
    }
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      senderName.trim().length < 2 ||
      subject.trim().length < 2 ||
      message.trim().length < 5
    ) {
      onError(t.validationRequired);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      onError(t.validationEmail);
      return;
    }

    setContactLoading(true);
    try {
      await submitContactMessage({
        senderName,
        email: contactEmail,
        phone: contactPhone,
        subject,
        message,
      });
      trackSiteEvent('contact_form_submit', {
        subject_length: subject.trim().length,
      });
      setContactDone(true);
      setSenderName('');
      setContactEmail('');
      setContactPhone('');
      setSubject('');
      setMessage('');
      onSuccess(t.contactSuccessMsg);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Contact message error');
    } finally {
      setContactLoading(false);
    }
  };

  return (
    <>
      {/* Partners Section */}
      <section id="partners" className="py-14 sm:py-16 border-b border-[#E5DDD0]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <p className="text-xs font-semibold tracking-wider text-[#8B1E24] mb-2">
              {t.partnersKicker}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1917]">
              {t.partnersTitle}
            </h2>
          </div>

          <div className="relative">
            {canScrollLeft && (
              <div
                aria-hidden="true"
                className="pointer-events-none hidden sm:block absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-[#FBF9F5] to-transparent z-[5]"
              />
            )}
            {canScrollRight && (
              <div
                aria-hidden="true"
                className="pointer-events-none hidden sm:block absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#FBF9F5] to-transparent z-[5]"
              />
            )}

            {canScrollLeft && (
              <button
                type="button"
                onClick={() => scrollPartnersBy('left')}
                aria-label={t.scrollPartnersLeft}
                className="absolute left-1.5 sm:-left-4 top-1/2 -translate-y-1/2 z-10 w-11 h-11 rounded-full bg-white/95 hover:bg-white border border-[#E5DDD0] shadow-md text-[#1C1917] hover:text-[#8B1E24] transition-all flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            {canScrollRight && (
              <button
                type="button"
                onClick={() => scrollPartnersBy('right')}
                aria-label={t.scrollPartnersRight}
                className="absolute right-1.5 sm:-right-4 top-1/2 -translate-y-1/2 z-10 w-11 h-11 rounded-full bg-white/95 hover:bg-white border border-[#E5DDD0] shadow-md text-[#1C1917] hover:text-[#8B1E24] transition-all flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}

            <div
              ref={partnersTrackRef}
              onPointerDown={() => {
                userScrolledPartnersRef.current = true;
              }}
              onTouchStart={() => {
                userScrolledPartnersRef.current = true;
              }}
              onWheel={() => {
                userScrolledPartnersRef.current = true;
              }}
              className="flex gap-4 sm:gap-6 overflow-x-auto scroll-smooth snap-x snap-mandatory no-scrollbar pb-2 [overflow-anchor:none]"
            >
              {partners.map((partner) => {
                const name = pickLocalized(partner as unknown as Record<string, unknown>, 'name', lang);
                const desc = pickLocalized(partner as unknown as Record<string, unknown>, 'description', lang);
                const rawUrl = (partner.websiteUrl || '').trim();
                const normalizedUrl = rawUrl ? normalizeLinkUrl(rawUrl) : '';
                const safeWebsiteUrl =
                  normalizedUrl && isSafeHref(normalizedUrl) ? normalizedUrl : '';

                return (
                  <article
                    key={partner.id}
                    className="w-[84%] sm:w-[calc((100%-1.5rem)/2)] lg:w-[calc((100%-3rem)/3)] shrink-0 snap-start bg-white border border-[#E5DDD0] rounded-xl p-6 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <p className="text-xs font-medium text-[#C58B17] mb-2">{partner.category}</p>
                      <h3 className="font-display text-lg font-semibold text-[#1C1917] mb-2">
                        {name}
                      </h3>
                      <RichTextContent
                        content={desc}
                        className="text-sm text-[#57534E] leading-relaxed"
                      />
                    </div>
                    {safeWebsiteUrl && (
                      <div className="pt-3 border-t border-[#E5DDD0]">
                        <a
                          href={safeWebsiteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8B1E24] hover:underline underline-offset-4"
                        >
                          <span>{t.visitWebsite}</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Registration & Contact Hub */}
      <section id="registration-contact" className="py-14 sm:py-20 border-b border-[#E5DDD0]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            {/* Left Column: Contact Details */}
            <div className="lg:col-span-5 space-y-6">
              <div>
                <p className="text-xs font-semibold tracking-wider text-[#8B1E24] mb-2">
                  {t.formsKicker}
                </p>
                <h2 className="font-display text-2xl sm:text-4xl font-semibold text-[#1C1917] text-balance">
                  {t.formsTitle}
                </h2>
              </div>

              <div className="bg-white border border-[#E5DDD0] rounded-xl p-6 space-y-5">
                <h3 className="font-display text-lg font-semibold text-[#1C1917] pb-3 border-b border-[#E5DDD0]">
                  {t.addressHeading}
                </h3>

                <div className="space-y-4 text-sm text-[#1C1917]">
                  <div className="flex items-start gap-3">
                    <MapPin className="w-4 h-4 text-[#8B1E24] mt-1 shrink-0" />
                    <span>{addressDisplay}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Phone className="w-4 h-4 text-[#8B1E24] shrink-0" />
                    <a
                      href={`tel:${phoneDisplay.replace(/\s+/g, '')}`}
                      className="hover:text-[#8B1E24] transition-colors tabular-nums"
                    >
                      {phoneDisplay}
                    </a>
                  </div>
                  <div className="flex items-center gap-3">
                    <Mail className="w-4 h-4 text-[#8B1E24] shrink-0" />
                    <a
                      href={`mailto:${emailDisplay}`}
                      className="hover:text-[#8B1E24] transition-colors break-all"
                    >
                      {emailDisplay}
                    </a>
                  </div>
                  <div className="flex items-center gap-3">
                    <Calendar className="w-4 h-4 text-[#C58B17] shrink-0" />
                    <span className="text-[#57534E]">{scheduleDisplay}</span>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#E5DDD0] flex flex-wrap items-center gap-5">
                  <a
                    href={facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-xs font-semibold text-[#8B1E24] hover:underline underline-offset-4"
                  >
                    <span>{t.facebookLabel}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <a
                    href={youtubeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8B1E24] hover:underline underline-offset-4"
                  >
                    <Youtube className="w-4 h-4" />
                    <span>{t.youtubeLabel}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </div>

            {/* Right Column: Interactive Tabbed Forms */}
            <div className="lg:col-span-7 bg-white border border-[#E5DDD0] rounded-2xl p-6 sm:p-8">
              <div
                role="tablist"
                className="inline-flex items-center gap-1 p-1 bg-[#F3EDE2] border border-[#E5DDD0] rounded-lg mb-6"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeForm === 'register'}
                  onClick={() => setActiveForm('register')}
                  className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    activeForm === 'register'
                      ? 'bg-white text-[#8B1E24] shadow-sm'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {t.tabRegister}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeForm === 'contact'}
                  onClick={() => setActiveForm('contact')}
                  className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    activeForm === 'contact'
                      ? 'bg-white text-[#8B1E24] shadow-sm'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {t.tabContact}
                </button>
              </div>

              {activeForm === 'register' ? (
                !settings.registrationOpen ? (
                  <div className="bg-[#FBF9F5] border border-[#E5DDD0] rounded-xl p-6 sm:p-8 space-y-4">
                    <div className="flex items-start gap-3">
                      <Clock className="w-5 h-5 text-[#C58B17] mt-0.5 shrink-0" />
                      <div>
                        <h3 className="font-display text-xl font-semibold text-[#1C1917] mb-2">
                          {t.registrationClosedTitle}
                        </h3>
                        <RichTextContent
                          content={closedNotice}
                          className="text-sm text-[#57534E] leading-relaxed"
                        />
                      </div>
                    </div>
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => setActiveForm('contact')}
                        className="px-5 py-2.5 text-sm font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] rounded-lg transition-colors cursor-pointer"
                      >
                        {t.tabContact}
                      </button>
                    </div>
                  </div>
                ) : (
                <form onSubmit={handleRegistrationSubmit} className="space-y-4">
                  {regDone && (
                    <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-900 flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
                      <span>{t.registerSuccessMsg}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                        className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1C1917] mb-1.5">
                        {t.studentAgeLabel} *
                      </label>
                      <input
                        type="number"
                        min={3}
                        max={18}
                        required
                        value={age}
                        onChange={(e) => setAge(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24] tabular-nums"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#1C1917] mb-1.5">
                      {t.georgianLevelLabel} *
                    </label>
                    <select
                      value={georgianLevel}
                      onChange={(e) =>
                        setGeorgianLevel(e.target.value as 'beginner' | 'intermediate' | 'fluent')
                      }
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                    >
                      <option value="beginner">{t.levelBeginner}</option>
                      <option value="intermediate">{t.levelIntermediate}</option>
                      <option value="fluent">{t.levelFluent}</option>
                    </select>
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
                        className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1C1917] mb-1.5">
                        {t.phoneLabel} *
                      </label>
                      <input
                        type="tel"
                        required
                        maxLength={MAX_LENGTHS.phone}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+34 600 000 000"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#1C1917] mb-1.5">
                      {t.emailLabel} *
                    </label>
                    <input
                      type="email"
                      required
                      maxLength={MAX_LENGTHS.email}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#1C1917] mb-1.5">
                      {t.notesLabel}
                    </label>
                    <textarea
                      rows={2}
                      maxLength={MAX_LENGTHS.regNotes}
                      value={regNotes}
                      onChange={(e) => setRegNotes(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                    />
                  </div>

                  <label className="flex items-start gap-2.5 text-xs text-[#57534E] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={consent}
                      onChange={(e) => setConsent(e.target.checked)}
                      className="mt-0.5 accent-[#8B1E24]"
                    />
                    <span>{t.consentLabel}</span>
                  </label>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={regLoading}
                      className="px-6 py-3 text-sm font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                    >
                      {regLoading ? t.loadingText : t.submitRegisterBtn}
                    </button>
                  </div>
                </form>
                )
              ) : (
                <form onSubmit={handleContactSubmit} className="space-y-4">
                  {contactDone && (
                    <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-900 flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
                      <span>{t.contactSuccessMsg}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#1C1917] mb-1.5">
                        {t.contactSenderLabel} *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={100}
                        value={senderName}
                        onChange={(e) => setSenderName(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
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
                        className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#1C1917] mb-1.5">
                        {t.phoneLabel}
                      </label>
                      <input
                        type="tel"
                        maxLength={MAX_LENGTHS.phone}
                        value={contactPhone}
                        onChange={(e) => setContactPhone(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1C1917] mb-1.5">
                        {t.contactSubjectLabel} *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={MAX_LENGTHS.subject}
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#1C1917] mb-1.5">
                      {t.contactMessageLabel} *
                    </label>
                    <textarea
                      rows={4}
                      required
                      maxLength={MAX_LENGTHS.message}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#8B1E24]"
                    />
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={contactLoading}
                      className="px-6 py-3 text-sm font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                    >
                      {contactLoading ? t.loadingText : t.submitContactBtn}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
};
