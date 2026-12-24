import React, { useCallback, useEffect, useState } from 'react';
import { signOut, type User } from 'firebase/auth';
import { KeyRound, ShieldAlert, ShieldCheck } from 'lucide-react';
import { browserSupportsWebAuthn } from '@simplewebauthn/browser';
import { auth } from '../firebase';
import {
  type AdminSecurityStatus,
  AdminAuthError,
  authenticateWithPasskey,
  getAdminStatus,
  signOutEverywhere,
  totpVerify,
  redeemRecoveryCode,
} from '../services/adminSecurityService';
import { AdminSecurityPanel } from './AdminSecurityPanel';

const IDLE_MS = 30 * 60 * 1000;

type GateState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'second-step'; status: AdminSecurityStatus }
  | { kind: 'open'; status: AdminSecurityStatus | null; stepUpDone: boolean };

interface Props {
  user: User;
  children: React.ReactNode;
}

const btnPrimary =
  'w-full min-h-[44px] py-3 px-5 text-sm font-semibold text-white bg-[#8B1E24] hover:bg-[#70161B] disabled:opacity-60 rounded-lg transition-colors cursor-pointer';
const btnGhost =
  'w-full min-h-[44px] py-2.5 px-5 text-sm font-medium bg-[#F3EDE2] hover:bg-[#EAE1D2] text-[#1C1917] rounded-lg cursor-pointer disabled:opacity-60';
const inputCls =
  'min-h-[44px] w-full px-3 py-2 text-center text-lg tracking-widest border border-[#E5DDD0] rounded-lg bg-white focus:outline-none focus:border-[#8B1E24]';

async function endSession() {
  await signOutEverywhere();
  await signOut(auth);
}

/**
 * Wraps the logged-in view of an admin panel. Google sign-in is the first factor; this adds the
 * mandatory second step (passkey / authenticator code / recovery code) once any factor is enrolled
 * or enforcement is on. Also hosts the Security panel entry and a 30 min idle sign-out.
 */
export const AdminGate: React.FC<Props> = ({ user, children }) => {
  const [state, setState] = useState<GateState>({ kind: 'loading' });
  const [showSecurity, setShowSecurity] = useState(false);

  const evaluate = useCallback(async () => {
    try {
      const status = await getAdminStatus();
      const needs = !status.stepUpValid && (status.enforced || status.hasFactor);
      setState(needs ? { kind: 'second-step', status } : { kind: 'open', status, stepUpDone: status.stepUpValid });
    } catch (e) {
      if (e instanceof AdminAuthError && e.status === 503) {
        // Server not configured yet (rollout): do not lock the owner out, but say so.
        setState({ kind: 'open', status: null, stepUpDone: false });
      } else {
        setState({ kind: 'error', message: e instanceof Error ? e.message : 'შემოწმება ვერ მოხერხდა' });
      }
    }
  }, []);

  useEffect(() => {
    setState({ kind: 'loading' });
    void evaluate();
  }, [evaluate, user.uid]);

  // Idle timeout: 30 minutes without interaction → sign out everywhere.
  useEffect(() => {
    let last = Date.now();
    const bump = () => {
      last = Date.now();
    };
    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'] as const;
    events.forEach((ev) => window.addEventListener(ev, bump, { passive: true }));
    const timer = window.setInterval(() => {
      if (Date.now() - last > IDLE_MS) void endSession();
    }, 30_000);
    return () => {
      events.forEach((ev) => window.removeEventListener(ev, bump));
      window.clearInterval(timer);
    };
  }, []);

  const onSecondStepDone = () => {

    // Reload so that every Firestore listener restarts with the new ID token claims.
    window.location.reload();
  };

  if (state.kind === 'loading') {
    return (
      <div className="flex-1 flex items-center justify-center text-sm text-[#57534E]" role="status">
        შემოწმება…
      </div>
    );
  }

  if (state.kind === 'error') {
    return (
      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-md mx-auto my-12 bg-white border border-red-200 rounded-2xl p-8 text-center space-y-3">
          <ShieldAlert className="w-9 h-9 text-[#8B1E24] mx-auto" />
          <p className="text-sm text-[#8B1E24]" role="alert">{state.message}</p>
          <button type="button" className={btnPrimary} onClick={() => { setState({ kind: 'loading' }); void evaluate(); }}>
            ხელახლა ცდა
          </button>
          <button type="button" className={btnGhost} onClick={() => void endSession()}>
            გასვლა
          </button>
        </div>
      </div>
    );
  }

  if (state.kind === 'second-step') {
    return (
      <SecondStep
        email={user.email || ''}
        status={state.status}
        onDone={onSecondStepDone}
        onSignOut={() => void endSession()}
        onOpenSecurity={() => setShowSecurity(true)}
        securityOpen={showSecurity}
        onCloseSecurity={() => { setShowSecurity(false); void evaluate(); }}
        onEnrolled={() => window.location.reload()}
      />
    );
  }

  const status = state.status;
  const needsSetup = status !== null && !status.hasFactor;
  const notConfigured = status === null;

  return (
    <>
      {(needsSetup || notConfigured) && (
        <div role="status" className="shrink-0 flex flex-wrap items-center justify-center gap-3 bg-[#FBF3E0] border-b border-[#C58B17]/40 px-4 py-2 text-xs text-[#1C1917]">
          <ShieldAlert className="w-4 h-4 text-[#8B1E24]" />
          <span>
            {notConfigured
              ? 'მეორე ეტაპის დაცვა ჯერ არ არის გააქტიურებული სერვერზე.'
              : 'თქვენი ანგარიში მხოლოდ Google-ით არის დაცული.'}
          </span>
          {needsSetup && (
            <button type="button" onClick={() => setShowSecurity(true)} className="font-semibold text-[#8B1E24] underline cursor-pointer">
              დააყენეთ პასკეი
            </button>
          )}
        </div>
      )}

      {children}

      {!notConfigured && (
        <button
          type="button"
          onClick={() => setShowSecurity(true)}
          className="fixed bottom-4 left-4 z-[70] inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-full text-xs font-semibold bg-white border border-[#E5DDD0] shadow-md text-[#1C1917] hover:bg-[#F3EDE2] cursor-pointer"
        >
          <ShieldCheck className="w-4 h-4 text-[#8B1E24]" />
          უსაფრთხოება
        </button>
      )}

      {showSecurity && (
        <AdminSecurityPanel
          onClose={() => { setShowSecurity(false); void evaluate(); }}
          onChanged={({ stepUp }) => {
            if (stepUp && status?.enforced) window.location.reload();
          }}
          onSignedOutEverywhere={() => void signOut(auth)}
        />
      )}
    </>
  );
};

