import React, { useState } from 'react';
import { Eye, EyeOff, ArrowRight, Phone, Mail, KeyRound, ChefHat } from 'lucide-react';
import { apiRequest, setAuthToken } from '../lib/api';
import { SUPPORTED_LANGUAGES } from '../lib/languages';
import type { User } from '../types';

type AuthMode = 'login' | 'register' | 'phone' | 'forgot';

interface AuthViewProps {
  onAuthenticated: (user: User) => void;
  googleOAuthConfigured: boolean;
  smsProviderConfigured: boolean;
}

export function AuthView({
  onAuthenticated,
  googleOAuthConfigured,
  smsProviderConfigured,
}: AuthViewProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('English');
  const [dietaryPreference, setDietaryPreference] = useState('Vegetarian');
  const [phone, setPhone] = useState('+91');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError('');
    setNotice('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await apiRequest<{ token: string; user: User }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        setAuthToken(res.token);
        onAuthenticated(res.user);
      } else if (mode === 'register') {
        const res = await apiRequest<{ token: string; user: User }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            name,
            email,
            password,
            preferred_language: preferredLanguage,
            dietary_preference: dietaryPreference,
          }),
        });
        setAuthToken(res.token);
        onAuthenticated(res.user);
      } else if (mode === 'forgot') {
        const res = await apiRequest<{ message: string }>('/api/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email }),
        });
        setNotice(res.message);
      } else if (mode === 'phone') {
        if (!otpSent) {
          const res = await apiRequest<{ message: string }>('/api/auth/phone/send-otp', {
            method: 'POST',
            body: JSON.stringify({ phone }),
          });
          setOtpSent(true);
          setNotice(res.message);
        } else {
          const res = await apiRequest<{ token: string; user: User }>('/api/auth/phone/verify-otp', {
            method: 'POST',
            body: JSON.stringify({ phone, code: otpCode }),
          });
          setAuthToken(res.token);
          onAuthenticated(res.user);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleNotice = () => {
    setError('');
    if (!googleOAuthConfigured) {
      setNotice(
        'Google Sign-In requires GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in server secrets. You can create an account right away using email and password.'
      );
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F2] grid lg:grid-cols-12">
      {/* Left culinary photography column */}
      <div className="relative hidden lg:flex lg:col-span-5 xl:col-span-6 overflow-hidden bg-[#1E4D38]">
        <img
          src="/src/assets/images/auth_culinary_panel_1798613302551.jpg"
          alt="Fresh Indian cooking ingredients arranged on cream stone countertop"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#16231B]/85 via-[#16231B]/35 to-[#16231B]/15" />
        <div className="relative z-10 flex flex-col justify-between p-10 xl:p-14 text-[#FAF8F2] w-full">
          <div className="flex items-center gap-2.5">
            <ChefHat className="w-6 h-6 text-[#F5B08B]" strokeWidth={1.8} />
            <span className="font-display text-xl font-semibold tracking-tight">SmartChef AI</span>
          </div>

          <div className="max-w-lg">
            <p className="text-sm font-medium text-[#DDECE0] mb-3">
              Discover. Cook. Eat Healthy.
            </p>
            <h1 className="font-display text-4xl xl:text-5xl font-semibold leading-[1.12] text-white">
              Plan everyday meals in your language with what is already in your kitchen.
            </h1>
            <p className="mt-5 text-sm leading-relaxed text-[#E9ECE8]">
              Generate recipes from home ingredients, converse in 10 Indian languages, organize weekly meal plans with shopping lists, and track daily nutrition grounded in trusted kitchen guides.
            </p>
            <p className="mt-6 text-xs text-[#D5E1D8]">
              English · ಕನ್ನಡ · हिन्दी · मराठी · தமிழ் · తెలుగు · മലയാളം · বাংলা · ગુજરાતી · ਪੰਜਾਬੀ
            </p>
          </div>
        </div>
      </div>

      {/* Right authentication panel */}
      <div className="lg:col-span-7 xl:col-span-6 flex items-center justify-center p-6 sm:p-10 lg:p-14">
        <div className="w-full max-w-[440px]">
          <div className="flex items-center gap-2 lg:hidden mb-8">
            <ChefHat className="w-6 h-6 text-[#C85116]" strokeWidth={1.8} />
            <span className="font-display text-xl font-semibold text-[#1C241E]">SmartChef AI</span>
          </div>

          <h2 className="font-display text-3xl font-semibold text-[#1C241E]">
            {mode === 'login' && 'Sign in to your kitchen'}
            {mode === 'register' && 'Create your free account'}
            {mode === 'phone' && 'Sign in with phone OTP'}
            {mode === 'forgot' && 'Reset your password'}
          </h2>
          <p className="mt-2 text-sm text-[#4F5A51]">
            {mode === 'login' && 'Access your saved recipes, conversations, meal plans, and nutrition logs.'}
            {mode === 'register' && 'Your personal recipes and meal plans stay private to your account.'}
            {mode === 'phone' && 'Verify your mobile number with a one-time SMS passcode.'}
            {mode === 'forgot' && 'Enter your email address to request a password reset link.'}
          </p>

          {/* Mode tabs */}
          <div className="mt-6 flex items-center gap-1 p-1 bg-[#F4F2EA] border border-[#E3DFD3] rounded-lg">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'login' ? 'bg-white text-[#1C241E] shadow-xs' : 'text-[#4F5A51] hover:text-[#1C241E]'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'register' ? 'bg-white text-[#1C241E] shadow-xs' : 'text-[#4F5A51] hover:text-[#1C241E]'
              }`}
            >
              Create account
            </button>
            <button
              type="button"
              onClick={() => switchMode('phone')}
              className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'phone' ? 'bg-white text-[#1C241E] shadow-xs' : 'text-[#4F5A51] hover:text-[#1C241E]'
              }`}
            >
              Phone OTP
            </button>
          </div>

          {error && (
            <div className="mt-5 px-4 py-3 rounded-lg bg-[#FDF2EE] border border-[#F0C8B8] text-sm text-[#9B3409]">
              {error}
            </div>
          )}
          {notice && (
            <div className="mt-5 px-4 py-3 rounded-lg bg-[#E8F1E8] border border-[#C6DEC8] text-sm text-[#1E4D38]">
              {notice}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-[#1C241E] mb-1.5">Full name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Sneha Devarmani"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-white border border-[#E3DFD3] focus:outline-none focus:border-[#2D6A4F] focus:ring-2 focus:ring-[#E8F1E8]"
                />
              </div>
            )}

            {(mode === 'login' || mode === 'register' || mode === 'forgot') && (
              <div>
                <label className="block text-xs font-medium text-[#1C241E] mb-1.5">Email address</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#6B756D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-lg bg-white border border-[#E3DFD3] focus:outline-none focus:border-[#2D6A4F] focus:ring-2 focus:ring-[#E8F1E8]"
                  />
                </div>
              </div>
            )}

            {(mode === 'login' || mode === 'register') && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-medium text-[#1C241E]">Password</label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-xs font-medium text-[#2D6A4F] hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#6B756D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={mode === 'register' ? 8 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter your password'}
                    className="w-full pl-10 pr-10 py-2.5 text-sm rounded-lg bg-white border border-[#E3DFD3] focus:outline-none focus:border-[#2D6A4F] focus:ring-2 focus:ring-[#E8F1E8]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B756D] hover:text-[#1C241E]"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {mode === 'register' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#1C241E] mb-1.5">Language</label>
                  <select
                    value={preferredLanguage}
                    onChange={(e) => setPreferredLanguage(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm rounded-lg bg-white border border-[#E3DFD3] focus:outline-none focus:border-[#2D6A4F]"
                  >
                    {SUPPORTED_LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.label} ({l.native})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1C241E] mb-1.5">Diet preference</label>
                  <select
                    value={dietaryPreference}
                    onChange={(e) => setDietaryPreference(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm rounded-lg bg-white border border-[#E3DFD3] focus:outline-none focus:border-[#2D6A4F]"
                  >
                    <option value="Vegetarian">Vegetarian</option>
                    <option value="Non-Vegetarian">Non-Vegetarian</option>
                    <option value="Vegan">Vegan</option>
                    <option value="Jain">Jain</option>
                  </select>
                </div>
              </div>
            )}

            {mode === 'phone' && (
              <>
                {!smsProviderConfigured && (
                  <p className="text-xs text-[#4F5A51] bg-[#F4F2EA] border border-[#E3DFD3] rounded-lg px-3 py-2.5">
                    Live SMS delivery requires Twilio credentials (<span className="font-mono">TWILIO_ACCOUNT_SID</span>, <span className="font-mono">TWILIO_AUTH_TOKEN</span>, <span className="font-mono">TWILIO_FROM_NUMBER</span>) configured on the server.
                  </p>
                )}
                <div>
                  <label className="block text-xs font-medium text-[#1C241E] mb-1.5">Phone number</label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[#6B756D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+919876543210"
                      className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-lg bg-white border border-[#E3DFD3] focus:outline-none focus:border-[#2D6A4F]"
                    />
                  </div>
                </div>
                {otpSent && (
                  <div>
                    <label className="block text-xs font-medium text-[#1C241E] mb-1.5">6-digit code</label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="123456"
                      className="w-full px-3.5 py-2.5 text-sm font-mono tracking-widest rounded-lg bg-white border border-[#E3DFD3] focus:outline-none focus:border-[#2D6A4F]"
                    />
                  </div>
                )}
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-[#C85116] hover:bg-[#AE430E] disabled:opacity-60 text-white text-sm font-medium transition-colors flex items-center justify-center gap-2"
            >
              <span>
                {loading
                  ? 'Please wait…'
                  : mode === 'login'
                  ? 'Sign in'
                  : mode === 'register'
                  ? 'Create account'
                  : mode === 'forgot'
                  ? 'Send reset request'
                  : otpSent
                  ? 'Verify code & sign in'
                  : 'Send verification code'}
              </span>
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          {mode !== 'forgot' && (
            <div className="mt-6 pt-6 border-t border-[#E3DFD3]">
              <button
                type="button"
                onClick={handleGoogleNotice}
                className="w-full py-2.5 px-4 rounded-lg bg-white border border-[#E3DFD3] hover:bg-[#F4F2EA] text-[#1C241E] text-sm font-medium transition-colors"
              >
                Continue with Google
              </button>
            </div>
          )}

          {mode === 'forgot' && (
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="mt-5 text-xs font-medium text-[#2D6A4F] hover:underline"
            >
              Back to sign in
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
