import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useParams, Navigate } from 'react-router-dom';
import { AgGridReact } from 'ag-grid-react';
import type { ColDef, CellStyle, CellValueChangedEvent, ICellRendererParams, GridApi } from 'ag-grid-community';
import * as XLSX from 'xlsx';
import { Download, Wallet } from 'lucide-react';
import api from '../api/axios';
import type { Bill, GridBillRow } from '../types';
import { useMediaQuery } from '../hooks/useMediaQuery';

const MONTH_NAMES = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];

const fmtDate = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

/* ── Action cell renderer (module level — never recreated on re-render) ── */
interface ActionContext {
  isDirty: (id: string) => boolean;
  onSave: (data: GridBillRow, gridApi: GridApi) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  compact: boolean;
}

type ActionParams = ICellRendererParams<GridBillRow> & { context: ActionContext };

const ActionCellRenderer = (params: ActionParams) => {
  const { data, api: gridApi, context } = params;
  if (!data || !context) return null;

  const isNew = data._id.startsWith('new_');
  const canSave = isNew || context.isDirty(data._id);
  const { compact } = context;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: compact ? 4 : 8, height: '100%' }}>
      <button
        disabled={!canSave}
        onClick={() => context.onSave(data, gridApi)}
        style={{
          padding: compact ? '4px 8px' : '4px 12px',
          borderRadius: 6,
          fontSize: compact ? 11 : 12,
          fontWeight: 600,
          border: 'none',
          cursor: canSave ? 'pointer' : 'not-allowed',
          background: canSave ? '#10b981' : '#f1f5f9',
          color: canSave ? '#fff' : '#94a3b8',
          transition: 'all 0.15s',
          whiteSpace: 'nowrap',
        }}
      >
        {compact ? '✓' : 'Save'}
      </button>
      <button
        onClick={() => context.onDelete(data._id)}
        style={{
          padding: compact ? '4px 8px' : '4px 12px',
          borderRadius: 6,
          fontSize: compact ? 11 : 12,
          fontWeight: 600,
          border: '1px solid #fecaca',
          cursor: 'pointer',
          background: 'rgba(255,255,255,0.8)',
          color: '#f87171',
          transition: 'all 0.15s',
          whiteSpace: 'nowrap',
        }}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLButtonElement).style.background = '#ef4444';
          (e.currentTarget as HTMLButtonElement).style.color = '#fff';
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.8)';
          (e.currentTarget as HTMLButtonElement).style.color = '#f87171';
        }}
      >
        {compact ? '✗' : 'Del'}
      </button>
    </div>
  );
};