interface SecondStepProps {
  email: string;
  status: AdminSecurityStatus;
  onDone: () => void;
  onSignOut: () => void;
  onOpenSecurity: () => void;
  securityOpen: boolean;
  onCloseSecurity: () => void;
  onEnrolled: () => void;
}

const SecondStep: React.FC<SecondStepProps> = ({
  email,
  status,
  onDone,
  onSignOut,
  onOpenSecurity,
  securityOpen,
  onCloseSecurity,
  onEnrolled,
}) => {
  const [code, setCode] = useState('');
  const [mode, setMode] = useState<'totp' | 'recovery'>(status.totpEnabled ? 'totp' : 'recovery');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const canPasskey = status.passkeyCount > 0 && browserSupportsWebAuthn();
  const noFactor = !status.hasFactor;

  const attempt = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'მოქმედება ვერ შესრულდა');
      setBusy(false);
    }
  };

  const submitCode = (e: React.FormEvent) => {
    e.preventDefault();
    void attempt(() => (mode === 'totp' ? totpVerify(code.replace(/\s/g, '')) : redeemRecoveryCode(code.trim())));
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="max-w-md mx-auto my-10 bg-white border border-[#E5DDD0] rounded-2xl p-8 shadow-sm space-y-4">
        <div className="text-center">
          <ShieldCheck className="w-10 h-10 text-[#8B1E24] mx-auto mb-3" />
          <h2 className="font-display text-xl font-semibold text-[#1C1917] mb-1">მეორე ეტაპის დადასტურება</h2>
          <p className="text-xs text-[#57534E]">{email}</p>
        </div>

        {noFactor ? (
          <>
            <p className="text-sm text-[#57534E] text-center">
              დაცვა ჩართულია, მაგრამ მეორე ფაქტორი ჯერ არ გაქვთ. დააყენეთ პასკეი ან ავთენტიფიკატორი.
            </p>
            <button type="button" className={btnPrimary} onClick={onOpenSecurity}>უსაფრთხოების გახსნა</button>
          </>
        ) : (
          <>
            {canPasskey && (
              <button type="button" disabled={busy} className={btnPrimary} onClick={() => void attempt(authenticateWithPasskey)}>
                <KeyRound className="w-4 h-4 inline mr-2" />პასკეით დადასტურება
              </button>
            )}

            {(status.totpEnabled || status.recoveryRemaining !== 0) && (
              <form onSubmit={submitCode} className="space-y-3">
                <div className="flex gap-2 text-xs">
                  {status.totpEnabled && (
                    <button type="button" onClick={() => { setMode('totp'); setCode(''); }} className={`flex-1 min-h-[36px] rounded-lg cursor-pointer ${mode === 'totp' ? 'bg-[#8B1E24] text-white' : 'bg-[#F3EDE2]'}`}>
                      აპის კოდი
                    </button>
                  )}
                  <button type="button" onClick={() => { setMode('recovery'); setCode(''); }} className={`flex-1 min-h-[36px] rounded-lg cursor-pointer ${mode === 'recovery' ? 'bg-[#8B1E24] text-white' : 'bg-[#F3EDE2]'}`}>
                    აღდგენის კოდი
                  </button>
                </div>
                <input
                  className={inputCls}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  inputMode={mode === 'totp' ? 'numeric' : 'text'}
                  autoComplete="one-time-code"
                  maxLength={mode === 'totp' ? 7 : 12}
                  placeholder={mode === 'totp' ? '000000' : 'xxxxx-xxxxx'}
                  aria-label={mode === 'totp' ? '6-ციფრიანი კოდი' : 'აღდგენის კოდი'}
                />
                <button type="submit" disabled={busy || code.trim().length < 6} className={btnPrimary}>
                  დადასტურება
                </button>
              </form>
            )}
          </>
        )}

        {error && <p role="alert" className="text-sm text-[#8B1E24] text-center">{error}</p>}

        <button type="button" onClick={onSignOut} className={btnGhost}>სხვა ანგარიშით / გასვლა</button>
      </div>

      {securityOpen && (
        <AdminSecurityPanel
          onClose={onCloseSecurity}
          onChanged={({ stepUp }) => {
            if (stepUp) onEnrolled();
          }}
        />
      )}
    </div>
  );
};

export default AdminGate;
