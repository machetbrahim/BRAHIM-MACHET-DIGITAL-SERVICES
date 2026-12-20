import {
  addDoc,
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  query,
  limit,
  writeBatch,
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from './firebase';
import { DEFAULT_SERVICES } from '../data/defaultServices';

export const ADMIN_NOTIFICATIONS_CHANNEL = 'ADMIN_TEAM';

export async function logAudit(params: {
  action: string;
  entityType: string;
  entityId: string;
  detail?: string;
}) {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  try {
    await addDoc(collection(db, 'audit_logs'), {
      actorId: uid,
      actorEmail: auth.currentUser?.email || '',
      action: params.action.slice(0, 120),
      entityType: params.entityType.slice(0, 80),
      entityId: params.entityId.slice(0, 128),
      detail: (params.detail || '').slice(0, 1000),
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    console.warn('Audit log write skipped:', err);
  }
}

export async function pushNotification(params: {
  recipientId: string;
  title: string;
  message: string;
  orderId?: string;
  severity?: 'INFO' | 'WARNING' | 'URGENT' | 'SUCCESS';
}) {
  if (!auth.currentUser) return;
  try {
    await addDoc(collection(db, 'notifications'), {
      recipientId: params.recipientId.slice(0, 128),
      title: params.title.slice(0, 200),
      message: params.message.slice(0, 1000),
      ...(params.orderId ? { orderId: params.orderId.slice(0, 128) } : {}),
      severity: params.severity || 'INFO',
      read: false,
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    console.warn('Notification write skipped:', err);
  }
}

export async function markNotificationRead(notificationId: string) {
  if (!auth.currentUser || !notificationId) return;
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { read: true });
  } catch (err) {
    console.warn('Mark notification read skipped:', err);
  }
}

export async function markAllNotificationsRead(items: { id: string; read: boolean }[]) {
  if (!auth.currentUser) return;
  const unread = items.filter((item) => !item.read);
  if (unread.length === 0) return;
  try {
    const batch = writeBatch(db);
    unread.slice(0, 100).forEach((item) => {
      batch.update(doc(db, 'notifications', item.id), { read: true });
    });
    await batch.commit();
  } catch (err) {
    console.warn('Mark all notifications read skipped:', err);
  }
}

export async function sendAndLogEmail(params: {
  to: string;
  subject: string;
  template: string;
  htmlBody: string;
  orderId?: string;
  orderNumber?: string;
  isAdminAction?: boolean;
}) {
  let status: 'SENT' | 'FAILED' | 'UNCONFIGURED' = 'UNCONFIGURED';
  let detail = '';
  try {
    const res = await fetch('/api/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: params.to,
        subject: params.subject,
        template: params.template,
        htmlBody: params.htmlBody,
        orderNumber: params.orderNumber,
      }),
    });
    const data = await res.json();
    status = data.status === 'SENT' ? 'SENT' : data.status === 'FAILED' ? 'FAILED' : 'UNCONFIGURED';
    detail = String(data.providerResponse || data.error || '').slice(0, 800);
  } catch (err) {
    status = 'FAILED';
    detail = err instanceof Error ? err.message : 'Email endpoint unavailable';
  }

  if (params.isAdminAction) {
    try {
      await addDoc(collection(db, 'email_logs'), {
        ...(params.orderId ? { orderId: params.orderId.slice(0, 128) } : {}),
        template: params.template.slice(0, 80),
        recipient: params.to.slice(0, 200),
        status,
        detail: detail.slice(0, 800),
        createdAt: new Date().toISOString(),
      });
    } catch (e) {
      console.warn('Email log write skipped:', e);
    }
  }
  return { status, detail };
}

export async function seedDefaultServicesToFirestore(): Promise<number> {
  const existingSnap = await getDocs(query(collection(db, 'services'), limit(1)));
  if (!existingSnap.empty) return 0;

  let count = 0;
  for (const svc of DEFAULT_SERVICES) {
    const now = new Date().toISOString();
    try {
      await setDoc(doc(db, 'services', svc.id), {
        ...svc,
        createdAt: now,
        updatedAt: now,
      });
      count++;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `services/${svc.id}`);
    }
  }
  await logAudit({
    action: 'SEED_DEFAULT_SERVICES',
    entityType: 'services',
    entityId: 'catalog',
    detail: `Initialized ${count} default agency services.`,
  });
  return count;
}

export async function saveDocument(path: string, id: string, data: Record<string, unknown>) {
  try {
    await setDoc(doc(db, path, id), data);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${path}/${id}`);
  }
}

export async function patchDocument(path: string, id: string, data: Record<string, unknown>) {
  try {
    await updateDoc(doc(db, path, id), data);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${path}/${id}`);
  }
}

export async function removeDocument(path: string, id: string) {
  try {
    await deleteDoc(doc(db, path, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${path}/${id}`);
  }
}
