import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
import { auth, db, emailToAllowlistKey, googleProvider, testConnection, handleFirestoreError, OperationType } from '../lib/firebase';
import { ClientProfile, FOUNDER_EMAIL, Language, UserProfile, UserRole } from '../types/domain';
import { isRtl } from '../lib/i18n';

interface AuthContextValue {
  firebaseUser: User | null;
  userProfile: UserProfile | null;
  clientProfile: ClientProfile | null;
  authReady: boolean;
  role: UserRole;
  isFounder: boolean;
  isAdmin: boolean;
  isTeamMember: boolean;
  allowlistDebug: string;
  language: Language;
  setLanguage: (lang: Language) => void;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfiles: () => Promise<void>;
  authError: string | null;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [clientProfile, setClientProfile] = useState<ClientProfile | null>(null);
  const [allowlistRole, setAllowlistRole] = useState<'ADMIN' | 'TEAM_MEMBER' | null>(null);
  const [allowlistDebug, setAllowlistDebug] = useState<string>('');
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem('bm_lang');
    return saved === 'fr' || saved === 'ar' ? saved : 'ar';
  });

  useEffect(() => {
    document.documentElement.dir = isRtl(language) ? 'rtl' : 'ltr';
    document.documentElement.lang = language;
    localStorage.setItem('bm_lang', language);
  }, [language]);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
  };

  const resolveAllowlistOnce = async (user: User): Promise<'ADMIN' | 'TEAM_MEMBER' | null> => {
    const readRoleFromDoc = async (docId: string, requireEmailMatch: boolean) => {
      try {
        const allowSnap = await getDoc(doc(db, 'admin_allowlist', docId));
        if (!allowSnap.exists()) return { role: null as 'ADMIN' | 'TEAM_MEMBER' | null, note: 'missing' };
        const data = allowSnap.data();
        if (data.active !== true) return { role: null, note: 'inactive' };
        if (
          requireEmailMatch &&
          user.email &&
          String(data.email || '').toLowerCase() !== user.email.toLowerCase()
        ) {
          return { role: null, note: 'email_mismatch' };
        }
        if (data.role === 'ADMIN' || data.role === 'TEAM_MEMBER') {
          return { role: data.role as 'ADMIN' | 'TEAM_MEMBER', note: `ok:${data.role}` };
        }
        return { role: null, note: `bad_role:${String(data.role)}` };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.warn(`admin_allowlist check skipped for ${docId}:`, err);
        return { role: null, note: `err:${msg.slice(0, 60)}` };
      }
    };

    const uidRes = await readRoleFromDoc(user.uid, false);
    const emailKey = user.email ? emailToAllowlistKey(user.email) : '';
    const emailRes =
      emailKey && emailKey.length <= 128
        ? await readRoleFromDoc(emailKey, true)
        : { role: null, note: 'no_email_key' };

    setAllowlistDebug(`uid=${uidRes.note} | key(${emailKey})=${emailRes.note}`);

    if (uidRes.role === 'ADMIN' || emailRes.role === 'ADMIN') return 'ADMIN';
    if (uidRes.role === 'TEAM_MEMBER' || emailRes.role === 'TEAM_MEMBER') return 'TEAM_MEMBER';
    return null;
  };

  const loadProfiles = async (user: User) => {
    const isVerifiedFounder =
      user.emailVerified && user.email?.toLowerCase() === FOUNDER_EMAIL.toLowerCase();

    // Load or initialize user doc
    try {
      const userRef = doc(db, 'users', user.uid);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        setUserProfile(userSnap.data() as UserProfile);
      } else if (user.emailVerified) {
        const now = new Date().toISOString();
        const fresh: UserProfile = {
          uid: user.uid,
          email: user.email || '',
          emailVerified: true,
          role: isVerifiedFounder ? 'FOUNDER' : 'CLIENT',
          displayName: (user.displayName || user.email || 'User').slice(0, 160),
          preferredLanguage: language,
          createdAt: now,
          updatedAt: now,
        };
        await setDoc(userRef, fresh);
        setUserProfile(fresh);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
    }

    // Check admin_allowlist by UID and sanitized email key if not founder
    if (!isVerifiedFounder && user.emailVerified) {
      const roleFound = await resolveAllowlistOnce(user);
      setAllowlistRole(roleFound);
    } else if (isVerifiedFounder) {
      setAllowlistRole(null);
      setAllowlistDebug('founder');
    } else {
      setAllowlistRole(null);
      setAllowlistDebug('email_not_verified');
    }

    // Load client profile if present
    try {
      const clientSnap = await getDoc(doc(db, 'clients', user.uid));
      setClientProfile(clientSnap.exists() ? (clientSnap.data() as ClientProfile) : null);
    } catch {
      setClientProfile(null);
    }
  };

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          await loadProfiles(user);
        } catch (err) {
          console.error('Profile load error:', err);
        }
      } else {
        setUserProfile(null);
        setClientProfile(null);
        setAllowlistRole(null);
        setAllowlistDebug('');
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Keep non-founder allowlist role updated in real time so newly granted managers
  // see the Admin Dashboard immediately without reloading the page.
  // Track uidLoaded & emailLoaded so an empty UID doc never prematurely clears an active email-keyed role.
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified) return;
    const isVerifiedFounder =
      firebaseUser.email?.toLowerCase() === FOUNDER_EMAIL.toLowerCase();
    if (isVerifiedFounder) return;

    const emailKey = firebaseUser.email ? emailToAllowlistKey(firebaseUser.email) : '';
    const watchEmail = Boolean(emailKey && emailKey.length <= 128);

    let uidLoaded = false;
    let emailLoaded = !watchEmail;
    let uidRole: 'ADMIN' | 'TEAM_MEMBER' | null = null;
    let emailRole: 'ADMIN' | 'TEAM_MEMBER' | null = null;
    let uidNote = 'loading';
    let emailNote = watchEmail ? 'loading' : 'no_email_key';

    const syncRole = () => {
      setAllowlistDebug(`uid=${uidNote} | key(${emailKey})=${emailNote}`);
      if (uidRole === 'ADMIN' || emailRole === 'ADMIN') {
        setAllowlistRole('ADMIN');
      } else if (uidRole === 'TEAM_MEMBER' || emailRole === 'TEAM_MEMBER') {
        if (uidLoaded && emailLoaded) {
          setAllowlistRole('TEAM_MEMBER');
        }
      } else if (uidLoaded && emailLoaded) {
        setAllowlistRole(null);
      }
    };

    const parseRole = (
      exists: boolean,
      data: Record<string, unknown> | undefined,
      requireEmailMatch: boolean,
    ): { role: 'ADMIN' | 'TEAM_MEMBER' | null; note: string } => {
      if (!exists || !data) return { role: null, note: 'missing' };
      if (data.active !== true) return { role: null, note: 'inactive' };
      if (
        requireEmailMatch &&
        firebaseUser.email &&
        String(data.email || '').toLowerCase() !== firebaseUser.email.toLowerCase()
      ) {
        return { role: null, note: 'email_mismatch' };
      }
      if (data.role === 'ADMIN' || data.role === 'TEAM_MEMBER') {
        return { role: data.role, note: `ok:${data.role}` };
      }
      return { role: null, note: `bad_role:${String(data.role)}` };
    };

    const unsubUid = onSnapshot(
      doc(db, 'admin_allowlist', firebaseUser.uid),
      (snap) => {
        uidLoaded = true;
        const parsed = parseRole(snap.exists(), snap.data() as Record<string, unknown> | undefined, false);
        uidRole = parsed.role;
        uidNote = parsed.note;
        syncRole();
      },
      (err) => {
        uidLoaded = true;
        uidNote = `err:${(err?.message || 'denied').slice(0, 40)}`;
        console.warn('Live UID allowlist listener error:', err);
        syncRole();
      },
    );

    const unsubEmail = watchEmail
      ? onSnapshot(
          doc(db, 'admin_allowlist', emailKey),
          (snap) => {
            emailLoaded = true;
            const parsed = parseRole(snap.exists(), snap.data() as Record<string, unknown> | undefined, true);
            emailRole = parsed.role;
            emailNote = parsed.note;
            syncRole();
          },
          (err) => {
            emailLoaded = true;
            emailNote = `err:${(err?.message || 'denied').slice(0, 40)}`;
            console.warn('Live email allowlist listener error:', err);
            syncRole();
          },
        )
      : () => {};

    return () => {
      unsubUid();
      unsubEmail();
    };
  }, [firebaseUser?.uid, firebaseUser?.email, firebaseUser?.emailVerified]);

  const signInWithGoogle = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed. Please try again.');
    }
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
    setUserProfile(null);
    setClientProfile(null);
    setAllowlistRole(null);
    setAllowlistDebug('');
  };

  const refreshProfiles = async () => {
    if (firebaseUser) {
      await loadProfiles(firebaseUser);
    }
  };

  const isFounder = Boolean(
    firebaseUser?.emailVerified &&
      firebaseUser?.email?.toLowerCase() === FOUNDER_EMAIL.toLowerCase(),
  );
  const isAdmin = isFounder || allowlistRole === 'ADMIN';
  const isTeamMember = isAdmin || allowlistRole === 'TEAM_MEMBER';
  const role: UserRole = isFounder
    ? 'FOUNDER'
    : allowlistRole === 'ADMIN'
      ? 'ADMIN'
      : allowlistRole === 'TEAM_MEMBER'
        ? 'TEAM_MEMBER'
        : 'CLIENT';

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        userProfile,
        clientProfile,
        authReady,
        role,
        isFounder,
        isAdmin,
        isTeamMember,
        allowlistDebug,
        language,
        setLanguage,
        signInWithGoogle,
        signOut,
        refreshProfiles,
        authError,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
