import React from 'react';
import type { User } from 'firebase/auth';
import { Brain, ShieldCheck, LogOut, Clock, UserCheck, AlertTriangle } from 'lucide-react';
import type { ResearcherMember } from '../types';

interface AuthGateProps {
  user: User | null;
  member: ResearcherMember | null;
  authLoading: boolean;
  authError: string;
  requestingAccess: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onRequestAccess: () => void;
}

export function AuthGate({
  user,
  member,
  authLoading,
  authError,
  requestingAccess,
  onSignIn,
  onSignOut,
  onRequestAccess,
}: AuthGateProps) {
  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs px-8 py-7 flex flex-col items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-teal-700 text-white flex items-center justify-center shadow-xs animate-pulse">
            <Brain className="w-6 h-6" />
          </div>
          <div className="text-sm font-bold text-slate-900">Connecting to Evidra...</div>
          <div className="text-xs text-slate-500">Verifying credentials & syncing Cloud Firestore</div>
        </div>
      </div>
    );
  }

  // Signed out — Google Sign-In Gate
  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm max-w-md w-full overflow-hidden">
          <div className="bg-gradient-to-r from-teal-800 to-slate-800 p-6 text-white space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                <Brain className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-lg font-bold tracking-tight">Evidra</h1>
                  <span className="px-2 py-0.5 rounded-md bg-white/15 border border-white/20 text-[10px] font-bold">
                    IRB-JUH
                  </span>
                </div>
                <p className="text-xs text-teal-100 mt-0.5">
                  Degree of Control in Bipolar Patients • Clinical Research Suite
                </p>
              </div>
            </div>
            <p className="text-xs text-teal-100/90 leading-relaxed">
              Shared Cloud Firestore workspace for multi-site data collection (CGI-BP, MMAS-8, QoL.BD 56-item, and STROBE recruitment flow).
            </p>
          </div>

          <div className="p-6 space-y-5">
            <div className="space-y-2.5 text-xs text-slate-600">
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-800 block">Authorized Research Team Access</strong>
                  Sign in with your Google account to sync interviews, STROBE logs, and live analytics across all study devices.
                </div>
              </div>
            </div>

            {authError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="button"
              onClick={onSignIn}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold flex items-center justify-center gap-2.5 shadow-xs transition"
            >
              <svg className="w-4 h-4 bg-white rounded-full p-0.5" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                <path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z" />
                <path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z" />
                <path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
              </svg>
              Sign in with Google
            </button>

            <p className="text-[11px] text-center text-slate-400">
              All patient records are de-identified for SPSS/R export. Street addresses are isolated under IRB-JUH access rules.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Signed in, but not yet approved on the research team
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm max-w-md w-full p-6 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center shrink-0">
            {member?.status === 'pending' ? (
              <Clock className="w-5 h-5" />
            ) : member?.status === 'revoked' ? (
              <AlertTriangle className="w-5 h-5 text-rose-600" />
            ) : (
              <UserCheck className="w-5 h-5" />
            )}
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900">
              {member?.status === 'pending'
                ? 'Team Approval Pending'
                : member?.status === 'revoked'
                ? 'Study Access Revoked'
                : 'Request Research Team Access'}
            </h2>
            <p className="text-xs text-slate-500 truncate">{user.email}</p>
          </div>
        </div>

        {member?.status === 'pending' ? (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1.5 leading-relaxed">
            <p className="font-semibold">Your access request has been sent to the Principal Investigator.</p>
            <p>
              Once approved in the Study Settings & Team panel, this page will unlock automatically—no need to re-sign in.
            </p>
          </div>
        ) : member?.status === 'revoked' ? (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 leading-relaxed">
            Your access to the <strong>Degree of Control in Bipolar Patients</strong> shared study database is currently inactive. Please contact the Principal Investigator to restore access.
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-xs text-slate-600 leading-relaxed">
              This clinical research workspace is restricted to approved team members for <strong>Degree of Control in Bipolar Patients</strong>. Submit a request below so the Principal Investigator can approve your Google account.
            </p>
            {authError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                {authError}
              </div>
            )}
            <button
              type="button"
              disabled={requestingAccess}
              onClick={onRequestAccess}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold disabled:opacity-50"
            >
              {requestingAccess ? 'Sending Request...' : 'Request Study Team Access'}
            </button>
          </div>
        )}

        <div className="pt-2 border-t border-slate-100 flex justify-between items-center">
          <span className="text-[11px] text-slate-400">Signed in as {user.displayName || user.email}</span>
          <button
            type="button"
            onClick={onSignOut}
            className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}
