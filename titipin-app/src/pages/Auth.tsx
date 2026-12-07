import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { ArrowLeft, Mail, Lock, User, Eye, EyeOff, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react'
import { useStore } from '../store/useStore'
import { supabase, loadLastLoginEmail } from '../lib/supabase'
import { TitipinLogo } from '../components/TitipinLogo'

export function Auth() {
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string })?.from || '/'

  const { loginUser, registerUser, logoutUser, isAuthenticated } = useStore()

  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot' | 'reset'>('signin')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const resetFields = () => {
    setFullName('')
    setEmail('')
    setPassword('')
    setConfirmPassword('')
    setShowPassword(false)
    setShowConfirmPassword(false)
    setErrorMessage(null)
    setSuccessMessage(null)
  }

  // Clear fields on navigation and prefill last remembered email for Sign In convenience
  useEffect(() => {
    let active = true
    resetFields()
    const params = new URLSearchParams(location.search)
    if (params.get('reset') === '1') {
      setMode('reset')
      setSuccessMessage('Silakan masukkan kata sandi baru untuk akun Anda.')
    } else if (params.get('password_updated') === '1') {
      setMode('signin')
      setSuccessMessage(
        'Kata sandi berhasil diperbarui! Sesi sebelumnya telah dikeluarkan, silakan masuk kembali menggunakan kata sandi baru Anda.'
      )
      loadLastLoginEmail().then((savedEmail) => {
        if (active && savedEmail) setEmail(savedEmail)
      })
    } else if (params.get('verified') === '1') {
      setMode('signin')
      setSuccessMessage('Email berhasil dikonfirmasi! Silakan masuk dengan email dan kata sandi Anda.')
      loadLastLoginEmail().then((savedEmail) => {
        if (active && savedEmail) setEmail(savedEmail)
      })
    } else {
      loadLastLoginEmail().then((savedEmail) => {
        if (active && savedEmail) setEmail(savedEmail)
      })
    }
    return () => {
      active = false
      resetFields()
    }
  }, [location.pathname, location.search])

  const handleTabChange = (newMode: 'signin' | 'signup') => {
    if (location.search) {
      navigate('/auth', { replace: true })
    }
    setMode(newMode)
    resetFields()
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)
    setSuccessMessage(null)

    if (mode === 'forgot') {
      if (!email.trim()) {
        setErrorMessage('Please enter your registered email address.')
        return
      }
      setIsLoading(true)
      try {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: 'https://theofilushalim.github.io/Techno-Masterclass/email-confirmed.html?type=recovery',
        })
        if (error) {
          setErrorMessage(error.message)
        } else {
          setSuccessMessage(
            `Tautan reset kata sandi telah dikirim ke ${email.trim()}. Silakan cek kotak masuk atau folder spam email Anda.`
          )
        }
      } catch (err: unknown) {
        setErrorMessage(err instanceof Error ? err.message : String(err))
      } finally {
        setIsLoading(false)
      }
      return
    }

    if (mode === 'reset') {
      if (password.length < 6) {
        setErrorMessage('Kata sandi baru minimal 6 karakter.')
        return
      }
      if (password !== confirmPassword) {
        setErrorMessage('Konfirmasi kata sandi tidak cocok.')
        return
      }
      setIsLoading(true)
      try {
        const { error } = await supabase.auth.updateUser({ password })
        if (error) {
          if (error.message.toLowerCase().includes('different from the old password')) {
            setErrorMessage('Kata sandi baru harus berbeda dari kata sandi sebelumnya.')
          } else {
            setErrorMessage(error.message)
          }
        } else {
          // Sign out sesi lama/recovery dengan rapi agar user login ulang menggunakan kata sandi baru
          await logoutUser()
          setPassword('')
          setConfirmPassword('')
          navigate('/auth?password_updated=1', { replace: true })
        }
      } catch (err: unknown) {
        setErrorMessage(err instanceof Error ? err.message : String(err))
      } finally {
        setIsLoading(false)
      }
      return
    }

    if (!email || !password) {
      setErrorMessage('Please fill in all required fields.')
      return
    }

    if (mode === 'signup' && !fullName.trim()) {
      setErrorMessage('Please enter your full name.')
      return
    }

    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters.')
      return
    }

    setIsLoading(true)

    try {
      if (mode === 'signin') {
        const res = await loginUser(email, password)
        if (res.success) {
          resetFields()
          setSuccessMessage('Login successful! Redirecting...')
          setTimeout(() => navigate(from, { replace: true }), 700)
        } else {
          setErrorMessage(res.error || 'Failed to sign in. Please check your credentials.')
        }
      } else {
        const res = await registerUser(fullName, email, password)
        if (res.success) {
          setSuccessMessage(
            `Registrasi berhasil! Tautan konfirmasi telah dikirim ke ${email}. Silakan buka email Anda, klik konfirmasi, lalu Sign In di tab Sign In.`
          )
          setMode('signin')
        } else {
          setErrorMessage(res.error || 'Gagal mendaftarkan akun.')
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      setErrorMessage(msg)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex flex-col min-h-full bg-white">
      {/* Header */}
      <div className="bg-green-700 px-4 pt-12 pb-8 text-white relative">
        <div className="flex items-center gap-3 mb-4">
          {(isAuthenticated || mode === 'forgot' || mode === 'reset') && (
            <button
              type="button"
              onClick={() => {
                if (mode === 'forgot' || mode === 'reset') {
                  resetFields()
                  setMode('signin')
                  if (location.search) {
                    navigate('/auth', { replace: true })
                  }
                } else {
                  resetFields()
                  navigate(-1)
                }
              }}
              aria-label="Kembali"
              className="w-11 h-11 rounded-full bg-green-800/80 hover:bg-green-900 flex items-center justify-center transition-colors flex-shrink-0"
            >
              <ArrowLeft size={18} className="text-white" aria-hidden="true" />
            </button>
          )}
          <div className="flex items-center gap-2.5">
            <TitipinLogo size={32} className="shadow-xs ring-1 ring-white/25 rounded-[7px]" />
            <span className="text-sm font-bold tracking-wide text-white">
              Titipin
            </span>
          </div>
        </div>

        <h1 className="text-2xl font-bold tracking-tight">
          {mode === 'signin'
            ? 'Welcome Back'
            : mode === 'signup'
            ? 'Create an Account'
            : mode === 'forgot'
            ? 'Forgot Password'
            : 'Set New Password'}
        </h1>
        <p className="text-green-100 text-xs mt-1">
          {mode === 'signin'
            ? 'Sign in to access your digital lockers, bookings, and subscription'
            : mode === 'signup'
            ? 'Register to start renting smart IoT lockers across Surabaya'
            : mode === 'forgot'
            ? 'Enter your email address and we will send you a password reset link'
            : 'Choose a strong new password for your Titipin account'}
        </p>

        {/* Tab switch */}
        {(mode === 'signin' || mode === 'signup') && (
          <div className="flex p-1 bg-green-800/80 backdrop-blur rounded-2xl mt-5">
            <button
              type="button"
              onClick={() => handleTabChange('signin')}
              className={`flex-1 min-h-[44px] py-2 text-xs font-bold rounded-xl transition-all ${
                mode === 'signin' ? 'bg-white text-green-800 shadow-sm' : 'text-green-100 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('signup')}
              className={`flex-1 min-h-[44px] py-2 text-xs font-bold rounded-xl transition-all ${
                mode === 'signup' ? 'bg-white text-green-800 shadow-sm' : 'text-green-100 hover:text-white'
              }`}
            >
              Sign Up
            </button>
          </div>
        )}
      </div>

      {/* Form Content */}
      <div className="flex-1 px-5 py-6">
        {/* Error Alert */}
        {errorMessage && (
          <div className="mb-4 bg-red-50 border border-red-200 rounded-2xl p-3 flex items-start gap-2.5 text-xs text-red-700 animate-in fade-in">
            <AlertCircle size={16} className="text-red-500 flex-shrink-0 mt-0.5" />
            <div className="flex-1">{errorMessage}</div>
          </div>
        )}

        {/* Success Alert */}
        {successMessage && (
          <div className="mb-4 bg-emerald-50 border border-emerald-200 rounded-2xl p-3 flex items-start gap-2.5 text-xs text-emerald-800 animate-in fade-in">
            <CheckCircle2 size={16} className="text-emerald-600 flex-shrink-0 mt-0.5" />
            <div className="flex-1">{successMessage}</div>
          </div>
        )}

        <form key={mode} onSubmit={handleSubmit} autoComplete={mode === 'signin' ? 'on' : 'off'} className="space-y-4">
          {mode === 'signup' && (
            <div>
              <label htmlFor="auth-fullname" className="block text-xs font-bold text-gray-700 mb-1">Full Name</label>
              <div className="relative">
                <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" aria-hidden="true" />
                <input
                  id="auth-fullname"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                  autoComplete="off"
                  className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-green-600 focus:bg-white transition-all"
                  required={mode === 'signup'}
                />
              </div>
            </div>
          )}

          {mode !== 'reset' && (
            <div>
              <label htmlFor="auth-email" className="block text-xs font-bold text-gray-700 mb-1">Email Address</label>
              <div className="relative">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" aria-hidden="true" />
                <input
                  id="auth-email"
                  type="email"
                  name="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  autoComplete={mode === 'signin' ? 'email' : 'off'}
                  className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-green-600 focus:bg-white transition-all"
                  required
                />
              </div>
            </div>
          )}

          {mode !== 'forgot' && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="auth-password" className="block text-xs font-bold text-gray-700">
                  {mode === 'reset' ? 'New Password' : 'Password'}
                </label>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMessage(null)
                      setSuccessMessage(null)
                      setMode('forgot')
                    }}
                    className="text-xs font-semibold text-green-700 hover:text-green-800 hover:underline py-1"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" aria-hidden="true" />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  className="w-full pl-10 pr-12 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-green-600 focus:bg-white transition-all"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label="Toggle password visibility"
                  className="absolute right-0.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 w-11 h-11 flex items-center justify-center rounded-xl"
                >
                  {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                </button>
              </div>
              <p className="text-[11px] text-gray-500 mt-1">Minimum 6 characters</p>
            </div>
          )}

          {mode === 'reset' && (
            <div>
              <label htmlFor="auth-confirm-password" className="block text-xs font-bold text-gray-700 mb-1">Confirm New Password</label>
              <div className="relative">
                <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" aria-hidden="true" />
                <input
                  id="auth-confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  className="w-full pl-10 pr-12 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-green-600 focus:bg-white transition-all"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  aria-label="Toggle confirm password visibility"
                  className="absolute right-0.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 w-11 h-11 flex items-center justify-center rounded-xl"
                >
                  {showConfirmPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                </button>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3.5 bg-green-700 hover:bg-green-800 active:scale-98 text-white rounded-xl font-bold text-sm transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {isLoading ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                <span>Processing...</span>
              </>
            ) : mode === 'signin' ? (
              'Sign In'
            ) : mode === 'signup' ? (
              'Create Account'
            ) : mode === 'forgot' ? (
              'Send Reset Link'
            ) : (
              'Save New Password'
            )}
          </button>

          {(mode === 'forgot' || mode === 'reset') && (
            <button
              type="button"
              onClick={() => {
                setErrorMessage(null)
                setSuccessMessage(null)
                setMode('signin')
                if (location.search) {
                  navigate('/auth', { replace: true })
                }
              }}
              className="w-full py-2.5 text-xs font-bold text-gray-500 hover:text-gray-800 transition-colors"
            >
              Back to Sign In
            </button>
          )}
        </form>

        {(mode === 'signin' || mode === 'signup') && (
          <p className="text-center text-[11px] text-gray-400 mt-6 leading-relaxed">
            {mode === 'signin' ? 'By signing in' : 'By signing up'}, you agree to Titipin Terms of Service and Privacy Policy.
          </p>
        )}
      </div>
    </div>
  )
}
