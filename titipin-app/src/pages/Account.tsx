import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, MessageSquare, HelpCircle, Globe, LogOut, ChevronRight, Crown, LogIn, Shield, User, CheckCircle2, Check, ArrowUpCircle, KeyRound, Mail, MailCheck, Send, X, Loader2, AlertCircle } from 'lucide-react'
import { useStore } from '../store/useStore'
import { useTranslation } from '../utils/i18n'
import { supabase } from '../lib/supabase'
import { checkForAppUpdate, getInstalledAppVersion, CURRENT_APP_VERSION, type AppVersionInfo } from '../lib/versionService'
import { AppUpdateModal } from '../components/AppUpdateModal'
import { TitipinLogo } from '../components/TitipinLogo'

export function Account() {
  const navigate = useNavigate()
  const { userName, userEmail, isAuthenticated, hasMonthlyPlan, planExpiresAt, logoutUser, language, setLanguage } = useStore()
  const { t } = useTranslation()
  const [isLanguageModalOpen, setIsLanguageModalOpen] = useState(false)
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false)
  const [passwordEmailSent, setPasswordEmailSent] = useState(false)
  const [sentTargetEmail, setSentTargetEmail] = useState('')
  const [passwordLoading, setPasswordLoading] = useState(false)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [manualUpdateInfo, setManualUpdateInfo] = useState<AppVersionInfo | null>(null)
  const [isManualUpdateOpen, setIsManualUpdateOpen] = useState(false)
  const [updateToast, setUpdateToast] = useState<string | null>(null)
  const [currentVersionName, setCurrentVersionName] = useState(CURRENT_APP_VERSION.versionName)

  useEffect(() => {
    getInstalledAppVersion().then((v) => setCurrentVersionName(v.versionName))
  }, [])

  useEffect(() => {
    if (!isLanguageModalOpen && !isPasswordModalOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isPasswordModalOpen && !passwordLoading) setIsPasswordModalOpen(false)
        if (isLanguageModalOpen) setIsLanguageModalOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isLanguageModalOpen, isPasswordModalOpen, passwordLoading])

  const handleLogout = async () => {
    await logoutUser()
    navigate('/auth')
  }

  const handleCheckUpdate = async () => {
    const update = await checkForAppUpdate()
    if (update) {
      setManualUpdateInfo(update)
      setIsManualUpdateOpen(true)
    } else {
      setUpdateToast(
        language === 'en'
          ? `Titipin is up to date (v${currentVersionName}).`
          : `Aplikasi Titipin sudah versi terbaru (v${currentVersionName}).`
      )
      setTimeout(() => setUpdateToast(null), 3500)
    }
  }

  const handleSendPasswordResetEmail = async () => {
    setPasswordError(null)
    let targetEmail = (userEmail || '').trim()

    if (!targetEmail) {
      const { data } = await supabase.auth.getUser()
      targetEmail = (data.user?.email || '').trim()
    }

    if (!targetEmail) {
      setPasswordError(
        language === 'en'
          ? 'Account email not found. Please sign in again.'
          : 'Email akun tidak ditemukan. Silakan masuk kembali.'
      )
      return
    }

    setPasswordLoading(true)
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(targetEmail, {
        redirectTo: 'https://theofilushalim.github.io/Techno-Masterclass/email-confirmed.html?type=recovery',
      })
      if (error) {
        setPasswordError(error.message)
      } else {
        setSentTargetEmail(targetEmail)
        setPasswordEmailSent(true)
      }
    } catch (err: unknown) {
      setPasswordError(err instanceof Error ? err.message : String(err))
    } finally {
      setPasswordLoading(false)
    }
  }

  const menuItems = [
    ...(isAuthenticated
      ? [
          {
            icon: KeyRound,
            label: language === 'en' ? 'Change Password' : 'Ubah Kata Sandi',
            action: () => {
              setPasswordError(null)
              setPasswordEmailSent(false)
              setSentTargetEmail('')
              setIsPasswordModalOpen(true)
            },
          },
        ]
      : []),
    { icon: Bell, label: t('accNotifications'), action: () => navigate('/notifications') },
    { icon: MessageSquare, label: t('accLiveChat'), action: () => navigate('/live-chat') },
    { icon: HelpCircle, label: t('accFaq'), action: () => navigate('/faq') },
    {
      icon: Globe,
      label: t('accLanguage'),
      value: language === 'id' ? 'Bahasa Indonesia' : 'English',
      action: () => setIsLanguageModalOpen(true),
    },
    {
      icon: ArrowUpCircle,
      label: language === 'en' ? 'Check for Updates' : 'Pembaruan Aplikasi',
      value: `v${currentVersionName}`,
      action: handleCheckUpdate,
    },
    ...(isAuthenticated
      ? [{ icon: LogOut, label: t('accLogOut'), action: handleLogout, danger: true }]
      : [{ icon: LogIn, label: t('accSignInBtn'), action: () => navigate('/auth'), highlight: true }]),
  ]

  return (
    <div className="flex flex-col min-h-full bg-white">
      {/* Header */}
      <div className="bg-green-700 px-4 pt-12 pb-8">
        {isAuthenticated ? (
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-green-500 flex items-center justify-center text-white text-2xl font-bold shadow-lg border-2 border-green-300">
              {userName ? userName.charAt(0).toUpperCase() : 'U'}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <p className="text-white text-xl font-bold">{userName}</p>
                <span className="bg-green-600 text-green-100 text-[10px] px-2 py-0.5 rounded-full font-medium flex items-center gap-1">
                  <Shield size={10} /> {t('accVerified')}
                </span>
              </div>
              <p className="text-green-200 text-sm mt-0.5">{userEmail}</p>
            </div>
          </div>
        ) : (
          <div className="text-center py-2">
            <div className="w-16 h-16 rounded-full bg-green-800 text-green-200 flex items-center justify-center mx-auto mb-3">
              <User size={30} />
            </div>
            <h2 className="text-white text-lg font-bold">{t('accNotSignedIn')}</h2>
            <p className="text-green-100 text-xs mt-1 mb-4">
              {t('accNotSignedInSub')}
            </p>
            <button
              type="button"
              onClick={() => navigate('/auth')}
              className="px-6 min-h-[44px] py-2.5 bg-white text-green-800 rounded-xl text-xs font-bold shadow-md hover:bg-green-50 transition-all active:scale-95"
            >
              {t('accSignInBtn')}
            </button>
          </div>
        )}
      </div>

      <div className="flex-1 px-4 py-5 space-y-5">
        {/* Monthly Subscription Membership Pass Card */}
        {hasMonthlyPlan ? (
          <button
            type="button"
            onClick={() => navigate('/subscription')}
            className="w-full text-left rounded-2xl p-4 border transition-all active:scale-[0.99] bg-gradient-to-br from-green-800 via-green-700 to-emerald-800 border-green-600 text-white shadow-md hover:shadow-lg"
          >
            <div className="flex items-start justify-between mb-3">
              <div>
                <div className="flex items-center gap-2 mb-0.5">
                  <Crown size={18} className="text-amber-300" aria-hidden="true" />
                  <p className="text-sm font-bold text-white">{t('accMemberActive')}</p>
                </div>
                <p className="text-xs text-green-100">{t('accMemberDescActive')}</p>
              </div>
              <span className="text-[10px] font-extrabold px-2.5 py-1 rounded-full whitespace-nowrap bg-amber-400 text-amber-950 shadow-xs">
                {t('accMemberBadgeActive')}
              </span>
            </div>

            <div className="pt-3 border-t border-green-600/60 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap text-xs text-green-100">
                <span className="flex items-center gap-1.5 font-medium whitespace-nowrap">
                  <CheckCircle2 size={14} className="text-amber-300 flex-shrink-0" aria-hidden="true" />
                  {language === 'en' ? 'Status:' : 'Status Keanggotaan:'} <strong>{t('txActive')}</strong>
                </span>
                <span className="text-[11px] bg-black/25 text-green-100 px-2 py-0.5 rounded-md font-mono whitespace-nowrap">
                  {t('accOneAccount')}
                </span>
              </div>
              <p className="text-[11px] text-green-100">
                {t('accValidUntil', {
                  date: planExpiresAt
                    ? new Date(planExpiresAt).toLocaleDateString(language === 'en' ? 'en-US' : 'id-ID', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })
                    : language === 'en'
                    ? '30 days from activation'
                    : '30 hari sejak aktivasi',
                })}
              </p>
              <div className="w-full min-h-[44px] py-2 px-3 bg-white/15 hover:bg-white/20 rounded-xl flex items-center justify-between text-xs font-bold text-white transition-colors">
                <span>{language === 'en' ? 'Check your VIP benefits' : 'Cek benefitmu'}</span>
                <ChevronRight size={15} aria-hidden="true" />
              </div>
            </div>
          </button>
        ) : (
          <div className="rounded-2xl p-4 border bg-gray-50 border-gray-200">
            <div className="flex items-start justify-between mb-3">
              <div>
                <div className="flex items-center gap-2 mb-0.5">
                  <Crown size={18} className="text-gray-500" aria-hidden="true" />
                  <p className="text-sm font-bold text-gray-800">{t('accMemberInactive')}</p>
                </div>
                <p className="text-xs text-gray-600">{t('accMemberDescInactive')}</p>
              </div>
              <span className="text-[10px] font-extrabold px-2.5 py-1 rounded-full whitespace-nowrap bg-gray-200 text-gray-700">
                {t('accMemberBadgeInactive')}
              </span>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => navigate('/subscription')}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-white border border-green-200 hover:bg-green-50 flex items-center justify-between text-xs font-bold text-green-700 transition-colors"
              >
                <span>{language === 'en' ? 'View all VIP benefits' : 'Lihat semua benefit VIP'}</span>
                <ChevronRight size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/payment?type=subscription')}
                className="w-full min-h-[44px] py-3 bg-green-700 text-white rounded-xl font-bold text-xs hover:bg-green-800 active:scale-95 transition-all shadow-sm"
              >
                {t('accSubscribeBtn')}
              </button>
            </div>
          </div>
        )}

        {/* Menu items */}
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden divide-y divide-gray-100 shadow-xs">
          {menuItems.map(({ icon: Icon, label, action, danger, highlight, value }: any) => (
            <button
              key={label}
              onClick={action}
              className={`w-full flex items-center justify-between px-4 py-3.5 hover:bg-gray-50 transition-colors ${
                danger
                  ? 'text-red-500'
                  : highlight
                  ? 'text-green-700 font-bold bg-green-50/50'
                  : 'text-gray-700'
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon size={18} className={danger ? 'text-red-400' : highlight ? 'text-green-600' : 'text-gray-400'} />
                <span className="text-sm font-medium">{label}</span>
              </div>
              <div className="flex items-center gap-2">
                {value && <span className="text-xs text-gray-400 font-medium">{value}</span>}
                {!danger && <ChevronRight size={16} className={highlight ? 'text-green-600' : 'text-gray-300'} />}
              </div>
            </button>
          ))}
        </div>

        <div className="flex items-center justify-center gap-2 text-xs text-gray-500 pb-6">
          <TitipinLogo size={18} className="flex-shrink-0" />
          <span>Titipin v{currentVersionName} • Smart Digital Locker</span>
        </div>
      </div>

      {/* Language Selection Dialog / Popup */}
      {isLanguageModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl p-6 w-full max-w-sm shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-green-100 text-green-700 flex items-center justify-center">
                  <Globe size={18} />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-gray-900">
                    {language === 'id' ? 'Pilih Bahasa' : 'Select Language'}
                  </h3>
                  <p className="text-[11px] text-gray-500">
                    {language === 'id' ? 'Preferensi bahasa aplikasi' : 'Application language preference'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsLanguageModalOpen(false)}
                aria-label="Tutup"
                className="w-11 h-11 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center transition-colors flex-shrink-0"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-2.5 pt-1">
              {[
                {
                  code: 'id' as const,
                  label: 'Bahasa Indonesia',
                  desc: 'Bahasa Indonesia (ID)',
                  badge: 'ID',
                },
                {
                  code: 'en' as const,
                  label: 'English',
                  desc: 'English (US)',
                  badge: 'EN',
                },
              ].map((opt) => {
                const isSelected = language === opt.code
                return (
                  <button
                    key={opt.code}
                    onClick={() => {
                      setLanguage(opt.code)
                      setIsLanguageModalOpen(false)
                    }}
                    className={`w-full flex items-center justify-between p-3.5 rounded-2xl border-2 transition-all ${
                      isSelected
                        ? 'border-green-600 bg-green-50/70 text-green-900 font-bold shadow-xs'
                        : 'border-gray-200 bg-white hover:border-gray-300 text-gray-700'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-extrabold tracking-wider ${
                          isSelected ? 'bg-green-700 text-white' : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {opt.badge}
                      </span>
                      <div className="text-left">
                        <p className="text-sm font-bold text-gray-900">{opt.label}</p>
                        <p className="text-xs text-gray-500">{opt.desc}</p>
                      </div>
                    </div>
                    {isSelected ? (
                      <div className="w-6 h-6 rounded-full bg-green-600 text-white flex items-center justify-center shadow-xs">
                        <Check size={14} className="stroke-[3]" />
                      </div>
                    ) : (
                      <div className="w-5 h-5 rounded-full border-2 border-gray-300" />
                    )}
                  </button>
                )
              })}
            </div>

            <button
              onClick={() => setIsLanguageModalOpen(false)}
              className="w-full mt-2 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs rounded-xl transition-all"
            >
              {language === 'id' ? 'Batal' : 'Cancel'}
            </button>
          </div>
        </div>
      )}

      {/* Change Password Modal (Email Verification Flow) */}
      {isPasswordModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl p-6 w-full max-w-sm shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-green-100 text-green-700 flex items-center justify-center">
                  {passwordEmailSent ? <MailCheck size={17} /> : <KeyRound size={17} />}
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-gray-900">
                    {language === 'en' ? 'Change Password' : 'Ubah Kata Sandi'}
                  </h3>
                  <p className="text-[11px] text-gray-500">
                    {passwordEmailSent
                      ? language === 'en'
                        ? 'Check your email inbox'
                        : 'Periksa kotak masuk email Anda'
                      : language === 'en'
                      ? 'Email verification required for security'
                      : 'Verifikasi email diperlukan demi keamanan'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsPasswordModalOpen(false)}
                aria-label="Tutup"
                className="w-11 h-11 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center transition-colors flex-shrink-0"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            {passwordError && (
              <div className="flex items-start gap-2 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl p-3 text-xs">
                <AlertCircle size={15} className="flex-shrink-0 mt-0.5" />
                <span>{passwordError}</span>
              </div>
            )}

            {passwordEmailSent ? (
              <div className="space-y-4 pt-1">
                <div className="flex flex-col items-center text-center space-y-2.5">
                  <div className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
                    <MailCheck size={26} />
                  </div>
                  <h4 className="font-bold text-sm text-gray-900">
                    {language === 'en' ? 'Verification Link Sent' : 'Tautan Verifikasi Terkirim'}
                  </h4>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    {language === 'en' ? (
                      <>
                        A password reset verification link has been sent to{' '}
                        <span className="font-semibold text-gray-900">{sentTargetEmail || userEmail}</span>.
                        Open your inbox or spam folder and click the link to return to Titipin and set your new password.
                      </>
                    ) : (
                      <>
                        Tautan verifikasi ubah kata sandi telah dikirim ke{' '}
                        <span className="font-semibold text-gray-900">{sentTargetEmail || userEmail}</span>.
                        Silakan cek kotak masuk atau folder spam email Anda, lalu klik tautan tersebut untuk kembali ke aplikasi dan mengatur kata sandi baru.
                      </>
                    )}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setIsPasswordModalOpen(false)}
                  className="w-full py-3 bg-green-700 hover:bg-green-800 text-white font-bold text-xs rounded-xl transition-all shadow-sm"
                >
                  {language === 'en' ? 'Got It' : 'Mengerti'}
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-green-50/70 border border-green-200/80 rounded-2xl p-3.5 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-green-900">
                    <Shield size={14} className="text-green-700 flex-shrink-0" />
                    <span>
                      {language === 'en' ? 'Account Verification' : 'Verifikasi Keamanan Akun'}
                    </span>
                  </div>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    {language === 'en'
                      ? 'To protect your account, we will send a verification link to your registered email address. After clicking the link, you will automatically return to the app to set a new password.'
                      : 'Demi keamanan akun, kami akan mengirimkan tautan verifikasi ke email akun Anda. Setelah klik tautan di email, Anda akan otomatis kembali ke aplikasi untuk mengatur kata sandi baru.'}
                  </p>
                  <div className="flex items-center gap-2 bg-white border border-green-200 rounded-xl px-3 py-2 text-xs text-gray-800 font-medium">
                    <Mail size={14} className="text-green-700 flex-shrink-0" />
                    <span className="truncate">{userEmail}</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={handleSendPasswordResetEmail}
                    disabled={passwordLoading}
                    className="w-full py-3 bg-green-700 hover:bg-green-800 disabled:opacity-60 text-white font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-2 shadow-sm"
                  >
                    {passwordLoading ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Send size={14} />
                    )}
                    {passwordLoading
                      ? language === 'en'
                        ? 'Sending Verification Link...'
                        : 'Mengirim Tautan Verifikasi...'
                      : language === 'en'
                      ? 'Send Verification Link'
                      : 'Kirim Tautan Verifikasi'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPasswordModalOpen(false)}
                    disabled={passwordLoading}
                    className="w-full py-2.5 bg-gray-100 hover:bg-gray-200 disabled:opacity-60 text-gray-700 font-bold text-xs rounded-xl transition-all"
                  >
                    {language === 'en' ? 'Cancel' : 'Batal'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Manual Check Update Modal */}
      {manualUpdateInfo && (
        <AppUpdateModal
          updateInfo={manualUpdateInfo}
          isOpen={isManualUpdateOpen}
          onClose={() => setIsManualUpdateOpen(false)}
        />
      )}

      {/* Update Status Toast Notification */}
      {updateToast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[9999] bg-gray-900/90 text-white text-xs font-medium px-4 py-2.5 rounded-full shadow-lg backdrop-blur-xs flex items-center gap-2 border border-white/10 animate-fade-in whitespace-nowrap">
          <CheckCircle2 size={16} className="text-emerald-400" />
          <span>{updateToast}</span>
        </div>
      )}
    </div>
  )
}
