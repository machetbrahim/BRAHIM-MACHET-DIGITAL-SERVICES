import React, { useEffect, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, setDoc, updateDoc } from 'firebase/firestore';
import { Trash2, ShieldCheck, UserPlus, CheckCircle2, AlertTriangle, Power } from 'lucide-react';
import { db, emailToAllowlistKey } from '../lib/firebase';
import { logAudit, seedDefaultServicesToFirestore } from '../lib/firestoreHelpers';
import { useAuth } from '../contexts/AuthContext';
import { categoryLabel } from '../lib/i18n';
import {
  AdminAllowlistRecord,
  AgentExecutionRecord,
  AuditLogRecord,
  FOUNDER_EMAIL,
  IntegrationStatus,
  ServiceItem,
  SystemSettingRecord,
  TeamMemberRecord,
  UserProfile,
} from '../types/domain';

export function AdminServicesManager({ services }: { services: ServiceItem[] }) {
  const { isFounder, language } = useAuth();
  const isFr = language === 'fr';
  const [nameEn, setNameEn] = useState('');
  const [category, setCategory] = useState('Presentations');
  const [pricingType, setPricingType] = useState<ServiceItem['pricingType']>('QUOTATION_ONLY');
  const [price, setPrice] = useState('');
  const [currency] = useState('USD');
  const [msg, setMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');

  const handleSeed = async () => {
    setErrMsg('');
    try {
      const count = await seedDefaultServicesToFirestore();
      setMsg(
        count > 0
          ? isFr
            ? `${count} services par défaut initialisés.`
            : `تمت تهيئة ${count} خدمة افتراضية.`
          : isFr
            ? 'Le catalogue est déjà rempli.'
            : 'دليل الخدمات مهيأ بالفعل.',
      );
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : isFr ? 'Erreur lors de l’initialisation.' : 'تعذر تهيئة الخدمات.');
    }
  };

  const addService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameEn.trim()) return;
    setErrMsg('');
    try {
      const id = `srv-${Date.now()}`;
      const now = new Date().toISOString();
      await setDoc(doc(db, 'services', id), {
        id,
        orderIndex: services.length + 1,
        category,
        nameEn: nameEn.trim(),
        nameFr: nameEn.trim(),
        nameAr: nameEn.trim(),
        pricingType,
        price: price ? Number(price) : null,
        currency,
        available: true,
        createdAt: now,
        updatedAt: now,
      });
      setNameEn('');
      setPrice('');
      setMsg(isFr ? 'Service ajouté.' : 'تمت إضافة الخدمة.');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : isFr ? 'Ajout refusé.' : 'تعذرت إضافة الخدمة.');
    }
  };

  const toggleAvailable = async (s: ServiceItem) => {
    setErrMsg('');
    try {
      await setDoc(
        doc(db, 'services', s.id),
        { ...s, available: !s.available, updatedAt: new Date().toISOString() },
        { merge: true },
      );
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : isFr ? 'Mise à jour refusée.' : 'تعذر تحديث حالة الخدمة.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="font-display-agency text-2xl text-[#0B1B33]">
          {isFr ? 'Gestion du catalogue' : 'إدارة دليل الخدمات'}
        </h2>
        {services.length === 0 && (
          <button
            onClick={handleSeed}
            className="agency-btn-primary px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            {isFr ? 'Initialiser les 19 services' : 'تهيئة 19 خدمة افتراضية'}
          </button>
        )}
      </div>
      {msg && <p className="text-xs text-emerald-800">{msg}</p>}
      {errMsg && <p className="text-xs text-red-700">{errMsg}</p>}

      <form onSubmit={addService} className="bg-white rounded-2xl border border-[#E4DFD4] p-5 grid grid-cols-1 md:grid-cols-5 gap-3">
        <input
          required
          value={nameEn}
          onChange={(e) => setNameEn(e.target.value)}
          placeholder={isFr ? 'Nom du service' : 'اسم الخدمة'}
          className="agency-input px-3 py-2 text-xs"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="agency-input px-3 py-2 text-xs"
        >
          {['Presentations', 'Academic', 'Scientific', 'Visual', 'Media', 'Documents', 'Web', 'Custom'].map((c) => (
            <option key={c} value={c}>{categoryLabel(language, c)}</option>
          ))}
        </select>
        <select
          value={pricingType}
          onChange={(e) => setPricingType(e.target.value as ServiceItem['pricingType'])}
          className="agency-input px-3 py-2 text-xs"
        >
          <option value="QUOTATION_ONLY">{isFr ? 'Sur devis' : 'حسب عرض السعر'}</option>
          <option value="STARTING_AT">{isFr ? 'À partir de' : 'ابتداءً من'}</option>
          <option value="FIXED">{isFr ? 'Prix fixe' : 'سعر ثابت'}</option>
        </select>
        <input
          type="number"
          min="0"
          step="0.01"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          placeholder={isFr ? `Prix (${currency})` : `السعر (${currency})`}
          className="agency-input px-3 py-2 text-xs"
        />
        <button type="submit" className="agency-btn-primary px-4 py-2 text-xs font-semibold cursor-pointer">
          {isFr ? 'Ajouter' : 'إضافة'}
        </button>
      </form>

      <div className="bg-white rounded-2xl border border-[#E4DFD4] overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-[#F7F5F0] border-b border-[#E4DFD4] text-[#5F6F84]">
            <tr>
              <th className="text-start py-3 px-4">{isFr ? 'Nom' : 'الاسم'}</th>
              <th className="text-start py-3 px-4">{isFr ? 'Catégorie' : 'الفئة'}</th>
              <th className="text-start py-3 px-4">{isFr ? 'Tarification' : 'التسعير'}</th>
              <th className="text-start py-3 px-4">{isFr ? 'État' : 'الحالة'}</th>
              <th className="text-end py-3 px-4">{isFr ? 'Actions' : 'إجراءات'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F2F0EB]">
            {services.map((s) => (
              <tr key={s.id}>
                <td className="py-3 px-4 font-medium text-[#0B1B33]">
                  {isFr ? s.nameFr || s.nameEn : s.nameAr || s.nameEn}
                </td>
                <td className="py-3 px-4">{categoryLabel(language, s.category)}</td>
                <td className="py-3 px-4 tabular-nums">
                  {s.pricingType === 'QUOTATION_ONLY'
                    ? isFr
                      ? 'Sur devis'
                      : 'حسب عرض السعر'
                    : `${s.price ?? 0} ${s.currency}`}
                </td>
                <td className="py-3 px-4">
                  {s.available ? (isFr ? 'Actif' : 'متاح') : isFr ? 'Désactivé' : 'معطّل'}
                </td>
                <td className="py-3 px-4 text-end space-x-3">
                  <button
                    onClick={() => toggleAvailable(s)}
                    className="underline text-[#0B1B33] cursor-pointer"
                  >
                    {s.available ? (isFr ? 'Désactiver' : 'تعطيل') : isFr ? 'Activer' : 'تفعيل'}
                  </button>
                  {isFounder && (
                    <button
                      onClick={() => deleteDoc(doc(db, 'services', s.id))}
                      className="text-red-700 cursor-pointer"
                      aria-label="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5 inline" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminTeamAndAllowlist({
  team,
  allowlist,
  users,
}: {
  team: TeamMemberRecord[];
  allowlist: AdminAllowlistRecord[];
  users: UserProfile[];
}) {
  const { firebaseUser, isFounder, isAdmin, language } = useAuth();
  const isFr = language === 'fr';
  const [mName, setMName] = useState('');
  const [mEmail, setMEmail] = useState('');
  const [mSpec, setMSpec] = useState('');
  const [mGrantAccess, setMGrantAccess] = useState(true);
  const [mAccessRole, setMAccessRole] = useState<'ADMIN' | 'TEAM_MEMBER'>('ADMIN');

  const [aEmail, setAEmail] = useState('');
  const [aUid, setAUid] = useState('');
  const [aRole, setARole] = useState<'ADMIN' | 'TEAM_MEMBER'>('ADMIN');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');

  const clearFeedback = () => {
    setMsg('');
    setErrMsg('');
  };

  const roleBadgeLabel = (role: string) => {
    if (role === 'FOUNDER') return isFr ? 'Fondateur' : 'المؤسس';
    if (role === 'ADMIN') return isFr ? 'Administrateur' : 'مدير موقع';
    if (role === 'TEAM_MEMBER') return isFr ? 'Équipe' : 'عضو فريق';
    return isFr ? 'Client' : 'عميل';
  };

  const getEffectiveRole = (email: string, uid: string): 'ADMIN' | 'TEAM_MEMBER' | null => {
    const cleanEmail = email.trim().toLowerCase();
    const emailKey = emailToAllowlistKey(cleanEmail);
    const match = allowlist.find(
      (a) =>
        a.active &&
        (a.id === uid || a.id === emailKey || a.email.toLowerCase() === cleanEmail),
    );
    return match ? match.role : null;
  };

  const grantAccessRecord = async (params: {
    email: string;
    uid?: string;
    role: 'ADMIN' | 'TEAM_MEMBER';
  }) => {
    const cleanEmail = params.email.trim().toLowerCase();
    if (!cleanEmail) return;
    if (cleanEmail === FOUNDER_EMAIL.toLowerCase()) {
      setMsg(isFr ? 'Le fondateur possède déjà tous les privilèges.' : 'المؤسس يملك بالفعل كامل الصلاحيات.');
      return;
    }

    const matchedUser = users.find((u) => u.email.trim().toLowerCase() === cleanEmail);
    const explicitUid = params.uid?.trim();
    const emailKey = emailToAllowlistKey(cleanEmail);
    const now = new Date().toISOString();
    const perms =
      params.role === 'ADMIN'
        ? ['ORDERS_READ', 'ORDERS_MANAGE', 'PAYMENTS_VERIFY', 'SERVICES_MANAGE']
        : ['TASKS_ASSIGNED'];

    // Always collect ALL canonical target document IDs: emailKey AND real UID (if known)
    const targetIds = new Set<string>();
    if (emailKey && emailKey.length <= 128) targetIds.add(emailKey);
    if (matchedUser?.uid && matchedUser.uid.length <= 128) targetIds.add(matchedUser.uid);
    if (explicitUid && explicitUid.length <= 128) targetIds.add(explicitUid);

    if (targetIds.size === 0) {
      throw new Error(
        isFr
          ? 'Adresse e-mail ou identifiant UID invalide.'
          : 'البريد الإلكتروني أو معرّف UID غير صالح.',
      );
    }

    const payload = {
      email: cleanEmail,
      role: params.role,
      permissions: perms,
      active: true,
      addedBy: firebaseUser?.uid || 'founder',
      createdAt: now,
    };

    for (const id of targetIds) {
      await setDoc(doc(db, 'admin_allowlist', id), payload);
    }

    // Keep any earlier entry for this email synchronized too
    for (const existing of allowlist) {
      if (!targetIds.has(existing.id) && existing.email.trim().toLowerCase() === cleanEmail) {
        await setDoc(
          doc(db, 'admin_allowlist', existing.id),
          {
            ...payload,
            createdAt: existing.createdAt || now,
          },
          { merge: true },
        );
      }
    }

    // Keep users/{uid}.role synchronized for registered accounts
    if (matchedUser && matchedUser.role !== 'FOUNDER') {
      await updateDoc(doc(db, 'users', matchedUser.uid), {
        role: params.role,
        updatedAt: now,
      });
    }

    await logAudit({
      action: 'ALLOWLIST_UPDATED',
      entityType: 'admin_allowlist',
      entityId: Array.from(targetIds)[0],
      detail: `Granted ${params.role} to ${cleanEmail} (keys: ${Array.from(targetIds).join(', ')})`,
    });
  };

  const addTeamMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !mName.trim() || !mEmail.trim()) return;
    clearFeedback();
    setBusy(true);
    try {
      const cleanEmail = mEmail.trim().toLowerCase();
      await addDoc(collection(db, 'team_assignments'), {
        memberName: mName.trim(),
        memberEmail: cleanEmail,
        specialty: mSpec.trim() || (isFr ? 'Gestion & Production' : 'إدارة وإنتاج'),
        active: true,
        createdAt: new Date().toISOString(),
      });

      if (isFounder && mGrantAccess) {
        await grantAccessRecord({ email: cleanEmail, role: mAccessRole });
      }

      setMName('');
      setMEmail('');
      setMSpec('');
      setMsg(
        isFounder && mGrantAccess
          ? isFr
            ? `Collaborateur ajouté et accès ${mAccessRole} accordé automatiquement.`
            : `تمت إضافة العضو ومنحه صلاحية (${roleBadgeLabel(mAccessRole)}) تلقائيًا بنجاح.`
          : isFr
            ? 'Collaborateur ajouté à la liste interne.'
            : 'تمت إضافة العضو إلى قائمة الفريق الخاصة.',
      );
    } catch (err) {
      setErrMsg(
        err instanceof Error
          ? err.message
          : isFr
            ? 'Impossible d’ajouter le collaborateur.'
            : 'تعذرت إضافة عضو الفريق. تحقق من الصلاحيات.',
      );
    } finally {
      setBusy(false);
    }
  };

  const toggleTeamActive = async (member: TeamMemberRecord) => {
    if (!isAdmin) return;
    clearFeedback();
    try {
      await updateDoc(doc(db, 'team_assignments', member.id), {
        active: !member.active,
      });
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : isFr ? 'Erreur de mise à jour.' : 'تعذر تحديث الحالة.');
    }
  };

  const addAllowlist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFounder || !aEmail.trim()) return;
    clearFeedback();
    setBusy(true);
    try {
      const cleanEmail = aEmail.trim().toLowerCase();
      await grantAccessRecord({ email: cleanEmail, uid: aUid, role: aRole });
      setAEmail('');
      setAUid('');
      setMsg(
        isFr
          ? `Accès ${aRole} accordé à ${cleanEmail}.`
          : `تم منح صلاحية (${roleBadgeLabel(aRole)}) للبريد ${cleanEmail} بنجاح.`,
      );
    } catch (err) {
      setErrMsg(
        err instanceof Error
          ? err.message
          : isFr
            ? 'Impossible d’enregistrer cet accès.'
            : 'تعذر حفظ الصلاحية. تأكد من صحة البريد الإلكتروني.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleQuickGrant = async (user: UserProfile, role: 'ADMIN' | 'TEAM_MEMBER') => {
    if (!isFounder) return;
    clearFeedback();
    setBusy(true);
    try {
      await grantAccessRecord({ email: user.email, uid: user.uid, role });
      setMsg(
        isFr
          ? `${user.email} est maintenant ${roleBadgeLabel(role)}.`
          : `تم تعيين ${user.email} كـ (${roleBadgeLabel(role)}) بنجاح.`,
      );
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : isFr ? 'Échec de l’attribution.' : 'تعذر منح الصلاحية.');
    } finally {
      setBusy(false);
    }
  };

  const toggleAllowlistActive = async (entry: AdminAllowlistRecord) => {
    if (!isFounder) return;
    clearFeedback();
    setBusy(true);
    try {
      const nextActive = !entry.active;
      const cleanEmail = entry.email.trim().toLowerCase();
      const matchingEntries = allowlist.filter(
        (a) => a.email.trim().toLowerCase() === cleanEmail,
      );
      for (const item of matchingEntries) {
        await updateDoc(doc(db, 'admin_allowlist', item.id), {
          active: nextActive,
        });
      }
      await logAudit({
        action: 'ALLOWLIST_TOGGLED',
        entityType: 'admin_allowlist',
        entityId: entry.id,
        detail: `${cleanEmail} active -> ${nextActive} (${matchingEntries.length} docs)`,
      });
      setMsg(
        nextActive
          ? isFr
            ? `Accès réactivé pour ${entry.email}.`
            : `تمت إعادة تفعيل صلاحية ${entry.email}.`
          : isFr
            ? `Accès suspendu pour ${entry.email}.`
            : `تم إيقاف صلاحية ${entry.email} مؤقتًا.`,
      );
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : isFr ? 'Erreur de mise à jour.' : 'تعذر تحديث الصلاحية.');
    } finally {
      setBusy(false);
    }
  };

  const isEntrySynced = (entry: AdminAllowlistRecord) => {
    const cleanEmail = entry.email.trim().toLowerCase();
    const emailKey = emailToAllowlistKey(cleanEmail);
    const matchedUser = users.find((u) => u.email.trim().toLowerCase() === cleanEmail);
    const hasEmailDoc = allowlist.some(
      (x) => x.id === emailKey && x.active === entry.active && x.role === entry.role,
    );
    const hasUidDoc =
      !matchedUser ||
      allowlist.some(
        (x) => x.id === matchedUser.uid && x.active === entry.active && x.role === entry.role,
      );
    return hasEmailDoc && hasUidDoc;
  };

  const syncAllAllowlistEntries = async () => {
    if (!isFounder) return;
    clearFeedback();
    setBusy(true);
    try {
      const seen = new Map<string, 'ADMIN' | 'TEAM_MEMBER'>();
      for (const a of allowlist) {
        if (!a.active) continue;
        const cleanEmail = a.email.trim().toLowerCase();
        const prev = seen.get(cleanEmail);
        if (!prev || a.role === 'ADMIN') {
          seen.set(cleanEmail, a.role);
        }
      }
      for (const [email, role] of seen.entries()) {
        await grantAccessRecord({ email, role });
      }
      setMsg(
        isFr
          ? `${seen.size} compte(s) synchronisés avec leurs clés e-mail et UID.`
          : `تمت مزامنة وإصلاح صلاحيات ${seen.size} حساب بنجاح (بالمفتاح الإلكتروني وUID).`,
      );
    } catch (err) {
      setErrMsg(
        err instanceof Error
          ? err.message
          : isFr
            ? 'Erreur lors de la synchronisation.'
            : 'تعذرت مزامنة الصلاحيات.',
      );
    } finally {
      setBusy(false);
    }
  };

  const revokeAllowlist = async (entry: AdminAllowlistRecord) => {
    if (!isFounder) return;
    clearFeedback();
    setBusy(true);
    try {
      const cleanEmail = entry.email.toLowerCase();
      const matchingEntries = allowlist.filter((a) => a.email.toLowerCase() === cleanEmail);
      for (const item of matchingEntries) {
        await deleteDoc(doc(db, 'admin_allowlist', item.id));
      }
      const matchedUser = users.find((u) => u.email.toLowerCase() === cleanEmail);
      if (matchedUser && matchedUser.role !== 'FOUNDER') {
        await updateDoc(doc(db, 'users', matchedUser.uid), {
          role: 'CLIENT',
          updatedAt: new Date().toISOString(),
        });
      }
      await logAudit({
        action: 'ALLOWLIST_REVOKED',
        entityType: 'admin_allowlist',
        entityId: entry.id,
        detail: `Revoked all access for ${cleanEmail}`,
      });
      setMsg(isFr ? `Accès révoqué pour ${entry.email}.` : `تم إلغاء صلاحية ${entry.email}.`);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : isFr ? 'Erreur lors de la révocation.' : 'تعذر إلغاء الصلاحية.');
    } finally {
      setBusy(false);
    }
  };

  const registeredNonFounders = users.filter(
    (u) => u.email.toLowerCase() !== FOUNDER_EMAIL.toLowerCase(),
  );

  return (
    <div className="space-y-8">
      {msg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}
      {errMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errMsg}</span>
        </div>
      )}

      {/* Section 1: Access Control / Permissions (primary for fixing manager access) */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display-agency text-2xl text-[#0B1B33] flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#B5924C]" />
              {isFr ? 'Permissions des administrateurs et de l’équipe' : 'صلاحيات المديرين وأعضاء الفريق'}
            </h2>
            <p className="text-xs text-[#5F6F84] mt-1">
              {isFr
                ? 'Accordez l’accès directement par adresse e-mail Google (sans avoir besoin du UID Firebase).'
                : 'امنح الصلاحيات مباشرةً بالبريد الإلكتروني لحساب Google — لا حاجة لمعرفة معرّف Firebase UID مسبقًا.'}
            </p>
          </div>
        </div>

        {!isFounder && (
          <div className="p-4 rounded-2xl bg-[#FAF4E6] border border-[#D4B77A] text-xs text-[#0B1B33] leading-relaxed">
            {isFr
              ? 'Vous disposez des droits Administrateur pour gérer les commandes, les devis en brouillon, les paiements et les services. Seul le fondateur peut attribuer ou révoquer des droits d’accès.'
              : 'أنت تملك صلاحية مدير لإدارة الطلبات، إعداد عروض الأسعار، متابعة المدفوعات وإدارة الخدمات. منح أو إلغاء صلاحيات المديرين الآخرين وتعديل إعدادات النظام محصور بالمؤسس فقط.'}
          </div>
        )}

        {isFounder && (
          <form onSubmit={addAllowlist} className="bg-white rounded-2xl border border-[#E4DFD4] p-5 space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0B1B33]">
              <UserPlus className="w-4 h-4 text-[#8C6A2E]" />
              <span>{isFr ? 'Accorder un accès par e-mail' : 'منح صلاحية مدير أو عضو فريق بالبريد الإلكتروني'}</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input
                required
                type="email"
                value={aEmail}
                onChange={(e) => setAEmail(e.target.value)}
                placeholder={isFr ? 'E-mail Google du manager' : 'بريد Google الإلكتروني للمدير'}
                className="agency-input px-3.5 py-2.5 text-xs min-h-[42px]"
                dir="ltr"
              />
              <select
                value={aRole}
                onChange={(e) => setARole(e.target.value as 'ADMIN' | 'TEAM_MEMBER')}
                className="agency-input px-3.5 py-2.5 text-xs min-h-[42px]"
              >
                <option value="ADMIN">
                  {isFr ? 'ADMIN (Gestion du site)' : 'مدير موقع (ADMIN)'}
                </option>
                <option value="TEAM_MEMBER">
                  {isFr ? 'TEAM_MEMBER (Tâches assignées)' : 'عضو فريق (TEAM_MEMBER)'}
                </option>
              </select>
              <input
                value={aUid}
                onChange={(e) => setAUid(e.target.value)}
                placeholder={isFr ? 'UID Firebase (optionnel)' : 'UID اختياري (اتركه فارغًا)'}
                className="agency-input px-3.5 py-2.5 text-xs min-h-[42px] font-mono"
                dir="ltr"
              />
              <button
                type="submit"
                disabled={busy}
                className="agency-btn-primary px-4 py-2.5 text-xs font-semibold cursor-pointer min-h-[42px] disabled:opacity-60"
              >
                {isFr ? 'Accorder l’accès' : 'منح الصلاحية الآن'}
              </button>
            </div>
          </form>
        )}

        {/* Active allowlist entries */}
        <div className="bg-white rounded-2xl border border-[#E4DFD4] divide-y divide-[#F2F0EB]">
          <div className="px-5 py-3 bg-[#F7F5F0] rounded-t-2xl border-b border-[#E4DFD4] flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#0B1B33]">
              {isFr ? `Accès autorisés (${allowlist.length})` : `الحسابات المخوّلة حاليًا (${allowlist.length})`}
            </span>
            {isFounder && allowlist.some((a) => a.active && !isEntrySynced(a)) && (
              <button
                disabled={busy}
                onClick={syncAllAllowlistEntries}
                className="agency-btn-primary px-3 py-1.5 text-[11px] font-semibold cursor-pointer disabled:opacity-60"
              >
                {isFr ? 'Synchroniser toutes les clés' : 'إصلاح ومزامنة جميع المفاتيح'}
              </button>
            )}
          </div>
          {allowlist.length === 0 ? (
            <p className="p-5 text-xs text-[#5F6F84]">
              {isFr
                ? 'Seul le fondateur vérifié dispose actuellement des privilèges d’administration.'
                : 'المؤسس الموثق فقط يملك صلاحيات الإدارة حاليًا. أضف بريد المدير أعلاه أو اختره من المستخدمين المسجلين أدناه.'}
            </p>
          ) : (
            allowlist.map((a) => {
              const synced = !a.active || isEntrySynced(a);
              return (
                <div key={a.id} className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-[#0B1B33]" dir="ltr">{a.email}</p>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                          a.role === 'ADMIN'
                            ? 'bg-[#0B1B33] text-[#F7F5F0]'
                            : 'bg-[#F0ECE3] text-[#0B1B33]'
                        }`}
                      >
                        {roleBadgeLabel(a.role)}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                          a.active
                            ? 'bg-emerald-50 text-emerald-800'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {a.active ? (isFr ? 'Actif' : 'مفعّل') : isFr ? 'Suspendu' : 'موقوف'}
                      </span>
                      {!synced && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-100 text-amber-900">
                          {isFr ? 'Clé à synchroniser' : 'يحتاج مزامنة المفتاح'}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#5F6F84] font-mono break-all" dir="ltr">
                      {a.id.includes('_at_') ? `KEY: ${a.id}` : `UID: ${a.id}`}
                    </p>
                  </div>
                  {isFounder && (
                    <div className="flex flex-wrap items-center gap-2">
                      {!synced && (
                        <button
                          disabled={busy}
                          onClick={() =>
                            handleQuickGrant(
                              {
                                uid: '',
                                email: a.email,
                                displayName: a.email,
                                emailVerified: true,
                                role: 'CLIENT',
                                preferredLanguage: language,
                                createdAt: '',
                                updatedAt: '',
                              },
                              a.role,
                            )
                          }
                          className="agency-btn-primary px-3 py-1.5 text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                        >
                          {isFr ? 'Synchroniser' : 'مزامنة وإصلاح'}
                        </button>
                      )}
                      {a.role !== 'ADMIN' && (
                        <button
                          disabled={busy}
                          onClick={() =>
                            handleQuickGrant(
                              {
                                uid: '',
                                email: a.email,
                                displayName: a.email,
                                emailVerified: true,
                                role: 'CLIENT',
                                preferredLanguage: language,
                                createdAt: '',
                                updatedAt: '',
                              },
                              'ADMIN',
                            )
                          }
                          className="agency-btn-primary px-3 py-1.5 text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                        >
                          {isFr ? 'Passer Admin' : 'ترقية إلى مدير'}
                        </button>
                      )}
                      <button
                        disabled={busy}
                        onClick={() => toggleAllowlistActive(a)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#CFC7B8] text-[#0B1B33] hover:border-[#B5924C] cursor-pointer text-[11px] font-medium"
                      >
                        <Power className="w-3 h-3" />
                        {a.active ? (isFr ? 'Suspendre' : 'إيقاف') : isFr ? 'Réactiver' : 'تفعيل'}
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => revokeAllowlist(a)}
                        className="px-3 py-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer text-[11px] font-medium"
                      >
                        {isFr ? 'Révoquer' : 'إلغاء الصلاحية'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Registered users quick-grant picker for Founder */}
        {isFounder && (
          <div className="bg-white rounded-2xl border border-[#E4DFD4] divide-y divide-[#F2F0EB]">
            <div className="px-5 py-3 bg-[#F7F5F0] rounded-t-2xl border-b border-[#E4DFD4] flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#0B1B33]">
                {isFr
                  ? `Utilisateurs inscrits (${registeredNonFounders.length})`
                  : `المستخدمون المسجّلون (${registeredNonFounders.length}) — ترقية بنقرة واحدة`}
              </span>
              <span className="text-[11px] text-[#5F6F84]">
                {isFr ? 'Cliquez pour promouvoir immédiatement' : 'اختر أي حساب لمنحه صلاحية إدارة مباشرة'}
              </span>
            </div>
            {registeredNonFounders.length === 0 ? (
              <p className="p-5 text-xs text-[#5F6F84]">
                {isFr
                  ? 'Aucun autre compte inscrit pour le moment. Vous pouvez tout de même pré-autoriser un e-mail ci-dessus avant sa première connexion.'
                  : 'لا توجد حسابات أخرى مسجّلة بعد. يمكنك إضافة بريد المدير مسبقًا في النموذج أعلاه ليحصل على الصلاحيات فور أول تسجيل دخول.'}
              </p>
            ) : (
              registeredNonFounders.map((u) => {
                const effRole = getEffectiveRole(u.email, u.uid);
                return (
                  <div key={u.uid} className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-[#0B1B33]">{u.displayName || u.email}</p>
                        <span className="px-2 py-0.5 rounded-full text-[11px] bg-[#F7F5F0] text-[#3A4A60]">
                          {roleBadgeLabel(effRole || 'CLIENT')}
                        </span>
                      </div>
                      <p className="text-[#5F6F84]" dir="ltr">{u.email}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {effRole !== 'ADMIN' && (
                        <button
                          disabled={busy}
                          onClick={() => handleQuickGrant(u, 'ADMIN')}
                          className="agency-btn-primary px-3 py-1.5 text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                        >
                          {isFr ? 'Nommer Admin' : 'تعيين كمدير'}
                        </button>
                      )}
                      {effRole !== 'TEAM_MEMBER' && (
                        <button
                          disabled={busy}
                          onClick={() => handleQuickGrant(u, 'TEAM_MEMBER')}
                          className="px-3 py-1.5 rounded-lg border border-[#CFC7B8] text-[#0B1B33] hover:border-[#B5924C] text-[11px] font-medium cursor-pointer disabled:opacity-60"
                        >
                          {isFr ? 'Nommer Équipe' : 'تعيين كفريق'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Section 2: Internal team directory */}
      <div className="space-y-4 pt-6 border-t border-[#E4DFD4]">
        <div>
          <h3 className="font-display-agency text-xl text-[#0B1B33]">
            {isFr ? 'Équipe privée' : 'دليل فريق العمل الخاص'}
          </h3>
          <p className="text-xs text-[#5F6F84] mt-1">
            {isFr
              ? 'Les identités des collaborateurs internes ne sont jamais exposées aux clients.'
              : 'هويات أعضاء الفريق الداخلي محمية بالكامل ولا تظهر أبدًا للعملاء.'}
          </p>
        </div>

        {isAdmin && (
          <form onSubmit={addTeamMember} className="bg-white rounded-2xl border border-[#E4DFD4] p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input
                required
                value={mName}
                onChange={(e) => setMName(e.target.value)}
                placeholder={isFr ? 'Nom complet' : 'الاسم الكامل'}
                className="agency-input px-3.5 py-2.5 text-xs min-h-[42px]"
              />
              <input
                required
                type="email"
                value={mEmail}
                onChange={(e) => setMEmail(e.target.value)}
                placeholder={isFr ? 'E-mail' : 'البريد الإلكتروني'}
                className="agency-input px-3.5 py-2.5 text-xs min-h-[42px]"
                dir="ltr"
              />
              <input
                value={mSpec}
                onChange={(e) => setMSpec(e.target.value)}
                placeholder={isFr ? 'Spécialité' : 'التخصص'}
                className="agency-input px-3.5 py-2.5 text-xs min-h-[42px]"
              />
              <button
                type="submit"
                disabled={busy}
                className="agency-btn-primary px-4 py-2.5 text-xs font-semibold cursor-pointer min-h-[42px] disabled:opacity-60"
              >
                {isFr ? 'Ajouter' : 'إضافة عضو'}
              </button>
            </div>
            {isFounder && (
              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[#3A4A60]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={mGrantAccess}
                    onChange={(e) => setMGrantAccess(e.target.checked)}
                    className="accent-[#0B1B33] w-4 h-4"
                  />
                  <span>
                    {isFr
                      ? 'Accorder automatiquement un accès à la plateforme avec cet e-mail :'
                      : 'منح صلاحية الدخول وإدارة الموقع تلقائيًا لهذا البريد الإلكتروني:'}
                  </span>
                </label>
                {mGrantAccess && (
                  <select
                    value={mAccessRole}
                    onChange={(e) => setMAccessRole(e.target.value as 'ADMIN' | 'TEAM_MEMBER')}
                    className="agency-input px-3 py-1.5 text-xs"
                  >
                    <option value="ADMIN">{isFr ? 'ADMIN' : 'مدير موقع (ADMIN)'}</option>
                    <option value="TEAM_MEMBER">{isFr ? 'TEAM_MEMBER' : 'عضو فريق (TEAM_MEMBER)'}</option>
                  </select>
                )}
              </div>
            )}
          </form>
        )}

        <div className="bg-white rounded-2xl border border-[#E4DFD4] divide-y divide-[#F2F0EB]">
          {team.length === 0 ? (
            <p className="p-5 text-xs text-[#5F6F84]">
              {isFr ? 'Aucun collaborateur ajouté.' : 'لم تتم إضافة أعضاء فريق بعد.'}
            </p>
          ) : (
            team.map((m) => {
              const effRole = getEffectiveRole(m.memberEmail, '');
              return (
                <div key={m.id} className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-[#0B1B33]">{m.memberName}</p>
                      {effRole === 'ADMIN' ? (
                        <span className="px-2 py-0.5 rounded-full text-[11px] bg-emerald-50 text-emerald-800">
                          {isFr ? 'Admin actif' : 'صلاحية مدير مفعّلة'}
                        </span>
                      ) : effRole === 'TEAM_MEMBER' ? (
                        <span className="px-2 py-0.5 rounded-full text-[11px] bg-[#FAF4E6] text-[#8C6A2E]">
                          {isFr ? 'Équipe (sans panneau Admin)' : 'عضو فريق (بلا لوحة الإدارة)'}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[11px] bg-amber-50 text-amber-800">
                          {isFr ? 'Sans accès' : 'بلا صلاحية دخول'}
                        </span>
                      )}
                    </div>
                    <p className="text-[#5F6F84]">
                      <span dir="ltr">{m.memberEmail}</span> · {m.specialty}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {isFounder && effRole !== 'ADMIN' && (
                      <button
                        disabled={busy}
                        onClick={() => handleQuickGrant({ uid: '', email: m.memberEmail, displayName: m.memberName, emailVerified: true, role: 'CLIENT', preferredLanguage: language, createdAt: '', updatedAt: '' }, 'ADMIN')}
                        className="agency-btn-primary px-3 py-1.5 text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                      >
                        {effRole === 'TEAM_MEMBER'
                          ? isFr
                            ? 'Promouvoir Admin'
                            : 'ترقية إلى مدير'
                          : isFr
                            ? 'Donner accès Admin'
                            : 'منح صلاحية مدير'}
                      </button>
                    )}
                    {isAdmin && (
                      <button
                        onClick={() => toggleTeamActive(m)}
                        className="px-3 py-1.5 rounded-lg border border-[#CFC7B8] text-[#0B1B33] text-[11px] font-medium cursor-pointer"
                      >
                        {m.active ? (isFr ? 'Actif' : 'نشط') : isFr ? 'Inactif' : 'غير نشط'}
                      </button>
                    )}
                    {isFounder && (
                      <button
                        onClick={() => deleteDoc(doc(db, 'team_assignments', m.id))}
                        className="text-red-700 p-1.5 cursor-pointer"
                        aria-label="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export function AdminSettingsPanel({ settings }: { settings: SystemSettingRecord | null }) {
  const { isFounder, language } = useAuth();
  const isFr = language === 'fr';
  const [integrations, setIntegrations] = useState<IntegrationStatus | null>(null);
  const [ccpInstructions, setCcpInstructions] = useState(settings?.ccpInstructions || '');
  const [watermark, setWatermark] = useState(settings?.previewWatermark || 'Brahim Machet – PREVIEW');
  const [timezone, setTimezone] = useState(settings?.timezone || 'Africa/Algiers');
  const [supportEmail, setSupportEmail] = useState(settings?.supportEmail || '');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    fetch('/api/integrations/status')
      .then((r) => r.json())
      .then(setIntegrations)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (settings) {
      setCcpInstructions(settings.ccpInstructions || '');
      setWatermark(settings.previewWatermark || 'Brahim Machet – PREVIEW');
      setTimezone(settings.timezone || 'Africa/Algiers');
      setSupportEmail(settings.supportEmail || '');
    }
  }, [settings]);

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFounder) return;
    setMsg('');
    try {
      await setDoc(doc(db, 'system_settings', 'public'), {
        key: 'public',
        businessName: 'Brahim Machet Digital Services',
        supportEmail: supportEmail.trim(),
        timezone: timezone.trim() || 'Africa/Algiers',
        previewWatermark: watermark.trim() || 'Brahim Machet – PREVIEW',
        ccpEnabled: true,
        ccpInstructions: ccpInstructions.trim(),
        paypalEnabled: Boolean(integrations?.paypal.configured),
        updatedAt: new Date().toISOString(),
      });
      await logAudit({
        action: 'SETTINGS_UPDATED',
        entityType: 'system_settings',
        entityId: 'public',
        detail: 'Founder updated agency configuration and payment instructions.',
      });
      setMsg(isFr ? 'Paramètres enregistrés.' : 'تم حفظ الإعدادات.');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : isFr ? 'Échec de sauvegarde.' : 'تعذر حفظ الإعدادات.');
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display-agency text-2xl text-[#0B1B33] mb-2">
          {isFr ? 'État des intégrations externes' : 'حالة الربط مع الخدمات الخارجية'}
        </h2>
        <p className="text-xs text-[#5F6F84] mb-5">
          {isFr
            ? 'État réel lu depuis le serveur. Les services non configurés ne simulent jamais un succès.'
            : 'حالة حقيقية مباشرة من الخادم. لا يتم محاكاة نجاح أي خدمة غير مهيأة.'}
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {integrations &&
            Object.values(integrations).map((item) => (
              <div key={item.label} className="p-4 rounded-2xl bg-white border border-[#E4DFD4] space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#0B1B33]">{item.label}</span>
                  <span className={item.configured ? 'text-emerald-700 font-semibold' : 'text-amber-800 font-semibold'}>
                    {item.configured ? (isFr ? 'Configuré' : 'مهيّأ') : isFr ? 'Non configuré' : 'غير مهيّأ'}
                  </span>
                </div>
                <p className="text-xs text-[#5F6F84]">{item.detail}</p>
              </div>
            ))}
        </div>
      </div>

      <form onSubmit={saveSettings} className="bg-white rounded-2xl border border-[#E4DFD4] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-[#0B1B33]">
            {isFr ? 'Paramètres de l’agence et du paiement' : 'إعدادات الوكالة والدفع'}
          </h3>
          {!isFounder && (
            <span className="text-[11px] font-medium text-[#8C6A2E] bg-[#FAF4E6] border border-[#D4B77A] px-2.5 py-1 rounded-full">
              {isFr ? 'Modification réservée au fondateur' : 'التعديل محصور بالمؤسس فقط'}
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#0B1B33] mb-1">
              {isFr ? 'E-mail de support' : 'بريد الدعم'}
            </label>
            <input disabled={!isFounder} value={supportEmail} onChange={(e) => setSupportEmail(e.target.value)} className="agency-input w-full px-3 py-2 text-xs disabled:opacity-60" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#0B1B33] mb-1">
              {isFr ? 'Fuseau horaire' : 'المنطقة الزمنية'}
            </label>
            <input disabled={!isFounder} value={timezone} onChange={(e) => setTimezone(e.target.value)} className="agency-input w-full px-3 py-2 text-xs disabled:opacity-60" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#0B1B33] mb-1">
              {isFr ? 'Filigrane d’aperçu' : 'نص العلامة المائية'}
            </label>
            <input disabled={!isFounder} value={watermark} onChange={(e) => setWatermark(e.target.value)} className="agency-input w-full px-3 py-2 text-xs disabled:opacity-60" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-[#0B1B33] mb-1">
            {isFr
              ? 'Instructions de paiement CCP (affichées après acceptation du devis)'
              : 'تعليمات الدفع عبر CCP (تظهر للعميل بعد قبول عرض السعر)'}
          </label>
          <textarea
            rows={4}
            disabled={!isFounder}
            value={ccpInstructions}
            onChange={(e) => setCcpInstructions(e.target.value)}
            className="agency-input w-full px-3 py-2 text-xs disabled:opacity-60"
          />
        </div>
        {msg && <p className="text-xs text-emerald-700">{msg}</p>}
        <button
          type="submit"
          disabled={!isFounder}
          className="agency-btn-primary px-5 py-2.5 text-xs font-semibold disabled:opacity-50 cursor-pointer"
        >
          {isFr ? 'Enregistrer les paramètres' : 'حفظ الإعدادات'}
        </button>
      </form>
    </div>
  );
}

export function AdminLogsPanel({
  executions,
  audits,
}: {
  executions: AgentExecutionRecord[];
  audits: AuditLogRecord[];
}) {
  const { language } = useAuth();
  const isFr = language === 'fr';
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
      <div className="bg-white border border-[#E5E2DC] p-6 space-y-3">
        <h3 className="text-sm font-semibold text-[#0F2038]">
          {isFr ? 'Exécutions récentes des agents IA' : 'أحدث عمليات وكلاء الذكاء الاصطناعي'}
        </h3>
        {executions.length === 0 ? (
          <p className="text-xs text-[#667385]">
            {isFr ? 'Aucune exécution enregistrée.' : 'لا توجد عمليات مسجّلة بعد.'}
          </p>
        ) : (
          <div className="divide-y divide-[#F2F0EB] text-xs">
            {executions.slice(0, 20).map((ex) => (
              <div key={ex.id} className="py-2.5 space-y-0.5">
                <p className="font-semibold text-[#0F2038]">
                  {ex.agentKey} · {ex.status} · #{ex.attempt}
                </p>
                <p className="text-[#667385] font-mono tabular-nums">{ex.createdAt.slice(0, 19)}</p>
                {ex.error && <p className="text-red-700">{ex.error}</p>}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white border border-[#E5E2DC] p-6 space-y-3">
        <h3 className="text-sm font-semibold text-[#0F2038]">
          {isFr ? 'Journal d’audit immuable' : 'سجل التدقيق غير القابل للتعديل'}
        </h3>
        {audits.length === 0 ? (
          <p className="text-xs text-[#667385]">
            {isFr ? 'Aucun événement enregistré.' : 'لا توجد أحداث تدقيق بعد.'}
          </p>
        ) : (
          <div className="divide-y divide-[#F2F0EB] text-xs">
            {audits.slice(0, 25).map((a) => (
              <div key={a.id} className="py-2.5 space-y-0.5">
                <p className="font-semibold text-[#0F2038]">
                  {a.action} · {a.entityType}
                </p>
                <p className="text-[#3E4C61]">{a.detail || a.entityId}</p>
                <p className="text-[#667385] font-mono tabular-nums">
                  {a.actorEmail || a.actorId} · {a.createdAt.slice(0, 19)}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
