import React, { useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  limit,
} from 'firebase/firestore';
import {
  X,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Package,
  Eye,
  Send,
  Edit3,
  Download,
  ExternalLink,
  Lock,
  Unlock,
  RefreshCw,
  Link2,
  Loader2,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  formatFileSize,
  getDeliverableDisplayName,
  getDeliverableStoredName,
  getSafeExternalUrl,
  signDeliverableDownload,
  triggerBlobDownload,
} from '../lib/downloadHelper';
import { ADMIN_NOTIFICATIONS_CHANNEL, logAudit, pushNotification, sendAndLogEmail } from '../lib/firestoreHelpers';
import { useAuth } from '../contexts/AuthContext';
import { orderStatusLabel, paymentRecordStatusLabel, paymentStatusLabel, taskStatusLabel, t } from '../lib/i18n';
import {
  ALLOWED_ORDER_TRANSITIONS,
  AgentExecutionRecord,
  AgentKey,
  DeliverableRecord,
  OrderRecord,
  OrderStatus,
  PaymentReceiptRecord,
  PaymentRecord,
  PreviewRecord,
  ProductionTaskRecord,
  QuotationRecord,
  TaskStatus,
} from '../types/domain';

interface AdminOrderDrawerProps {
  order: OrderRecord;
  watermarkText: string;
  onClose: () => void;
}

const AI_AGENTS: { key: Exclude<AgentKey, 'RECEPTION_AGENT'>; labelAr: string; labelFr: string }[] = [
  { key: 'PROJECT_MANAGER_AGENT', labelAr: 'وكيل إدارة المشاريع', labelFr: 'Agent Gestion de Projet' },
  { key: 'RESEARCH_DOCUMENT_AGENT', labelAr: 'وكيل البحث والمستندات', labelFr: 'Agent Recherche & Docs' },
  { key: 'VISUAL_PRODUCTION_AGENT', labelAr: 'وكيل الإنتاج البصري', labelFr: 'Agent Production Visuelle' },
  { key: 'VIDEO_PRODUCTION_AGENT', labelAr: 'وكيل الفيديو والسيناريو', labelFr: 'Agent Vidéo & Script' },
  { key: 'WEB_APP_AGENT', labelAr: 'وكيل الويب والتطبيقات', labelFr: 'Agent Web & Applications' },
  { key: 'QUALITY_CONTROL_AGENT', labelAr: 'وكيل مراقبة الجودة', labelFr: 'Agent Contrôle Qualité' },
];