/* ── Dashboard ─────────────────────────────────────────────────────── */
export default function HouseholdDashboard() {
  const { year: yParam, month: mParam } = useParams<{ year: string; month: string }>();
  const year = Number(yParam);
  const month = Number(mParam);

  if (!year || !month || month < 1 || month > 12) {
    const now = new Date();
    return <Navigate to={`/dashboard/${now.getFullYear()}/${now.getMonth() + 1}`} replace />;
  }

  const isMobile = useMediaQuery('(max-width: 639px)');

  const gridRef = useRef<AgGridReact<GridBillRow>>(null);
  const dirtyRef = useRef<Set<string>>(new Set());

  const [rows, setRows] = useState<GridBillRow[]>([]);
  const [budget, setBudget] = useState(0);
  const [budgetInput, setBudgetInput] = useState('');
  const [loading, setLoading] = useState(true);

  const monthLabel = `${MONTH_NAMES[month - 1]} ${year}`;

  /* fetch */
  useEffect(() => {
    dirtyRef.current.clear();
    setLoading(true);
    Promise.all([
      api.get<Bill[]>('/bills', { params: { year, month } }),
      api.get<{ budget: number }>(`/budget/${year}/${month}`),
    ]).then(([billsRes, budgetRes]) => {
      setRows(
        billsRes.data.map((b) => ({
          _id: b._id,
          title: b.title,
          amount: b.amount,
          createdAt: b.createdAt,
          updatedAt: b.updatedAt,
        }))
      );
      const bv = budgetRes.data.budget ?? 0;
      setBudget(bv);
      setBudgetInput(bv ? String(bv) : '');
    }).finally(() => setLoading(false));
  }, [year, month]);

  const totalUsed = useMemo(() => rows.reduce((s, r) => s + (Number(r.amount) || 0), 0), [rows]);
  const remaining = budget - totalUsed;

  /* budget */
  const saveBudget = async () => {
    const val = parseFloat(budgetInput) || 0;
    setBudget(val);
    await api.put(`/budget/${year}/${month}`, { budget: val });
  };

  /* dirty tracking */
  const isDirty = useCallback((id: string) => dirtyRef.current.has(id), []);

  const handleCellValueChanged = useCallback((e: CellValueChangedEvent<GridBillRow>) => {
    dirtyRef.current.add(e.data._id);
    e.api.refreshCells({ rowNodes: [e.node], columns: ['actions'], force: true });
  }, []);

  /* save */
  const handleSave = useCallback(
    async (data: GridBillRow, gridApi: GridApi) => {
      gridApi.stopEditing();
      const dueDate = new Date(year, month - 1, 1).toISOString();
      try {
        if (data._id.startsWith('new_')) {
          const { data: saved } = await api.post<Bill>('/bills', {
            title: data.title || '(untitled)',
            amount: Number(data.amount) || 0,
            dueDate,
            category: 'other',
          });
          dirtyRef.current.delete(data._id);
          setRows((prev) =>
            prev.map((r) =>
              r._id === data._id
                ? { _id: saved._id, title: saved.title, amount: saved.amount, createdAt: saved.createdAt, updatedAt: saved.updatedAt }
                : r
            )
          );
        } else {
          await api.put(`/bills/${data._id}`, {
            title: data.title || '(untitled)',
            amount: Number(data.amount) || 0,
          });
          dirtyRef.current.delete(data._id);
          const now = new Date().toISOString();
          setRows((prev) =>
            prev.map((r) =>
              r._id === data._id ? { ...r, title: data.title, amount: data.amount, updatedAt: now } : r
            )
          );
        }
      } catch {
        alert('Failed to save. Please try again.');
      }
    },
    [year, month]
  );

  /* delete */
  const handleDelete = useCallback(async (id: string) => {
    if (!id.startsWith('new_') && !window.confirm('Delete this record?')) return;
    try {
      if (!id.startsWith('new_')) await api.delete(`/bills/${id}`);
      dirtyRef.current.delete(id);
      setRows((prev) => prev.filter((r) => r._id !== id));
    } catch {
      alert('Failed to delete. Please try again.');
    }
  }, []);

  /* add row — capture index BEFORE state update */
  const handleAddRow = () => {
    const newId = `new_${Date.now()}`;
    const newIndex = rows.length;
    setRows((prev) => [...prev, { _id: newId, title: '', amount: 0 }]);
    setTimeout(() => {
      const gApi = gridRef.current?.api;
      if (!gApi) return;
      gApi.startEditingCell({ rowIndex: newIndex, colKey: 'title' });
    }, 150);
  };

  /* export */
  const handleExport = () => {
    const data = rows.map((r, i) => ({
      '#': i + 1,
      Description: r.title,
      Amount: Number(r.amount) || 0,
      'Created At': fmtDate(r.createdAt),
      'Updated At': fmtDate(r.updatedAt),
    }));
    data.push({ '#': '' as unknown as number, Description: 'TOTAL', Amount: totalUsed, 'Created At': '', 'Updated At': '' });
    const ws = XLSX.utils.json_to_sheet(data);
    ws['!cols'] = [{ wch: 5 }, { wch: 40 }, { wch: 14 }, { wch: 18 }, { wch: 18 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, monthLabel);
    XLSX.writeFile(wb, `${monthLabel} - Household Record.xlsx`);
  };

  /* column defs — hide date columns on mobile */
  const colDefs = useMemo<ColDef<GridBillRow>[]>(() => {
    const cols: ColDef<GridBillRow>[] = [
      {
        headerName: '#',
        valueGetter: (p) => (p.node?.rowIndex ?? 0) + 1,
        width: isMobile ? 42 : 54,
        editable: false,
        sortable: false,
        suppressMovable: true,
        cellStyle: { color: '#a78bfa', fontWeight: '500', fontSize: '13px' } as CellStyle,
      },
      {
        field: 'title',
        headerName: 'Description',
        editable: true,
        flex: isMobile ? 2 : 3,
        cellStyle: { color: '#3b0764' } as CellStyle,
      },
      {
        field: 'amount',
        headerName: 'Amount',
        editable: true,
        flex: 1,
        type: 'numericColumn',
        cellEditor: 'agNumberCellEditor',
        valueFormatter: (p) =>
          p.value != null && p.value !== '' ? `₹ ${Number(p.value).toFixed(2)}` : '',
        cellStyle: { color: '#4c1d95', fontWeight: '600', textAlign: 'right' } as CellStyle,
      },
    ];

    if (!isMobile) {
      cols.push(
        {
          field: 'createdAt',
          headerName: 'Created At',
          editable: false,
          flex: 1,
          valueFormatter: (p) => fmtDate(p.value as string),
          cellStyle: { color: '#a78bfa', fontSize: '12px' } as CellStyle,
        },
        {
          field: 'updatedAt',
          headerName: 'Updated At',
          editable: false,
          flex: 1,
          valueFormatter: (p) => fmtDate(p.value as string),
          cellStyle: { color: '#a78bfa', fontSize: '12px' } as CellStyle,
        }
      );
    }

    cols.push({
      colId: 'actions',
      headerName: 'Actions',
      flex: 1.2,
      editable: false,
      sortable: false,
      cellRenderer: ActionCellRenderer,
    });

    return cols;
  }, [isMobile]);

  const gridContext = useMemo<ActionContext>(
    () => ({ isDirty, onSave: handleSave, onDelete: handleDelete, compact: isMobile }),
    [isDirty, handleSave, handleDelete, isMobile]
  );

  return (
    <div className="flex min-h-screen flex-col px-4 py-4 sm:px-8 sm:py-7">

      {/* ── Header ── */}
      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-start">
        {/* Desktop balance spacer */}
        <div className="hidden lg:block lg:w-72 lg:shrink-0" />

        {/* Title */}
        <div className="text-center lg:flex-1">
          <h1 className="bg-linear-to-r from-violet-700 via-purple-600 to-fuchsia-600 bg-clip-text text-xl font-bold tracking-tight text-transparent sm:text-2xl">
            Household Billing Record
          </h1>
          <p className="mt-0.5 text-sm font-medium text-violet-400/80">{monthLabel}</p>
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-3 lg:w-72 lg:shrink-0 lg:justify-end">
          {/* Budget input — glass */}
          <div className="flex items-center gap-1.5 rounded-xl border border-violet-300/40 bg-white/60 px-3 py-2 shadow-sm backdrop-blur-md">
            <Wallet className="h-4 w-4 shrink-0 text-violet-400" />
            <span className="text-xs font-medium text-violet-500">Budget</span>
            <input
              type="number"
              min="0"
              value={budgetInput}
              onChange={(e) => setBudgetInput(e.target.value)}
              onBlur={saveBudget}
              placeholder="0.00"
              className="w-20 bg-transparent text-right text-sm font-semibold text-violet-700 placeholder-violet-300 focus:outline-none sm:w-24"
            />
          </div>

          {/* Export button */}
          <button
            onClick={handleExport}
            className="flex items-center gap-1.5 rounded-xl bg-violet-600 px-3 py-2 text-sm font-semibold text-white shadow-sm shadow-violet-900/25 transition-colors hover:bg-violet-700 sm:gap-2 sm:px-4"
          >
            <Download className="h-4 w-4" />
            <span>Export</span>
          </button>
        </div>
      </div>

      {/* ── Grid ── */}
      <div className="flex-1">
        {loading ? (
          <div className="flex h-48 items-center justify-center">
            <div className="h-7 w-7 animate-spin rounded-full border-4 border-violet-600 border-t-transparent" />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto rounded-t-xl">
              <div className="ag-theme-quartz min-w-80 w-full">
                <AgGridReact<GridBillRow>
                  ref={gridRef}
                  rowData={rows}
                  columnDefs={colDefs}
                  context={gridContext}
                  domLayout="autoHeight"
                  animateRows
                  stopEditingWhenCellsLoseFocus
                  singleClickEdit
                  onCellValueChanged={handleCellValueChanged}
                  getRowId={(p) => p.data._id}
                  defaultColDef={{ resizable: false, sortable: false }}
                  noRowsOverlayComponent={() => (
                    <div className="py-12 text-sm text-violet-400">
                      No records yet — click <strong className="text-violet-600">+ Add record</strong> below to start.
                    </div>
                  )}
                />
              </div>
            </div>

            {/* Add row button — glass */}
            <button
              onClick={handleAddRow}
              className="group flex w-full items-center gap-3 rounded-b-xl border border-t-0 border-violet-200/40 bg-white/50 px-5 py-3.5 backdrop-blur-sm transition-colors hover:bg-violet-50/70"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-violet-100 text-sm font-bold text-violet-600 transition-colors group-hover:bg-violet-600 group-hover:text-white">
                +
              </span>
              <span className="text-sm text-violet-400 group-hover:text-violet-600">
                Add new record
              </span>
            </button>
          </>
        )}
      </div>

      {/* ── Footer totals — glass cards, wrap on mobile ── */}
      <div className="mt-5 flex flex-wrap gap-4">
        {/* Total Used */}
        <div className="flex min-w-50 flex-1 items-center gap-4 rounded-2xl border border-violet-200/50 bg-white/60 px-5 py-4 shadow-sm backdrop-blur-md">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-100">
            <span className="text-lg font-bold text-violet-500">Σ</span>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-violet-400">Total Used</p>
            <p className="text-xl font-bold text-violet-800 sm:text-2xl">₹ {totalUsed.toFixed(2)}</p>
          </div>
        </div>

        {/* Remaining / Over budget */}
        <div className={`flex min-w-50 flex-1 items-center gap-4 rounded-2xl border px-5 py-4 shadow-sm backdrop-blur-md ${remaining >= 0 ? 'border-emerald-200/60 bg-emerald-50/70' : 'border-rose-200/60 bg-rose-50/70'}`}>
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${remaining >= 0 ? 'bg-emerald-100' : 'bg-rose-100'}`}>
            <span className={`text-lg font-bold ${remaining >= 0 ? 'text-emerald-600' : 'text-rose-500'}`}>
              {remaining >= 0 ? '↓' : '↑'}
            </span>
          </div>
          <div>
            <p className={`text-xs font-semibold uppercase tracking-wider ${remaining >= 0 ? 'text-emerald-600' : 'text-rose-500'}`}>
              {remaining >= 0 ? 'Remaining' : 'Over Budget'}
            </p>
            <p className={`text-xl font-bold sm:text-2xl ${remaining >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
              ₹ {Math.abs(remaining).toFixed(2)}
            </p>
          </div>
        </div>

        {/* % Used */}
        {budget > 0 && (
          <div className="flex min-w-50 flex-1 items-center gap-4 rounded-2xl border border-fuchsia-200/50 bg-fuchsia-50/60 px-5 py-4 shadow-sm backdrop-blur-md">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-fuchsia-100">
              <span className="text-lg font-bold text-fuchsia-600">%</span>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-fuchsia-500">Used</p>
              <p className="text-xl font-bold text-fuchsia-700 sm:text-2xl">
                {Math.min(100, Math.round((totalUsed / budget) * 100))}%
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
