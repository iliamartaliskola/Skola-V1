import React, { useCallback, useEffect, useState } from 'react';
import { Copy, KeyRound, LogOut, ShieldCheck, Smartphone, Trash2, X } from 'lucide-react';
import { browserSupportsWebAuthn } from '@simplewebauthn/browser';
import {
  AdminAuthError,
  type AdminSecurityStatus,
  getAdminStatus,
  regenerateRecoveryCodes,
  registerPasskey,
  removePasskey,
  signOutEverywhere,
  totpDisable,
  totpEnable,
  totpSetup,
} from '../services/adminSecurityService';

interface Props {
  onClose: () => void;
  /** Called after any change (so the gate can refresh its state). `stepUp` = first factor granted a session. */
  onChanged?: (info: { stepUp: boolean }) => void;
  onSignedOutEverywhere?: () => void;
}

const fmt = (ms: number | null) =>
  ms ? new Date(ms).toLocaleString('ka-GE', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

const card = 'bg-white border border-[#E5DDD0] rounded-2xl p-5';
const btnPrimary =
  'min-h-[44px] px-4 py-2 text-sm font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] disabled:opacity-60 rounded-lg cursor-pointer';
const btnGhost =
  'min-h-[44px] px-4 py-2 text-sm font-medium bg-[#F3EDE2] hover:bg-[#EAE1D2] text-[#1C1917] rounded-lg cursor-pointer disabled:opacity-60';
const input =
  'min-h-[44px] w-full px-3 py-2 text-sm border border-[#E5DDD0] rounded-lg bg-white focus:outline-none focus:border-[#8B1E24]';

export const AdminSecurityPanel: React.FC<Props> = ({ onClose, onChanged, onSignedOutEverywhere }) => {
  const [status, setStatus] = useState<AdminSecurityStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [label, setLabel] = useState('');
  const [totp, setTotp] = useState<{ secret: string; uri: string } | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [codes, setCodes] = useState<string[] | null>(null);

  const reload = useCallback(async () => {
    try {
      setStatus(await getAdminStatus());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'ჩატვირთვა ვერ მოხერხდა');
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await fn();
    } catch (e) {
      setError(e instanceof AdminAuthError || e instanceof Error ? e.message : 'მოქმედება ვერ შესრულდა');
    } finally {
      setBusy(false);
    }
  };

  const addPasskey = () =>
    run(async () => {
      const r = await registerPasskey(label.trim() || 'ახალი მოწყობილობა');
      setLabel('');
      if (r.recoveryCodes) setCodes(r.recoveryCodes);
      setNotice('პასკეი დაემატა');
      await reload();
      onChanged?.({ stepUp: r.stepUp });
    });

  const deletePasskey = (id: string, name: string) =>
    run(async () => {
      if (!window.confirm(`წავშალოთ „${name}“?`)) return;
      await removePasskey(id);
      setNotice('მოწყობილობა წაიშალა');
      await reload();
      onChanged?.({ stepUp: false });
    });

  const startTotp = () =>
    run(async () => {
      setTotp(await totpSetup());
      setTotpCode('');
    });

  const enableTotp = () =>
    run(async () => {
      const r = await totpEnable(totpCode.replace(/\s/g, ''));
      setTotp(null);
      if (r.recoveryCodes) setCodes(r.recoveryCodes);
      setNotice('ავთენტიფიკატორი ჩაირთო');
      await reload();
      onChanged?.({ stepUp: r.stepUp });
    });

  const disableTotp = () =>
    run(async () => {
      if (!window.confirm('გამოვრთოთ ავთენტიფიკატორი?')) return;
      await totpDisable();
      setNotice('ავთენტიფიკატორი გამოირთო');
      await reload();
      onChanged?.({ stepUp: false });
    });

  const regenerate = () =>
    run(async () => {
      if (!window.confirm('ძველი კოდები გაუქმდება. გავაგრძელოთ?')) return;
      const r = await regenerateRecoveryCodes();
      setCodes(r.recoveryCodes);
      await reload();
    });

  const signOutAll = () =>
    run(async () => {
      await signOutEverywhere();
      onSignedOutEverywhere?.();
    });

  const copyCodes = async () => {
    if (!codes) return;
    try {
      await navigator.clipboard.writeText(codes.join('\n'));
      setNotice('კოდები დაკოპირდა');
    } catch {
      setError('კოპირება ვერ მოხერხდა');
    }
  };

  const webauthn = browserSupportsWebAuthn();

  return (
    <div className="fixed inset-0 z-[80] bg-black/50 flex items-start justify-center overflow-y-auto p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="უსაფრთხოება"
        className="w-full max-w-2xl my-6 bg-[#FAF6EE] rounded-2xl shadow-xl"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E5DDD0]">
          <h2 className="font-display text-lg font-semibold text-[#1C1917] flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#8B1E24]" /> უსაფრთხოება
          </h2>
          <button type="button" onClick={onClose} aria-label="დახურვა" className="p-2 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {error && <p role="alert" className="text-sm text-[#8B1E24] bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>}
          {notice && <p role="status" className="text-sm text-green-800 bg-green-50 border border-green-200 rounded-lg px-3 py-2">{notice}</p>}

          {codes && (
            <section className={`${card} border-[#C58B17]`}>
              <h3 className="font-semibold text-[#1C1917] mb-1">თქვენი აღდგენის კოდები</h3>
              <p className="text-xs text-[#57534E] mb-3">
                შეინახეთ უსაფრთხო ადგილას. თითოეული კოდი მხოლოდ ერთხელ მუშაობს და მეორედ აღარ გამოჩნდება.
              </p>
              <ul className="grid grid-cols-2 gap-2 font-mono text-sm mb-3">
                {codes.map((c) => (
                  <li key={c} className="bg-[#F3EDE2] rounded px-3 py-1.5 select-all">{c}</li>
                ))}
              </ul>
              <div className="flex gap-2">
                <button type="button" onClick={copyCodes} className={btnGhost}>
                  <Copy className="w-4 h-4 inline mr-1.5" />კოპირება
                </button>
                <button type="button" onClick={() => setCodes(null)} className={btnPrimary}>
                  შევინახე
                </button>
              </div>
            </section>
          )}

          {!status ? (
            !error && <p className="text-sm text-[#57534E]">იტვირთება…</p>
          ) : (
            <>
              <section className={card}>
                <h3 className="font-semibold text-[#1C1917] flex items-center gap-2 mb-1">
                  <KeyRound className="w-4 h-4 text-[#8B1E24]" /> პასკეი (მოწყობილობები)
                </h3>
                <p className="text-xs text-[#57534E] mb-3">
                  თითოეული მოწყობილობა (ტელეფონი, ლეპტოპი, უსაფრთხოების გასაღები) ინდივიდუალურად ემატება და იშლება.
                </p>
                {(status.passkeys || []).length === 0 ? (
                  <p className="text-sm text-[#57534E] mb-3">პასკეი ჯერ არ არის დამატებული.</p>
                ) : (
                  <ul className="divide-y divide-[#E5DDD0] mb-3">
                    {status.passkeys!.map((p) => (
                      <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#1C1917] truncate">{p.label}</p>
                          <p className="text-xs text-[#57534E]">
                            დამატებულია: {fmt(p.createdAt)} · ბოლოს გამოყენებული: {fmt(p.lastUsedAt)}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => deletePasskey(p.id, p.label)}
                          aria-label={`წაშლა: ${p.label}`}
                          className="p-2 text-[#8B1E24] hover:bg-red-50 rounded-lg cursor-pointer disabled:opacity-60"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {webauthn ? (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      className={input}
                      value={label}
                      maxLength={60}
                      onChange={(e) => setLabel(e.target.value)}
                      placeholder="მოწყობილობის სახელი, მაგ. „სამუშაო ლეპტოპი“"
                      aria-label="მოწყობილობის სახელი"
                    />
                    <button type="button" disabled={busy} onClick={addPasskey} className={`${btnPrimary} whitespace-nowrap`}>
                      ამ მოწყობილობის დამატება
                    </button>
                  </div>
                ) : (
                  <p className="text-sm text-[#57534E]">ამ ბრაუზერში პასკეი მხარდაჭერილი არ არის.</p>
                )}
              </section>

              <section className={card}>
                <h3 className="font-semibold text-[#1C1917] flex items-center gap-2 mb-1">
                  <Smartphone className="w-4 h-4 text-[#8B1E24]" /> ავთენტიფიკატორის აპი (6-ციფრიანი კოდი)
                </h3>
                {status.totpEnabled ? (
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm text-green-800">ჩართულია</p>
                    <button type="button" disabled={busy} onClick={disableTotp} className={btnGhost}>გამორთვა</button>
                  </div>
                ) : totp ? (
                  <div className="space-y-3">
                    <p className="text-sm text-[#57534E]">
                      დაამატეთ ახალი ანგარიში Google Authenticator-ში (ან მსგავს აპში) ამ გასაღებით, შემდეგ შეიყვანეთ აპის კოდი.
                    </p>
                    <p className="font-mono text-sm bg-[#F3EDE2] rounded px-3 py-2 break-all select-all">{totp.secret}</p>
                    <a href={totp.uri} className="text-xs text-[#8B1E24] underline">აპში გახსნა (ტელეფონზე)</a>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        className={input}
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={7}
                        value={totpCode}
                        onChange={(e) => setTotpCode(e.target.value)}
                        placeholder="000000"
                        aria-label="6-ციფრიანი კოდი"
                      />
                      <button type="button" disabled={busy || totpCode.replace(/\s/g, '').length !== 6} onClick={enableTotp} className={btnPrimary}>
                        დადასტურება
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm text-[#57534E]">გამორთულია</p>
                    <button type="button" disabled={busy} onClick={startTotp} className={btnGhost}>დაყენება</button>
                  </div>
                )}
              </section>

              <section className={card}>
                <h3 className="font-semibold text-[#1C1917] mb-1">აღდგენის კოდები</h3>
                <p className="text-sm text-[#57534E] mb-3">
                  დარჩენილი ერთჯერადი კოდები: <strong>{status.recoveryRemaining ?? 0}</strong> / 10.
                  {' '}კოდები მხოლოდ გენერაციისას ჩანს; ახალი კოდების შექმნისას ძველები უქმდება.
                </p>
                <button type="button" disabled={busy || !status.hasFactor} onClick={regenerate} className={btnGhost}>
                  ახალი კოდების გენერაცია
                </button>
              </section>

              <section className={card}>
                <h3 className="font-semibold text-[#1C1917] mb-1">სესიები</h3>
                <p className="text-xs text-[#57534E] mb-3">გამოვა ყველა მოწყობილობიდან, სადაც ამჟამად შესული ხართ.</p>
                <button type="button" disabled={busy} onClick={signOutAll} className={btnGhost}>
                  <LogOut className="w-4 h-4 inline mr-1.5" />გასვლა ყველა მოწყობილობიდან
                </button>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
