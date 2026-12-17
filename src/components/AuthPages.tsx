import React, { useState } from 'react';
import { BrandMark } from './BrandMark';
import {
  IconAlert,
  IconArrowLeft,
  IconEye,
  IconEyeOff,
  IconInfo,
  IconMail,
  IconRefresh,
} from './Icons';
import { LegalModal, type LegalDocType } from './LegalModal';
import { useSplitSmart } from '../context/SplitSmartContext';

export type AuthMode = 'login' | 'signup' | 'forgot';

interface AuthPagesProps {
  mode: AuthMode;
  onChangeMode: (mode: AuthMode) => void;
  onBackToLanding: () => void;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function mapFirebaseAuthError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('auth/operation-not-allowed')) {
    return 'Email/password sign-in is not yet enabled for this workspace. Use "Continue with Google" for immediate access.';
  }
  if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password')) {
    return 'Incorrect email or password. Please verify your credentials and try again.';
  }
  if (msg.includes('auth/user-not-found')) {
    return 'No account found with that email address.';
  }
  if (msg.includes('auth/email-already-in-use')) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (msg.includes('auth/weak-password')) {
    return 'Password should be at least 8 characters long.';
  }
  if (msg.includes('auth/popup-closed-by-user')) {
    return 'Google sign-in window was closed before completing authentication.';
  }
  return msg.replace('Firebase: ', '');
}

