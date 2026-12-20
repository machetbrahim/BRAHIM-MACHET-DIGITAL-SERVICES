import React, { useEffect, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  updateDoc,
  where,
  limit,
} from 'firebase/firestore';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  FolderArchive,
  Loader2,
  Lock,
  Upload,
  X,
  ZoomIn,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  downloadAllAsZip,
  formatFileSize,
  getDeliverableDisplayName,
  getSafeExternalUrl,
  signDeliverableDownload,
  SignedDownloadResult,
  triggerBlobDownload,
} from '../lib/downloadHelper';
import {
  ADMIN_NOTIFICATIONS_CHANNEL,
  logAudit,
  markNotificationRead,
  pushNotification,
} from '../lib/firestoreHelpers';
import { useAuth } from '../contexts/AuthContext';
import { orderStatusLabel, paymentRecordStatusLabel, paymentStatusLabel, t } from '../lib/i18n';
import {
  DeliverableRecord,
  NotificationRecord,
  OrderRecord,
  PaymentRecord,
  PreviewRecord,
  QuotationRecord,
  SystemSettingRecord,
} from '../types/domain';
import { AuthGate } from './AuthGate';
import { AppRoute } from './Header';
import { formatNotificationTime, NotificationsFeed, severityMeta } from './NotificationsFeed';

type ClientTab = 'overview' | 'orders' | 'notifications' | 'payments' | 'profile' | 'support';

interface ClientPortalProps {
  onNavigate: (r: AppRoute) => void;
  initialTab?: ClientTab;
  initialOrderId?: string;
}

