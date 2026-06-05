import { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronDown, ChevronRight, Home, LogOut, Receipt, X, Plus } from 'lucide-react';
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
  const [expanded, setExpanded] = useState<Set<number>>(new Set([activeYear || new Date().getFullYear()]));
  const [addingYear, setAddingYear] = useState<number | null>(null);
  const pickerContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const now = new Date();
    const currentEntry: MonthEntry = { year: now.getFullYear(), month: now.getMonth() + 1 };

    api.get<MonthEntry[]>('/bills/months').then(({ data }) => {
      const all = [...data];
      const hasCurrentMonth = all.some(
        (e) => e.year === currentEntry.year && e.month === currentEntry.month
      );
      if (!hasCurrentMonth) all.unshift(currentEntry);
      setYearGroups(groupByYear(all));
    });
  }, []);

  /* Close month picker when clicking outside */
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
    /* Add to local tree immediately so it shows up without a refetch */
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
    /* Ensure the year is expanded */
    setExpanded((prev) => new Set([...prev, year]));
    navigate(`/dashboard/${year}/${month}`);
    onClose();
  };

  return (
    <aside
      className={[
        'fixed left-0 top-0 z-40 flex h-screen w-60 flex-col overflow-hidden',
        'transition-transform duration-300 ease-in-out',
        isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
      ].join(' ')}
      style={{ background: 'linear-gradient(to bottom, #1a0533, #130f2a, #0d0a1a)' }}
    >
      {/* Brand + mobile close */}
      <div className="flex items-center gap-3 border-b border-violet-800/30 px-5 py-4">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-600 shadow-md shadow-violet-900/60">
          <Home className="h-4 w-4 text-white" />
        </div>
        <div className="flex-1">
          <p className="text-sm font-bold text-violet-100">BillTracker</p>
          <p className="text-[10px] text-violet-500/80">Household Manager</p>
        </div>
        <button
          onClick={onClose}
          className="shrink-0 rounded-md p-1 text-violet-500 hover:bg-violet-500/15 hover:text-violet-300 lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Nav label */}
      <div className="px-5 pb-1 pt-4">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-violet-500/60">
          Records
        </p>
      </div>

      {/* Year / Month tree */}
      <nav className="flex-1 overflow-y-auto px-3 pb-4">
        {yearGroups.map(({ year, months }) => {
          const isExpanded = expanded.has(year);
          const availableMonths = Array.from({ length: 12 }, (_, i) => i + 1).filter(
            (m) => !months.includes(m)
          );

          return (
            <div key={year} className="mb-1">
              {/* Year header row */}
              <div className="flex items-center gap-0.5">
                <button
                  onClick={() => toggleYear(year)}
                  className="flex flex-1 items-center justify-between rounded-lg px-3 py-2 text-sm font-semibold text-violet-300/70 transition-colors hover:bg-violet-500/10 hover:text-violet-200"
                >
                  <span>{year}</span>
                  {isExpanded ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                  )}
                </button>

                {/* Add month button */}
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
                      className="flex h-7 w-7 items-center justify-center rounded-md text-violet-500 transition-colors hover:bg-violet-500/15 hover:text-violet-300"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>

                    {addingYear === year && (
                      <div className="absolute right-0 top-full z-50 mt-1 w-36 overflow-hidden rounded-xl border border-violet-700/40 py-1 shadow-2xl"
                        style={{ background: 'rgba(22,8,50,0.96)', backdropFilter: 'blur(12px)' }}
                      >
                        <p className="px-3 pb-1 pt-2 text-[9px] font-bold uppercase tracking-widest text-violet-500">
                          Add Month
                        </p>
                        <div className="mx-2 mb-1 h-px bg-violet-700/30" />
                        {availableMonths.map((m) => (
                          <button
                            key={m}
                            onClick={() => { goToMonth(year, m); setAddingYear(null); }}
                            className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-violet-200 transition-colors hover:bg-violet-500/20"
                          >
                            <Plus className="h-3 w-3 shrink-0 text-violet-500" />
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
                <div className="ml-3 mt-0.5 border-l border-violet-800/30 pl-3">
                  {months.map((month) => {
                    const isActive = year === activeYear && month === activeMonth;
                    return (
                      <button
                        key={month}
                        onClick={() => goToMonth(year, month)}
                        className={`group mb-0.5 flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-sm transition-all ${
                          isActive
                            ? 'bg-violet-600 font-medium text-white shadow-sm shadow-violet-900/50'
                            : 'text-violet-300/60 hover:bg-violet-500/10 hover:text-violet-100'
                        }`}
                      >
                        <Receipt
                          className={`h-3.5 w-3.5 shrink-0 ${
                            isActive
                              ? 'text-violet-200'
                              : 'text-violet-700 group-hover:text-violet-400'
                          }`}
                        />
                        <span>{MONTH_NAMES[month - 1]}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* User + Logout */}
      <div className="border-t border-violet-800/30 px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-violet-700 text-sm font-bold text-white shadow-sm">
            {user?.name?.[0]?.toUpperCase() ?? 'U'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-violet-100">{user?.name}</p>
            <p className="truncate text-xs text-violet-500/70">{user?.email}</p>
          </div>
          <button
            onClick={handleLogout}
            title="Logout"
            className="shrink-0 text-violet-600/60 transition-colors hover:text-rose-400"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