export function AuthPages({ mode, onChangeMode, onBackToLanding }: AuthPagesProps) {
  const {
    user,
    loginWithGoogle,
    loginWithEmail,
    signUpWithEmail,
    sendResetPassword,
    resendVerification,
    refreshVerification,
    logout,
  } = useSplitSmart();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [legalDoc, setLegalDoc] = useState<LegalDocType | null>(null);

  const validate = (): boolean => {
    const errors: Record<string, string> = {};
    if (mode === 'signup') {
      if (name.trim().length < 2) errors.name = 'Enter your full name (at least 2 characters).';
      else if (name.trim().length > 80) errors.name = 'Name cannot exceed 80 characters.';
    }
    if (!EMAIL_REGEX.test(email.trim())) {
      errors.email = 'Enter a valid university or personal email address.';
    }
    if (mode !== 'forgot') {
      if (password.length < 8) {
        errors.password = 'Password must be at least 8 characters.';
      }
    }
    if (mode === 'signup' && password !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError('');
    setSuccessMsg('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await loginWithEmail(email, password);
      } else if (mode === 'signup') {
        await signUpWithEmail(name, email, password);
        setSuccessMsg('Account created. Please check your inbox to verify your email address.');
      } else {
        await sendResetPassword(email);
        setSuccessMsg('Password reset link sent. Check your email inbox and spam folder.');
      }
    } catch (err) {
      setServerError(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setServerError('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setServerError(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (user && !user.emailVerified) {
    return (
      <div className="min-h-screen bg-[#F7F9F7] flex flex-col justify-center items-center p-6">
        <div className="w-full max-w-md bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-8 space-y-5">
          <div className="flex justify-center">
            <BrandMark size="lg" />
          </div>
          <div className="space-y-2 text-center">
            <h1 className="text-xl font-bold text-[#18352D]">Verify your email address</h1>
            <p className="text-sm text-[#68756E] leading-relaxed">
              We sent a verification link to <strong className="text-[#18352D]">{user.email}</strong>.
              Cloud ledger writes require verified email ownership.
            </p>
          </div>

          {serverError && (
            <div className="p-3 bg-[#FDF2F2] border border-[#E2B4B4] rounded-lg text-xs text-[#991B1B] flex items-start gap-2">
              <IconAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{serverError}</span>
            </div>
          )}
          {successMsg && (
            <div className="p-3 bg-[#F0F4F1] border border-[#137C58]/30 rounded-lg text-xs text-[#137C58] flex items-start gap-2">
              <IconInfo className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={submitting}
              onClick={async () => {
                setSubmitting(true);
                setServerError('');
                try {
                  const verified = await refreshVerification();
                  if (!verified) {
                    setServerError('Email is still unverified. Click the link in your inbox first.');
                  }
                } catch (err) {
                  setServerError(mapFirebaseAuthError(err));
                } finally {
                  setSubmitting(false);
                }
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-[#FFFFFF] bg-[#137C58] hover:bg-[#0F6648] rounded-lg"
            >
              <IconRefresh className="w-4 h-4" />
              <span>I have verified, continue</span>
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={async () => {
                setSubmitting(true);
                try {
                  await resendVerification();
                  setSuccessMsg('Verification email resent.');
                } catch (err) {
                  setServerError(mapFirebaseAuthError(err));
                } finally {
                  setSubmitting(false);
                }
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-[#18352D] bg-[#FFFFFF] border border-[#E5EBE7] hover:bg-[#F0F4F1] rounded-lg"
            >
              <IconMail className="w-4 h-4" />
              <span>Resend verification email</span>
            </button>
          </div>

          <div className="pt-4 border-t border-[#E5EBE7] flex items-center justify-between text-xs text-[#68756E]">
            <button type="button" onClick={logout} className="hover:text-[#18352D] hover:underline">
              Sign out
            </button>
            <button type="button" onClick={handleGoogle} className="hover:text-[#18352D] hover:underline">
              Use Google Sign-In instead
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F9F7] flex flex-col justify-center items-center p-6">
      <div className="w-full max-w-md space-y-5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBackToLanding}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#68756E] hover:text-[#18352D]"
          >
            <IconArrowLeft className="w-4 h-4" />
            <span>Back to home</span>
          </button>
          <BrandMark size="sm" />
        </div>

        <div className="bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-8 space-y-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#18352D]">
              {mode === 'login' && 'Sign in to SplitSmart'}
              {mode === 'signup' && 'Create your student account'}
              {mode === 'forgot' && 'Reset your password'}
            </h1>
            <p className="mt-1.5 text-sm text-[#68756E]">
              {mode === 'login' && 'Access your shared groups, budgets, and settlement ledger.'}
              {mode === 'signup' && 'Start tracking roommate and college group expenses transparently.'}
              {mode === 'forgot' && 'Enter your email address to receive a password reset link.'}
            </p>
          </div>

          {mode !== 'forgot' && (
            <>
              <button
                type="button"
                onClick={handleGoogle}
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-medium text-[#18352D] bg-[#F7F9F7] border border-[#E5EBE7] hover:bg-[#F0F4F1] rounded-lg disabled:opacity-60"
              >
                <svg className="w-4 h-4 text-[#18352D]" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                <span>Continue with Google</span>
              </button>

              <div className="relative flex items-center">
                <div className="flex-grow border-t border-[#E5EBE7]" />
                <span className="px-3 text-xs text-[#68756E]">or use email</span>
                <div className="flex-grow border-t border-[#E5EBE7]" />
              </div>
            </>
          )}

          {serverError && (
            <div className="p-3 bg-[#FDF2F2] border border-[#E2B4B4] rounded-lg text-xs text-[#991B1B] flex items-start gap-2">
              <IconAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{serverError}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-[#F0F4F1] border border-[#137C58]/30 rounded-lg text-xs text-[#137C58] flex items-start gap-2">
              <IconInfo className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label htmlFor="auth-name" className="block text-xs font-medium text-[#18352D] mb-1.5">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  placeholder="Your full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
                />
                {fieldErrors.name && (
                  <p className="mt-1 text-xs text-[#991B1B]">{fieldErrors.name}</p>
                )}
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-[#18352D] mb-1.5">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                placeholder="you@university.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
              />
              {fieldErrors.email && (
                <p className="mt-1 text-xs text-[#991B1B]">{fieldErrors.email}</p>
              )}
            </div>

            {mode !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="auth-password" className="block text-xs font-medium text-[#18352D]">
                    Password
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setFieldErrors({});
                        setServerError('');
                        setSuccessMsg('');
                        onChangeMode('forgot');
                      }}
                      className="text-xs font-medium text-[#137C58] hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    placeholder="Minimum 8 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-3.5 pr-10 py-2.5 text-sm text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#68756E] hover:text-[#18352D]"
                  >
                    {showPassword ? <IconEyeOff className="w-4 h-4" /> : <IconEye className="w-4 h-4" />}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p className="mt-1 text-xs text-[#991B1B]">{fieldErrors.password}</p>
                )}
              </div>
            )}

            {mode === 'signup' && (
              <div>
                <label htmlFor="auth-confirm" className="block text-xs font-medium text-[#18352D] mb-1.5">
                  Confirm Password
                </label>
                <input
                  id="auth-confirm"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm text-[#202B26] bg-[#F7F9F7] border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#137C58]"
                />
                {fieldErrors.confirmPassword && (
                  <p className="mt-1 text-xs text-[#991B1B]">{fieldErrors.confirmPassword}</p>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full px-4 py-2.5 text-sm font-medium text-[#FFFFFF] bg-[#137C58] hover:bg-[#0F6648] rounded-lg disabled:opacity-60"
            >
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Sign In'
                  : mode === 'signup'
                    ? 'Create Account'
                    : 'Send Reset Link'}
            </button>
          </form>

          <div className="pt-4 border-t border-[#E5EBE7] flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#68756E]">
            {mode === 'login' ? (
              <span>
                New to SplitSmart?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setFieldErrors({});
                    setServerError('');
                    setSuccessMsg('');
                    onChangeMode('signup');
                  }}
                  className="font-medium text-[#137C58] hover:underline"
                >
                  Create an account
                </button>
              </span>
            ) : (
              <span>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setFieldErrors({});
                    setServerError('');
                    setSuccessMsg('');
                    onChangeMode('login');
                  }}
                  className="font-medium text-[#137C58] hover:underline"
                >
                  Sign in
                </button>
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center justify-center gap-4 text-xs text-[#68756E]">
          <button
            type="button"
            onClick={() => setLegalDoc('tos')}
            className="hover:text-[#18352D] hover:underline underline-offset-4"
          >
            Terms of Service
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => setLegalDoc('privacy')}
            className="hover:text-[#18352D] hover:underline underline-offset-4"
          >
            Privacy Policy
          </button>
        </div>
      </div>

      <LegalModal docType={legalDoc} onClose={() => setLegalDoc(null)} />
    </div>
  );
}
