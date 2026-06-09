import { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ChevronDown, ChevronRight,
  Home, LogOut, Receipt, X, Plus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import type { MonthEntry } from '../types';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

interface YearGroup {
  year: number;
  months: number[];
}

function groupByYear(entries: MonthEntry[]): YearGroup[] {
  const map = new Map<number, number[]>();
  entries.forEach(({ year, month }) => {
    if (!map.has(year)) map.set(year, []);
    map.get(year)!.push(month);
  });
  return Array.from(map.entries())
    .sort(([a], [b]) => b - a)
    .map(([year, months]) => ({ year, months: months.sort((a, b) => b - a) }));
}

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function Sidebar({ isOpen, onClose }: SidebarProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { year: paramYear, month: paramMonth } = useParams<{ year: string; month: string }>();
  const activeYear = Number(paramYear);
  const activeMonth = Number(paramMonth);

  const [yearGroups, setYearGroups] = useState<YearGroup[]>([]);
  const [addingYear, setAddingYear] = useState<number | null>(null);
  const pickerContainerRef = useRef<HTMLDivElement>(null);

  /* Pre-compute current & next month so both are auto-seeded in the sidebar */
  const now = new Date();
  const curYear  = now.getFullYear();
  const curMonth = now.getMonth() + 1;
  const nextMonth = curMonth === 12 ? 1 : curMonth + 1;
  const nextYear  = curMonth === 12 ? curYear + 1 : curYear;

  const [expanded, setExpanded] = useState<Set<number>>(
    new Set([activeYear || curYear, nextYear])
  );

  useEffect(() => {
    api.get<MonthEntry[]>('/bills/months').then(({ data }) => {
      const all = [...data];

      /* Always show the current month */
      if (!all.some((e) => e.year === curYear && e.month === curMonth)) {
        all.push({ year: curYear, month: curMonth });
      }

      /* Always show the next month (handles December → January + new year) */
      if (!all.some((e) => e.year === nextYear && e.month === nextMonth)) {
        all.push({ year: nextYear, month: nextMonth });
      }

      setYearGroups(groupByYear(all));
    });
  }, []);

  useEffect(() => {
    if (addingYear === null) return;
    const handler = (e: MouseEvent) => {
      if (pickerContainerRef.current && !pickerContainerRef.current.contains(e.target as Node)) {
        setAddingYear(null);
      }
    };
    const timer = setTimeout(() => document.addEventListener('mousedown', handler), 0);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', handler);
    };
  }, [addingYear]);

  const toggleYear = (year: number) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(year) ? next.delete(year) : next.add(year);
      return next;
    });
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const goToMonth = (year: number, month: number) => {
    setYearGroups((prev) => {
      const group = prev.find((g) => g.year === year);
      if (group) {
        if (group.months.includes(month)) return prev;
        return prev.map((g) =>
          g.year === year
            ? { ...g, months: [...g.months, month].sort((a, b) => b - a) }
            : g
        );
      }
      return [...prev, { year, months: [month] }].sort((a, b) => b.year - a.year);
    });
    setExpanded((prev) => new Set([...prev, year]));
    navigate(`/dashboard/${year}/${month}`);
    onClose();
  };

  return (
    <aside
      className={[
        'fixed left-0 top-0 z-40 flex h-screen w-60 flex-col overflow-hidden',
        'bg-white border-r border-gray-100',
        'transition-transform duration-300 ease-in-out',
        isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
      ].join(' ')}
    >
      {/* ── Brand ── */}
      <div className="flex items-center gap-3 px-5 py-5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 shadow-sm shadow-indigo-200">
          <Home className="h-4.5 w-4.5 text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-gray-900 leading-tight">BillTracker</p>
          <p className="text-[11px] text-gray-400 leading-tight mt-0.5">Household Manager</p>
        </div>
        <button
          onClick={onClose}
          className="shrink-0 rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* ── Records section ── */}
      <div className="px-3 pt-3 pb-1">
        <p className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-widest text-gray-400">
          Records
        </p>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-4">
        {yearGroups.map(({ year, months }) => {
          const isExpanded = expanded.has(year);
          const availableMonths = Array.from({ length: 12 }, (_, i) => i + 1).filter(
            (m) => !months.includes(m)
          );

          return (
            <div key={year} className="mb-1">
              {/* Year row */}
              <div className="flex items-center gap-0.5">
                <button
                  onClick={() => toggleYear(year)}
                  className="flex flex-1 items-center justify-between rounded-lg px-3 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide transition-colors hover:bg-gray-50 hover:text-gray-700"
                >
                  <span>{year}</span>
                  {isExpanded
                    ? <ChevronDown className="h-3.5 w-3.5 text-gray-400" />
                    : <ChevronRight className="h-3.5 w-3.5 text-gray-400" />
                  }
                </button>

                {availableMonths.length > 0 && (
                  <div
                    ref={addingYear === year ? pickerContainerRef : undefined}
                    className="relative shrink-0"
                  >
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setAddingYear(addingYear === year ? null : year);
                      }}
                      title="Add month"
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>

                    {addingYear === year && (
                      <div className="absolute right-0 top-full z-50 mt-1 w-36 overflow-hidden rounded-xl border border-gray-100 bg-white py-1 shadow-lg shadow-gray-200/80">
                        <p className="px-3 pb-1 pt-2 text-[9px] font-bold uppercase tracking-widest text-gray-400">
                          Add Month
                        </p>
                        <div className="mx-3 mb-1 h-px bg-gray-100" />
                        {availableMonths.map((m) => (
                          <button
                            key={m}
                            onClick={() => { goToMonth(year, m); setAddingYear(null); }}
                            className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-gray-600 transition-colors hover:bg-gray-50 hover:text-gray-900"
                          >
                            <Plus className="h-3 w-3 shrink-0 text-gray-400" />
                            {MONTH_NAMES[m - 1]}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Month list */}
              {isExpanded && (
                <div className="ml-3 mt-0.5 border-l border-gray-100 pl-3">
                  {months.map((month) => {
                    const isActive = year === activeYear && month === activeMonth;
                    return (
                      <button
                        key={month}
                        onClick={() => goToMonth(year, month)}
                        className={[
                          'group mb-0.5 flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm transition-all',
                          isActive
                            ? 'bg-indigo-50 font-semibold text-indigo-600'
                            : 'text-gray-500 font-medium hover:bg-gray-50 hover:text-gray-800',
                        ].join(' ')}
                      >
                        <Receipt className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'text-indigo-400' : 'text-gray-300 group-hover:text-gray-400'}`} />
                        <span>{MONTH_NAMES[month - 1]}</span>
                        {isActive && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-indigo-500 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* ── User ── */}
      <div className="border-t border-gray-100 px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-600">
            {user?.name?.[0]?.toUpperCase() ?? 'U'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-gray-800">{user?.name}</p>
            <p className="truncate text-[11px] text-gray-400">{user?.email}</p>
          </div>
          <button
            onClick={handleLogout}
            title="Logout"
            className="shrink-0 rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-500"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
