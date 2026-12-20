import React, { useState } from 'react';
import { addDoc, collection } from 'firebase/firestore';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { categoryLabel } from '../lib/i18n';
import {
  BusinessExpenseRecord,
  OrderRecord,
  PaymentRecord,
  QuotationRecord,
} from '../types/domain';

interface AdminAnalyticsProps {
  orders: OrderRecord[];
  quotations: QuotationRecord[];
  payments: PaymentRecord[];
  expenses: BusinessExpenseRecord[];
}

export function AdminAnalytics({ orders, quotations, payments, expenses }: AdminAnalyticsProps) {
  const { firebaseUser, language } = useAuth();
  const isFr = language === 'fr';
  const [period, setPeriod] = useState<'ALL' | 'TODAY' | 'MONTH' | 'YEAR'>('ALL');
  const [expCat, setExpCat] = useState<BusinessExpenseRecord['category']>('PRODUCTION_COST');
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expCurrency, setExpCurrency] = useState('USD');
  const [saving, setSaving] = useState(false);

  const today = new Date().toISOString().slice(0, 10);
  const monthPrefix = today.slice(0, 7);
  const yearPrefix = today.slice(0, 4);

  const inPeriod = (dateStr: string) => {
    if (period === 'ALL') return true;
    if (period === 'TODAY') return dateStr.slice(0, 10) === today;
    if (period === 'MONTH') return dateStr.slice(0, 7) === monthPrefix;
    return dateStr.slice(0, 4) === yearPrefix;
  };

  const pOrders = orders.filter((o) => inPeriod(o.createdAt));
  const pQuotes = quotations.filter((q) => inPeriod(q.createdAt));
  const pPayments = payments.filter((p) => inPeriod(p.createdAt));
  const pExpenses = expenses.filter((e) => inPeriod(e.incurredDate || e.createdAt));

  const totalQuotedValue = pQuotes.reduce((acc, q) => acc + (q.amount || 0), 0);
  const acceptedQuoteValue = pQuotes
    .filter((q) => q.status === 'ACCEPTED')
    .reduce((acc, q) => acc + (q.amount || 0), 0);
  const awaitingVerification = pPayments
    .filter((p) => p.status === 'SUBMITTED' || p.status === 'VERIFICATION_REQUIRED')
    .reduce((acc, p) => acc + (p.amount || 0), 0);
  const collectedRevenue = pPayments
    .filter((p) => p.status === 'CONFIRMED')
    .reduce((acc, p) => acc + (p.amount || 0), 0);
  const totalExpenses = pExpenses.reduce((acc, e) => acc + (e.amount || 0), 0);
  const netProfit = collectedRevenue - totalExpenses;

  const byCategoryMap = new Map<string, number>();
  for (const o of pOrders) {
    const cat = categoryLabel(language, o.serviceCategory || 'Custom');
    byCategoryMap.set(cat, (byCategoryMap.get(cat) || 0) + 1);
  }
  const categoryData = Array.from(byCategoryMap.entries()).map(([name, count]) => ({ name, count }));

  const addExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(expAmount);
    if (!expDesc.trim() || !Number.isFinite(amt) || amt < 0) return;
    setSaving(true);
    try {
      await addDoc(collection(db, 'business_expenses'), {
        category: expCat,
        description: expDesc.trim().slice(0, 300),
        amount: amt,
        currency: expCurrency,
        incurredDate: today,
        recordedBy: firebaseUser?.uid || 'founder',
        createdAt: new Date().toISOString(),
      });
      setExpDesc('');
      setExpAmount('');
    } finally {
      setSaving(false);
    }
  };

  const periodLabels: Record<'ALL' | 'TODAY' | 'MONTH' | 'YEAR', string> = isFr
    ? { ALL: 'Tout', TODAY: 'Jour', MONTH: 'Mois', YEAR: 'Année' }
    : { ALL: 'الكل', TODAY: 'اليوم', MONTH: 'الشهر', YEAR: 'السنة' };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display-agency text-2xl text-[#0B1B33]">
            {isFr ? 'Analytique financière' : 'التحليلات المالية والتشغيلية'}
          </h2>
          <p className="text-xs text-[#5F6F84] mt-1">
            {isFr
              ? 'Calculé exclusivement à partir des données réelles. Seuls les paiements confirmés comptent comme revenus.'
              : 'مبنية حصريًا على سجلات قاعدة البيانات الفعلية. لا تُحتسب إلا المدفوعات المؤكدة كإيرادات.'}
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-[#EFECE5] rounded-xl border border-[#E4DFD4]">
          {(['ALL', 'TODAY', 'MONTH', 'YEAR'] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                period === p ? 'bg-[#0B1B33] text-[#F7F5F0] shadow-xs' : 'text-[#5F6F84] hover:text-[#0B1B33]'
              }`}
            >
              {periodLabels[p]}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: isFr ? 'Total commandes' : 'إجمالي الطلبات', val: pOrders.length, tone: 'text-[#0B1B33]' },
          { label: isFr ? 'En production' : 'قيد التنفيذ', val: pOrders.filter((o) => o.status === 'IN_PRODUCTION').length, tone: 'text-[#8C6A2E]' },
          { label: isFr ? 'Livrées' : 'تم تسليمها', val: pOrders.filter((o) => o.status === 'DELIVERED').length, tone: 'text-emerald-800' },
          { label: isFr ? 'Bloquées / Refusées' : 'متوقفة / مرفوضة', val: pOrders.filter((o) => o.status === 'BLOCKED' || o.status === 'REFUSED').length, tone: 'text-red-800' },
        ].map((k) => (
          <div key={k.label} className="bg-white rounded-xl border border-[#E4DFD4] p-5">
            <p className="text-xs text-[#5F6F84]">{k.label}</p>
            <p className={`text-2xl sm:text-3xl font-semibold tabular-nums mt-1.5 ${k.tone}`}>{k.val}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="bg-white rounded-xl border border-[#E4DFD4] p-4">
          <p className="text-[11px] text-[#5F6F84]">{isFr ? 'Devis (non revenu)' : 'قيمة العروض (ليست إيرادًا)'}</p>
          <p className="text-lg font-semibold text-[#0B1B33] tabular-nums mt-1">{totalQuotedValue.toFixed(2)}</p>
        </div>
        <div className="bg-white rounded-xl border border-[#E4DFD4] p-4">
          <p className="text-[11px] text-[#5F6F84]">{isFr ? 'Devis acceptés' : 'العروض المقبولة'}</p>
          <p className="text-lg font-semibold text-[#0B1B33] tabular-nums mt-1">{acceptedQuoteValue.toFixed(2)}</p>
        </div>
        <div className="bg-white rounded-xl border border-[#E4DFD4] p-4">
          <p className="text-[11px] text-[#5F6F84]">{isFr ? 'En vérification' : 'قيد التحقق'}</p>
          <p className="text-lg font-semibold text-amber-800 tabular-nums mt-1">{awaitingVerification.toFixed(2)}</p>
        </div>
        <div className="bg-white rounded-xl border border-[#E4DFD4] p-4">
          <p className="text-[11px] text-[#5F6F84]">{isFr ? 'Revenus encaissés' : 'الإيرادات المؤكدة'}</p>
          <p className="text-lg font-semibold text-emerald-800 tabular-nums mt-1">{collectedRevenue.toFixed(2)}</p>
        </div>
        <div className="bg-white rounded-xl border border-[#E4DFD4] p-4">
          <p className="text-[11px] text-[#5F6F84]">{isFr ? 'Dépenses enregistrées' : 'المصاريف المسجّلة'}</p>
          <p className="text-lg font-semibold text-[#0B1B33] tabular-nums mt-1">{totalExpenses.toFixed(2)}</p>
        </div>
        <div className="navy-brand-surface rounded-xl border border-[#B5924C]/40 p-4 text-[#F7F5F0]">
          <p className="text-[11px] text-[#D4B77A]">{isFr ? 'Bénéfice net' : 'صافي الربح'}</p>
          <p className="text-lg font-semibold text-white tabular-nums mt-1">
            {pExpenses.length > 0 ? netProfit.toFixed(2) : collectedRevenue.toFixed(2)}
          </p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#E4DFD4] p-6">
        <h3 className="text-sm font-semibold text-[#0B1B33] mb-4">
          {isFr ? 'Commandes par catégorie' : 'توزيع الطلبات حسب الفئة'}
        </h3>
        {categoryData.length === 0 ? (
          <p className="text-xs text-[#5F6F84] py-12 text-center">
            {isFr
              ? 'Aucune commande enregistrée pour cette période.'
              : 'لا توجد طلبات مسجّلة في هذه الفترة بعد.'}
          </p>
        ) : (
          <div className="h-64 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4DFD4" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#3A4A60' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#3A4A60' }} />
                <Tooltip />
                <Bar dataKey="count" fill="#0B1B33" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <form onSubmit={addExpense} className="bg-white rounded-2xl border border-[#E4DFD4] p-6 space-y-4">
        <h3 className="text-sm font-semibold text-[#0B1B33]">
          {isFr ? 'Enregistrer une dépense ou un frais' : 'تسجيل تكلفة أو مصروف'}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <select
            value={expCat}
            onChange={(e) => setExpCat(e.target.value as BusinessExpenseRecord['category'])}
            className="agency-input px-3 py-2.5 text-xs min-h-[42px]"
          >
            <option value="PRODUCTION_COST">{isFr ? 'Coût de production' : 'تكلفة إنتاج'}</option>
            <option value="TRANSACTION_FEE">{isFr ? 'Frais de transaction' : 'رسوم تحويل'}</option>
            <option value="TEAM_EXPENSE">{isFr ? 'Frais d’équipe' : 'مصاريف فريق'}</option>
            <option value="REFUND">{isFr ? 'Remboursement' : 'استرداد مالي'}</option>
            <option value="SOFTWARE">{isFr ? 'Logiciels' : 'أدوات وبرمجيات'}</option>
          </select>
          <input
            required
            value={expDesc}
            onChange={(e) => setExpDesc(e.target.value)}
            placeholder={isFr ? 'Description' : 'الوصف'}
            className="agency-input px-3 py-2.5 text-xs min-h-[42px]"
          />
          <input
            required
            type="number"
            min="0"
            step="0.01"
            value={expAmount}
            onChange={(e) => setExpAmount(e.target.value)}
            placeholder={isFr ? 'Montant' : 'المبلغ'}
            className="agency-input px-3 py-2.5 text-xs min-h-[42px]"
          />
          <div className="flex gap-2">
            <select
              value={expCurrency}
              onChange={(e) => setExpCurrency(e.target.value)}
              className="agency-input px-3 py-2.5 text-xs min-h-[42px]"
            >
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
              <option value="DZD">DZD</option>
            </select>
            <button
              type="submit"
              disabled={saving}
              className="agency-btn-primary flex-1 px-4 py-2.5 rounded-lg text-xs font-semibold cursor-pointer min-h-[42px]"
            >
              {isFr ? 'Enregistrer' : 'تسجيل'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