export function AdminOrderDrawer({ order, watermarkText, onClose }: AdminOrderDrawerProps) {
  const { firebaseUser, isFounder, language } = useAuth();
  const isFr = language === 'fr';
  const [tasks, setTasks] = useState<ProductionTaskRecord[]>([]);
  const [quotes, setQuotes] = useState<QuotationRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [receipts, setReceipts] = useState<PaymentReceiptRecord[]>([]);
  const [previews, setPreviews] = useState<PreviewRecord[]>([]);
  const [deliverables, setDeliverables] = useState<DeliverableRecord[]>([]);
  const [executions, setExecutions] = useState<AgentExecutionRecord[]>([]);

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [qScope, setQScope] = useState(order.description.slice(0, 400));
  const [qDeliverables, setQDeliverables] = useState(order.desiredOutputFormat || (isFr ? 'Fichiers finaux approuvés' : 'الملفات النهائية المعتمدة'));
  const [qAmount, setQAmount] = useState(order.quotedAmount ? String(order.quotedAmount) : '');
  const [qCurrency, setQCurrency] = useState(order.currency || 'USD');
  const [qTerms, setQTerms] = useState(
    isFr
      ? '100% avant livraison finale (ou 50% acompte / 50% après aperçu)'
      : '100% قبل التسليم النهائي (أو 50% دفعة أولى / 50% بعد المعاينة)',
  );
  const [qEstDate, setQEstDate] = useState(order.deadline || '');

  const [taskTitle, setTaskTitle] = useState('');
  const [taskAssigneeType, setTaskAssigneeType] = useState<'AI_AGENT' | 'TEAM_MEMBER'>('AI_AGENT');
  const [taskAssignee, setTaskAssignee] = useState('PROJECT_MANAGER_AGENT');

  const [previewCaption, setPreviewCaption] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [editingPreviewId, setEditingPreviewId] = useState<string | null>(null);
  const [editPreviewCaption, setEditPreviewCaption] = useState('');
  const [editPreviewUrl, setEditPreviewUrl] = useState('');
  const [brokenAdminPreviewIds, setBrokenAdminPreviewIds] = useState<Record<string, boolean>>({});
  const [deliverableExistsMap, setDeliverableExistsMap] = useState<Record<string, boolean>>({});
  const [checkingDeliverables, setCheckingDeliverables] = useState(false);
  const [downloadingDelId, setDownloadingDelId] = useState<string | null>(null);
  const [newDelName, setNewDelName] = useState('');
  const [newDelUrl, setNewDelUrl] = useState('');
  const [editingDelId, setEditingDelId] = useState<string | null>(null);
  const [editDelDisplayName, setEditDelDisplayName] = useState('');
  const [editDelUrl, setEditDelUrl] = useState('');

  useEffect(() => {
    const u1 = onSnapshot(
      query(collection(db, 'production_tasks'), where('orderId', '==', order.id), limit(50)),
      (s) => setTasks(s.docs.map((d) => ({ id: d.id, ...d.data() } as ProductionTaskRecord))),
    );
    const u2 = onSnapshot(
      query(collection(db, 'quotations'), where('orderId', '==', order.id), limit(20)),
      (s) => setQuotes(s.docs.map((d) => ({ id: d.id, ...d.data() } as QuotationRecord))),
    );
    const u3 = onSnapshot(
      query(collection(db, 'payments'), where('orderId', '==', order.id), limit(20)),
      (s) => setPayments(s.docs.map((d) => ({ id: d.id, ...d.data() } as PaymentRecord))),
    );
    const u4 = onSnapshot(
      query(collection(db, 'payment_receipts'), where('orderId', '==', order.id), limit(20)),
      (s) => setReceipts(s.docs.map((d) => ({ id: d.id, ...d.data() } as PaymentReceiptRecord))),
    );
    const u5 = onSnapshot(
      query(collection(db, 'previews'), where('orderId', '==', order.id), limit(10)),
      (s) => setPreviews(s.docs.map((d) => ({ id: d.id, ...d.data() } as PreviewRecord))),
    );
    const u6 = onSnapshot(
      query(collection(db, 'deliverables'), where('orderId', '==', order.id), limit(30)),
      (s) => setDeliverables(s.docs.map((d) => ({ id: d.id, ...d.data() } as DeliverableRecord))),
    );
    const u7 = onSnapshot(
      query(collection(db, 'agent_executions'), where('orderId', '==', order.id), limit(30)),
      (s) =>
        setExecutions(
          s.docs
            .map((d) => ({ id: d.id, ...d.data() } as AgentExecutionRecord))
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        ),
    );
    return () => {
      u1();
      u2();
      u3();
      u4();
      u5();
      u6();
      u7();
    };
  }, [order.id]);

  const completedTasks = tasks.filter((tk) => tk.status === 'COMPLETED').length;
  const progressPct = tasks.length > 0 ? Math.round((completedTasks / tasks.length) * 100) : 0;
  const allowedNext = ALLOWED_ORDER_TRANSITIONS[order.status] || [];

  const transitionStatus = async (next: OrderStatus) => {
    setBusy(true);
    setError('');
    setMessage('');
    const now = new Date().toISOString();
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: next,
        ...(next === 'DELIVERED' ? { completedAt: now } : {}),
        updatedAt: now,
      });
      await logAudit({
        action: 'ORDER_STATUS_CHANGED',
        entityType: 'orders',
        entityId: order.id,
        detail: `${order.orderNumber}: ${order.status} -> ${next}`,
      });
      const notifyClientStatuses: OrderStatus[] = [
        'UNDER_REVIEW',
        'WAITING_FOR_INFORMATION',
        'AWAITING_PAYMENT',
        'PAYMENT_CONFIRMED',
        'IN_PRODUCTION',
        'READY_FOR_DELIVERY',
        'DELIVERED',
        'AWAITING_FINAL_PAYMENT',
        'REFUSED',
        'CANCELLED',
        'BLOCKED',
      ];
      if (notifyClientStatuses.includes(next)) {
        const severity: 'INFO' | 'WARNING' | 'URGENT' | 'SUCCESS' =
          ['DELIVERED', 'READY_FOR_DELIVERY', 'PAYMENT_CONFIRMED'].includes(next)
            ? 'SUCCESS'
            : ['WAITING_FOR_INFORMATION', 'AWAITING_PAYMENT', 'AWAITING_FINAL_PAYMENT', 'BLOCKED'].includes(next)
              ? 'WARNING'
              : ['REFUSED', 'CANCELLED'].includes(next)
                ? 'URGENT'
                : 'INFO';
        await pushNotification({
          recipientId: order.clientId,
          orderId: order.id,
          title:
            order.preferredLanguage === 'fr'
              ? `Mise à jour de votre commande — ${order.orderNumber}`
              : `تحديث حالة طلبك — ${order.orderNumber}`,
          message:
            order.preferredLanguage === 'fr'
              ? `Nouveau statut : ${orderStatusLabel('fr', next)}.`
              : `أصبحت حالة طلبك الآن: ${orderStatusLabel('ar', next)}.`,
          severity,
        });
      }
      setMessage(orderStatusLabel(language, next));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update denied');
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    } finally {
      setBusy(false);
    }
  };

  const draftQuotationWithAI = async () => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const res = await fetch('/api/ai/quotation-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serviceName: order.serviceName,
          description: order.description,
          desiredOutputFormat: order.desiredOutputFormat,
          deadline: order.deadline,
          currency: qCurrency,
          language: order.preferredLanguage,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setQScope(json.draft.scope || qScope);
      setQDeliverables(json.draft.deliverables || qDeliverables);
      setQTerms(json.draft.paymentTerms || qTerms);
      setMessage(
        isFr
          ? 'Portée rédigée par Gemini. Vérifiez et saisissez le prix approuvé avant envoi.'
          : 'تمت صياغة نطاق العرض بواسطة Gemini. راجع وأدخل السعر المعتمد قبل الإرسال.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI draft unavailable');
    } finally {
      setBusy(false);
    }
  };

  const createAndSendQuotation = async (sendNow: boolean) => {
    const amountNum = Number(qAmount);
    if (!Number.isFinite(amountNum) || amountNum < 0) {
      setError(isFr ? 'Saisissez un montant valide.' : 'أدخل مبلغًا صحيحًا ومعتمدًا.');
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    const now = new Date().toISOString();
    try {
      const qRef = await addDoc(collection(db, 'quotations'), {
        orderId: order.id,
        orderNumber: order.orderNumber,
        clientId: order.clientId,
        scope: qScope.trim().slice(0, 3000),
        deliverables: qDeliverables.trim().slice(0, 2000),
        amount: amountNum,
        currency: qCurrency,
        estimatedDeliveryDate: qEstDate,
        paymentTerms: qTerms.trim().slice(0, 600),
        status: sendNow && isFounder ? 'SENT' : 'PENDING_FOUNDER_APPROVAL',
        ...(sendNow && isFounder ? { approvedBy: firebaseUser?.uid || '' } : {}),
        createdAt: now,
        updatedAt: now,
      });

      if (sendNow && isFounder) {
        await updateDoc(doc(db, 'orders', order.id), {
          status: 'QUOTATION_SENT',
          quotedAmount: amountNum,
          currency: qCurrency,
          updatedAt: now,
        });
        await pushNotification({
          recipientId: order.clientId,
          orderId: order.id,
          title: isFr ? `Devis prêt — ${order.orderNumber}` : `عرض السعر جاهز — ${order.orderNumber}`,
          message: `${amountNum} ${qCurrency}`,
          severity: 'INFO',
        });
        await sendAndLogEmail({
          to: order.clientEmail,
          subject: `${isFr ? 'Devis' : 'عرض سعر'} ${order.orderNumber} — Brahim Machet`,
          template: 'QUOTATION_SENT',
          orderId: order.id,
          orderNumber: order.orderNumber,
          isAdminAction: true,
          htmlBody: `<h2>${order.orderNumber}</h2><p>${amountNum} ${qCurrency}</p><p>${qScope}</p>`,
        });
      } else {
        await pushNotification({
          recipientId: ADMIN_NOTIFICATIONS_CHANNEL,
          orderId: order.id,
          title: `مسودة عرض سعر بانتظار اعتماد المؤسس — ${order.orderNumber}`,
          message: `تم حفظ عرض سعر بقيمة ${amountNum} ${qCurrency} بواسطة ${firebaseUser?.email || 'مدير'} ويحتاج موافقة المؤسس قبل الإرسال.`,
          severity: 'WARNING',
        });
      }

      await logAudit({
        action: sendNow && isFounder ? 'QUOTATION_APPROVED_AND_SENT' : 'QUOTATION_DRAFT_CREATED',
        entityType: 'quotations',
        entityId: qRef.id,
        detail: `${order.orderNumber}: ${amountNum} ${qCurrency}`,
      });
      setMessage(
        sendNow && isFounder
          ? isFr
            ? 'Devis approuvé et envoyé au client.'
            : 'تم اعتماد عرض السعر وإرساله للعميل.'
          : isFr
            ? 'Devis enregistré en attente de validation du fondateur.'
            : 'تم حفظ عرض السعر بانتظار موافقة المؤسس.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save quotation');
    } finally {
      setBusy(false);
    }
  };

  const runProductionAgent = async (agentKey: Exclude<AgentKey, 'RECEPTION_AGENT'>) => {
    setBusy(true);
    setError('');
    setMessage('');
    const now = new Date().toISOString();
    const attempts = executions.filter((e) => e.agentKey === agentKey).length + 1;
    if (attempts > 5) {
      setError(isFr ? 'Limite de 5 tentatives atteinte.' : 'تم بلوغ الحد الأقصى للمحاولات (5).');
      setBusy(false);
      return;
    }

    try {
      const res = await fetch('/api/ai/run-agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentKey,
          orderNumber: order.orderNumber,
          serviceName: order.serviceName,
          description: order.description,
          additionalContext: order.followUpAnswer || order.additionalInstructions || '',
          language: order.preferredLanguage,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);

      await addDoc(collection(db, 'agent_executions'), {
        orderId: order.id,
        agentKey,
        status: 'COMPLETED',
        summary: String(json.output || '').slice(0, 4000),
        attempt: attempts,
        createdAt: now,
      });

      await logAudit({
        action: 'AI_AGENT_EXECUTED',
        entityType: 'agent_executions',
        entityId: order.id,
        detail: `${agentKey} completed (attempt ${attempts})`,
      });
      setMessage(isFr ? 'Exécution terminée et journalisée.' : 'اكتمل تنفيذ الوكيل وتم تسجيل النتيجة.');
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Agent error';
      await addDoc(collection(db, 'agent_executions'), {
        orderId: order.id,
        agentKey,
        status: 'BLOCKED',
        error: errMsg.slice(0, 1500),
        attempt: attempts,
        createdAt: now,
      });
      setError(errMsg);
    } finally {
      setBusy(false);
    }
  };

  const addTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    setBusy(true);
    const now = new Date().toISOString();
    try {
      const cleanAssignee =
        taskAssigneeType === 'TEAM_MEMBER' && taskAssignee.includes('@')
          ? taskAssignee.trim().toLowerCase()
          : taskAssignee.trim();
      await addDoc(collection(db, 'production_tasks'), {
        orderId: order.id,
        title: taskTitle.trim().slice(0, 200),
        assigneeType: taskAssigneeType,
        assigneeId: cleanAssignee.slice(0, 128),
        assigneeLabel: cleanAssignee,
        status: 'ASSIGNED',
        dueDate: order.deadline || '',
        createdAt: now,
        updatedAt: now,
      });
      setTaskTitle('');
      setMessage(isFr ? 'Tâche ajoutée.' : 'تمت إضافة المهمة.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create task');
    } finally {
      setBusy(false);
    }
  };

  const updateTaskStatus = async (task: ProductionTaskRecord, status: TaskStatus) => {
    if (status === 'COMPLETED' && !task.deliverableRef && task.assigneeType === 'TEAM_MEMBER') {
      setError(
        isFr
          ? 'Une référence de livrable est requise avant de clôturer cette tâche.'
          : 'يلزم إرفاق مرجع ملف الإنجاز قبل إنهاء مهمة الفريق.',
      );
      return;
    }
    await updateDoc(doc(db, 'production_tasks', task.id), {
      status,
      updatedAt: new Date().toISOString(),
    });
  };

  const uploadPreviewFile = async (file: File): Promise<string | null> => {
    const fd = new FormData();
    fd.append('orderId', order.id);
    fd.append('folder', 'PREVIEW');
    fd.append('file', file);
    const upRes = await fetch('/api/files/upload', { method: 'POST', body: fd });
    const upJson = await upRes.json();
    if (!upRes.ok) throw new Error(upJson.error || 'Preview upload failed');
    const signRes = await fetch('/api/files/sign-download', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: order.id,
        folder: 'PREVIEW',
        fileName: upJson.savedName,
        ttlMinutes: 10080,
      }),
    });
    const signJson = await signRes.json();
    if (!signRes.ok) throw new Error(signJson.error || 'Preview signing failed');
    return signJson.viewUrl || signJson.url;
  };

  const handleUploadNewPreviewImage = async (file: File) => {
    setBusy(true);
    setError('');
    try {
      const url = await uploadPreviewFile(file);
      if (url) {
        setPreviewUrl(url);
        setMessage(
          isFr
            ? 'Image d’aperçu téléversée. Cliquez sur « Enregistrer » pour la publier.'
            : 'تم رفع صورة المعاينة بنجاح. اضغط على زر الحفظ/الإرسال لإظهارها للعميل.',
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Preview upload failed');
    } finally {
      setBusy(false);
    }
  };

  const handleReplacePreviewImage = async (pv: PreviewRecord, file: File) => {
    setBusy(true);
    setError('');
    try {
      const url = await uploadPreviewFile(file);
      if (url) {
        await updateDoc(doc(db, 'previews', pv.id), {
          previewUrl: url.slice(0, 500),
          resentAt: new Date().toISOString(),
        });
        setBrokenAdminPreviewIds((prev) => ({ ...prev, [pv.id]: false }));
        setMessage(
          isFr
            ? `Image de l’aperçu #${pv.slot} mise à jour.`
            : `تم تحديث صورة المعاينة #${pv.slot} دون حذف البيانات.`,
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Preview image update failed');
    } finally {
      setBusy(false);
    }
  };

  const savePreviewEdits = async (pv: PreviewRecord) => {
    setBusy(true);
    setError('');
    try {
      await updateDoc(doc(db, 'previews', pv.id), {
        caption: editPreviewCaption.trim().slice(0, 240),
        previewUrl: editPreviewUrl.trim().slice(0, 500),
      });
      setBrokenAdminPreviewIds((prev) => ({ ...prev, [pv.id]: false }));
      setEditingPreviewId(null);
      setMessage(isFr ? 'Aperçu mis à jour.' : 'تم حفظ تعديل المعاينة.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Preview update failed');
    } finally {
      setBusy(false);
    }
  };

  const approveAndResendPreviews = async (targets: PreviewRecord[], isResend: boolean) => {
    if (targets.length === 0) return;
    setBusy(true);
    setError('');
    setMessage('');
    const now = new Date().toISOString();
    try {
      const allNowApproved = targets.every((t) => t.approvedByFounder || isFounder);
      if (!allNowApproved && !isFounder) {
        await pushNotification({
          recipientId: ADMIN_NOTIFICATIONS_CHANNEL,
          orderId: order.id,
          title: `تذكير: معاينة بانتظار اعتماد المؤسس — ${order.orderNumber}`,
          message: `يوجد ${targets.length} معاينة جاهزة للطلب ${order.orderNumber} وتنتظر موافقة المؤسس كي تظهر للعميل في حسابه.`,
          severity: 'WARNING',
        });
        setMessage(
          isFr
            ? 'Rappel envoyé au fondateur pour approuver et afficher ces aperçus au client.'
            : 'تم إرسال تذكير للمؤسس لاعتماد هذه المعاينات وإظهارها للعميل.',
        );
        return;
      }

      for (const pv of targets) {
        await updateDoc(doc(db, 'previews', pv.id), {
          ...(isFounder ? { approvedByFounder: true, sentToClient: true } : {}),
          resentAt: now,
        });
      }

      const canSetPreviewSent = [
        'IN_PRODUCTION',
        'QUALITY_REVIEW',
        'CORRECTION_REQUIRED',
        'PREVIEW_READY',
        'PREVIEW_SENT',
        'AWAITING_FINAL_PAYMENT',
        'QUOTATION_SENT',
        'CLIENT_ACCEPTED_QUOTATION',
        'AWAITING_PAYMENT',
        'UNDER_REVIEW',
        'NEW_REQUEST',
      ].includes(order.status);

      if (canSetPreviewSent && order.status !== 'PREVIEW_SENT') {
        await updateDoc(doc(db, 'orders', order.id), {
          status: 'PREVIEW_SENT',
          updatedAt: now,
        });
      }

      await pushNotification({
        recipientId: order.clientId,
        orderId: order.id,
        title:
          order.preferredLanguage === 'fr'
            ? isResend
              ? `Aperçu renvoyé (${order.orderNumber})`
              : `Aperçu prêt (${order.orderNumber})`
            : isResend
              ? `تمت إعادة إرسال المعاينة (${order.orderNumber})`
              : `المعاينة جاهزة للمراجعة (${order.orderNumber})`,
        message:
          order.preferredLanguage === 'fr'
            ? 'Consultez vos images d’aperçu dans « Mes commandes », puis cliquez sur « J’approuve » ou « Demander une modification ».'
            : 'يمكنك الآن مشاهدة صور المعاينة والوصف داخل «طلباتي»، ثم اختيار «أوافق» للانتقال للدفع أو «طلب تعديل».',
        severity: 'INFO',
      });

      await logAudit({
        action: isResend ? 'PREVIEW_RESENT' : 'PREVIEW_APPROVED_AND_SENT',
        entityType: 'previews',
        entityId: order.id,
        detail: `${order.orderNumber}: ${targets.length} preview(s) ${isResend ? 'resent' : 'approved & sent'} to client`,
      });

      setMessage(
        isFr
          ? 'Aperçu(s) approuvé(s) et envoyé(s) au client avec notification.'
          : 'تم اعتماد المعاينة وإرسالها للعميل بنجاح مع إرسال إشعار فوري لحسابه.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Preview send failed');
    } finally {
      setBusy(false);
    }
  };

  const addPreview = async () => {
    if (previews.length >= 2) {
      setError(isFr ? 'Maximum 2 images d’aperçu par commande.' : 'الحد الأقصى صورتان للمعاينة لكل طلب.');
      return;
    }
    setBusy(true);
    const now = new Date().toISOString();
    try {
      await addDoc(collection(db, 'previews'), {
        orderId: order.id,
        clientId: order.clientId,
        caption: (previewCaption || `${order.orderNumber} — ${previews.length + 1}`).slice(0, 240),
        watermarkText: watermarkText || 'Brahim Machet – PREVIEW',
        previewUrl: previewUrl.trim().slice(0, 500),
        approvedByFounder: isFounder,
        sentToClient: isFounder,
        slot: previews.length + 1,
        createdAt: now,
      });
      if (isFounder) {
        await updateDoc(doc(db, 'orders', order.id), { status: 'PREVIEW_SENT', updatedAt: now });
        await pushNotification({
          recipientId: order.clientId,
          orderId: order.id,
          title: isFr ? `Aperçu prêt (${order.orderNumber})` : `المعاينة جاهزة للمراجعة (${order.orderNumber})`,
          message:
            order.preferredLanguage === 'fr'
              ? 'Consultez vos images d’aperçu dans « Mes commandes », puis cliquez sur « J’approuve » ou « Demander une modification ».'
              : 'يمكنك الآن مشاهدة صور المعاينة والوصف داخل «طلباتي»، ثم اختيار «أوافق» للانتقال للدفع أو «طلب تعديل».',
          severity: 'INFO',
        });
      } else {
        await pushNotification({
          recipientId: ADMIN_NOTIFICATIONS_CHANNEL,
          orderId: order.id,
          title: `معاينة بانتظار اعتماد المؤسس — ${order.orderNumber}`,
          message: `أضاف ${firebaseUser?.email || 'مدير'} صورة معاينة جديدة للطلب ${order.orderNumber} وتحتاج موافقة قبل عرضها للعميل.`,
          severity: 'INFO',
        });
      }
      setPreviewCaption('');
      setPreviewUrl('');
      setMessage(
        isFounder
          ? isFr
            ? 'Aperçu filigrané enregistré et envoyé au client.'
            : 'تم تسجيل المعاينة وإرسالها للعميل مع إشعار.'
          : isFr
            ? 'Aperçu enregistré en attente de validation du fondateur.'
            : 'تم حفظ المعاينة بانتظار اعتماد المؤسس لإظهارها للعميل.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Preview creation failed');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const storedNames = deliverables
      .filter((d) => Boolean(d.storageRef))
      .map((d) => getDeliverableStoredName(d));
    if (storedNames.length === 0) {
      setDeliverableExistsMap({});
      return;
    }
    let cancelled = false;
    setCheckingDeliverables(true);
    fetch('/api/files/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: order.id,
        folder: 'FINAL_DELIVERABLES',
        fileNames: storedNames,
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!cancelled && json?.exists) {
          setDeliverableExistsMap(json.exists);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setCheckingDeliverables(false);
      });
    return () => {
      cancelled = true;
    };
  }, [order.id, deliverables]);

  const uploadDeliverable = async (file: File, replaceDoc?: DeliverableRecord) => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const fd = new FormData();
      fd.append('orderId', order.id);
      fd.append('folder', 'FINAL_DELIVERABLES');
      fd.append('file', file);
      const res = await fetch('/api/files/upload', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);

      const cleanFormat = (file.name.split('.').pop() || 'FILE').toUpperCase().slice(0, 40);
      const cleanDisplay = file.name.slice(0, 240);
      if (replaceDoc) {
        await updateDoc(doc(db, 'deliverables', replaceDoc.id), {
          fileName: json.savedName,
          displayName: cleanDisplay,
          format: cleanFormat,
          storageRef: json.storageRef,
          fileSize: json.size,
        });
        await logAudit({
          action: 'DELIVERABLE_REPLACED',
          entityType: 'deliverables',
          entityId: replaceDoc.id,
          detail: `${order.orderNumber} ${cleanDisplay}`,
        });
        setMessage(
          isFr
            ? 'Fichier remplacé avec succès sur le serveur.'
            : 'تم استبدال الملف النهائي بنجاح على الخادم.',
        );
      } else {
        await addDoc(collection(db, 'deliverables'), {
          orderId: order.id,
          clientId: order.clientId,
          fileName: json.savedName,
          displayName: cleanDisplay,
          format: cleanFormat,
          storageRef: json.storageRef,
          fileSize: json.size,
          approvedByFounder: isFounder,
          releasedToClient: false,
          createdAt: new Date().toISOString(),
        });
        setMessage(
          order.paymentStatus === 'CONFIRMED'
            ? isFr
              ? 'Livrable déposé. Cliquez sur « Approuver et libérer » pour que le client puisse le télécharger.'
              : 'تم رفع الملف النهائي. اضغط على «اعتماد وإتاحة للعميل» ليتمكن العميل من تحميله فورًا.'
            : isFr
              ? 'Livrable déposé en privé (verrouillé jusqu’à confirmation du paiement).'
              : 'تم رفع الملف النهائي بشكل خاص (مقفل حتى تأكيد الدفع أو الإتاحة).',
        );
      }
      setDeliverableExistsMap((prev) => ({ ...prev, [json.savedName]: true }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Deliverable upload failed');
    } finally {
      setBusy(false);
    }
  };

  const handleAddExternalDeliverable = async () => {
    const safeUrl = getSafeExternalUrl(newDelUrl);
    if (!safeUrl) {
      setError(
        isFr
          ? 'Veuillez saisir un lien HTTPS/HTTP valide (ex. Google Drive).'
          : 'يُرجى إدخال رابط تحميل صحيح يبدأ بـ https:// أو http:// (مثل Google Drive).',
      );
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const displayName = (newDelName.trim() || `${order.orderNumber}-final-link`).slice(0, 240);
      await addDoc(collection(db, 'deliverables'), {
        orderId: order.id,
        clientId: order.clientId,
        fileName: displayName,
        displayName,
        format: 'LINK',
        downloadUrl: safeUrl,
        approvedByFounder: isFounder,
        releasedToClient: false,
        createdAt: new Date().toISOString(),
      });
      setNewDelName('');
      setNewDelUrl('');
      setMessage(
        isFr
          ? 'Lien de téléchargement ajouté. Cliquez sur « Approuver et libérer » pour l’envoyer au client.'
          : 'تمت إضافة رابط التحميل الخارجي. اضغط على «اعتماد وإتاحة للعميل» لإظهاره في حساب العميل.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save link');
    } finally {
      setBusy(false);
    }
  };

  const handleReleaseDeliverable = async (d: DeliverableRecord) => {
    if (!isFounder && !d.approvedByFounder) {
      setError(
        isFr
          ? 'L’approbation du fondateur est requise avant de libérer ce fichier.'
          : 'اعتماد المؤسس مطلوب أولًا قبل إتاحة هذا الملف للعميل.',
      );
      return;
    }
    const storedName = getDeliverableStoredName(d);
    const hasServerFile = Boolean(d.storageRef) && deliverableExistsMap[storedName] !== false;
    const hasExternalLink = Boolean(getSafeExternalUrl(d.downloadUrl));
    if (!hasServerFile && !hasExternalLink) {
      setError(
        isFr
          ? 'Le fichier est introuvable sur le serveur. Veuillez le re-téléverser ou ajouter un lien direct avant de le libérer.'
          : 'الملف غير موجود على الخادم حاليًا. يُرجى إعادة رفعه أو إضافة رابط تحميل خارجي قبل إتاحته للعميل.',
      );
      return;
    }

    setBusy(true);
    setError('');
    setMessage('');
    const now = new Date().toISOString();
    try {
      await updateDoc(doc(db, 'deliverables', d.id), {
        approvedByFounder: true,
        releasedToClient: true,
        releasedAt: now,
      });

      if (
        order.paymentStatus === 'CONFIRMED' &&
        !['DELIVERED', 'READY_FOR_DELIVERY'].includes(order.status)
      ) {
        await updateDoc(doc(db, 'orders', order.id), {
          status: 'READY_FOR_DELIVERY',
          updatedAt: now,
        });
      }

      const displayName = getDeliverableDisplayName(d);
      await pushNotification({
        recipientId: order.clientId,
        orderId: order.id,
        title:
          order.preferredLanguage === 'fr'
            ? `Fichier final prêt à télécharger — ${order.orderNumber}`
            : `الملف النهائي جاهز للتحميل — ${order.orderNumber}`,
        message:
          order.preferredLanguage === 'fr'
            ? `Le fichier « ${displayName} » est désormais disponible dans votre espace « Mes commandes ».`
            : `أصبح الملف «${displayName}» متاحًا الآن للتحميل من صفحة «طلباتي».`,
        severity: 'SUCCESS',
      });

      await logAudit({
        action: 'DELIVERABLE_RELEASED',
        entityType: 'deliverables',
        entityId: d.id,
        detail: `${order.orderNumber} ${displayName}`,
      });

      setMessage(
        isFr
          ? 'Fichier approuvé et libéré pour le client avec notification.'
          : 'تم اعتماد الملف وإتاحته للعميل مع إرسال إشعار فوري.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to release deliverable');
    } finally {
      setBusy(false);
    }
  };

  const handleLockDeliverable = async (d: DeliverableRecord) => {
    if (!isFounder) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await updateDoc(doc(db, 'deliverables', d.id), {
        releasedToClient: false,
      });
      await logAudit({
        action: 'DELIVERABLE_LOCKED',
        entityType: 'deliverables',
        entityId: d.id,
        detail: `${order.orderNumber} ${getDeliverableDisplayName(d)}`,
      });
      setMessage(isFr ? 'Fichier verrouillé pour le client.' : 'تم قفل الملف مؤقتًا عن العميل.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to lock deliverable');
    } finally {
      setBusy(false);
    }
  };

  const handleResendDeliverableAlert = async (d: DeliverableRecord) => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const displayName = getDeliverableDisplayName(d);
      await pushNotification({
        recipientId: order.clientId,
        orderId: order.id,
        title:
          order.preferredLanguage === 'fr'
            ? `Rappel de téléchargement — ${order.orderNumber}`
            : `رابط تحميل ملفك النهائي متاح — ${order.orderNumber}`,
        message:
          order.preferredLanguage === 'fr'
            ? `Votre fichier final « ${displayName} » vous attend dans « Mes commandes ».`
            : `ملفك النهائي «${displayName}» جاهز للتحميل الآن من قسم «الملفات النهائية» داخل «طلباتي».`,
        severity: 'SUCCESS',
      });
      setMessage(isFr ? 'Notification renvoyée au client.' : 'تمت إعادة إرسال إشعار التحميل للعميل.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to notify client');
    } finally {
      setBusy(false);
    }
  };

  const handleRemindFounderDeliverable = async (d: DeliverableRecord) => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await pushNotification({
        recipientId: ADMIN_NOTIFICATIONS_CHANNEL,
        orderId: order.id,
        title: `اعتماد ملف نهائي مطلوب — ${order.orderNumber}`,
        message: `الملف «${getDeliverableDisplayName(d)}» بانتظار اعتماد المؤسس لإتاحته للعميل.`,
        severity: 'WARNING',
      });
      setMessage(isFr ? 'Rappel envoyé au fondateur.' : 'تم إرسال تذكير للمؤسس لاعتماد الملف.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reminder failed');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDeliverableMeta = async (d: DeliverableRecord) => {
    const trimmedUrl = editDelUrl.trim();
    if (trimmedUrl && !getSafeExternalUrl(trimmedUrl)) {
      setError(
        isFr
          ? 'Le lien doit commencer par https:// ou http://.'
          : 'يجب أن يبدأ رابط التحميل بـ https:// أو http://.',
      );
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await updateDoc(doc(db, 'deliverables', d.id), {
        displayName: (editDelDisplayName.trim() || getDeliverableDisplayName(d)).slice(0, 240),
        downloadUrl: trimmedUrl,
      });
      setEditingDelId(null);
      setMessage(isFr ? 'Informations du livrable mises à jour.' : 'تم تحديث بيانات الملف النهائي بنجاح.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update deliverable');
    } finally {
      setBusy(false);
    }
  };

  const handleAdminTestDownload = async (d: DeliverableRecord) => {
    setDownloadingDelId(d.id);
    setError('');
    try {
      const safeExternal = getSafeExternalUrl(d.downloadUrl);
      if (d.storageRef) {
        try {
          const signed = await signDeliverableDownload(d);
          await triggerBlobDownload(signed.url, signed.fileName);
          return;
        } catch (err) {
          if (safeExternal) {
            window.open(safeExternal, '_blank', 'noopener,noreferrer');
            return;
          }
          throw err;
        }
      }
      if (safeExternal) {
        window.open(safeExternal, '_blank', 'noopener,noreferrer');
      } else {
        throw new Error(isFr ? 'Aucun fichier ou lien configuré.' : 'لا يوجد ملف أو رابط تحميل مرتبط بهذا السجل.');
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isFr
            ? 'Échec du téléchargement de test.'
            : 'تعذّر تحميل الملف — تأكد من وجوده على الخادم.',
      );
    } finally {
      setDownloadingDelId(null);
    }
  };

  const handleConfirmPayment = async (payment: PaymentRecord) => {
    setBusy(true);
    setError('');
    setMessage('');
    const now = new Date().toISOString();
    const deliveryId = `del_${order.id}`;

    try {
      await updateDoc(doc(db, 'payments', payment.id), {
        status: 'CONFIRMED',
        verifiedBy: firebaseUser?.uid || '',
        verifiedAt: now,
        updatedAt: now,
      });

      for (const rc of receipts.filter((r) => r.paymentId === payment.id)) {
        await updateDoc(doc(db, 'payment_receipts', rc.id), { status: 'CONFIRMED' });
      }

      const approvedFiles = deliverables.filter((d) => d.approvedByFounder);
      await updateDoc(doc(db, 'orders', order.id), {
        paymentStatus: 'CONFIRMED',
        status: approvedFiles.length > 0 ? 'DELIVERY_IN_PROGRESS' : 'PAYMENT_CONFIRMED',
        updatedAt: now,
      });

      if (approvedFiles.length > 0) {
        for (const d of approvedFiles) {
          await updateDoc(doc(db, 'deliverables', d.id), {
            releasedToClient: true,
            releasedAt: now,
          });
        }

        let deliveryMethod: 'EMAIL' | 'EXPIRING_LINK' | 'ZIP_DOWNLOAD' = 'EXPIRING_LINK';
        let zipDetail = '';
        const localFileNames = approvedFiles
          .filter((f) => Boolean(f.storageRef))
          .map((f) => getDeliverableStoredName(f));
        if (localFileNames.length > 0) {
          try {
            const zipRes = await fetch('/api/delivery/package-zip', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                orderId: order.id,
                orderNumber: order.orderNumber,
                fileNames: localFileNames,
              }),
            });
            if (zipRes.ok) {
              const z = await zipRes.json();
              deliveryMethod = 'ZIP_DOWNLOAD';
              zipDetail = `ZIP (${z.fileCount}). `;
            }
          } catch {
            // continue cleanly
          }
        }

        const emailOutcome = await sendAndLogEmail({
          to: order.clientEmail,
          subject: `${isFr ? 'Livrables prêts' : 'الملفات النهائية جاهزة'} — ${order.orderNumber} | Brahim Machet`,
          template: 'FINAL_DELIVERY',
          orderId: order.id,
          orderNumber: order.orderNumber,
          isAdminAction: true,
          htmlBody: `<h2>Brahim Machet Digital Services</h2><p>${order.orderNumber}</p>`,
        });

        await setDoc(doc(db, 'deliveries', deliveryId), {
          orderId: order.id,
          orderNumber: order.orderNumber,
          clientId: order.clientId,
          recipientEmail: order.clientEmail,
          method: deliveryMethod,
          status:
            emailOutcome.status === 'SENT'
              ? 'DELIVERED'
              : emailOutcome.status === 'UNCONFIGURED'
                ? 'UNCONFIGURED'
                : 'FAILED',
          providerResponse: `${zipDetail}${emailOutcome.detail}`.slice(0, 1000),
          idempotencyKey: deliveryId,
          createdAt: now,
        });

        await updateDoc(doc(db, 'orders', order.id), {
          status: emailOutcome.status === 'SENT' ? 'DELIVERED' : 'DELIVERY_FAILED',
          ...(emailOutcome.status === 'SENT' ? { completedAt: now } : {}),
          updatedAt: now,
        });

        await pushNotification({
          recipientId: order.clientId,
          orderId: order.id,
          title: isFr ? `Paiement confirmé (${order.orderNumber})` : `تم تأكيد الدفع (${order.orderNumber})`,
          message: isFr ? 'Vos fichiers finaux sont disponibles.' : 'ملفاتك النهائية متاحة الآن للتحميل.',
          severity: 'SUCCESS',
        });

        setMessage(
          emailOutcome.status === 'SENT'
            ? isFr
              ? 'Paiement confirmé et fichiers livrés par e-mail.'
              : 'تم تأكيد الدفع وتسليم الملفات عبر البريد.'
            : `${isFr ? 'Paiement confirmé et fichiers déverrouillés. Statut e-mail :' : 'تم تأكيد الدفع وإتاحة الملفات داخل البوابة. حالة البريد:'} ${emailOutcome.status}`,
        );
      } else {
        await pushNotification({
          recipientId: order.clientId,
          orderId: order.id,
          title:
            order.preferredLanguage === 'fr'
              ? `Paiement confirmé (${order.orderNumber})`
              : `تم تأكيد الدفع (${order.orderNumber})`,
          message:
            order.preferredLanguage === 'fr'
              ? 'Votre paiement a été vérifié. Vos fichiers finaux seront libérés dès validation finale.'
              : 'تم التحقق من دفعتك بنجاح. ستصبح الملفات النهائية متاحة للتحميل فور إتمام الرفع والاعتماد.',
          severity: 'SUCCESS',
        });
        setMessage(
          isFr
            ? 'Paiement confirmé. Aucun livrable final approuvé n’est encore téléversé.'
            : 'تم تأكيد الدفع. لا توجد ملفات نهائية معتمدة مرفوعة بعد.',
        );
      }

      await logAudit({
        action: 'PAYMENT_CONFIRMED',
        entityType: 'payments',
        entityId: payment.id,
        detail: `${order.orderNumber} ${payment.method} ${payment.amount} ${payment.currency}`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment confirmation error');
    } finally {
      setBusy(false);
    }
  };

  const handleRejectPayment = async (payment: PaymentRecord) => {
    setBusy(true);
    const now = new Date().toISOString();
    try {
      await updateDoc(doc(db, 'payments', payment.id), {
        status: 'REJECTED',
        verifiedBy: firebaseUser?.uid || '',
        verifiedAt: now,
        rejectionReason: 'Funds could not be verified.',
        updatedAt: now,
      });
      for (const rc of receipts.filter((r) => r.paymentId === payment.id)) {
        await updateDoc(doc(db, 'payment_receipts', rc.id), { status: 'REJECTED' });
      }
      await updateDoc(doc(db, 'orders', order.id), {
        paymentStatus: 'REJECTED',
        status: 'AWAITING_PAYMENT',
        updatedAt: now,
      });
      await pushNotification({
        recipientId: order.clientId,
        orderId: order.id,
        title:
          order.preferredLanguage === 'fr'
            ? `Justificatif de paiement à vérifier (${order.orderNumber})`
            : `يرجى إعادة التحقق من إيصال الدفع (${order.orderNumber})`,
        message:
          order.preferredLanguage === 'fr'
            ? 'Le justificatif soumis n’a pas pu être confirmé. Veuillez vérifier les informations et renvoyer une copie claire.'
            : 'تعذّر تأكيد إثبات الدفع المرسل. يُرجى مراجعة المبلغ والمرجع وإعادة إرسال إيصال واضح.',
        severity: 'WARNING',
      });
      await logAudit({
        action: 'PAYMENT_REJECTED',
        entityType: 'payments',
        entityId: payment.id,
        detail: `${order.orderNumber} receipt rejected`,
      });
      setMessage(isFr ? 'Paiement rejeté.' : 'تم رفض إثبات الدفع.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reject failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0B1B33]/55 backdrop-blur-[2px] flex justify-end">
      <div className="w-full max-w-4xl bg-[#FFFFFF] h-full overflow-y-auto border-s border-[#E4DFD4] shadow-2xl p-5 sm:p-8 space-y-8">
        <div className="flex items-start justify-between gap-4 pb-5 border-b border-[#E4DFD4]">
          <div>
            <p className="text-xs font-mono text-[#8C6A2E] tabular-nums">
              {order.orderNumber} · {order.dayKey}
            </p>
            <h2 className="font-display-agency text-2xl text-[#0B1B33] mt-1">{order.serviceName}</h2>
            <p className="text-xs text-[#5F6F84] mt-1">
              {t(language, 'colClient')}: {order.clientName} ({order.clientEmail})
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#5F6F84] hover:text-[#0B1B33] hover:bg-[#F7F5F0] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {message && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{message}</span>
          </div>
        )}
        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#3E4C61]">
              {t(language, 'colStatus')}: <strong className="text-[#0F2038]">{orderStatusLabel(language, order.status)}</strong> ·{' '}
              {t(language, 'colPayment')}: <strong className="text-[#0F2038]">{paymentStatusLabel(language, order.paymentStatus)}</strong>
            </div>
            <div className="text-xs text-[#667385] tabular-nums">
              {t(language, 'colProgress')}: {completedTasks} / {tasks.length} ({progressPct}%)
            </div>
          </div>
          {allowedNext.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {allowedNext.map((next) => (
                <button
                  key={next}
                  disabled={busy}
                  onClick={() => transitionStatus(next)}
                  className="px-3 py-1.5 text-xs font-medium border border-[#D3CEC3] hover:border-[#0F2038] hover:bg-[#F8F7F4] cursor-pointer"
                >
                  {orderStatusLabel(language, next)}
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="p-5 bg-[#F8F7F4] border border-[#E5E2DC] space-y-3">
          <h3 className="text-xs font-semibold text-[#0F2038]">{t(language, 'projectBrief')}</h3>
          <p className="text-sm text-[#3E4C61] whitespace-pre-wrap leading-relaxed">{order.description}</p>
          {order.aiSummary && (
            <div className="pt-3 border-t border-[#E5E2DC]">
              <p className="text-xs font-semibold text-[#A68346] mb-1">
                {t(language, 'initialReviewLabel')} ({order.aiComplexity || '—'})
              </p>
              <p className="text-xs text-[#3E4C61]">{order.aiSummary}</p>
            </div>
          )}
          {order.followUpAnswer && (
            <div className="pt-3 border-t border-[#E5E2DC]">
              <p className="text-xs font-semibold text-[#0F2038] mb-1">{t(language, 'additionalInfoReq')}</p>
              <p className="text-xs text-[#3E4C61]">{order.followUpAnswer}</p>
            </div>
          )}
          {order.previewApprovedAt && (
            <div className="pt-3 border-t border-[#E5E2DC]">
              <p className="text-xs font-semibold text-emerald-800">
                {isFr
                  ? `Aperçu approuvé par le client (${order.previewApprovedAt.slice(0, 16).replace('T', ' ')})`
                  : `وافق العميل على المعاينة (${order.previewApprovedAt.slice(0, 16).replace('T', ' ')})`}
              </p>
            </div>
          )}
          {order.previewRevisionNote && (
            <div className="pt-3 border-t border-[#E5E2DC]">
              <p className="text-xs font-semibold text-amber-800 mb-1">
                {isFr ? 'Demande de modification du client :' : 'طلب تعديل من العميل على المعاينة:'}
              </p>
              <p className="text-xs text-[#3E4C61] whitespace-pre-wrap">{order.previewRevisionNote}</p>
            </div>
          )}
        </section>

        <section className="space-y-4 pt-4 border-t border-[#E5E2DC]">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#0F2038]">{t(language, 'officialQuotes')}</h3>
            <button
              disabled={busy}
              onClick={draftQuotationWithAI}
              className="px-3 py-1.5 text-xs font-semibold border border-[#A68346] text-[#A68346] hover:bg-[#F5EFE3] cursor-pointer"
            >
              {isFr ? 'Préparer avec Gemini' : 'صياغة النطاق عبر Gemini'}
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input type="number" min="0" step="0.01" value={qAmount} onChange={(e) => setQAmount(e.target.value)} placeholder={isFr ? 'Montant approuvé' : 'السعر المعتمد'} className="px-3 py-2 text-xs border border-[#D3CEC3]" />
            <select value={qCurrency} onChange={(e) => setQCurrency(e.target.value)} className="px-3 py-2 text-xs border border-[#D3CEC3]">
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
              <option value="DZD">DZD</option>
            </select>
            <input type="date" value={qEstDate} onChange={(e) => setQEstDate(e.target.value)} className="px-3 py-2 text-xs border border-[#D3CEC3]" />
          </div>
          <textarea rows={2} value={qScope} onChange={(e) => setQScope(e.target.value)} className="w-full px-3 py-2 text-xs border border-[#D3CEC3]" />
          <input value={qDeliverables} onChange={(e) => setQDeliverables(e.target.value)} className="w-full px-3 py-2 text-xs border border-[#D3CEC3]" />
          <input value={qTerms} onChange={(e) => setQTerms(e.target.value)} className="w-full px-3 py-2 text-xs border border-[#D3CEC3]" />
          <button
            disabled={busy}
            onClick={() => createAndSendQuotation(true)}
            className="px-4 py-2 bg-[#0F2038] text-white text-xs font-semibold cursor-pointer"
          >
            {isFounder ? (isFr ? 'Approuver et envoyer le devis' : 'اعتماد وإرسال عرض السعر') : isFr ? 'Soumettre au fondateur' : 'حفظ لموافقة المؤسس'}
          </button>
          {quotes.length > 0 && (
            <div className="space-y-2 pt-2">
              {quotes.map((q) => (
                <div key={q.id} className="p-3 bg-[#F8F7F4] border border-[#E5E2DC] text-xs flex justify-between">
                  <span>{q.deliverables}</span>
                  <span className="font-mono tabular-nums">{q.amount} {q.currency} · {q.status}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3 pt-4 border-t border-[#E5E2DC]">
          <h3 className="text-sm font-semibold text-[#0F2038]">{t(language, 'paymentsAdmin')}</h3>
          {payments.length === 0 ? (
            <p className="text-xs text-[#667385]">{t(language, 'noPaymentsYet')}</p>
          ) : (
            payments.map((p) => (
              <div key={p.id} className="p-4 bg-[#F8F7F4] border border-[#E5E2DC] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#0F2038]">{p.method} · {p.amount} {p.currency}</span>
                  <span className="font-mono">{p.referenceNumber || '—'} · {paymentRecordStatusLabel(language, p.status)}</span>
                </div>
                {p.status !== 'CONFIRMED' && p.status !== 'REJECTED' && (
                  <div className="flex items-center gap-3 pt-2">
                    <button disabled={busy} onClick={() => handleConfirmPayment(p)} className="px-4 py-2 bg-emerald-800 text-white text-xs font-semibold cursor-pointer">
                      {t(language, 'confirmPayment')}
                    </button>
                    <button disabled={busy} onClick={() => handleRejectPayment(p)} className="px-4 py-2 border border-red-300 text-red-800 text-xs font-semibold cursor-pointer">
                      {t(language, 'rejectPayment')}
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </section>

        <section className="space-y-3 pt-4 border-t border-[#E5E2DC]">
          <h3 className="text-sm font-semibold text-[#0F2038]">
            {isFr ? 'Agents IA de production internes' : 'وكلاء الإنتاج الداخليين (الذكاء الاصطناعي)'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {AI_AGENTS.map((a) => (
              <button
                key={a.key}
                disabled={busy}
                onClick={() => runProductionAgent(a.key)}
                className="px-3 py-2.5 text-xs font-medium text-start border border-[#D3CEC3] hover:border-[#0F2038] hover:bg-[#F8F7F4] cursor-pointer"
              >
                {isFr ? a.labelFr : a.labelAr}
              </button>
            ))}
          </div>
          {executions.length > 0 && (
            <div className="space-y-2 pt-2">
              {executions.slice(0, 4).map((ex) => (
                <div key={ex.id} className="p-3 bg-[#F8F7F4] border border-[#E5E2DC] text-xs space-y-1">
                  <p className="font-semibold text-[#0F2038]">{ex.agentKey} · {ex.status} · #{ex.attempt}</p>
                  {ex.summary && <p className="text-[#3E4C61] whitespace-pre-wrap line-clamp-6">{ex.summary}</p>}
                  {ex.error && <p className="text-red-700">{ex.error}</p>}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3 pt-4 border-t border-[#E5E2DC]">
          <h3 className="text-sm font-semibold text-[#0F2038]">
            {isFr ? 'Tâches de production' : 'مهام الإنتاج'}
          </h3>
          <form onSubmit={addTask} className="flex flex-wrap gap-2">
            <input value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} placeholder={isFr ? 'Titre de la tâche...' : 'عنوان المهمة...'} className="flex-1 min-w-[200px] px-3 py-2 text-xs border border-[#D3CEC3]" />
            <select value={taskAssigneeType} onChange={(e) => setTaskAssigneeType(e.target.value as 'AI_AGENT' | 'TEAM_MEMBER')} className="px-3 py-2 text-xs border border-[#D3CEC3]">
              <option value="AI_AGENT">{isFr ? 'Agent IA' : 'وكيل ذكاء اصطناعي'}</option>
              <option value="TEAM_MEMBER">{isFr ? 'Membre équipe' : 'عضو فريق'}</option>
            </select>
            <input value={taskAssignee} onChange={(e) => setTaskAssignee(e.target.value)} className="px-3 py-2 text-xs border border-[#D3CEC3]" />
            <button type="submit" className="px-4 py-2 bg-[#0F2038] text-white text-xs font-semibold cursor-pointer">
              {isFr ? 'Ajouter' : 'إضافة'}
            </button>
          </form>
          {tasks.length > 0 && (
            <div className="divide-y divide-[#F2F0EB] border border-[#E5E2DC]">
              {tasks.map((task) => (
                <div key={task.id} className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-medium text-[#0F2038]">{task.title}</p>
                    <p className="text-[#667385]">{task.assigneeType} · {task.assigneeLabel || task.assigneeId}</p>
                  </div>
                  <select value={task.status} onChange={(e) => updateTaskStatus(task, e.target.value as TaskStatus)} className="px-2 py-1 border border-[#D3CEC3] bg-white">
                    {(['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'WAITING_FOR_REVIEW', 'CORRECTION_REQUIRED', 'COMPLETED', 'BLOCKED'] as TaskStatus[]).map((st) => (
                      <option key={st} value={st}>{taskStatusLabel(language, st)}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-[#E5E2DC]">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#0F2038] flex items-center gap-2">
                <Eye className="w-4 h-4 text-[#A68346]" />
                {t(language, 'watermarkedPreview')} ({previews.length} / 2)
              </h3>
              {previews.length > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    approveAndResendPreviews(
                      previews,
                      previews.every((p) => p.approvedByFounder && p.sentToClient),
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1B33] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3 h-3 text-[#D4B77A]" />
                  {previews.every((p) => p.approvedByFounder && p.sentToClient)
                    ? isFr
                      ? 'Renvoyer au client'
                      : 'إعادة إرسال المعاينة للعميل'
                    : isFounder
                      ? isFr
                        ? 'Approuver et envoyer tout'
                        : 'اعتماد وإرسال الكل للعميل'
                      : isFr
                        ? 'Rappeler le fondateur'
                        : 'تذكير المؤسس للاعتماد'}
                </button>
              )}
            </div>

            {/* Existing saved previews (never hidden, never deleted) */}
            {previews.length > 0 && (
              <div className="space-y-3">
                {[...previews]
                  .sort((a, b) => (a.slot || 0) - (b.slot || 0))
                  .map((pv) => {
                    const isVisibleToClient = pv.approvedByFounder && pv.sentToClient;
                    const isEditing = editingPreviewId === pv.id;
                    const isBroken = Boolean(brokenAdminPreviewIds[pv.id]);
                    return (
                      <div
                        key={pv.id}
                        className="rounded-xl border border-[#E4DFD4] bg-[#F7F5F0] overflow-hidden text-xs"
                      >
                        <div className="relative h-36 bg-[#EFECE5] select-none">
                          {pv.previewUrl && !isBroken ? (
                            <img
                              src={pv.previewUrl}
                              alt={pv.caption || `Preview ${pv.slot}`}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setBrokenAdminPreviewIds((prev) => ({ ...prev, [pv.id]: true }))
                              }
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="h-full flex items-center justify-center text-[11px] text-[#5F6F84] px-3 text-center">
                              {isBroken
                                ? isFr
                                  ? 'Lien d’image invalide — importez une image ou corrigez l’URL.'
                                  : 'رابط الصورة لا يعمل — ارفع صورة مباشرة أو عدّل الرابط.'
                                : isFr
                                  ? 'Aucune URL d’image enregistrée.'
                                  : 'لم يُرفق رابط صورة بعد.'}
                            </div>
                          )}
                          <div className="absolute inset-0 preview-watermark-overlay flex items-center justify-center pointer-events-none">
                            <span className="-rotate-12 text-xs font-bold tracking-wider text-[#0B1B33]/35 bg-white/60 px-2.5 py-0.5 rounded">
                              {pv.watermarkText || 'Brahim Machet – PREVIEW'}
                            </span>
                          </div>
                          <span className="absolute top-2 start-2 px-2 py-0.5 rounded bg-[#0B1B33]/80 text-white text-[10px] font-mono">
                            #{pv.slot} / 2
                          </span>
                          <span
                            className={`absolute top-2 end-2 px-2 py-0.5 rounded text-[10px] font-semibold border ${
                              isVisibleToClient
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-amber-50 text-amber-900 border-amber-200'
                            }`}
                          >
                            {isVisibleToClient
                              ? isFr
                                ? 'Visible client'
                                : 'ظاهرة للعميل'
                              : isFr
                                ? 'En attente fondateur'
                                : 'بانتظار اعتماد المؤسس'}
                          </span>
                        </div>

                        <div className="p-3 bg-white space-y-2">
                          {isEditing ? (
                            <div className="space-y-2">
                              <input
                                value={editPreviewCaption}
                                onChange={(e) => setEditPreviewCaption(e.target.value)}
                                placeholder={isFr ? 'Légende / description' : 'وصف المعاينة'}
                                className="w-full px-2.5 py-1.5 text-xs border border-[#D3CEC3] rounded"
                              />
                              <input
                                value={editPreviewUrl}
                                onChange={(e) => setEditPreviewUrl(e.target.value)}
                                placeholder={isFr ? 'URL image' : 'رابط الصورة'}
                                className="w-full px-2.5 py-1.5 text-xs border border-[#D3CEC3] rounded"
                                dir="ltr"
                              />
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => savePreviewEdits(pv)}
                                  className="px-3 py-1 bg-[#0B1B33] text-white rounded text-[11px] font-semibold cursor-pointer"
                                >
                                  {isFr ? 'Enregistrer' : 'حفظ التعديل'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingPreviewId(null)}
                                  className="px-3 py-1 text-[11px] text-[#5F6F84] cursor-pointer"
                                >
                                  {isFr ? 'Annuler' : 'إلغاء'}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <p className="font-medium text-[#0B1B33]">{pv.caption || '—'}</p>
                              {pv.clientDecision && (
                                <p
                                  className={`text-[11px] font-semibold ${
                                    pv.clientDecision === 'APPROVED' ? 'text-emerald-700' : 'text-amber-800'
                                  }`}
                                >
                                  {pv.clientDecision === 'APPROVED'
                                    ? isFr
                                      ? 'Client : Approuvé'
                                      : 'قرار العميل: وافق على المعاينة'
                                    : isFr
                                      ? `Client : Modification demandée${pv.clientNote ? ` — ${pv.clientNote}` : ''}`
                                      : `قرار العميل: طلب تعديل${pv.clientNote ? ` — ${pv.clientNote}` : ''}`}
                                </p>
                              )}
                              {pv.resentAt && (
                                <p className="text-[10px] text-[#5F6F84] tabular-nums">
                                  {isFr ? 'Dernier envoi :' : 'آخر إرسال:'}{' '}
                                  {pv.resentAt.slice(0, 16).replace('T', ' ')}
                                </p>
                              )}
                              <div className="flex flex-wrap items-center gap-2 pt-1">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => approveAndResendPreviews([pv], isVisibleToClient)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#FAF4E6] border border-[#D4B77A] text-[#0B1B33] text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                                >
                                  <Send className="w-3 h-3 text-[#8C6A2E]" />
                                  {isVisibleToClient
                                    ? isFr
                                      ? 'Renvoyer'
                                      : 'إعادة إرسال'
                                    : isFounder
                                      ? isFr
                                        ? 'Approuver & envoyer'
                                        : 'اعتماد وإرسال'
                                      : isFr
                                        ? 'Rappeler fondateur'
                                        : 'تذكير المؤسس'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingPreviewId(pv.id);
                                    setEditPreviewCaption(pv.caption || '');
                                    setEditPreviewUrl(pv.previewUrl || '');
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#D3CEC3] text-[#3A4A60] text-[11px] cursor-pointer hover:border-[#0B1B33]"
                                >
                                  <Edit3 className="w-3 h-3" />
                                  {isFr ? 'Modifier' : 'تعديل'}
                                </button>
                                <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#D3CEC3] text-[#3A4A60] text-[11px] cursor-pointer hover:border-[#0B1B33]">
                                  <Upload className="w-3 h-3" />
                                  {isFr ? 'Importer image' : 'رفع صورة'}
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      if (f) handleReplacePreviewImage(pv, f);
                                    }}
                                  />
                                </label>
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}

            {previews.length < 2 && (
              <div className="space-y-2 pt-2 border-t border-[#E4DFD4]">
                <input
                  value={previewCaption}
                  onChange={(e) => setPreviewCaption(e.target.value)}
                  placeholder={isFr ? 'Légende / description' : 'وصف المعاينة'}
                  className="w-full px-3 py-2 text-xs border border-[#D3CEC3]"
                />
                <input
                  value={previewUrl}
                  onChange={(e) => setPreviewUrl(e.target.value)}
                  placeholder={isFr ? 'URL image aperçu (optionnel)' : 'رابط صورة المعاينة (اختياري)'}
                  className="w-full px-3 py-2 text-xs border border-[#D3CEC3]"
                  dir="ltr"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#F8F7F4] border border-[#D3CEC3] text-xs font-medium cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {isFr ? 'Importer une image' : 'رفع صورة معاينة'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadNewPreviewImage(f);
                      }}
                    />
                  </label>
                  <button
                    disabled={busy || previews.length >= 2}
                    onClick={addPreview}
                    className="px-4 py-2 border border-[#0F2038] text-[#0F2038] text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {isFounder
                      ? isFr
                        ? 'Approuver et envoyer l’aperçu'
                        : 'اعتماد وإرسال المعاينة'
                      : isFr
                        ? 'Soumettre au fondateur'
                        : 'حفظ لموافقة المؤسس'}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#0F2038] flex items-center gap-2">
                <Package className="w-4 h-4 text-[#A68346]" />
                {t(language, 'finalDeliverables')} ({deliverables.length})
              </h3>
              {checkingDeliverables && (
                <span className="text-[11px] text-[#667385] inline-flex items-center gap-1">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  {isFr ? 'Vérification des fichiers...' : 'جاري فحص توفر الملفات...'}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#F8F7F4] border border-[#D3CEC3] hover:border-[#A68346] text-xs font-semibold cursor-pointer min-h-[40px]">
                <Upload className="w-3.5 h-3.5 text-[#A68346]" />
                {isFr ? 'Téléverser le livrable final' : 'رفع الملف النهائي'}
                <input
                  type="file"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) uploadDeliverable(f);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>

            <div className="p-3.5 bg-[#F8F7F4] border border-[#E5E2DC] space-y-2.5">
              <p className="text-[11px] font-semibold text-[#0F2038] inline-flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-[#A68346]" />
                {isFr
                  ? 'Ou ajouter un lien direct permanent (ex. Google Drive)'
                  : 'أو إضافة رابط تحميل خارجي دائم (مثل Google Drive)'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  value={newDelName}
                  onChange={(e) => setNewDelName(e.target.value)}
                  placeholder={isFr ? 'Nom affiché (ex. Dossier final PDF)' : 'اسم الملف للعميل (مثال: الملف النهائي PDF)'}
                  className="px-3 py-2 bg-white border border-[#D3CEC3] text-xs min-h-[40px]"
                />
                <input
                  value={newDelUrl}
                  onChange={(e) => setNewDelUrl(e.target.value)}
                  placeholder="https://drive.google.com/..."
                  dir="ltr"
                  className="px-3 py-2 bg-white border border-[#D3CEC3] text-xs min-h-[40px]"
                />
              </div>
              <button
                type="button"
                disabled={busy || !newDelUrl.trim()}
                onClick={handleAddExternalDeliverable}
                className="px-4 py-2 border border-[#0F2038] text-[#0F2038] text-xs font-semibold disabled:opacity-50 cursor-pointer min-h-[40px]"
              >
                {isFr ? 'Ajouter le lien' : 'إضافة رابط التحميل'}
              </button>
            </div>

            {deliverables.length === 0 ? (
              <p className="text-xs text-[#667385]">
                {isFr ? 'Aucun livrable téléversé pour le moment.' : 'لا توجد ملفات نهائية مرفوعة بعد.'}
              </p>
            ) : (
              <div className="space-y-3">
                {deliverables.map((d) => {
                  const displayName = getDeliverableDisplayName(d);
                  const storedName = getDeliverableStoredName(d);
                  const existsOnServer = d.storageRef ? deliverableExistsMap[storedName] : undefined;
                  const safeExternal = getSafeExternalUrl(d.downloadUrl);
                  const isMissingLocal = Boolean(d.storageRef) && existsOnServer === false;
                  const isEditing = editingDelId === d.id;

                  return (
                    <div
                      key={d.id}
                      className={`p-4 border space-y-3 ${
                        d.approvedByFounder && d.releasedToClient
                          ? 'border-emerald-200 bg-emerald-50/40'
                          : 'border-[#E5E2DC] bg-white'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#0F2038] break-words">{displayName}</p>
                          <p className="text-[11px] text-[#667385] mt-0.5 tabular-nums">
                            {d.format}
                            {d.fileSize ? ` · ${formatFileSize(d.fileSize)}` : ''}
                            {d.storageRef ? ` · ${storedName}` : ''}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold">
                          <span
                            className={`px-2 py-0.5 border ${
                              d.approvedByFounder
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                : 'border-amber-300 bg-amber-50 text-amber-800'
                            }`}
                          >
                            {d.approvedByFounder
                              ? isFr
                                ? 'Approuvé fondateur'
                                : 'معتمد من المؤسس'
                              : isFr
                                ? 'En attente fondateur'
                                : 'بانتظار اعتماد المؤسس'}
                          </span>
                          <span
                            className={`px-2 py-0.5 border ${
                              d.releasedToClient
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                : 'border-[#D3CEC3] bg-[#F8F7F4] text-[#3E4C61]'
                            }`}
                          >
                            {d.releasedToClient
                              ? isFr
                                ? 'Visible & téléchargeable client'
                                : 'متاح للعميل للتحميل'
                              : isFr
                                ? 'Verrouillé client'
                                : 'مقفل عن العميل'}
                          </span>
                          {d.storageRef && existsOnServer === true && (
                            <span className="px-2 py-0.5 border border-emerald-300 bg-emerald-50 text-emerald-800">
                              {isFr ? 'Présent sur serveur' : 'متاح على الخادم'}
                            </span>
                          )}
                          {isMissingLocal && (
                            <span className="px-2 py-0.5 border border-red-300 bg-red-50 text-red-700">
                              {isFr ? 'Fichier absent du serveur' : 'غير موجود على الخادم'}
                            </span>
                          )}
                          {safeExternal && (
                            <span className="px-2 py-0.5 border border-[#B5924C]/50 bg-[#FAF4E6] text-[#8C6A2E]">
                              {isFr ? 'Lien externe actif' : 'رابط خارجي متاح'}
                            </span>
                          )}
                        </div>
                      </div>

                      {isMissingLocal && !safeExternal && (
                        <p className="text-[11px] text-red-700 bg-red-50 border border-red-200 px-3 py-2">
                          {isFr
                            ? 'Ce fichier n’existe plus sur le stockage local temporaire. Re-téléversez-le ou ajoutez un lien externe permanent.'
                            : 'هذا الملف غير موجود حاليًا في تخزين الخادم المؤقت. يرجى الضغط على «إعادة رفع / استبدال» أو إضافة رابط تحميل خارجي دائم.'}
                        </p>
                      )}

                      {isEditing && (
                        <div className="p-3 bg-[#F8F7F4] border border-[#D3CEC3] space-y-2">
                          <input
                            value={editDelDisplayName}
                            onChange={(e) => setEditDelDisplayName(e.target.value)}
                            placeholder={isFr ? 'Nom affiché' : 'الاسم الظاهر للعميل'}
                            className="w-full px-3 py-2 bg-white border border-[#D3CEC3] text-xs min-h-[40px]"
                          />
                          <input
                            value={editDelUrl}
                            onChange={(e) => setEditDelUrl(e.target.value)}
                            placeholder="https://drive.google.com/..."
                            dir="ltr"
                            className="w-full px-3 py-2 bg-white border border-[#D3CEC3] text-xs min-h-[40px]"
                          />
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleSaveDeliverableMeta(d)}
                              className="px-3 py-2 bg-[#0F2038] text-white text-xs font-semibold cursor-pointer min-h-[38px]"
                            >
                              {isFr ? 'Enregistrer' : 'حفظ التعديلات'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingDelId(null)}
                              className="px-3 py-2 border border-[#D3CEC3] text-xs cursor-pointer min-h-[38px]"
                            >
                              {isFr ? 'Annuler' : 'إلغاء'}
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        {(!d.approvedByFounder || !d.releasedToClient) && isFounder && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleReleaseDeliverable(d)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#0F2038] text-white text-xs font-semibold cursor-pointer disabled:opacity-50 min-h-[38px]"
                          >
                            <Unlock className="w-3.5 h-3.5 text-[#D4B77A]" />
                            {isFr ? 'Approuver et libérer' : 'اعتماد وإتاحة للعميل'}
                          </button>
                        )}
                        {!isFounder && d.approvedByFounder && !d.releasedToClient && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleReleaseDeliverable(d)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#0F2038] text-white text-xs font-semibold cursor-pointer disabled:opacity-50 min-h-[38px]"
                          >
                            <Unlock className="w-3.5 h-3.5 text-[#D4B77A]" />
                            {isFr ? 'Libérer pour le client' : 'إتاحة للعميل'}
                          </button>
                        )}
                        {!isFounder && !d.approvedByFounder && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleRemindFounderDeliverable(d)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 border border-amber-400 bg-amber-50 text-amber-900 text-xs font-semibold cursor-pointer disabled:opacity-50 min-h-[38px]"
                          >
                            <Send className="w-3.5 h-3.5" />
                            {isFr ? 'Rappeler le fondateur' : 'تذكير المؤسس بالاعتماد'}
                          </button>
                        )}
                        {d.approvedByFounder && d.releasedToClient && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleResendDeliverableAlert(d)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 border border-emerald-400 bg-emerald-50 text-emerald-900 text-xs font-semibold cursor-pointer disabled:opacity-50 min-h-[38px]"
                          >
                            <Send className="w-3.5 h-3.5" />
                            {isFr ? 'Renvoyer notification' : 'إعادة إرسال إشعار التحميل'}
                          </button>
                        )}
                        {isFounder && d.releasedToClient && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleLockDeliverable(d)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#D3CEC3] text-[#3E4C61] text-xs font-medium cursor-pointer disabled:opacity-50 min-h-[38px]"
                          >
                            <Lock className="w-3.5 h-3.5" />
                            {isFr ? 'Verrouiller' : 'قفل الملف'}
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={downloadingDelId === d.id}
                          onClick={() => handleAdminTestDownload(d)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#0F2038] text-[#0F2038] text-xs font-semibold cursor-pointer disabled:opacity-50 min-h-[38px]"
                        >
                          {downloadingDelId === d.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Download className="w-3.5 h-3.5" />
                          )}
                          {isFr ? 'Tester / Télécharger' : 'فحص / تحميل'}
                        </button>

                        {safeExternal && (
                          <a
                            href={safeExternal}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#B5924C] text-[#8C6A2E] text-xs font-semibold min-h-[38px]"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            {isFr ? 'Ouvrir lien' : 'فتح الرابط'}
                          </a>
                        )}

                        <label className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#D3CEC3] bg-[#F8F7F4] text-[#0F2038] text-xs font-medium cursor-pointer min-h-[38px]">
                          <RefreshCw className="w-3.5 h-3.5" />
                          {isFr ? 'Remplacer fichier' : 'إعادة رفع / استبدال'}
                          <input
                            type="file"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) uploadDeliverable(f, d);
                              e.target.value = '';
                            }}
                          />
                        </label>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingDelId(d.id);
                            setEditDelDisplayName(displayName);
                            setEditDelUrl(d.downloadUrl || '');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#D3CEC3] text-[#3E4C61] text-xs cursor-pointer min-h-[38px]"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          {isFr ? 'Nom / Lien' : 'تعديل الاسم / الرابط'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
