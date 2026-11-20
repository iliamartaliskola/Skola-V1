import React, { useState } from 'react';
import { BarChart3, CheckCircle2, Loader2, Lock, ShieldCheck, Vote } from 'lucide-react';
import { pickLocalized, TRANSLATIONS } from '../locales';
import { Language, Poll, PollCounts } from '../types';

interface PollsSectionProps {
  lang: Language;
  polls: Poll[];
  votedChoices: Record<string, number>;
  onVote: (poll: Poll, optionIndex: number) => Promise<void>;
}

const COUNT_KEYS: Array<keyof PollCounts> = ['o0', 'o1', 'o2', 'o3', 'o4', 'o5'];

export const PollsSection: React.FC<PollsSectionProps> = ({
  lang,
  polls,
  votedChoices,
  onVote,
}) => {
  const t = TRANSLATIONS[lang];
  const [submittingKey, setSubmittingKey] = useState<string | null>(null);
  const [showResultsMap, setShowResultsMap] = useState<Record<string, boolean>>({});

  const visiblePolls = polls.filter((p) => p.isPublished !== false && p.options?.length >= 2);
  if (visiblePolls.length === 0) return null;

  const handleOptionClick = async (poll: Poll, idx: number) => {
    const key = `${poll.id}:${idx}`;
    if (submittingKey) return;
    setSubmittingKey(key);
    try {
      await onVote(poll, idx);
    } finally {
      setSubmittingKey(null);
    }
  };

  return (
    <section id="community-polls" className="py-14 sm:py-20 border-b border-[#E5DDD0] bg-[#FBF9F5]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-semibold tracking-wider text-[#8B1E24] mb-2">
            {t.pollsKicker}
          </p>
          <h2 className="font-display text-2xl sm:text-4xl font-semibold text-[#1C1917] text-balance mb-3">
            {t.pollsTitle}
          </h2>
          <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">
            {t.pollsSubtitle}
          </p>
          <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] mt-2.5">
            <ShieldCheck className="w-4 h-4 text-[#8B1E24] shrink-0" />
            <span>{t.pollOneVotePerDeviceNote}</span>
          </p>
        </div>

        <div
          className={`grid grid-cols-1 gap-6 ${
            visiblePolls.length > 1 ? 'lg:grid-cols-2' : 'max-w-3xl'
          }`}
        >
          {visiblePolls.map((poll) => {
            const question = pickLocalized(
              poll as unknown as Record<string, unknown>,
              'question',
              lang,
            );
            const description = pickLocalized(
              poll as unknown as Record<string, unknown>,
              'description',
              lang,
            );
            const userChoice = votedChoices[poll.id];
            const hasVoted = typeof userChoice === 'number';
            const viewingResults = hasVoted || !poll.allowVoting || Boolean(showResultsMap[poll.id]);
            const totalVotes = Math.max(
              0,
              Number(
                poll.totalVotes ??
                  COUNT_KEYS.slice(0, poll.options.length).reduce(
                    (acc, k) => acc + Number(poll.counts?.[k] || 0),
                    0,
                  ),
              ),
            );

            return (
              <article
                key={poll.id}
                className="bg-white border border-[#E5DDD0] rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6 shadow-xs"
              >
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold ${
                        poll.allowVoting
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-[#F3EDE2] text-[#57534E] border border-[#E5DDD0]'
                      }`}
                    >
                      {poll.allowVoting ? (
                        <Vote className="w-3.5 h-3.5" />
                      ) : (
                        <Lock className="w-3.5 h-3.5" />
                      )}
                      <span>{poll.allowVoting ? t.pollActiveBadge : t.pollClosedBadge}</span>
                    </span>

                    {poll.closesAtLabel && (
                      <span className="text-xs font-medium text-[#78716C]">
                        {poll.closesAtLabel}
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="font-display text-lg sm:text-xl font-semibold text-[#1C1917] leading-snug">
                      {question}
                    </h3>
                    {description && (
                      <p className="text-sm text-[#57534E] leading-relaxed mt-2">{description}</p>
                    )}
                  </div>

                  <div className="space-y-2.5 pt-1">
                    {poll.options.slice(0, 6).map((opt, idx) => {
                      const label = pickLocalized(
                        opt as unknown as Record<string, unknown>,
                        'label',
                        lang,
                      );
                      const countKey = COUNT_KEYS[idx];
                      const optionCount = Number(poll.counts?.[countKey] || 0);
                      const pct = totalVotes > 0 ? Math.round((optionCount / totalVotes) * 100) : 0;
                      const isUserChoice = hasVoted && userChoice === idx;
                      const isSubmittingThis = submittingKey === `${poll.id}:${idx}`;

                      if (!viewingResults && poll.allowVoting) {
                        return (
                          <button
                            key={idx}
                            type="button"
                            disabled={Boolean(submittingKey)}
                            onClick={() => void handleOptionClick(poll, idx)}
                            className="w-full min-h-[48px] text-left px-4 py-3 rounded-xl bg-[#FBF9F5] hover:bg-[#F3EDE2] border border-[#E5DDD0] hover:border-[#8B1E24]/50 transition-all flex items-center justify-between gap-3 group cursor-pointer disabled:opacity-60"
                          >
                            <span className="flex items-center gap-3 min-w-0">
                              <span className="w-4 h-4 rounded-full border-2 border-[#8B1E24]/45 group-hover:border-[#8B1E24] shrink-0 transition-colors" />
                              <span className="text-sm font-medium text-[#1C1917] leading-snug">
                                {label}
                              </span>
                            </span>
                            {isSubmittingThis && (
                              <Loader2 className="w-4 h-4 text-[#8B1E24] animate-spin shrink-0" />
                            )}
                          </button>
                        );
                      }

                      return (
                        <div
                          key={idx}
                          className={`relative overflow-hidden rounded-xl border px-4 py-3 ${
                            isUserChoice
                              ? 'border-[#8B1E24]/60 bg-[#FBF9F5]'
                              : 'border-[#E5DDD0] bg-[#FBF9F5]'
                          }`}
                        >
                          <div
                            aria-hidden="true"
                            style={{ width: `${pct}%` }}
                            className={`absolute inset-y-0 left-0 transition-all duration-500 ${
                              isUserChoice ? 'bg-[#8B1E24]/14' : 'bg-[#E5DDD0]/55'
                            }`}
                          />
                          <div className="relative flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2 min-w-0">
                              {isUserChoice && (
                                <CheckCircle2 className="w-4 h-4 text-[#8B1E24] shrink-0" />
                              )}
                              <span
                                className={`text-sm leading-snug ${
                                  isUserChoice
                                    ? 'font-semibold text-[#1C1917]'
                                    : 'font-medium text-[#1C1917]'
                                }`}
                              >
                                {label}
                              </span>
                              {isUserChoice && (
                                <span className="hidden sm:inline-flex px-2 py-0.5 rounded text-[10px] font-semibold bg-[#8B1E24] text-white shrink-0">
                                  {t.pollYourVote}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0 text-xs tabular-nums">
                              <span className="text-[#57534E]">
                                {optionCount} {t.pollVotesLabel}
                              </span>
                              <span className="font-bold text-[#1C1917] min-w-[36px] text-right">
                                {pct}%
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-4 border-t border-[#E5DDD0] flex flex-wrap items-center justify-between gap-3 text-xs text-[#57534E]">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-[#8B1E24]" />
                    <span className="font-medium tabular-nums">
                      {t.pollTotalVotes} <strong className="text-[#1C1917]">{totalVotes}</strong>
                    </span>
                    {hasVoted && (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                        <span aria-hidden="true">·</span>
                        {t.pollVoteThanks}
                      </span>
                    )}
                  </div>

                  {!hasVoted && poll.allowVoting && (
                    <button
                      type="button"
                      onClick={() =>
                        setShowResultsMap((prev) => ({
                          ...prev,
                          [poll.id]: !prev[poll.id],
                        }))
                      }
                      className="text-xs font-semibold text-[#8B1E24] hover:underline underline-offset-4 cursor-pointer"
                    >
                      {showResultsMap[poll.id] ? t.pollHideResultsBtn : t.pollShowResultsBtn}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
