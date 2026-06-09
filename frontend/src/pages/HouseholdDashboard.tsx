import { memo, useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, Navigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { Download, Plus, TrendingUp, TrendingDown, PieChart, Wallet } from 'lucide-react';
import api from '../api/axios';
import type { Bill, GridBillRow } from '../types';
import { useMediaQuery } from '../hooks/useMediaQuery';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const fmtDate = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

/* ── Responsive column templates ──────────────────────────────
   mobile  (<640px)  : # | Description | Amount | Action
   tablet  (<1024px) : + Created
   desktop (≥1024px) : + Updated
────────────────────────────────────────────────────────────── */
type ViewMode = 'mobile' | 'tablet' | 'desktop';

const COL_TEMPLATES: Record<ViewMode, string> = {
  mobile:  '24px minmax(0,1fr) 104px 86px',
  tablet:  '32px minmax(0,1fr) 148px 110px 148px',
  desktop: '40px minmax(0,1fr) 188px 118px 118px 168px',
};

/* ──────────────────────────────────────────────────────────────
   BillRow — one editable row in the table
────────────────────────────────────────────────────────────── */
interface BillRowProps {
  row: GridBillRow;
  index: number;
  saving: boolean;
  view: ViewMode;
  onSave: (id: string, updates: { title: string; amount: number }) => Promise<void>;
  onDelete: (id: string) => void;
}

const inputCls =
  'w-full rounded-lg border border-gray-200 bg-white px-3 py-1.75 text-base text-gray-800 ' +
  'placeholder-gray-300 focus:border-indigo-300 focus:outline-none focus:ring-2 focus:ring-indigo-100 transition-colors';

const BillRow = memo(({ row, index, saving, view, onSave, onDelete }: BillRowProps) => {
  const [title, setTitle] = useState(row.title);
  const [amount, setAmount] = useState(row.amount > 0 ? String(row.amount) : '');

  const isNew = row._id.startsWith('new_');
  const isIncome = row.category === 'income';
  const canSave = isNew || title !== row.title || Number(amount) !== row.amount;
  const isMobile = view === 'mobile';

  useEffect(() => { setTitle(row.title); }, [row.title]);
  useEffect(() => { setAmount(row.amount > 0 ? String(row.amount) : ''); }, [row.amount]);

  return (
    <div
      className="grid items-center gap-2 border-b border-gray-100 bg-white px-4 py-2 sm:gap-3"
      style={{ gridTemplateColumns: COL_TEMPLATES[view] }}
    >
      {/* # */}
      <span className="text-base font-medium text-gray-400">{index + 1}</span>

      {/* Description */}
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Enter description…"
        className={inputCls}
      />

      {/* Amount with +/− prefix */}
      <div className="flex items-center gap-1">
        <span className={`shrink-0 text-base font-bold ${isIncome ? 'text-emerald-500' : 'text-red-500'}`}>
          {isIncome ? '+' : '−'}
        </span>
        <input
          type="number"
          min="0"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="0"
          className={`${inputCls} text-right`}
        />
      </div>

      {/* Created — tablet and up */}
      {view !== 'mobile' && (
        <span className="truncate text-sm text-gray-400">{fmtDate(row.createdAt)}</span>
      )}

      {/* Updated — desktop only */}
      {view === 'desktop' && (
        <span className="truncate text-sm text-gray-400">{fmtDate(row.updatedAt)}</span>
      )}

      {/* Actions */}
      <div className="flex items-center gap-1.5">
        <button
          disabled={!canSave || saving}
          onClick={() => onSave(row._id, { title, amount: Number(amount) || 0 })}
          className={`rounded-lg text-sm font-semibold transition-all ${
            isMobile ? 'px-2.5 py-1.5' : 'px-3.5 py-1.75'
          } ${
            canSave && !saving
              ? 'cursor-pointer bg-gray-200 text-gray-600 hover:bg-indigo-600 hover:text-white'
              : 'cursor-not-allowed bg-gray-100 text-gray-300'
          }`}
        >
          {isMobile ? '✓' : 'Save'}
        </button>
        <button
          onClick={() => onDelete(row._id)}
          className={`rounded-lg bg-gray-900 text-sm font-semibold text-white transition-colors hover:bg-gray-700 ${
            isMobile ? 'px-2.5 py-1.5' : 'px-3.5 py-1.75'
          }`}
        >
          {isMobile ? '✗' : 'Delete'}
        </button>
      </div>
    </div>
  );
});

/* ──────────────────────────────────────────────────────────────
   HouseholdDashboard
────────────────────────────────────────────────────────────── */
export default function HouseholdDashboard() {
  const { year: yParam, month: mParam } = useParams<{ year: string; month: string }>();
  const year = Number(yParam);
  const month = Number(mParam);

  if (!year || !month || month < 1 || month > 12) {
    const now = new Date();
    return <Navigate to={`/dashboard/${now.getFullYear()}/${now.getMonth() + 1}`} replace />;
  }

  const isMobile  = useMediaQuery('(max-width: 639px)');
  const isTablet  = useMediaQuery('(max-width: 1023px)');
  const view: ViewMode = isMobile ? 'mobile' : isTablet ? 'tablet' : 'desktop';

  const [rows, setRows] = useState<GridBillRow[]>([]);
  const [budgetInput, setBudgetInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [savingIds, setSavingIds] = useState<Set<string>>(new Set());

  const monthLabel = `${MONTH_NAMES[month - 1]} ${year}`;

  /* ── Fetch ── */
  useEffect(() => {
    setLoading(true);
    api.get<Bill[]>('/bills', { params: { year, month } })
      .then(({ data }) => {
        setRows(data.map((b) => ({
          _id: b._id,
          title: b.title,
          amount: b.amount,
          category: b.category,
          createdAt: b.createdAt,
          updatedAt: b.updatedAt,
        })));
      })
      .finally(() => setLoading(false));
  }, [year, month]);

  /* ── Derived totals ── */
  const totalBudget = useMemo(
    () => rows.filter((r) => r.category === 'income').reduce((s, r) => s + (r.amount || 0), 0),
    [rows]
  );
  const totalSpent = useMemo(
    () => rows.filter((r) => r.category !== 'income').reduce((s, r) => s + (r.amount || 0), 0),
    [rows]
  );
  const remaining = totalBudget - totalSpent;

  /* ── Save row ── */
  const handleSave = useCallback(async (id: string, updates: { title: string; amount: number }) => {
    const row = rows.find((r) => r._id === id);
    if (!row) return;

    setSavingIds((prev) => new Set(prev).add(id));
    const dueDate = new Date(year, month - 1, 1).toISOString();

    try {
      if (id.startsWith('new_')) {
        const { data: saved } = await api.post<Bill>('/bills', {
          title: updates.title || '(untitled)',
          amount: updates.amount,
          dueDate,
          category: row.category || 'other',
        });
        setRows((prev) =>
          prev.map((r) =>
            r._id === id
              ? { _id: saved._id, title: saved.title, amount: saved.amount, category: saved.category, createdAt: saved.createdAt, updatedAt: saved.updatedAt }
              : r
          )
        );
      } else {
        await api.put(`/bills/${id}`, { title: updates.title || '(untitled)', amount: updates.amount });
        setRows((prev) =>
          prev.map((r) =>
            r._id === id ? { ...r, ...updates, updatedAt: new Date().toISOString() } : r
          )
        );
      }
    } catch {
      alert('Failed to save. Please try again.');
    } finally {
      setSavingIds((prev) => { const s = new Set(prev); s.delete(id); return s; });
    }
  }, [rows, year, month]);

  /* ── Delete row ── */
  const handleDelete = useCallback(async (id: string) => {
    if (!id.startsWith('new_') && !window.confirm('Delete this record?')) return;
    try {
      if (!id.startsWith('new_')) await api.delete(`/bills/${id}`);
      setRows((prev) => prev.filter((r) => r._id !== id));
    } catch {
      alert('Failed to delete. Please try again.');
    }
  }, []);

  /* ── Add expense row ── */
  const handleAddRow = () => {
    setRows((prev) => [...prev, { _id: `new_${Date.now()}`, title: '', amount: 0, category: 'other' }]);
  };

  /* ── Add budget (income) row ── */
  const handleAddBudget = () => {
    const amount = parseFloat(budgetInput);
    if (!amount || amount <= 0) return;
    const newId = `new_${Date.now()}`;
    setRows((prev) => [...prev, { _id: newId, title: 'Budget Addition', amount, category: 'income' }]);
    setBudgetInput('');
  };

  /* ── Export ── */
  const handleExport = () => {
    const data = rows.map((r, i) => ({
      '#': i + 1,
      Type: r.category === 'income' ? 'Budget (+)' : 'Expense (−)',
      Description: r.title,
      Amount: r.amount,
      'Created At': fmtDate(r.createdAt),
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    ws['!cols'] = [{ wch: 4 }, { wch: 12 }, { wch: 40 }, { wch: 14 }, { wch: 18 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, monthLabel);
    XLSX.writeFile(wb, `${monthLabel} - Household Record.xlsx`);
  };

  return (
    <div className="flex min-h-screen flex-col px-5 py-6 sm:px-8 sm:py-8">

      {/* ── Page header ── */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
            Household Bills
          </h1>
          <p className="mt-1 text-sm font-medium text-gray-400">{monthLabel}</p>
        </div>

        {/* Actions: budget input + export */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Budget add field */}
          <div className="flex items-center overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xs">
            <div className="flex items-center gap-1.5 border-r border-gray-200 px-3 py-2.5">
              <Wallet className="h-3.5 w-3.5 shrink-0 text-gray-400" />
              <span className="whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-gray-400">
                Budget
              </span>
            </div>
            <input
              type="number"
              min="0"
              value={budgetInput}
              onChange={(e) => setBudgetInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddBudget()}
              placeholder="0.00"
              className="w-24 bg-transparent px-3 py-2.5 text-sm font-bold text-gray-800 placeholder-gray-300 focus:outline-none"
            />
            <button
              onClick={handleAddBudget}
              disabled={!budgetInput || Number(budgetInput) <= 0}
              className="px-3 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap bg-emerald-500 text-white hover:bg-emerald-600 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-400"
            >
              + Add
            </button>
          </div>

          {/* Export */}
          <button
            onClick={handleExport}
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-200 transition-colors hover:bg-indigo-700"
          >
            <Download className="h-4 w-4" />
            <span>Export</span>
          </button>
        </div>
      </div>

      {/* ── Stats cards ── */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex items-center gap-4 rounded-2xl border border-emerald-100 bg-emerald-50/60 px-5 py-4 shadow-xs">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-100">
            <TrendingUp className="h-5 w-5 text-emerald-600" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">Total Budget</p>
            <p className="mt-0.5 text-xl font-bold text-emerald-700">
              ₹{totalBudget.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-2xl border border-red-100 bg-red-50/60 px-5 py-4 shadow-xs">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-100">
            <TrendingDown className="h-5 w-5 text-red-500" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-red-500">Total Spent</p>
            <p className="mt-0.5 text-xl font-bold text-red-600">
              ₹{totalSpent.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </p>
          </div>
        </div>

        <div className={`flex items-center gap-4 rounded-2xl border px-5 py-4 shadow-xs ${
          remaining >= 0 ? 'border-indigo-100 bg-indigo-50/60' : 'border-orange-100 bg-orange-50/60'
        }`}>
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
            remaining >= 0 ? 'bg-indigo-100' : 'bg-orange-100'
          }`}>
            <PieChart className={`h-5 w-5 ${remaining >= 0 ? 'text-indigo-500' : 'text-orange-500'}`} />
          </div>
          <div>
            <p className={`text-xs font-semibold uppercase tracking-wider ${
              remaining >= 0 ? 'text-indigo-500' : 'text-orange-500'
            }`}>
              {remaining >= 0 ? 'Remaining' : 'Over Budget'}
            </p>
            <p className={`mt-0.5 text-xl font-bold ${remaining >= 0 ? 'text-indigo-700' : 'text-orange-600'}`}>
              ₹{Math.abs(remaining).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </p>
          </div>
        </div>
      </div>

      {/* ── Table card ── */}
      <div className="flex-1 rounded-2xl border border-gray-100 bg-white shadow-xs">

        {/* Toolbar: Table tab + Add Record */}
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-3.5">
          <button className="rounded-lg bg-indigo-50 px-3.5 py-1.5 text-sm font-semibold text-indigo-600">
            Table
          </button>
          <button
            onClick={handleAddRow}
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm shadow-indigo-200 transition-colors hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            <span>Add Record</span>
          </button>
        </div>

        {loading ? (
          <div className="flex h-48 items-center justify-center">
            <div className="h-7 w-7 animate-spin rounded-full border-[3px] border-indigo-500 border-t-transparent" />
          </div>
        ) : (
          <>
              {/* ── Column header row ── */}
              <div
                className="grid gap-2 bg-gray-100 px-4 py-2.5 text-sm font-semibold uppercase tracking-wide text-gray-600 sm:gap-3"
                style={{ gridTemplateColumns: COL_TEMPLATES[view] }}
              >
                <div className="overflow-hidden">#</div>
                <div className="overflow-hidden">Description</div>
                <div className="overflow-hidden">Amount</div>
                {view !== 'mobile'  && <div className="overflow-hidden">Created</div>}
                {view === 'desktop' && <div className="overflow-hidden">Updated</div>}
                <div className="overflow-hidden">Action</div>
              </div>

              {/* ── Data rows ── */}
              <div className="max-h-105 overflow-y-auto">
                {rows.length === 0 ? (
                  <div className="py-14 text-center text-sm text-gray-400">
                    No records yet — click <span className="font-semibold text-indigo-600">Add Record</span> or add a budget above.
                  </div>
                ) : (
                  rows.map((row, index) => (
                    <BillRow
                      key={row._id}
                      row={row}
                      index={index}
                      saving={savingIds.has(row._id)}
                      view={view}
                      onSave={handleSave}
                      onDelete={handleDelete}
                    />
                  ))
                )}
              </div>
          </>
        )}
      </div>
    </div>
  );
}
