import React, { useState } from 'react';
import { doc, setDoc, updateDoc } from 'firebase/firestore';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { logAudit } from '../lib/firestoreHelpers';
import { t } from '../lib/i18n';
import { Language } from '../types/domain';

interface AuthGateProps {
  onComplete?: () => void;
  requireClientProfile?: boolean;
}

export function AuthGate({ onComplete, requireClientProfile = true }: AuthGateProps) {
  const {
    firebaseUser,
    clientProfile,
    language,
    signInWithGoogle,
    refreshProfiles,
    authError,
    clearAuthError,
  } = useAuth();
  const isFr = language === 'fr';

  const [firstName, setFirstName] = useState(clientProfile?.firstName || '');
  const [lastName, setLastName] = useState(clientProfile?.lastName || '');
  const [country, setCountry] = useState(clientProfile?.country || '');
  const [phone, setPhone] = useState(clientProfile?.phone || '');
  const [whatsapp, setWhatsapp] = useState(clientProfile?.whatsapp || '');
  const [prefLang, setPrefLang] = useState<Language>(clientProfile?.preferredLanguage || language);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  if (!firebaseUser) {
    return (
      <div className="max-w-lg mx-auto my-12 sm:my-16 px-4 sm:px-6">
        <div className="bg-[#FFFFFF] rounded-2xl border border-[#E4DFD4] shadow-sm overflow-hidden">
          <div className="navy-brand-surface px-8 py-6 text-center">
            <span
              aria-hidden="true"
              className="inline-flex w-11 h-11 rounded-lg bg-white/10 border border-[#D4B77A]/50 items-center justify-center text-sm font-bold tracking-wider text-[#D4B77A] mb-3"
            >
              BM
            </span>
            <p className="text-xs font-medium text-[#D4B77A]">
              {t(language, 'brandFull')}
            </p>
          </div>
          <div className="p-8 sm:p-10 text-center">
            <h1 className="font-display-agency text-2xl sm:text-3xl text-[#0B1B33] mb-3">
              {t(language, 'navLogin')}
            </h1>
            <p className="text-sm text-[#3A4A60] leading-relaxed mb-8">
              {t(language, 'signInPrompt')}
            </p>
            {authError && (
              <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 text-start">
                {authError}
                <button onClick={clearAuthError} className="ms-2 underline cursor-pointer">
                  {isFr ? 'Fermer' : 'إغلاق'}
                </button>
              </div>
            )}
            <button
              onClick={signInWithGoogle}
              className="agency-btn-primary w-full py-3.5 px-5 rounded-lg text-sm font-semibold cursor-pointer min-h-[46px]"
            >
              {t(language, 'signInGoogle')}
            </button>
            <p className="mt-6 text-xs text-[#5F6F84] leading-relaxed">
              {t(language, 'verifiedEmailHint')}
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!firebaseUser.emailVerified) {
    return (
      <div className="max-w-lg mx-auto my-16 px-4 sm:px-6">
        <div className="bg-[#FFFFFF] rounded-2xl border border-[#E4DFD4] shadow-sm p-8 sm:p-10 text-center">
          <h2 className="font-display-agency text-2xl text-[#0B1B33] mb-3">
            {t(language, 'emailVerificationRequired')}
          </h2>
          <p className="text-sm text-[#3A4A60] leading-relaxed">
            {t(language, 'emailVerificationDesc')}
          </p>
        </div>
      </div>
    );
  }

  if (requireClientProfile && !clientProfile) {
    const handleSave = async (e: React.FormEvent) => {
      e.preventDefault();
      setFormError('');
      if (!firstName.trim() || !lastName.trim() || country.trim().length < 2) {
        setFormError(
          isFr
            ? 'Le prénom, le nom et le pays sont obligatoires.'
            : 'الاسم الأول واللقب والدولة حقول إجبارية.',
        );
        return;
      }
      setSaving(true);
      const now = new Date().toISOString();
      try {
        await setDoc(doc(db, 'clients', firebaseUser.uid), {
          uid: firebaseUser.uid,
          firstName: firstName.trim().slice(0, 100),
          lastName: lastName.trim().slice(0, 100),
          country: country.trim().slice(0, 100),
          email: firebaseUser.email || '',
          emailVerified: true,
          phone: phone.trim().slice(0, 40),
          whatsapp: whatsapp.trim().slice(0, 40),
          preferredLanguage: prefLang,
          createdAt: now,
          updatedAt: now,
        });
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          displayName: `${firstName.trim()} ${lastName.trim()}`.slice(0, 160),
          preferredLanguage: prefLang,
          emailVerified: true,
          updatedAt: now,
        });
        await logAudit({
          action: 'CLIENT_PROFILE_REGISTERED',
          entityType: 'clients',
          entityId: firebaseUser.uid,
          detail: `Completed registration profile for ${country.trim()}.`,
        });
        await refreshProfiles();
        onComplete?.();
      } catch (err) {
        setFormError(
          err instanceof Error
            ? err.message
            : isFr
              ? 'Impossible d’enregistrer le profil.'
              : 'تعذّر حفظ البيانات.',
        );
        handleFirestoreError(err, OperationType.WRITE, `clients/${firebaseUser.uid}`);
      } finally {
        setSaving(false);
      }
    };

    return (
      <div className="max-w-xl mx-auto my-10 sm:my-12 px-4 sm:px-6">
        <div className="bg-[#FFFFFF] rounded-2xl border border-[#E4DFD4] shadow-sm p-6 sm:p-10">
          <div className="flex items-center gap-2 text-xs font-medium text-[#8C6A2E] mb-3">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span className="truncate">
              {t(language, 'verifiedEmailBadge')} · {firebaseUser.email}
            </span>
          </div>
          <h1 className="font-display-agency text-2xl sm:text-3xl text-[#0B1B33] mb-2">
            {t(language, 'completeProfileTitle')}
          </h1>
          <p className="text-sm text-[#3A4A60] mb-8">{t(language, 'completeProfileDesc')}</p>
          <form onSubmit={handleSave} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#0B1B33] mb-1.5">
                  {t(language, 'firstName')} *
                </label>
                <input
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="agency-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0B1B33] mb-1.5">
                  {t(language, 'lastName')} *
                </label>
                <input
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="agency-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0B1B33] mb-1.5">
                {t(language, 'country')} *
              </label>
              <input
                required
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder={t(language, 'countryPlaceholder')}
                className="agency-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#0B1B33] mb-1.5">
                  {t(language, 'phone')}
                </label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="agency-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0B1B33] mb-1.5">
                  {t(language, 'whatsapp')}
                </label>
                <input
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  className="agency-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0B1B33] mb-1.5">
                {t(language, 'preferredLanguage')}
              </label>
              <select
                value={prefLang}
                onChange={(e) => setPrefLang(e.target.value as Language)}
                className="agency-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
              >
                <option value="ar">العربية</option>
                <option value="fr">Français</option>
              </select>
            </div>
            {formError && <p className="text-xs text-red-700">{formError}</p>}
            <button
              type="submit"
              disabled={saving}
              className="agency-btn-primary w-full py-3.5 rounded-lg text-sm font-semibold disabled:opacity-60 cursor-pointer min-h-[46px]"
            >
              {saving ? t(language, 'saving') : t(language, 'saveProfile')}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return null;
}
