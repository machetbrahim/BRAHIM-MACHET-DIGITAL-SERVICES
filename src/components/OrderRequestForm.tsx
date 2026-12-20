import React, { useEffect, useRef, useState } from 'react';
import { addDoc, collection, getDocs, limit, orderBy, query, updateDoc, doc } from 'firebase/firestore';
import { Mic, Square, Upload, CheckCircle2, AlertCircle, Clock, FileEdit, Mail } from 'lucide-react';
import { db, dayKeyNow, generateOrderNumber, handleFirestoreError, OperationType } from '../lib/firebase';
import { ADMIN_NOTIFICATIONS_CHANNEL, logAudit, pushNotification, sendAndLogEmail } from '../lib/firestoreHelpers';
import { useAuth } from '../contexts/AuthContext';
import { DEFAULT_SERVICES } from '../data/defaultServices';
import { Language, OrderStatus, PaymentMethod, ReferenceFileMeta, ServiceItem } from '../types/domain';
import { orderStatusLabel, t } from '../lib/i18n';
import { AuthGate } from './AuthGate';

interface OrderRequestFormProps {
  initialServiceId?: string;
  onSubmitted: (orderId: string) => void;
}

export function OrderRequestForm({ initialServiceId, onSubmitted }: OrderRequestFormProps) {
  const { firebaseUser, clientProfile, language } = useAuth();
  const isFr = language === 'fr';
  const [services, setServices] = useState<ServiceItem[]>(DEFAULT_SERVICES);
  const [serviceId, setServiceId] = useState(initialServiceId || DEFAULT_SERVICES[0].id);
  const [description, setDescription] = useState('');
  const [desiredOutputFormat, setDesiredOutputFormat] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState<Language>(language);
  const [deadline, setDeadline] = useState('');
  const [optionalBudget, setOptionalBudget] = useState('');
  const [additionalInstructions, setAdditionalInstructions] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CCP');
  const [files, setFiles] = useState<File[]>([]);

  const [recording, setRecording] = useState(false);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{
    orderId: string;
    orderNumber: string;
    status: OrderStatus;
    analysis?: {
      internalSummary: string;
      complexity: string;
      missingInformation: string[];
      followUpQuestions: string[];
    };
    aiError?: string;
    emailStatus?: string;
  } | null>(null);

  useEffect(() => {
    setPreferredLanguage(language);
  }, [language]);

  useEffect(() => {
    (async () => {
      try {
        const snap = await getDocs(
          query(collection(db, 'services'), orderBy('orderIndex', 'asc'), limit(100)),
        );
        if (!snap.empty) {
          const rows = snap.docs
            .map((d) => ({ id: d.id, ...d.data() } as ServiceItem))
            .filter((s) => s.available);
          if (rows.length > 0) setServices(rows);
        }
      } catch {
        // default catalog used
      }
    })();
  }, []);

  useEffect(() => {
    if (initialServiceId) setServiceId(initialServiceId);
  }, [initialServiceId]);

  if (!firebaseUser || !firebaseUser.emailVerified || !clientProfile) {
    return <AuthGate requireClientProfile={true} />;
  }

  const selectedService = services.find((s) => s.id === serviceId) || services[0];
  const serviceLabel = (s: ServiceItem) => (isFr ? s.nameFr || s.nameEn : s.nameAr || s.nameEn);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const voiceFile = new File([blob], `voice-note-${Date.now()}.webm`, { type: 'audio/webm' });
        setFiles((prev) => [...prev, voiceFile].slice(0, 10));
        stream.getTracks().forEach((tr) => tr.stop());
      };
      mediaRef.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      setError(
        isFr
          ? 'L’autorisation du microphone n’est pas disponible sur ce navigateur.'
          : 'صلاحية الميكروفون غير متاحة في هذا المتصفح.',
      );
    }
  };

  const stopRecording = () => {
    mediaRef.current?.stop();
    setRecording(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (description.trim().length < 10) {
      setError(
        isFr
          ? 'Veuillez saisir une description détaillée (au moins 10 caractères).'
          : 'يُرجى كتابة وصف تفصيلي للمشروع (10 أحرف على الأقل).',
      );
      return;
    }

    setSubmitting(true);
    const now = new Date().toISOString();
    const orderNumber = generateOrderNumber();

    try {
      const ref = await addDoc(collection(db, 'orders'), {
        orderNumber,
        clientId: firebaseUser.uid,
        clientName: `${clientProfile.firstName} ${clientProfile.lastName}`.trim(),
        clientEmail: firebaseUser.email || '',
        clientEmailVerified: true,
        serviceId: selectedService.id,
        serviceName: serviceLabel(selectedService),
        serviceCategory: selectedService.category,
        description: description.trim().slice(0, 5000),
        desiredOutputFormat: desiredOutputFormat.trim().slice(0, 160),
        preferredLanguage,
        deadline: deadline.trim().slice(0, 40),
        optionalBudget: optionalBudget.trim().slice(0, 80),
        additionalInstructions: additionalInstructions.trim().slice(0, 2000),
        paymentMethod,
        status: 'NEW_REQUEST',
        paymentStatus: 'UNPAID',
        priority: 'NORMAL',
        dayKey: dayKeyNow(),
        driveFolderPath: `BRAHIM_MACHET_DIGITAL_SERVICES/ORDERS/${orderNumber}/`,
        createdAt: now,
        updatedAt: now,
      });

      const uploadedMeta: ReferenceFileMeta[] = [];
      for (const file of files.slice(0, 10)) {
        const fd = new FormData();
        fd.append('orderId', ref.id);
        fd.append('folder', 'CLIENT_REFERENCES');
        fd.append('file', file);
        const upRes = await fetch('/api/files/upload', { method: 'POST', body: fd });
        if (upRes.ok) {
          const up = await upRes.json();
          uploadedMeta.push({
            name: up.fileName,
            mimeType: up.mimeType,
            size: up.size,
            storageRef: up.storageRef,
            uploadedAt: up.uploadedAt,
          });
        }
      }

      let analysis:
        | {
            internalSummary: string;
            complexity: string;
            missingInformation: string[];
            followUpQuestions: string[];
            recommendedInitialStatus?: string;
          }
        | undefined;
      let aiError: string | undefined;
      let finalStatus: OrderStatus = 'NEW_REQUEST';

      try {
        const aiRes = await fetch('/api/ai/reception', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            serviceName: serviceLabel(selectedService),
            description: description.trim(),
            desiredOutputFormat: desiredOutputFormat.trim(),
            deadline: deadline.trim(),
            optionalBudget: optionalBudget.trim(),
            additionalInstructions: additionalInstructions.trim(),
            language: preferredLanguage,
            hasAttachments: uploadedMeta.length > 0,
          }),
        });
        const aiJson = await aiRes.json();
        if (aiRes.ok && aiJson.analysis) {
          analysis = aiJson.analysis;
          finalStatus =
            aiJson.analysis.recommendedInitialStatus === 'WAITING_FOR_INFORMATION' &&
            (aiJson.analysis.missingInformation?.length || 0) > 0
              ? 'WAITING_FOR_INFORMATION'
              : 'NEW_REQUEST';

          await updateDoc(doc(db, 'orders', ref.id), {
            aiSummary: String(aiJson.analysis.internalSummary || '').slice(0, 4000),
            aiComplexity: String(aiJson.analysis.complexity || 'MEDIUM').slice(0, 40),
            aiMissingInfo: (aiJson.analysis.missingInformation || []).join(' | ').slice(0, 2000),
            status: finalStatus,
            updatedAt: new Date().toISOString(),
          });
        } else {
          aiError = aiJson.error || (isFr ? 'Analyse initiale indisponible.' : 'التحليل الأولي غير متاح حاليًا.');
        }
      } catch (err) {
        aiError = err instanceof Error ? err.message : isFr ? 'Échec de l’analyse initiale.' : 'فشل التحليل الأولي.';
      }

      const emailOutcome = await sendAndLogEmail({
        to: firebaseUser.email || '',
        subject: isFr
          ? `Commande reçue — ${orderNumber} | Brahim Machet`
          : `تم استلام الطلب — ${orderNumber} | ابراهيم معشت`,
        template: 'ORDER_CONFIRMATION',
        orderId: ref.id,
        orderNumber,
        htmlBody: `<h2>Brahim Machet Digital Services</h2><p>${orderNumber} — ${serviceLabel(selectedService)}</p>`,
      });

      await pushNotification({
        recipientId: firebaseUser.uid,
        orderId: ref.id,
        title: isFr ? `Commande ${orderNumber} reçue` : `تم استلام الطلب ${orderNumber}`,
        message:
          finalStatus === 'WAITING_FOR_INFORMATION'
            ? isFr
              ? 'Des précisions sont demandées avant la préparation du devis.'
              : 'نحتاج بعض التفاصيل الإضافية قبل إعداد عرض السعر.'
            : isFr
              ? 'Votre demande est enregistrée pour examen et devis.'
              : 'طلبك مسجّل وجاهز للمراجعة وإعداد عرض السعر.',
        severity: finalStatus === 'WAITING_FOR_INFORMATION' ? 'WARNING' : 'SUCCESS',
      });

      await pushNotification({
        recipientId: ADMIN_NOTIFICATIONS_CHANNEL,
        orderId: ref.id,
        title: `طلب جديد — ${orderNumber}`,
        message: `${clientProfile.firstName} ${clientProfile.lastName} قدّم طلباً لخدمة ${serviceLabel(selectedService)}${deadline ? ` (الموعد: ${deadline})` : ''}.`,
        severity: finalStatus === 'WAITING_FOR_INFORMATION' ? 'WARNING' : 'INFO',
      });

      await logAudit({
        action: 'ORDER_SUBMITTED',
        entityType: 'orders',
        entityId: ref.id,
        detail: `${orderNumber} (${selectedService.nameEn}) — ${finalStatus}`,
      });

      setResult({
        orderId: ref.id,
        orderNumber,
        status: finalStatus,
        analysis,
        aiError,
        emailStatus: emailOutcome.status,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : isFr ? 'Échec de l’envoi.' : 'تعذّر إرسال الطلب.');
      handleFirestoreError(err, OperationType.CREATE, 'orders');
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
        <div className="bg-[#FFFFFF] rounded-2xl border border-[#E4DFD4] shadow-sm p-6 sm:p-10">
          <div className="flex items-center gap-2 text-emerald-700 text-xs font-semibold mb-3">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{t(language, 'requestRegistered')}</span>
          </div>
          <h1 className="font-display-agency text-2xl sm:text-3xl text-[#0B1B33] mb-2">
            {t(language, 'orderLabel')} <span className="font-mono text-[#8C6A2E]">{result.orderNumber}</span>
          </h1>
          <p className="text-sm text-[#3A4A60] mb-6 leading-relaxed">
            {t(language, 'statusLabel')}{' '}
            <strong className="text-[#0B1B33]">{orderStatusLabel(language, result.status)}</strong> ·{' '}
            {t(language, 'emailNotifLabel')} {result.emailStatus}
          </p>

          <div className="mb-6 rounded-2xl bg-[#FAF4E6] border border-[#D4B77A] p-5 sm:p-6 space-y-4">
            <div className="flex items-start gap-3">
              <span className="w-9 h-9 rounded-xl bg-[#0B1B33] text-[#D4B77A] flex items-center justify-center shrink-0 mt-0.5">
                <Clock className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-[#0B1B33] mb-1">
                  {isFr
                    ? 'Votre demande sera traitée prochainement'
                    : 'سيتم تلبية طلبك قريبًا'}
                </h2>
                <p className="text-xs sm:text-sm text-[#3A4A60] leading-relaxed">
                  {isFr
                    ? 'Les commandes sont traitées par ordre d’arrivée (premier arrivé, premier servi). Notre équipe examine votre dossier et vous répondra dès que possible.'
                    : 'تتم معالجة الطلبات حسب ترتيب وصولها أول بأول، وسيتم التكفل بطلبك والتواصل معك في أقرب وقت ممكن.'}
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-[#E4D5B1] flex items-start gap-3">
              <span className="w-9 h-9 rounded-xl bg-white border border-[#E4D5B1] text-[#8C6A2E] flex items-center justify-center shrink-0 mt-0.5">
                <FileEdit className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-xs sm:text-sm font-semibold text-[#0B1B33] mb-1">
                  {isFr
                    ? 'Vérification des fichiers et modifications possibles'
                    : 'مراجعة الملفات وقابلية التعديل'}
                </h3>
                <p className="text-xs sm:text-sm text-[#3A4A60] leading-relaxed">
                  {isFr
                    ? 'Les fichiers fournis doivent être attentivement vérifiés et restent modifiables selon vos besoins. Leur révision approfondie peut toutefois nécessiter un délai supplémentaire afin de garantir un résultat irréprochable.'
                    : 'يجب مراجعة الملفات جيدًا بعد استلامها وهي قابلة للتعديل حسب حاجتك. كما قد تتطلب مراجعة الطلب وتدقيق الملفات وقتًا إضافيًا لضمان أفضل دقة وجودة ممكنة.'}
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-[#E4D5B1] flex items-start gap-3">
              <span className="w-9 h-9 rounded-xl bg-white border border-[#E4D5B1] text-[#8C6A2E] flex items-center justify-center shrink-0 mt-0.5">
                <Mail className="w-4 h-4" />
              </span>
              <p className="text-xs sm:text-sm text-[#3A4A60] leading-relaxed self-center">
                {isFr
                  ? 'La réponse et les fichiers correspondant à votre demande vous seront envoyés directement par e-mail.'
                  : 'سيصلك الرد والملفات المخصصة حسب طلبك مباشرة عبر بريدك الإلكتروني الموثّق.'}
              </p>
            </div>
          </div>

          {result.analysis && (
            <div className="bg-[#F7F5F0] rounded-xl border border-[#E4DFD4] p-5 mb-6 space-y-3">
              <p className="text-xs font-semibold text-[#8C6A2E]">{t(language, 'initialReviewLabel')}</p>
              <p className="text-sm text-[#0B1B33] leading-relaxed">{result.analysis.internalSummary}</p>
              {result.analysis.followUpQuestions?.length > 0 && (
                <div className="pt-3 border-t border-[#E4DFD4]">
                  <p className="text-xs font-semibold text-[#0B1B33] mb-2">
                    {t(language, 'clarificationTitle')}
                  </p>
                  <ul className="list-disc ps-5 text-sm text-[#3A4A60] space-y-1">
                    {result.analysis.followUpQuestions.map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {result.aiError && (
            <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{result.aiError}</span>
            </div>
          )}

          <button
            onClick={() => onSubmitted(result.orderId)}
            className="agency-btn-primary px-6 py-3 rounded-lg text-sm font-semibold cursor-pointer min-h-[44px]"
          >
            {t(language, 'viewMyOrders')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 lg:py-14">
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <span aria-hidden="true" className="w-6 h-[1px] bg-[#B5924C]" />
          <p className="text-xs text-[#8C6A2E] font-medium truncate">
            {t(language, 'verifiedClientLabel')} · {clientProfile.firstName} {clientProfile.lastName} ({firebaseUser.email})
          </p>
        </div>
        <h1 className="font-display-agency text-3xl md:text-4xl text-[#0B1B33] mb-2">
          {t(language, 'orderFormTitle')}
        </h1>
        <p className="text-sm text-[#3A4A60] leading-relaxed">{t(language, 'orderFormSub')}</p>
      </div>

      <form onSubmit={handleSubmit} className="bg-[#FFFFFF] rounded-2xl border border-[#E4DFD4] shadow-sm p-5 sm:p-8 lg:p-10 space-y-6">
        <div>
          <label className="block text-xs font-semibold text-[#0B1B33] mb-1.5">
            {t(language, 'selectService')} *
          </label>
          <select
            value={serviceId}
            onChange={(e) => setServiceId(e.target.value)}
            className="agency-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
          >
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {serviceLabel(s)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#0B1B33] mb-1.5">
            {t(language, 'projectDescription')} *
          </label>
          <textarea
            required
            rows={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t(language, 'projectDescriptionPlaceholder')}
            className="agency-input w-full px-3.5 py-3 text-sm leading-relaxed"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#0B1B33] mb-1.5">
              {t(language, 'outputFormat')}
            </label>
            <input
              value={desiredOutputFormat}
              onChange={(e) => setDesiredOutputFormat(e.target.value)}
              placeholder={selectedService.supportedFormats || 'PDF, PPTX, ZIP'}
              className="agency-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#0B1B33] mb-1.5">
              {t(language, 'preferredLanguage')}
            </label>
            <select
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value as Language)}
              className="agency-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
            >
              <option value="ar">العربية</option>
              <option value="fr">Français</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#0B1B33] mb-1.5">
              {t(language, 'deadline')}
            </label>
            <input
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="agency-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#0B1B33] mb-1.5">
              {t(language, 'budget')}
            </label>
            <input
              value={optionalBudget}
              onChange={(e) => setOptionalBudget(e.target.value)}
              placeholder={t(language, 'budgetPlaceholder')}
              className="agency-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
            />
          </div>
          <div className="sm:col-span-2 md:col-span-1">
            <label className="block text-xs font-semibold text-[#0B1B33] mb-1.5">
              {t(language, 'paymentMethod')}
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              className="agency-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
            >
              <option value="CCP">{t(language, 'payCcp')}</option>
              <option value="PAYPAL">{t(language, 'payPaypal')}</option>
              <option value="UNDECIDED">{t(language, 'payUndecided')}</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#0B1B33] mb-1.5">
            {t(language, 'additionalInstructions')}
          </label>
          <textarea
            rows={2}
            value={additionalInstructions}
            onChange={(e) => setAdditionalInstructions(e.target.value)}
            className="agency-input w-full px-3.5 py-2.5 text-sm leading-relaxed"
          />
        </div>

        {/* File & Voice Uploads */}
        <div className="pt-5 border-t border-[#E4DFD4] space-y-3">
          <label className="block text-xs font-semibold text-[#0B1B33]">
            {t(language, 'referenceFiles')}
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold border border-[#CFC7B8] bg-[#FBF9F5] text-[#0B1B33] hover:border-[#B5924C] transition-colors cursor-pointer min-h-[44px]">
              <Upload className="w-3.5 h-3.5 text-[#8C6A2E]" />
              {t(language, 'attachFiles')}
              <input
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  const chosen = Array.from(e.target.files || []);
                  setFiles((prev) => [...prev, ...chosen].slice(0, 10));
                }}
              />
            </label>
            <button
              type="button"
              onClick={recording ? stopRecording : startRecording}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer min-h-[44px] ${
                recording
                  ? 'border-red-500 text-red-700 bg-red-50'
                  : 'border-[#CFC7B8] bg-[#FBF9F5] text-[#0B1B33] hover:border-[#B5924C]'
              }`}
            >
              {recording ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-[#8C6A2E]" />}
              {recording ? t(language, 'stopRecord') : t(language, 'voiceRecord')}
            </button>
          </div>
          {files.length > 0 && (
            <ul className="text-xs text-[#3A4A60] space-y-1.5 pt-2">
              {files.map((f, i) => (
                <li key={i} className="flex items-center justify-between py-2 px-3 rounded-lg bg-[#F7F5F0] border border-[#E4DFD4]">
                  <span className="truncate">{f.name}</span>
                  <button
                    type="button"
                    onClick={() => setFiles((prev) => prev.filter((_, idx) => idx !== i))}
                    className="text-red-700 hover:underline ms-3 shrink-0 cursor-pointer"
                  >
                    {t(language, 'removeFile')}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {error && (
          <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="agency-btn-primary w-full py-3.5 rounded-lg text-sm font-semibold disabled:opacity-60 cursor-pointer min-h-[48px]"
        >
          {submitting ? t(language, 'submittingOrder') : t(language, 'submitOrder')}
        </button>
      </form>
    </div>
  );
}
