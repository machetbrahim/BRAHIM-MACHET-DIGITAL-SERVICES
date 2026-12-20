import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, query, updateDoc, where, limit } from 'firebase/firestore';
import { BookOpen, RefreshCw } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { taskStatusLabel, t } from '../lib/i18n';
import { ProductionTaskRecord, TaskStatus } from '../types/domain';
import { AdminGuidePanel } from './AdminGuidePanel';

export function TeamWorkspace() {
  const { firebaseUser, isTeamMember, refreshProfiles, language } = useAuth();
  const isFr = language === 'fr';
  const [tasks, setTasks] = useState<ProductionTaskRecord[]>([]);
  const [deliverableInput, setDeliverableInput] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [showGuide, setShowGuide] = useState(false);
  const [checking, setChecking] = useState(false);

  const uid = firebaseUser?.uid;
  const lowerEmail = firebaseUser?.email?.toLowerCase();
  useEffect(() => {
    if (!uid || !isTeamMember) return;
    let uidTasks: ProductionTaskRecord[] = [];
    let emailTasks: ProductionTaskRecord[] = [];
    const mergeAndSet = () => {
      const map = new Map<string, ProductionTaskRecord>();
      for (const item of [...uidTasks, ...emailTasks]) {
        map.set(item.id, item);
      }
      setTasks(Array.from(map.values()));
    };

    const unsubUid = onSnapshot(
      query(collection(db, 'production_tasks'), where('assigneeId', '==', uid), limit(50)),
      (snap) => {
        uidTasks = snap.docs.map((d) => ({ id: d.id, ...d.data() } as ProductionTaskRecord));
        mergeAndSet();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'production_tasks'),
    );

    const unsubEmail = lowerEmail
      ? onSnapshot(
          query(collection(db, 'production_tasks'), where('assigneeId', '==', lowerEmail), limit(50)),
          (snap) => {
            emailTasks = snap.docs.map((d) => ({ id: d.id, ...d.data() } as ProductionTaskRecord));
            mergeAndSet();
          },
          () => {},
        )
      : () => {};

    return () => {
      unsubUid();
      unsubEmail();
    };
  }, [uid, lowerEmail, isTeamMember]);

  const handleRecheck = async () => {
    setChecking(true);
    try {
      await refreshProfiles();
    } finally {
      setChecking(false);
    }
  };

  if (!firebaseUser || !isTeamMember) {
    return (
      <div className="max-w-lg mx-auto my-20 p-8 sm:p-10 rounded-2xl bg-white border border-[#E4DFD4] shadow-sm text-center space-y-4">
        <h1 className="font-display-agency text-2xl text-[#0B1B33]">
          {isFr ? 'Espace équipe restreint' : 'مساحة الفريق مقيدة'}
        </h1>
        <p className="text-sm text-[#3A4A60]">
          {isFr ? 'Réservé aux collaborateurs autorisés.' : 'مخصصة للمتعاونين المخوّلين فقط.'}
        </p>
        {firebaseUser && (
          <div className="p-3.5 rounded-xl bg-[#F7F5F0] border border-[#E4DFD4] text-xs text-[#3A4A60] space-y-1 text-start">
            <p><strong className="text-[#0B1B33]">{isFr ? 'Compte :' : 'الحساب:'}</strong> <span dir="ltr">{firebaseUser.email}</span></p>
            <p className="font-mono text-[11px] break-all"><strong className="text-[#0B1B33] font-sans">UID:</strong> {firebaseUser.uid}</p>
          </div>
        )}
        {firebaseUser && (
          <button
            onClick={handleRecheck}
            disabled={checking}
            className="agency-btn-primary inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
            {isFr ? 'Vérifier mes accès' : 'إعادة التحقق من الصلاحيات'}
          </button>
        )}
      </div>
    );
  }

  const updateStatus = async (task: ProductionTaskRecord, next: TaskStatus) => {
    const refVal = (deliverableInput[task.id] ?? task.deliverableRef ?? '').trim();
    if (next === 'COMPLETED' && !refVal) {
      setMessage(
        isFr
          ? 'Veuillez fournir une référence de livrable avant de marquer la tâche comme terminée.'
          : 'يُرجى إدخال مرجع ملف الإنجاز قبل تعيين المهمة كمكتملة.',
      );
      return;
    }
    await updateDoc(doc(db, 'production_tasks', task.id), {
      status: next,
      deliverableRef: refVal,
      updatedAt: new Date().toISOString(),
    });
    setMessage(`${task.title} — ${taskStatusLabel(language, next)}`);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 lg:py-12 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <span aria-hidden="true" className="w-6 h-[1px] bg-[#B5924C]" />
            <p className="text-xs text-[#8C6A2E] font-semibold">{t(language, 'teamWorkspace')}</p>
          </div>
          <h1 className="font-display-agency text-3xl text-[#0B1B33]">
            {isFr ? 'Mes tâches assignées' : 'المهام المُسندة إليّ'}
          </h1>
        </div>
        <button
          onClick={() => setShowGuide((v) => !v)}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer min-h-[42px] whitespace-nowrap shrink-0 ${
            showGuide
              ? 'bg-[#0B1B33] text-[#F7F5F0] border-[#0B1B33]'
              : 'bg-white text-[#0B1B33] border-[#CFC7B8] hover:border-[#B5924C]'
          }`}
        >
          <BookOpen className={`w-4 h-4 ${showGuide ? 'text-[#D4B77A]' : 'text-[#8C6A2E]'}`} />
          {showGuide
            ? isFr
              ? 'Retour aux tâches'
              : 'العودة إلى المهام'
            : isFr
              ? 'Guide d’utilisation'
              : 'دليل العمل'}
        </button>
      </div>
      {showGuide ? (
        <AdminGuidePanel teamOnly />
      ) : (
      <>
      {message && (
        <p className="p-3.5 rounded-xl bg-[#FAF4E6] border border-[#D4B77A] text-xs text-[#0B1B33]">
          {message}
        </p>
      )}
      <div className="space-y-4">
        {tasks.length === 0 ? (
          <div className="p-10 rounded-2xl bg-white border border-[#E4DFD4] text-center text-xs text-[#5F6F84]">
            {isFr ? 'Aucune tâche assignée pour le moment.' : 'لا توجد مهام مُسندة لحسابك حاليًا.'}
          </div>
        ) : (
          tasks.map((task) => (
            <div key={task.id} className="bg-white rounded-2xl border border-[#E4DFD4] shadow-xs p-5 sm:p-6 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-[#0B1B33]">{task.title}</h2>
                <p className="text-xs text-[#5F6F84] mt-1 tabular-nums">
                  {t(language, 'colDeadline')}: {task.dueDate || '—'} · {t(language, 'colStatus')}:{' '}
                  <span className="text-[#8C6A2E] font-medium">{taskStatusLabel(language, task.status)}</span>
                </p>
              </div>
              <input
                value={deliverableInput[task.id] ?? task.deliverableRef ?? ''}
                onChange={(e) => setDeliverableInput((p) => ({ ...p, [task.id]: e.target.value }))}
                placeholder={
                  isFr
                    ? 'Référence du livrable / preuve (obligatoire pour terminer)'
                    : 'مرجع ملف الإنجاز / الدليل (إجباري لإكمال المهمة)'
                }
                className="agency-input w-full px-3.5 py-2.5 text-xs min-h-[42px]"
              />
              <div className="flex flex-wrap gap-2">
                {(['ACCEPTED', 'IN_PROGRESS', 'WAITING_FOR_REVIEW', 'COMPLETED', 'BLOCKED'] as TaskStatus[]).map((st) => (
                  <button
                    key={st}
                    onClick={() => updateStatus(task, st)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer min-h-[38px] ${
                      task.status === st
                        ? 'bg-[#0B1B33] text-[#F7F5F0] border-[#0B1B33]'
                        : 'border-[#CFC7B8] text-[#0B1B33] hover:border-[#B5924C]'
                    }`}
                  >
                    {taskStatusLabel(language, st)}
                  </button>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
      </>
      )}
    </div>
  );
}