export function ClientPortal({ onNavigate, initialTab = 'overview', initialOrderId }: ClientPortalProps) {
  const { firebaseUser, clientProfile, refreshProfiles, language } = useAuth();
  const isFr = language === 'fr';
  const [tab, setTab] = useState<ClientTab>(initialTab);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [quotations, setQuotations] = useState<QuotationRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [previews, setPreviews] = useState<PreviewRecord[]>([]);
  const [deliverables, setDeliverables] = useState<DeliverableRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [publicSettings, setPublicSettings] = useState<SystemSettingRecord | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(initialOrderId || null);

  const [followUpText, setFollowUpText] = useState('');
  const [receiptRef, setReceiptRef] = useState('');
  const [receiptAmount, setReceiptAmount] = useState('');
  const [receiptDate, setReceiptDate] = useState(new Date().toISOString().slice(0, 10));
  const [receiptMethod, setReceiptMethod] = useState<'CCP' | 'PAYPAL'>('CCP');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [listenerError, setListenerError] = useState('');
  const [showRevisionBox, setShowRevisionBox] = useState(false);
  const [previewRevisionNote, setPreviewRevisionNote] = useState('');
  const [brokenPreviewIds, setBrokenPreviewIds] = useState<Record<string, boolean>>({});
  const [zoomedPreview, setZoomedPreview] = useState<PreviewRecord | null>(null);
  const [downloadingDelId, setDownloadingDelId] = useState<string | null>(null);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [deliverableError, setDeliverableError] = useState('');
  const [deliverableSuccess, setDeliverableSuccess] = useState('');
  const [fallbackSignedLinks, setFallbackSignedLinks] = useState<Record<string, SignedDownloadResult>>({});
  const paymentSectionRef = useRef<HTMLFormElement | null>(null);
  const deliverablesSectionRef = useRef<HTMLDivElement | null>(null);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [country, setCountry] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (initialOrderId) {
      setSelectedOrderId(initialOrderId);
    }
  }, [initialOrderId]);

  useEffect(() => {
    if (clientProfile) {
      setFirstName(clientProfile.firstName);
      setLastName(clientProfile.lastName);
      setCountry(clientProfile.country);
      setPhone(clientProfile.phone || '');
      setWhatsapp(clientProfile.whatsapp || '');
    }
  }, [clientProfile]);

  const uid = firebaseUser?.uid;
  useEffect(() => {
    if (!uid) return;

    setListenerError('');
    const onListenerError = (label: string) => (err: unknown) => {
      console.warn(`ClientPortal listener error (${label}):`, err);
      setListenerError(
        isFr
          ? 'Certaines informations n’ont pas pu être actualisées. Rechargez la page si le problème persiste.'
          : 'تعذّر تحديث بعض البيانات حاليًا. يُرجى إعادة تحميل الصفحة أو التحقق من الاتصال.',
      );
    };

    const u1 = onSnapshot(
      query(collection(db, 'orders'), where('clientId', '==', uid), limit(50)),
      (snap) => {
        const rows = snap.docs
          .map((d) => ({ id: d.id, ...d.data() } as OrderRecord))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setOrders(rows);
      },
      onListenerError('orders'),
    );

    const u2 = onSnapshot(
      query(
        collection(db, 'quotations'),
        where('clientId', '==', uid),
        where('status', 'in', ['SENT', 'ACCEPTED', 'DECLINED']),
        limit(50),
      ),
      (snap) => setQuotations(snap.docs.map((d) => ({ id: d.id, ...d.data() } as QuotationRecord))),
      onListenerError('quotations'),
    );

    const u3 = onSnapshot(
      query(collection(db, 'payments'), where('clientId', '==', uid), limit(50)),
      (snap) => setPayments(snap.docs.map((d) => ({ id: d.id, ...d.data() } as PaymentRecord))),
      onListenerError('payments'),
    );

    const u4 = onSnapshot(
      query(
        collection(db, 'previews'),
        where('clientId', '==', uid),
        where('approvedByFounder', '==', true),
        where('sentToClient', '==', true),
        limit(50),
      ),
      (snap) =>
        setPreviews(
          snap.docs
            .map((d) => ({ id: d.id, ...d.data() } as PreviewRecord))
            .sort((a, b) => (a.slot || 0) - (b.slot || 0)),
        ),
      onListenerError('previews'),
    );

    const u5 = onSnapshot(
      query(
        collection(db, 'deliverables'),
        where('clientId', '==', uid),
        where('approvedByFounder', '==', true),
        where('releasedToClient', '==', true),
        limit(50),
      ),
      (snap) => setDeliverables(snap.docs.map((d) => ({ id: d.id, ...d.data() } as DeliverableRecord))),
      onListenerError('deliverables'),
    );

    const u6 = onSnapshot(
      query(collection(db, 'notifications'), where('recipientId', '==', uid), limit(30)),
      (snap) =>
        setNotifications(
          snap.docs
            .map((d) => ({ id: d.id, ...d.data() } as NotificationRecord))
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        ),
      onListenerError('notifications'),
    );

    getDoc(doc(db, 'system_settings', 'public'))
      .then((s) => s.exists() && setPublicSettings(s.data() as SystemSettingRecord))
      .catch(() => {});

    return () => {
      u1();
      u2();
      u3();
      u4();
      u5();
      u6();
    };
  }, [uid]);

  if (!firebaseUser || !clientProfile) {
    return <AuthGate requireClientProfile={true} />;
  }

  const selectedOrder = orders.find((o) => o.id === selectedOrderId) || orders[0] || null;
  const orderQuotes = selectedOrder ? quotations.filter((q) => q.orderId === selectedOrder.id) : [];
  const orderPreviews = selectedOrder
    ? previews
        .filter((p) => p.orderId === selectedOrder.id)
        .sort((a, b) => (a.slot || 0) - (b.slot || 0))
        .slice(0, 2)
    : [];
  const orderDeliverables = selectedOrder ? deliverables.filter((d) => d.orderId === selectedOrder.id) : [];

  const handleApprovePreview = async (order: OrderRecord, items: PreviewRecord[]) => {
    setBusy(true);
    setFeedback('');
    const now = new Date().toISOString();
    try {
      for (const pv of items) {
        await updateDoc(doc(db, 'previews', pv.id), {
          clientDecision: 'APPROVED',
          decidedAt: now,
        });
      }
      if (['PREVIEW_SENT', 'PREVIEW_READY'].includes(order.status)) {
        await updateDoc(doc(db, 'orders', order.id), {
          status: 'AWAITING_FINAL_PAYMENT',
          previewApprovedAt: now,
          updatedAt: now,
        });
      }
      await pushNotification({
        recipientId: ADMIN_NOTIFICATIONS_CHANNEL,
        orderId: order.id,
        title: `وافق العميل على المعاينة — ${order.orderNumber}`,
        message: `${order.clientName} وافق على المعاينة وبدأت مرحلة الدفع للطلب ${order.orderNumber}.`,
        severity: 'SUCCESS',
      });
      await pushNotification({
        recipientId: firebaseUser.uid,
        orderId: order.id,
        title: isFr
          ? `Aperçu validé — ${order.orderNumber}`
          : `تمت الموافقة على المعاينة — ${order.orderNumber}`,
        message: isFr
          ? 'Votre accord a été enregistré. Vous pouvez maintenant procéder au paiement ci-dessous.'
          : 'تم تسجيل موافقتك بنجاح وإشعار الفريق. يمكنك الآن الانتقال إلى مرحلة الدفع أدناه.',
        severity: 'SUCCESS',
      });
      await logAudit({
        action: 'CLIENT_APPROVED_PREVIEW',
        entityType: 'orders',
        entityId: order.id,
        detail: `${order.orderNumber} preview approved by client; moved to AWAITING_FINAL_PAYMENT`,
      });
      setShowRevisionBox(false);
      setPreviewRevisionNote('');
      setFeedback(
        isFr
          ? 'Merci ! Votre approbation a été enregistrée. Vous pouvez maintenant passer à l’étape de paiement.'
          : 'شكرًا لك! تم تسجيل موافقتك وإشعار الفريق، وبدأت الآن مرحلة الدفع.',
      );
      setTimeout(() => {
        paymentSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 150);
    } catch (err) {
      setFeedback(
        err instanceof Error
          ? err.message
          : isFr
            ? 'Impossible d’enregistrer votre validation pour le moment.'
            : 'تعذّر تسجيل موافقتك حاليًا. يُرجى المحاولة مجددًا.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRequestPreviewRevision = async (order: OrderRecord, items: PreviewRecord[]) => {
    const cleanNote = previewRevisionNote.trim();
    if (cleanNote.length < 3) {
      setFeedback(
        isFr
          ? 'Veuillez décrire brièvement les modifications souhaitées.'
          : 'يُرجى كتابة التعديلات المطلوبة باختصار قبل الإرسال.',
      );
      return;
    }
    setBusy(true);
    setFeedback('');
    const now = new Date().toISOString();
    try {
      for (const pv of items) {
        await updateDoc(doc(db, 'previews', pv.id), {
          clientDecision: 'REVISION_REQUESTED',
          clientNote: cleanNote.slice(0, 1000),
          decidedAt: now,
        });
      }
      if (['PREVIEW_SENT', 'PREVIEW_READY', 'AWAITING_FINAL_PAYMENT'].includes(order.status)) {
        await updateDoc(doc(db, 'orders', order.id), {
          status: 'CORRECTION_REQUIRED',
          previewRevisionNote: cleanNote.slice(0, 2000),
          updatedAt: now,
        });
      }
      await pushNotification({
        recipientId: ADMIN_NOTIFICATIONS_CHANNEL,
        orderId: order.id,
        title: `طلب تعديل على المعاينة — ${order.orderNumber}`,
        message: `${order.clientName} طلب تعديل المعاينة: ${cleanNote.slice(0, 350)}`,
        severity: 'WARNING',
      });
      await pushNotification({
        recipientId: firebaseUser.uid,
        orderId: order.id,
        title: isFr
          ? `Demande de modification envoyée — ${order.orderNumber}`
          : `تم إرسال طلب التعديل — ${order.orderNumber}`,
        message: isFr
          ? 'L’équipe a bien reçu vos remarques et préparera une version révisée.'
          : 'استلم الفريق ملاحظاتك وسيقوم بالتعديل وإعادة إرسال المعاينة قريبًا.',
        severity: 'INFO',
      });
      await logAudit({
        action: 'CLIENT_REQUESTED_PREVIEW_REVISION',
        entityType: 'orders',
        entityId: order.id,
        detail: `${order.orderNumber}: ${cleanNote.slice(0, 240)}`,
      });
      setShowRevisionBox(false);
      setPreviewRevisionNote('');
      setFeedback(
        isFr
          ? 'Votre demande de modification a été envoyée à l’équipe.'
          : 'تم إرسال طلب التعديل بنجاح إلى الفريق.',
      );
    } catch (err) {
      setFeedback(
        err instanceof Error
          ? err.message
          : isFr
            ? 'Impossible d’envoyer la demande de modification.'
            : 'تعذّر إرسال طلب التعديل. يُرجى المحاولة مجددًا.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleFollowUpSubmit = async (order: OrderRecord) => {
    if (!followUpText.trim()) return;
    setBusy(true);
    setFeedback('');
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        followUpAnswer: followUpText.trim().slice(0, 3000),
        status: 'UNDER_REVIEW',
        updatedAt: new Date().toISOString(),
      });
      await pushNotification({
        recipientId: ADMIN_NOTIFICATIONS_CHANNEL,
        orderId: order.id,
        title: `توضيحات جديدة من العميل — ${order.orderNumber}`,
        message: `${order.clientName} أرسل إجابة على المعلومات المطلوبة لخدمة ${order.serviceName}.`,
        severity: 'INFO',
      });
      await logAudit({
        action: 'CLIENT_FOLLOWUP_SUBMITTED',
        entityType: 'orders',
        entityId: order.id,
        detail: `Submitted clarification response for ${order.orderNumber}`,
      });
      setFollowUpText('');
      setFeedback(isFr ? 'Vos précisions ont été envoyées pour examen.' : 'تم إرسال إجابتك بنجاح للمراجعة.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleQuoteDecision = async (q: QuotationRecord, decision: 'ACCEPTED' | 'DECLINED') => {
    setBusy(true);
    setFeedback('');
    const now = new Date().toISOString();
    try {
      await updateDoc(doc(db, 'quotations', q.id), { status: decision, updatedAt: now });
      await updateDoc(doc(db, 'orders', q.orderId), {
        status: decision === 'ACCEPTED' ? 'CLIENT_ACCEPTED_QUOTATION' : 'CANCELLED',
        updatedAt: now,
      });
      await pushNotification({
        recipientId: ADMIN_NOTIFICATIONS_CHANNEL,
        orderId: q.orderId,
        title:
          decision === 'ACCEPTED'
            ? `قبول عرض السعر — ${q.orderNumber}`
            : `رفض عرض السعر — ${q.orderNumber}`,
        message:
          decision === 'ACCEPTED'
            ? `وافق العميل ${clientProfile.firstName} ${clientProfile.lastName} على عرض السعر (${q.amount} ${q.currency}). الطلب بانتظار الدفع.`
            : `رفض العميل ${clientProfile.firstName} ${clientProfile.lastName} عرض السعر (${q.amount} ${q.currency}).`,
        severity: decision === 'ACCEPTED' ? 'SUCCESS' : 'WARNING',
      });
      await logAudit({
        action: `QUOTATION_${decision}`,
        entityType: 'quotations',
        entityId: q.id,
        detail: `${q.orderNumber} ${decision}`,
      });
      setFeedback(
        decision === 'ACCEPTED'
          ? isFr
            ? 'Devis accepté. Veuillez suivre les instructions de paiement ci-dessous.'
            : 'تم قبول عرض السعر. يُرجى اتباع تعليمات الدفع أدناه.'
          : isFr
            ? 'Devis refusé.'
            : 'تم رفض عرض السعر.',
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `quotations/${q.id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleReceiptSubmit = async (e: React.FormEvent, order: OrderRecord) => {
    e.preventDefault();
    if (!receiptRef.trim() || !receiptAmount.trim()) return;
    if (receiptMethod === 'CCP' && !receiptFile) {
      setFeedback(
        isFr
          ? 'Veuillez joindre une copie claire (JPG, PNG ou PDF) de votre reçu CCP.'
          : 'يُرجى إرفاق صورة واضحة أو PDF لإيصال الدفع عبر CCP.',
      );
      return;
    }
    setBusy(true);
    setFeedback('');
    const now = new Date().toISOString();
    try {
      let storageRef = '';
      let fileName = 'transaction-reference';
      let mimeType = 'text/plain';
      let fileSize = 0;

      if (receiptFile) {
        const fd = new FormData();
        fd.append('orderId', order.id);
        fd.append('folder', 'RECEIPTS');
        fd.append('file', receiptFile);
        const upRes = await fetch('/api/files/upload', { method: 'POST', body: fd });
        const upJson = await upRes.json();
        if (!upRes.ok) throw new Error(upJson.error || 'Upload error');
        storageRef = upJson.storageRef;
        fileName = upJson.fileName;
        mimeType = upJson.mimeType;
        fileSize = upJson.size;
      }

      const amount = Number(receiptAmount);
      const payDoc = await addDoc(collection(db, 'payments'), {
        orderId: order.id,
        orderNumber: order.orderNumber,
        clientId: firebaseUser.uid,
        method: receiptMethod,
        amount: Number.isFinite(amount) && amount >= 0 ? amount : 0,
        currency: order.currency || 'USD',
        referenceNumber: receiptRef.trim().slice(0, 160),
        paymentDate: receiptDate,
        status: 'VERIFICATION_REQUIRED',
        createdAt: now,
        updatedAt: now,
      });

      await addDoc(collection(db, 'payment_receipts'), {
        orderId: order.id,
        paymentId: payDoc.id,
        clientId: firebaseUser.uid,
        referenceNumber: receiptRef.trim().slice(0, 160),
        amountPaid: Number.isFinite(amount) && amount >= 0 ? amount : 0,
        currency: order.currency || 'USD',
        paymentDate: receiptDate,
        fileName,
        mimeType,
        fileSize,
        storageRef,
        status: 'PENDING_VERIFICATION',
        createdAt: now,
      });

      await updateDoc(doc(db, 'orders', order.id), {
        status: 'PAYMENT_SUBMITTED',
        paymentStatus: 'PENDING_VERIFICATION',
        paymentMethod: receiptMethod,
        updatedAt: now,
      });

      await pushNotification({
        recipientId: firebaseUser.uid,
        orderId: order.id,
        title: isFr ? `Justificatif transmis (${order.orderNumber})` : `تم إرسال الإيصال (${order.orderNumber})`,
        message: t(language, 'receiptDisclaimer'),
        severity: 'INFO',
      });
      await pushNotification({
        recipientId: ADMIN_NOTIFICATIONS_CHANNEL,
        orderId: order.id,
        title: `إثبات دفع جديد يحتاج مراجعة — ${order.orderNumber}`,
        message: `${order.clientName} أرسل إيصال دفع (${receiptMethod}) بمبلغ ${Number.isFinite(amount) ? amount : 0} ${order.currency || 'USD'} · المرجع: ${receiptRef.trim()}.`,
        severity: 'URGENT',
      });

      setReceiptRef('');
      setReceiptAmount('');
      setReceiptFile(null);
      setFeedback(t(language, 'receiptDisclaimer'));
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : isFr ? 'Erreur d’envoi.' : 'حدث خطأ أثناء الإرسال.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadDeliverable = async (d: DeliverableRecord) => {
    setDownloadingDelId(d.id);
    setDeliverableError('');
    setDeliverableSuccess('');
    const safeExternal = getSafeExternalUrl(d.downloadUrl);

    try {
      if (d.storageRef) {
        try {
          const signed = await signDeliverableDownload(d);
          setFallbackSignedLinks((prev) => ({ ...prev, [d.id]: signed }));
          await triggerBlobDownload(signed.url, signed.fileName);
          setDeliverableSuccess(
            isFr
              ? `Téléchargement lancé : « ${signed.fileName} ». Si rien ne s’ouvre, utilisez le lien « Ouvrir directement » ci-dessous.`
              : `بدأ تحميل الملف «${signed.fileName}». إذا لم يبدأ تلقائيًا، اضغط على «فتح في تبويب جديد» أو «تحميل مباشر» أدناه.`,
          );
          return;
        } catch (err) {
          if (safeExternal) {
            window.open(safeExternal, '_blank', 'noopener,noreferrer');
            setDeliverableSuccess(
              isFr
                ? 'Ouverture du lien de téléchargement direct dans un nouvel onglet.'
                : 'تم فتح رابط التحميل المباشر البديل في نافذة جديدة.',
            );
            return;
          }
          const code = (err as Error & { code?: string }).code;
          if (code === 'FILE_MISSING') {
            throw new Error(
              isFr
                ? 'Ce fichier est temporairement indisponible sur le serveur. Notre équipe a été invitée à le re-téléverser — vous pouvez aussi nous contacter depuis l’onglet Support.'
                : 'هذا الملف غير متوفر مؤقتًا على الخادم. يُرجى إبلاغ الإدارة عبر تبويب «الدعم» لإعادة رفعه فورًا أو إرساله عبر البريد.',
            );
          }
          throw err;
        }
      }

      if (safeExternal) {
        window.open(safeExternal, '_blank', 'noopener,noreferrer');
        setDeliverableSuccess(
          isFr
            ? 'Ouverture du lien de téléchargement dans un nouvel onglet.'
            : 'تم فتح رابط التحميل في تبويب جديد.',
        );
        return;
      }

      throw new Error(
        isFr
          ? 'Aucun lien de fichier associé à ce livrable.'
          : 'لا يوجد ملف أو رابط تحميل مرتبط بهذا الطلب بعد.',
      );
    } catch (err) {
      setDeliverableError(
        err instanceof Error
          ? err.message
          : isFr
            ? 'Impossible de télécharger ce fichier pour le moment.'
            : 'تعذّر تحميل الملف حاليًا. يُرجى المحاولة مجددًا أو التواصل مع الإدارة.',
      );
    } finally {
      setDownloadingDelId(null);
    }
  };

  const handleDownloadAllZip = async (order: OrderRecord, items: DeliverableRecord[]) => {
    setDownloadingZip(true);
    setDeliverableError('');
    setDeliverableSuccess('');
    try {
      const { fileCount } = await downloadAllAsZip(order.id, order.orderNumber, items);
      setDeliverableSuccess(
        isFr
          ? `Archive ZIP (${fileCount} fichiers) en cours de téléchargement.`
          : `بدأ تحميل الأرشيف المضغوط ZIP (${fileCount} ملفات) بنجاح.`,
      );
    } catch (err) {
      setDeliverableError(
        err instanceof Error
          ? err.message
          : isFr
            ? 'Impossible de créer l’archive ZIP.'
            : 'تعذّر إنشاء ملف ZIP حاليًا. يمكنك تحميل كل ملف على حدة.',
      );
    } finally {
      setDownloadingZip(false);
    }
  };

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback('');
    try {
      await updateDoc(doc(db, 'clients', firebaseUser.uid), {
        firstName: firstName.trim().slice(0, 100),
        lastName: lastName.trim().slice(0, 100),
        country: country.trim().slice(0, 100),
        phone: phone.trim().slice(0, 40),
        whatsapp: whatsapp.trim().slice(0, 40),
        updatedAt: new Date().toISOString(),
      });
      await refreshProfiles();
      setFeedback(isFr ? 'Profil mis à jour.' : 'تم تحديث الملف الشخصي بنجاح.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `clients/${firebaseUser.uid}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
      <div className="navy-brand-surface rounded-2xl px-6 py-7 sm:px-8 sm:py-8 mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-5 shadow-sm border border-[#B5924C]/25">
        <div>
          <p className="text-xs text-[#D4B77A] font-medium mb-1.5">{t(language, 'clientPortalTitle')}</p>
          <h1 className="font-display-agency text-2xl sm:text-3xl text-white">
            {t(language, 'welcome')}، {clientProfile.firstName}
          </h1>
        </div>
        <button
          onClick={() => onNavigate('request')}
          className="agency-btn-gold px-5 py-2.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[44px] self-start sm:self-auto"
        >
          {t(language, 'newProjectRequest')}
        </button>
      </div>

      {/* Responsive Sub-navigation */}
      <div className="flex items-center gap-1 p-1 bg-[#EFECE5] rounded-xl border border-[#E4DFD4] mb-8 overflow-x-auto no-scrollbar max-w-full w-fit">
        {(
          [
            ['overview', t(language, 'tabOverview')],
            ['orders', t(language, 'tabOrders')],
            ['notifications', t(language, 'notifications')],
            ['payments', t(language, 'tabPayments')],
            ['profile', t(language, 'tabProfile')],
            ['support', t(language, 'tabSupport')],
          ] as const
        ).map(([id, label]) => {
          const unreadCount = id === 'notifications' ? notifications.filter((n) => !n.read).length : 0;
          return (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg cursor-pointer transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
                tab === id
                  ? 'bg-[#0B1B33] text-[#F7F5F0] shadow-xs'
                  : 'text-[#5F6F84] hover:text-[#0B1B33]'
              }`}
            >
              <span>{label}</span>
              {unreadCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {listenerError && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{listenerError}</span>
        </div>
      )}

      {feedback && (
        <div className="mb-6 p-4 rounded-xl bg-[#FAF4E6] border border-[#D4B77A] text-xs text-[#0B1B33]">
          {feedback}
        </div>
      )}

      {tab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {[
              { label: t(language, 'totalOrders'), value: orders.length, accent: 'text-[#0B1B33]' },
              {
                label: t(language, 'pendingQuotes'),
                value: quotations.filter((q) => q.status === 'SENT').length,
                accent: 'text-[#8C6A2E]',
              },
              {
                label: t(language, 'previewsReady'),
                value: previews.length,
                accent: 'text-[#0B1B33]',
                onClick: () => {
                  const firstWithPreview = previews[0]?.orderId;
                  if (firstWithPreview) setSelectedOrderId(firstWithPreview);
                  setTab('orders');
                },
              },
              {
                label: t(language, 'deliveredFiles'),
                value: deliverables.length,
                accent: 'text-emerald-800',
                onClick: () => {
                  const firstWithDel = deliverables[0]?.orderId;
                  if (firstWithDel) setSelectedOrderId(firstWithDel);
                  setTab('orders');
                  window.setTimeout(() => {
                    deliverablesSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }, 150);
                },
              },
            ].map((stat) => (
              <div
                key={stat.label}
                onClick={stat.onClick}
                className={`bg-white rounded-2xl border border-[#E4DFD4] p-5 sm:p-6 ${
                  stat.onClick ? 'cursor-pointer hover:border-[#B5924C] transition-colors' : ''
                }`}
              >
                <p className="text-xs text-[#5F6F84] mb-1.5">{stat.label}</p>
                <p className={`text-3xl font-semibold tabular-nums ${stat.accent}`}>{stat.value}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
            <div className="lg:col-span-2">
              <h2 className="text-base font-semibold text-[#0B1B33] mb-4">{t(language, 'recentOrders')}</h2>
              {orders.length === 0 ? (
                <div className="p-8 sm:p-10 rounded-2xl bg-white border border-[#E4DFD4] text-center">
                  <p className="text-sm text-[#3A4A60] mb-5">{t(language, 'noOrdersYet')}</p>
                  <button
                    onClick={() => onNavigate('request')}
                    className="agency-btn-primary px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer min-h-[42px]"
                  >
                    {t(language, 'submitFirstOrder')}
                  </button>
                </div>
              ) : (
                <div className="bg-white rounded-2xl border border-[#E4DFD4] overflow-hidden divide-y divide-[#EFECE5]">
                  {orders.slice(0, 6).map((o) => (
                    <button
                      key={o.id}
                      onClick={() => {
                        setSelectedOrderId(o.id);
                        setTab('orders');
                      }}
                      className="w-full p-4 sm:p-5 text-start hover:bg-[#F7F5F0] transition-colors flex items-center justify-between gap-4 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-xs text-[#5F6F84] font-mono tabular-nums">
                          {o.orderNumber} · {o.dayKey}
                        </p>
                        <p className="text-sm font-semibold text-[#0B1B33] truncate mt-0.5">{o.serviceName}</p>
                      </div>
                      <span className="text-xs font-medium text-[#8C6A2E] whitespace-nowrap shrink-0">
                        {orderStatusLabel(language, o.status)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <h2 className="text-base font-semibold text-[#0B1B33] flex items-center gap-2">
                  <span>{t(language, 'notifications')}</span>
                  {notifications.some((n) => !n.read) && (
                    <span className="min-w-[20px] h-[20px] px-1.5 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {notifications.filter((n) => !n.read).length}
                    </span>
                  )}
                </h2>
                {notifications.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setTab('notifications')}
                    className="text-xs font-medium text-[#8C6A2E] hover:underline cursor-pointer"
                  >
                    {isFr ? 'Tout voir' : 'عرض الكل'}
                  </button>
                )}
              </div>
              <div className="bg-white rounded-2xl border border-[#E4DFD4] overflow-hidden divide-y divide-[#EFECE5]">
                {notifications.length === 0 ? (
                  <p className="p-6 text-xs text-[#5F6F84] text-center">{t(language, 'noNotifications')}</p>
                ) : (
                  notifications.slice(0, 6).map((n) => {
                    const meta = severityMeta(n.severity, language);
                    return (
                      <button
                        key={n.id}
                        type="button"
                        onClick={async () => {
                          if (!n.read) await markNotificationRead(n.id);
                          if (n.orderId) {
                            setSelectedOrderId(n.orderId);
                            setTab('orders');
                          } else {
                            setTab('notifications');
                          }
                        }}
                        className={`w-full text-start p-4 border-s-4 transition-colors hover:bg-[#F7F5F0] cursor-pointer ${
                          meta.border
                        } ${n.read ? 'bg-white' : 'bg-[#FCFBF8]'}`}
                      >
                        <p className={`text-xs mb-1 ${n.read ? 'font-medium text-[#0B1B33]' : 'font-semibold text-[#0B1B33]'}`}>
                          {!n.read && (
                            <span className={`inline-block w-1.5 h-1.5 rounded-full me-1.5 align-middle ${meta.dot}`} />
                          )}
                          {n.title}
                        </p>
                        <p className="text-xs text-[#3A4A60] leading-relaxed line-clamp-2">{n.message}</p>
                        <p className="text-[10px] text-[#5F6F84] tabular-nums mt-1">
                          {formatNotificationTime(n.createdAt, language)}
                        </p>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'notifications' && (
        <NotificationsFeed
          items={notifications}
          mode="client"
          language={language}
          onOpenOrder={(orderId) => {
            setSelectedOrderId(orderId);
            setTab('orders');
          }}
        />
      )}

      {tab === 'orders' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
          <div className="lg:col-span-4 space-y-2.5">
            {orders.length === 0 ? (
              <div className="p-6 rounded-2xl bg-white border border-[#E4DFD4] text-xs text-[#5F6F84] text-center">
                {t(language, 'noOrdersYet')}
              </div>
            ) : (
              orders.map((o) => {
                const pvCount = previews.filter((p) => p.orderId === o.id).length;
                return (
                  <button
                    key={o.id}
                    onClick={() => {
                      setSelectedOrderId(o.id);
                      setShowRevisionBox(false);
                    }}
                    className={`w-full text-start p-4 rounded-xl border transition-all cursor-pointer ${
                      selectedOrder?.id === o.id
                        ? 'bg-white border-[#B5924C] shadow-xs'
                        : 'bg-[#FFFFFF] border-[#E4DFD4] hover:border-[#CFC7B8]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-mono text-[#5F6F84] tabular-nums">{o.orderNumber}</p>
                      {pvCount > 0 && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[#FAF4E6] text-[#8C6A2E] border border-[#D4B77A]">
                          <Eye className="w-3 h-3" />
                          {isFr ? `Aperçu ${pvCount}/2` : `معاينة ${pvCount}/2`}
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-[#0B1B33] mt-0.5">{o.serviceName}</p>
                    <p className="text-xs text-[#8C6A2E] mt-1">{orderStatusLabel(language, o.status)}</p>
                  </button>
                );
              })
            )}
          </div>

          <div className="lg:col-span-8">
            {selectedOrder ? (
              <div className="bg-white rounded-2xl border border-[#E4DFD4] shadow-xs p-5 sm:p-8 space-y-8">
                <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-[#E4DFD4]">
                  <div>
                    <p className="text-xs font-mono text-[#5F6F84] tabular-nums mb-1">
                      {selectedOrder.orderNumber} · {selectedOrder.dayKey}
                    </p>
                    <h2 className="font-display-agency text-2xl text-[#0B1B33]">
                      {selectedOrder.serviceName}
                    </h2>
                  </div>
                  <div className="text-end text-xs">
                    <p className="font-semibold text-[#0F2038]">
                      {orderStatusLabel(language, selectedOrder.status)}
                    </p>
                    <p className="text-[#667385] mt-1">
                      {t(language, 'colPayment')}: {paymentStatusLabel(language, selectedOrder.paymentStatus)}
                    </p>
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-[#0F2038] mb-2">{t(language, 'projectBrief')}</h3>
                  <p className="text-sm text-[#3E4C61] whitespace-pre-wrap leading-relaxed">
                    {selectedOrder.description}
                  </p>
                </div>

                {selectedOrder.status === 'WAITING_FOR_INFORMATION' && (
                  <div className="p-5 rounded-xl bg-[#FAF4E6] border border-[#D4B77A] space-y-3">
                    <p className="text-xs font-semibold text-[#0B1B33]">{t(language, 'additionalInfoReq')}</p>
                    {selectedOrder.aiMissingInfo && (
                      <p className="text-xs text-[#3A4A60]">{selectedOrder.aiMissingInfo}</p>
                    )}
                    <textarea
                      rows={3}
                      value={followUpText}
                      onChange={(e) => setFollowUpText(e.target.value)}
                      placeholder={t(language, 'provideDetailsPlaceholder')}
                      className="agency-input w-full p-3 text-sm bg-white"
                    />
                    <button
                      disabled={busy}
                      onClick={() => handleFollowUpSubmit(selectedOrder)}
                      className="agency-btn-primary px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer min-h-[42px]"
                    >
                      {t(language, 'submitDetails')}
                    </button>
                  </div>
                )}

                {orderQuotes.length > 0 && (
                  <div className="space-y-3 pt-4 border-t border-[#E4DFD4]">
                    <h3 className="text-sm font-semibold text-[#0B1B33]">{t(language, 'officialQuotes')}</h3>
                    {orderQuotes.map((q) => (
                      <div key={q.id} className="p-5 rounded-xl bg-[#F7F5F0] border border-[#E4DFD4] space-y-3">
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-xs font-medium text-[#5F6F84]">{q.status}</span>
                          <span className="text-lg font-semibold text-[#0B1B33] tabular-nums">
                            {q.amount} {q.currency}
                          </span>
                        </div>
                        <p className="text-sm text-[#3A4A60]">{q.scope}</p>
                        <p className="text-xs text-[#5F6F84]">
                          <strong className="text-[#0B1B33]">{t(language, 'deliverablesLabel')}</strong> {q.deliverables}
                        </p>
                        <p className="text-xs text-[#5F6F84]">
                          <strong className="text-[#0B1B33]">{t(language, 'paymentTermsLabel')}</strong> {q.paymentTerms}
                        </p>
                        {q.status === 'SENT' && (
                          <div className="flex flex-wrap items-center gap-3 pt-2">
                            <button
                              disabled={busy}
                              onClick={() => handleQuoteDecision(q, 'ACCEPTED')}
                              className="agency-btn-primary px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer min-h-[42px]"
                            >
                              {t(language, 'acceptQuote')}
                            </button>
                            <button
                              disabled={busy}
                              onClick={() => handleQuoteDecision(q, 'DECLINED')}
                              className="px-5 py-2.5 rounded-lg border border-[#CFC7B8] hover:border-[#0B1B33] text-[#0B1B33] text-xs font-semibold transition-colors cursor-pointer min-h-[42px]"
                            >
                              {t(language, 'declineQuote')}
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {selectedOrder.status === 'PREVIEW_READY' && orderPreviews.length === 0 && (
                  <div className="p-5 rounded-xl bg-[#FAF4E6] border border-[#D4B77A] text-xs text-[#0B1B33] flex items-start gap-2.5">
                    <Eye className="w-4 h-4 text-[#8C6A2E] shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      {isFr
                        ? 'Vos aperçus filigranés sont en cours de validation finale avant mise à disposition dans votre espace.'
                        : 'معايناتك بعلامة مائية قيد الاعتماد النهائي، وستظهر لك هنا مع أزرار الموافقة وطلب التعديل فور إرسالها.'}
                    </p>
                  </div>
                )}

                {orderPreviews.length > 0 && (() => {
                  const hasApproved =
                    selectedOrder.status === 'AWAITING_FINAL_PAYMENT' ||
                    orderPreviews.every((p) => p.clientDecision === 'APPROVED');
                  const hasRevision =
                    selectedOrder.status === 'CORRECTION_REQUIRED' ||
                    orderPreviews.some((p) => p.clientDecision === 'REVISION_REQUESTED');
                  const canApprove =
                    ['PREVIEW_SENT', 'PREVIEW_READY'].includes(selectedOrder.status) && !hasApproved;
                  const canRequestRevision = ['PREVIEW_SENT', 'PREVIEW_READY', 'AWAITING_FINAL_PAYMENT'].includes(
                    selectedOrder.status,
                  );

                  return (
                    <div className="space-y-4 pt-4 border-t border-[#E4DFD4]">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-sm font-semibold text-[#0B1B33]">
                          <Eye className="w-4 h-4 text-[#8C6A2E]" />
                          <span>
                            {t(language, 'watermarkedPreview')} ({orderPreviews.length} / 2)
                          </span>
                        </div>
                        {hasApproved ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {isFr ? 'Aperçu approuvé · Paiement ouvert' : 'تمت الموافقة · انتقل للدفع'}
                          </span>
                        ) : hasRevision ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-md bg-amber-50 text-amber-900 border border-amber-200">
                            <Edit3 className="w-3.5 h-3.5" />
                            {isFr ? 'Modification demandée' : 'تم طلب تعديل'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-md bg-[#FAF4E6] text-[#8C6A2E] border border-[#D4B77A]">
                            {isFr ? 'En attente de votre avis' : 'بانتظار رأيك وموافقتك'}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {orderPreviews.map((pv) => {
                          const isBroken = Boolean(brokenPreviewIds[pv.id]);
                          const hasImg = Boolean(pv.previewUrl) && !isBroken;
                          return (
                            <div
                              key={pv.id}
                              className="rounded-xl border border-[#E4DFD4] bg-[#EFECE5] overflow-hidden select-none flex flex-col"
                            >
                              <div className="relative h-60 bg-[#EFECE5]">
                                {hasImg ? (
                                  <img
                                    src={pv.previewUrl}
                                    alt={pv.caption || 'Brahim Machet – PREVIEW'}
                                    referrerPolicy="no-referrer"
                                    onError={() =>
                                      setBrokenPreviewIds((prev) => ({ ...prev, [pv.id]: true }))
                                    }
                                    className="w-full h-full object-cover pointer-events-none"
                                  />
                                ) : (
                                  <div className="h-full flex flex-col items-center justify-center gap-1.5 px-4 text-center text-xs text-[#5F6F84]">
                                    <Eye className="w-5 h-5 text-[#8C6A2E]" />
                                    <span>
                                      {isBroken
                                        ? isFr
                                          ? 'Impossible de charger l’image directement.'
                                          : 'تعذّر عرض الصورة مباشرة، يُرجى إبلاغ الفريق لإعادة إرسالها.'
                                        : t(language, 'previewPlaceholder')}
                                    </span>
                                  </div>
                                )}
                                <div className="absolute inset-0 preview-watermark-overlay flex items-center justify-center pointer-events-none">
                                  <span className="-rotate-24 text-sm sm:text-base font-bold tracking-widest text-[#0B1B33]/35 bg-white/55 px-4 py-1 rounded">
                                    {pv.watermarkText || 'Brahim Machet – PREVIEW'}
                                  </span>
                                </div>
                                <span className="absolute top-2.5 start-2.5 px-2 py-0.5 rounded bg-[#0B1B33]/80 text-[#F7F5F0] text-[10px] font-mono tabular-nums">
                                  #{pv.slot} / 2
                                </span>
                                {hasImg && (
                                  <button
                                    type="button"
                                    onClick={() => setZoomedPreview(pv)}
                                    aria-label={isFr ? 'Agrandir' : 'تكبير المعاينة'}
                                    className="absolute bottom-2.5 end-2.5 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0B1B33]/85 text-white text-[11px] font-medium cursor-pointer hover:bg-[#0B1B33]"
                                  >
                                    <ZoomIn className="w-3.5 h-3.5" />
                                    {isFr ? 'Agrandir' : 'تكبير'}
                                  </button>
                                )}
                              </div>
                              <div className="p-3.5 bg-white border-t border-[#E4DFD4] space-y-1 flex-1">
                                <p className="text-xs font-medium text-[#0B1B33] leading-relaxed">
                                  {pv.caption || t(language, 'previewNote')}
                                </p>
                                <p className="text-[11px] text-[#5F6F84]">{t(language, 'previewNote')}</p>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {selectedOrder.status === 'CORRECTION_REQUIRED' && selectedOrder.previewRevisionNote && (
                        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-1">
                          <p className="font-semibold">
                            {isFr ? 'Votre demande de modification envoyée :' : 'ملاحظات التعديل التي أرسلتها:'}
                          </p>
                          <p className="leading-relaxed whitespace-pre-wrap">{selectedOrder.previewRevisionNote}</p>
                          <p className="text-[11px] text-amber-800 pt-1">
                            {isFr
                              ? 'L’équipe travaille sur vos modifications et vous renverra l’aperçu mis à jour.'
                              : 'يعمل الفريق على تنفيذ التعديلات المطلوبة وسيعيد إرسال المعاينة المحدّثة قريبًا.'}
                          </p>
                        </div>
                      )}

                      {hasApproved && selectedOrder.status === 'AWAITING_FINAL_PAYMENT' && (
                        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                          <p className="leading-relaxed">
                            {isFr
                              ? 'Vous avez approuvé cet aperçu. Veuillez maintenant compléter l’étape de paiement ci-dessous pour recevoir vos fichiers finaux.'
                              : 'لقد وافقت على هذه المعاينة. يُرجى الآن استكمال خطوة الدفع أدناه لاستلام الملفات النهائية.'}
                          </p>
                        </div>
                      )}

                      {(canApprove || canRequestRevision) && (
                        <div className="p-4 sm:p-5 rounded-xl bg-[#FAF4E6] border border-[#D4B77A] space-y-3">
                          <p className="text-xs sm:text-sm font-semibold text-[#0B1B33]">
                            {isFr
                              ? 'Que pensez-vous de cet aperçu ?'
                              : 'هل توافق على هذه المعاينة؟'}
                          </p>
                          <div className="flex flex-wrap items-center gap-3">
                            {canApprove && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleApprovePreview(selectedOrder, orderPreviews)}
                                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 min-h-[44px]"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                                {isFr ? 'J’approuve' : 'أوافق'}
                              </button>
                            )}
                            {canRequestRevision && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => setShowRevisionBox((v) => !v)}
                                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg border border-[#0B1B33]/30 bg-white hover:border-[#0B1B33] text-[#0B1B33] text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 min-h-[44px]"
                              >
                                <Edit3 className="w-4 h-4 text-[#8C6A2E]" />
                                {isFr ? 'Demander une modification' : 'طلب تعديل'}
                              </button>
                            )}
                          </div>

                          {showRevisionBox && (
                            <div className="pt-3 border-t border-[#E4D5B1] space-y-3">
                              <textarea
                                rows={3}
                                value={previewRevisionNote}
                                onChange={(e) => setPreviewRevisionNote(e.target.value)}
                                placeholder={
                                  isFr
                                    ? 'Précisez les modifications souhaitées sur l’aperçu...'
                                    : 'اشرح التعديلات المطلوبة على المعاينة بدقة...'
                                }
                                className="agency-input w-full p-3 text-sm bg-white"
                              />
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleRequestPreviewRevision(selectedOrder, orderPreviews)}
                                  className="agency-btn-primary px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-60 min-h-[42px]"
                                >
                                  {isFr ? 'Envoyer la demande de modification' : 'إرسال طلب التعديل'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setShowRevisionBox(false)}
                                  className="px-4 py-2.5 rounded-lg text-xs text-[#5F6F84] hover:text-[#0B1B33] cursor-pointer"
                                >
                                  {isFr ? 'Annuler' : 'إلغاء'}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {['CLIENT_ACCEPTED_QUOTATION', 'AWAITING_PAYMENT', 'AWAITING_FINAL_PAYMENT', 'PREVIEW_SENT'].includes(
                  selectedOrder.status,
                ) && (
                  <form
                    ref={paymentSectionRef}
                    onSubmit={(e) => handleReceiptSubmit(e, selectedOrder)}
                    className="p-5 sm:p-6 rounded-xl bg-[#F7F5F0] border border-[#E4DFD4] space-y-4"
                  >
                    <h3 className="text-sm font-semibold text-[#0B1B33]">{t(language, 'submitPaymentProof')}</h3>
                    {publicSettings?.ccpInstructions && receiptMethod === 'CCP' && (
                      <p className="text-xs text-[#3A4A60] whitespace-pre-wrap bg-white p-3.5 rounded-lg border border-[#E4DFD4]">
                        {publicSettings.ccpInstructions}
                      </p>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <select
                        value={receiptMethod}
                        onChange={(e) => setReceiptMethod(e.target.value as 'CCP' | 'PAYPAL')}
                        className="agency-input px-3 py-2.5 text-xs bg-white min-h-[42px]"
                      >
                        <option value="CCP">{t(language, 'payCcp')}</option>
                        <option value="PAYPAL">{t(language, 'payPaypal')}</option>
                      </select>
                      <input
                        type="date"
                        required
                        value={receiptDate}
                        onChange={(e) => setReceiptDate(e.target.value)}
                        className="agency-input px-3 py-2.5 text-xs bg-white min-h-[42px]"
                      />
                      <input
                        required
                        value={receiptRef}
                        onChange={(e) => setReceiptRef(e.target.value)}
                        placeholder={t(language, 'receiptRefPlaceholder')}
                        className="agency-input px-3 py-2.5 text-xs bg-white min-h-[42px]"
                      />
                      <input
                        required
                        type="number"
                        step="0.01"
                        min="0"
                        value={receiptAmount}
                        onChange={(e) => setReceiptAmount(e.target.value)}
                        placeholder={`${t(language, 'amountPaidPlaceholder')} (${selectedOrder.currency || 'USD'})`}
                        className="agency-input px-3 py-2.5 text-xs bg-white min-h-[42px]"
                      />
                    </div>
                    <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-medium bg-white border border-[#CFC7B8] hover:border-[#B5924C] transition-colors cursor-pointer min-h-[42px]">
                      <Upload className="w-3.5 h-3.5 text-[#8C6A2E]" />
                      <span className="truncate max-w-[240px]">{receiptFile ? receiptFile.name : t(language, 'uploadReceiptLabel')}</span>
                      <input
                        type="file"
                        accept=".jpg,.jpeg,.png,.pdf"
                        className="hidden"
                        onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                      />
                    </label>
                    <p className="text-[11px] text-[#5F6F84]">{t(language, 'receiptDisclaimer')}</p>
                    <button
                      type="submit"
                      disabled={busy}
                      className="agency-btn-primary px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer min-h-[42px]"
                    >
                      {t(language, 'submitPaymentBtn')}
                    </button>
                  </form>
                )}

                <div ref={deliverablesSectionRef} className="space-y-3 pt-4 border-t border-[#E4DFD4]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#0B1B33]">
                      {orderDeliverables.length > 0 ? (
                        <FileText className="w-4 h-4 text-emerald-700" />
                      ) : selectedOrder.paymentStatus === 'CONFIRMED' ? (
                        <Clock className="w-4 h-4 text-[#8C6A2E]" />
                      ) : (
                        <Lock className="w-4 h-4 text-[#5F6F84]" />
                      )}
                      <span>
                        {t(language, 'finalDeliverables')}
                        {orderDeliverables.length > 0 ? ` (${orderDeliverables.length})` : ''}
                      </span>
                    </div>
                    {orderDeliverables.filter((d) => Boolean(d.storageRef)).length > 1 && (
                      <button
                        type="button"
                        disabled={downloadingZip}
                        onClick={() => handleDownloadAllZip(selectedOrder, orderDeliverables)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#0B1B33] text-[#0B1B33] hover:bg-[#0B1B33] hover:text-white transition-colors text-xs font-semibold cursor-pointer disabled:opacity-50 min-h-[38px]"
                      >
                        {downloadingZip ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <FolderArchive className="w-3.5 h-3.5" />
                        )}
                        {isFr ? 'Tout télécharger (ZIP)' : 'تحميل الكل (ZIP)'}
                      </button>
                    )}
                  </div>

                  {deliverableError && (
                    <div className="p-3 rounded-xl border border-red-200 bg-red-50 text-xs text-red-800 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{deliverableError}</span>
                    </div>
                  )}

                  {deliverableSuccess && (
                    <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50 text-xs text-emerald-900 flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{deliverableSuccess}</span>
                    </div>
                  )}

                  {orderDeliverables.length === 0 ? (
                    selectedOrder.paymentStatus === 'CONFIRMED' ||
                    ['PAYMENT_CONFIRMED', 'READY_FOR_DELIVERY', 'DELIVERY_IN_PROGRESS', 'DELIVERED'].includes(
                      selectedOrder.status,
                    ) ? (
                      <div className="p-4 rounded-xl border border-[#D4B77A] bg-[#FAF4E6] text-xs text-[#0B1B33]">
                        {isFr
                          ? 'Paiement confirmé. Vos fichiers finaux sont en cours de préparation ou de validation finale et apparaîtront ici dès leur mise à disposition.'
                          : 'تم تأكيد الدفع بنجاح. ملفاتك النهائية قيد الرفع أو الاعتماد النهائي وستظهر هنا للتحميل فور إتاحتها من الإدارة.'}
                      </div>
                    ) : (
                      <p className="text-xs text-[#5F6F84]">{t(language, 'deliverablesLocked')}</p>
                    )
                  ) : (
                    <div className="space-y-2.5">
                      {orderDeliverables.map((del) => {
                        const displayName = getDeliverableDisplayName(del);
                        const safeExternal = getSafeExternalUrl(del.downloadUrl);
                        const signed = fallbackSignedLinks[del.id];
                        const isLoading = downloadingDelId === del.id;

                        return (
                          <div
                            key={del.id}
                            className="p-4 rounded-xl border border-[#E4DFD4] bg-[#F7F5F0] space-y-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-4">
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-[#0B1B33] break-words">{displayName}</p>
                                <p className="text-xs text-[#5F6F84] tabular-nums">
                                  {del.format}
                                  {del.fileSize ? ` · ${formatFileSize(del.fileSize)}` : ''}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  disabled={isLoading}
                                  onClick={() => handleDownloadDeliverable(del)}
                                  className="agency-btn-primary inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-60 min-h-[42px]"
                                >
                                  {isLoading ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D4B77A]" />
                                  ) : (
                                    <Download className="w-3.5 h-3.5 text-[#D4B77A]" />
                                  )}
                                  {isLoading
                                    ? isFr
                                      ? 'Téléchargement...'
                                      : 'جاري التحميل...'
                                    : t(language, 'download')}
                                </button>
                                {safeExternal && (
                                  <a
                                    href={safeExternal}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#B5924C] bg-white text-[#8C6A2E] text-xs font-semibold min-h-[42px]"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                    {isFr ? 'Lien direct' : 'رابط مباشر'}
                                  </a>
                                )}
                              </div>
                            </div>

                            {signed && (
                              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#E4DFD4] text-[11px]">
                                <a
                                  href={signed.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  download={signed.fileName}
                                  className="inline-flex items-center gap-1 font-semibold text-[#0B1B33] underline hover:text-[#8C6A2E]"
                                >
                                  <Download className="w-3 h-3" />
                                  {isFr ? 'Téléchargement direct (nouvel onglet)' : 'تحميل مباشر (تبويب جديد)'}
                                </a>
                                <a
                                  href={signed.viewUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-semibold text-[#8C6A2E] underline hover:text-[#0B1B33]"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  {isFr ? 'Ouvrir le fichier dans le navigateur' : 'فتح الملف في المتصفح'}
                                </a>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-12 bg-white border border-[#E5E2DC] text-center text-sm text-[#667385]">
                {t(language, 'selectOrderHint')}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'payments' && (
        <div className="bg-white rounded-2xl border border-[#E4DFD4] overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-[#E4DFD4] bg-[#F7F5F0] text-xs text-[#5F6F84]">
              <tr>
                <th className="text-start py-3.5 px-4 font-medium">{t(language, 'colOrder')}</th>
                <th className="text-start py-3.5 px-4 font-medium">{t(language, 'colMethod')}</th>
                <th className="text-start py-3.5 px-4 font-medium">{t(language, 'colReference')}</th>
                <th className="text-end py-3.5 px-4 font-medium">{t(language, 'colAmount')}</th>
                <th className="text-start py-3.5 px-4 font-medium">{t(language, 'colStatus')}</th>
                <th className="text-start py-3.5 px-4 font-medium">{t(language, 'colDate')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE5]">
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-xs text-[#5F6F84]">
                    {t(language, 'noPaymentsYet')}
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F7F5F0]/60 transition-colors">
                    <td className="py-3.5 px-4 font-mono text-xs tabular-nums">{p.orderNumber}</td>
                    <td className="py-3.5 px-4 text-xs">{p.method}</td>
                    <td className="py-3.5 px-4 font-mono text-xs">{p.referenceNumber || '—'}</td>
                    <td className="py-3.5 px-4 text-end tabular-nums text-xs font-medium">
                      {p.amount} {p.currency}
                    </td>
                    <td className="py-3.5 px-4 text-xs">{paymentRecordStatusLabel(language, p.status)}</td>
                    <td className="py-3.5 px-4 text-xs tabular-nums">{p.paymentDate || p.createdAt.slice(0, 10)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'profile' && (
        <form onSubmit={handleProfileUpdate} className="max-w-xl bg-white rounded-2xl border border-[#E4DFD4] shadow-xs p-6 sm:p-8 space-y-5">
          <h2 className="font-display-agency text-2xl text-[#0B1B33]">{t(language, 'tabProfile')}</h2>
          <p className="text-xs text-[#5F6F84]">
            {t(language, 'verifiedEmailBadge')}: {firebaseUser.email}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              required
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder={t(language, 'firstName')}
              className="agency-input px-3.5 py-2.5 text-sm min-h-[44px]"
            />
            <input
              required
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder={t(language, 'lastName')}
              className="agency-input px-3.5 py-2.5 text-sm min-h-[44px]"
            />
          </div>
          <input
            required
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            placeholder={t(language, 'country')}
            className="agency-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={t(language, 'phone')}
              className="agency-input px-3.5 py-2.5 text-sm min-h-[44px]"
            />
            <input
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder={t(language, 'whatsapp')}
              className="agency-input px-3.5 py-2.5 text-sm min-h-[44px]"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="agency-btn-primary px-6 py-2.5 rounded-lg text-xs font-semibold cursor-pointer min-h-[44px]"
          >
            {t(language, 'saveChanges')}
          </button>
        </form>
      )}

      {tab === 'support' && (
        <div className="max-w-xl bg-white rounded-2xl border border-[#E4DFD4] shadow-xs p-6 sm:p-8 space-y-4">
          <h2 className="font-display-agency text-2xl text-[#0B1B33]">{t(language, 'supportTitle')}</h2>
          <p className="text-sm text-[#3A4A60] leading-relaxed">{t(language, 'supportDesc')}</p>
          <p className="text-xs text-[#5F6F84]">
            {t(language, 'supportEmailLabel')}{' '}
            <span className="font-medium text-[#0B1B33]">
              {publicSettings?.supportEmail || (isFr ? 'Configuré dans les paramètres' : 'يُحدّد في الإعدادات')}
            </span>
          </p>
          <p className="text-xs text-[#5F6F84]">{t(language, 'supportHint')}</p>
        </div>
      )}

      {zoomedPreview && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1B33]/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setZoomedPreview(null)}
        >
          <div
            className="relative max-w-4xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-[#E4DFD4]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomedPreview(null)}
              aria-label={isFr ? 'Fermer' : 'إغلاق'}
              className="absolute top-3 end-3 z-20 w-9 h-9 rounded-full bg-[#0B1B33]/85 text-white flex items-center justify-center cursor-pointer hover:bg-[#0B1B33]"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="relative bg-[#EFECE5] max-h-[75vh] overflow-hidden flex items-center justify-center select-none">
              <img
                src={zoomedPreview.previewUrl}
                alt={zoomedPreview.caption || 'Brahim Machet – PREVIEW'}
                referrerPolicy="no-referrer"
                className="w-full max-h-[75vh] object-contain pointer-events-none"
              />
              <div className="absolute inset-0 preview-watermark-overlay flex items-center justify-center pointer-events-none">
                <span className="-rotate-24 text-2xl sm:text-3xl font-bold tracking-widest text-[#0B1B33]/35 bg-white/55 px-6 py-2 rounded">
                  {zoomedPreview.watermarkText || 'Brahim Machet – PREVIEW'}
                </span>
              </div>
            </div>
            <div className="p-4 bg-white border-t border-[#E4DFD4]">
              <p className="text-sm font-medium text-[#0B1B33]">
                {zoomedPreview.caption || t(language, 'previewNote')}
              </p>
              <p className="text-xs text-[#5F6F84] mt-0.5">{t(language, 'previewNote')}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
