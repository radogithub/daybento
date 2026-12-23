import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Bell,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  GripVertical,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  Repeat,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  BLOCK_SIZE_META,
  BlockFlavor,
  BlockSize,
  FLAVOR_META,
  RoutineItem,
  RoutineRecurrence,
} from '../types/bento';
import { formatFriendlyDate, formatMinutes, getTodayKey } from '../utils/time';
import {
  MONTH_SHORT,
  WEEKDAY_SHORT,
  doesRoutineMatchDate,
  formatRecurrenceLabel,
  getMonthGrid,
} from '../utils/schedule';

interface RoutinesViewProps {
  routines: RoutineItem[];
  todayRoutineIds: Set<string>;
  onAddRoutine: (
    title: string,
    minutes: BlockSize,
    flavor: BlockFlavor,
    schedule?: Pick<
      RoutineItem,
      'recurrence' | 'weekdays' | 'dayOfMonth' | 'targetDate' | 'reminderTime'
    >
  ) => { ok: boolean; packedToday: boolean; scheduledForLater: boolean };
  onToggleRoutine: (id: string) => void;
  onUpdateRoutine: (
    id: string,
    patch: Partial<
      Pick<
        RoutineItem,
        | 'title'
        | 'minutes'
        | 'flavor'
        | 'recurrence'
        | 'weekdays'
        | 'dayOfMonth'
        | 'targetDate'
        | 'reminderTime'
      >
    >
  ) => void;
  onDeleteRoutine: (id: string) => void;
  onPackToToday: (id: string) => { ok: boolean; reason?: 'full' };
  onMoveRoutineStep: (id: string, delta: -1 | 1) => void;
  onReorderRoutines: (fromId: string, toId: string) => void;
  onNotify: (msg: string) => void;
}

const SIZES: BlockSize[] = [15, 30, 60, 90];
const FLAVORS: BlockFlavor[] = ['deep', 'admin', 'creative', 'recharge'];

const RECURRENCE_OPTIONS: Array<{ id: RoutineRecurrence; label: string }> = [
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'yearly', label: 'Yearly' },
  { id: 'once', label: 'One-Time' },
];

const STARTER_ROUTINES: Array<{
  title: string;
  minutes: BlockSize;
  flavor: BlockFlavor;
  recurrence: RoutineRecurrence;
  dayOfMonth?: number;
}> = [
  { title: 'Check emails & messages', minutes: 15, flavor: 'admin', recurrence: 'daily' },
  { title: 'Gym / Workout', minutes: 60, flavor: 'recharge', recurrence: 'daily' },
  { title: 'Meditation & breathwork', minutes: 15, flavor: 'recharge', recurrence: 'daily' },
  { title: 'Monthly bills & budget review', minutes: 30, flavor: 'admin', recurrence: 'monthly', dayOfMonth: 1 },
];

export const RoutinesView: React.FC<RoutinesViewProps> = ({
  routines,
  todayRoutineIds,
  onAddRoutine,
  onToggleRoutine,
  onUpdateRoutine,
  onDeleteRoutine,
  onPackToToday,
  onMoveRoutineStep,
  onReorderRoutines,
  onNotify,
}) => {
  const todayKey = getTodayKey();
  const [ty, tm, td] = todayKey.split('-').map(Number);

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editMinutes, setEditMinutes] = useState<BlockSize>(30);
  const [editFlavor, setEditFlavor] = useState<BlockFlavor>('deep');
  const [editRecurrence, setEditRecurrence] = useState<RoutineRecurrence>('daily');
  const [editWeekdays, setEditWeekdays] = useState<number[]>([0]);
  const [editDayOfMonth, setEditDayOfMonth] = useState<number>(1);
  const [editTargetDate, setEditTargetDate] = useState<string>(todayKey);
  const [editReminderTime, setEditReminderTime] = useState<string>('');
  const [viewYear, setViewYear] = useState(ty);
  const [viewMonth, setViewMonth] = useState(tm - 1);
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [showCalendar, setShowCalendar] = useState(true);

  const [title, setTitle] = useState('');
  const [minutes, setMinutes] = useState<BlockSize>(30);
  const [flavor, setFlavor] = useState<BlockFlavor>('deep');
  const [recurrence, setRecurrence] = useState<RoutineRecurrence>('daily');
  const [weekdays, setWeekdays] = useState<number[]>([new Date().getDay()]);
  const [dayOfMonth, setDayOfMonth] = useState<number>(td || 1);
  const [targetDate, setTargetDate] = useState<string>(todayKey);
  const [reminderTime, setReminderTime] = useState<string>('');
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission
  );

  const activeRoutines = routines.filter((r) => r.enabled);
  const dailyMinutes = activeRoutines
    .filter((r) => (r.recurrence ?? 'daily') === 'daily')
    .reduce((sum, r) => sum + r.minutes, 0);

  const monthCells = useMemo(() => getMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);

  const selectedDateRoutines = useMemo(
    () => routines.filter((r) => doesRoutineMatchDate(r, selectedDate)),
    [routines, selectedDate]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const res = onAddRoutine(title, minutes, flavor, {
      recurrence,
      weekdays: recurrence === 'weekly' ? weekdays : undefined,
      dayOfMonth: recurrence === 'monthly' ? dayOfMonth : undefined,
      targetDate: recurrence === 'once' || recurrence === 'yearly' ? targetDate : undefined,
      reminderTime: reminderTime || undefined,
    });
    if (res.ok) {
      setTitle('');
      if (res.scheduledForLater) {
        onNotify('Scheduled! It will auto-pack into Today’s Bento on that date.');
      } else if (res.packedToday) {
        onNotify('Added & packed into Today’s Bento!');
      } else {
        onNotify('Saved! Today’s Bento is full — it will auto-pack when space opens.');
      }
    }
  };

  const handleQuickStarter = (item: (typeof STARTER_ROUTINES)[number]) => {
    const res = onAddRoutine(item.title, item.minutes, item.flavor, {
      recurrence: item.recurrence,
      dayOfMonth: item.dayOfMonth,
    });
    if (res.ok) {
      onNotify(
        res.packedToday
          ? `"${item.title}" added & packed into Today!`
          : `"${item.title}" added to Schedule!`
      );
    }
  };

  const handlePack = (id: string) => {
    const res = onPackToToday(id);
    if (res.ok) {
      onNotify('Packed into Today’s Bento!');
    } else if (res.reason === 'full') {
      onNotify('Today’s Bento is full — expand your box capacity to pack it.');
    }
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const toggleWeekday = (dow: number) => {
    setWeekdays((prev) =>
      prev.includes(dow) ? (prev.length > 1 ? prev.filter((d) => d !== dow) : prev) : [...prev, dow]
    );
  };

  const startEditing = (item: RoutineItem) => {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditMinutes(item.minutes);
    setEditFlavor(item.flavor);
    setEditRecurrence(item.recurrence ?? 'daily');
    setEditWeekdays(item.weekdays && item.weekdays.length > 0 ? item.weekdays : [new Date().getDay()]);
    setEditDayOfMonth(item.dayOfMonth ?? (td || 1));
    setEditTargetDate(item.targetDate ?? todayKey);
    setEditReminderTime(item.reminderTime ?? '');
  };

  const saveEditing = (id: string) => {
    if (!editTitle.trim()) return;
    onUpdateRoutine(id, {
      title: editTitle.trim(),
      minutes: editMinutes,
      flavor: editFlavor,
      recurrence: editRecurrence,
      weekdays: editRecurrence === 'weekly' ? editWeekdays : undefined,
      dayOfMonth: editRecurrence === 'monthly' ? editDayOfMonth : undefined,
      targetDate:
        editRecurrence === 'once' || editRecurrence === 'yearly' ? editTargetDate : undefined,
      reminderTime: editReminderTime || undefined,
    });
    setEditingId(null);
    onNotify('Routine updated!');
  };

  const requestNotifications = async () => {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    setNotifPerm(perm);
    if (perm === 'granted') {
      onNotify('Reminder alerts enabled!');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-1.5 text-base font-bold">
            <Repeat className="h-4 w-4" />
            Routines & Calendar
          </h2>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Schedule one-time dates or daily, weekly, monthly & yearly tasks — they auto-pack on
            their due day.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {notifPerm === 'default' && routines.some((r) => r.reminderTime) && (
            <button
              type="button"
              onClick={() => void requestNotifications()}
              className="inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-bold"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              <Bell className="h-3 w-3 text-amber-500" />
              Enable Alerts
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowCalendar((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-bold transition"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <CalendarIcon className="h-3.5 w-3.5" />
            {showCalendar ? 'Hide Calendar' : 'Show Calendar'}
          </button>
          {dailyMinutes > 0 && (
            <span
              className="rounded-full px-2.5 py-0.5 text-xs font-bold"
              style={{ backgroundColor: 'var(--surface-2)' }}
            >
              {formatMinutes(dailyMinutes)}/day
            </span>
          )}
        </div>
      </div>

      {/* Interactive Monthly Calendar */}
      {showCalendar && (
        <section
          className="rounded-3xl border p-4 shadow-sm space-y-3"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold">
              {MONTH_SHORT[viewMonth]} {viewYear}
            </h3>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setViewYear(ty);
                  setViewMonth(tm - 1);
                  setSelectedDate(todayKey);
                }}
                className="rounded-lg border px-2 py-1 text-[11px] font-bold"
                style={{ borderColor: 'var(--border)' }}
              >
                Today
              </button>
              <button
                type="button"
                onClick={handlePrevMonth}
                className="flex h-7 w-7 items-center justify-center rounded-lg border"
                style={{ borderColor: 'var(--border)' }}
                aria-label="Previous month"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                className="flex h-7 w-7 items-center justify-center rounded-lg border"
                style={{ borderColor: 'var(--border)' }}
                aria-label="Next month"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase opacity-60">
            {WEEKDAY_SHORT.map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {monthCells.map((cell) => {
              const isSelected = cell.dateKey === selectedDate;
              const isToday = cell.dateKey === todayKey;
              const hasScheduled = routines.some(
                (r) =>
                  r.enabled &&
                  (r.recurrence ?? 'daily') !== 'daily' &&
                  doesRoutineMatchDate(r, cell.dateKey)
              );
              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => {
                    setSelectedDate(cell.dateKey);
                    setTargetDate(cell.dateKey);
                  }}
                  className={`relative flex h-9 flex-col items-center justify-center rounded-xl text-xs font-bold transition ${
                    cell.inMonth ? '' : 'opacity-35'
                  }`}
                  style={{
                    backgroundColor: isSelected ? 'var(--accent)' : 'transparent',
                    color: isSelected ? 'var(--accent-text)' : 'var(--text)',
                    outline: isToday && !isSelected ? '1.5px solid var(--accent)' : 'none',
                  }}
                >
                  <span>{cell.day}</span>
                  {hasScheduled && (
                    <span
                      className="mt-0.5 h-1 w-1 rounded-full"
                      style={{
                        backgroundColor: isSelected ? 'var(--accent-text)' : 'var(--accent)',
                      }}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Selected Date Agenda */}
          <div
            className="rounded-2xl border p-3 space-y-2"
            style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold">
                {selectedDate === todayKey ? 'Today' : formatFriendlyDate(selectedDate)} (
                {selectedDateRoutines.length} scheduled)
              </span>
              <button
                type="button"
                onClick={() => {
                  setRecurrence('once');
                  setTargetDate(selectedDate);
                }}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
              >
                <Plus className="h-3 w-3" />
                Schedule for this date
              </button>
            </div>
            {selectedDateRoutines.length === 0 ? (
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                No routines or reminders scheduled for this date.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {selectedDateRoutines.map((r) => (
                  <span
                    key={r.id}
                    className="inline-flex max-w-full items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold"
                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                  >
                    <span className="shrink-0">{FLAVOR_META[r.flavor].emoji}</span>
                    <span className="truncate">{r.title}</span>
                    <span className="shrink-0" style={{ color: 'var(--text-muted)' }}>
                      {r.minutes}m{r.reminderTime ? ` • ${r.reminderTime}` : ''}
                    </span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Add Routine / Reminder Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl border p-4 shadow-sm space-y-3"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Add a routine or reminder…"
            maxLength={120}
            className="flex-1 rounded-2xl border px-3.5 py-2.5 text-sm outline-none transition focus:ring-2"
            style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
          />
          <button
            type="submit"
            disabled={!title.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs font-bold transition active:scale-95 disabled:opacity-40"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            <Plus className="h-4 w-4" />
            Save Schedule
          </button>
        </div>

        {/* Recurrence Selector */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold mr-1" style={{ color: 'var(--text-muted)' }}>
            Repeat:
          </span>
          {RECURRENCE_OPTIONS.map((opt) => {
            const active = recurrence === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRecurrence(opt.id)}
                className="rounded-xl border px-2.5 py-1 text-xs font-bold transition"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'var(--surface-2)',
                  color: active ? 'var(--accent-text)' : 'var(--text-muted)',
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Conditional Schedule Details */}
        <div className="flex flex-wrap items-center gap-3">
          {recurrence === 'weekly' && (
            <div className="flex flex-wrap items-center gap-1">
              {WEEKDAY_SHORT.map((lbl, idx) => {
                const active = weekdays.includes(idx);
                return (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => toggleWeekday(idx)}
                    className="rounded-lg border px-2 py-1 text-[11px] font-bold"
                    style={{
                      backgroundColor: active ? 'var(--accent)' : 'var(--surface-2)',
                      color: active ? 'var(--accent-text)' : 'var(--text-muted)',
                      borderColor: active ? 'var(--accent)' : 'var(--border)',
                    }}
                  >
                    {lbl}
                  </button>
                );
              })}
            </div>
          )}

          {recurrence === 'monthly' && (
            <label className="flex items-center gap-2 text-xs font-semibold">
              <span style={{ color: 'var(--text-muted)' }}>Day of month:</span>
              <input
                type="number"
                min={1}
                max={31}
                value={dayOfMonth}
                onChange={(e) =>
                  setDayOfMonth(Math.min(31, Math.max(1, Number(e.target.value) || 1)))
                }
                className="w-16 rounded-xl border px-2.5 py-1 text-xs font-bold"
                style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
              />
            </label>
          )}

          {(recurrence === 'once' || recurrence === 'yearly') && (
            <label className="flex items-center gap-2 text-xs font-semibold">
              <span style={{ color: 'var(--text-muted)' }}>
                {recurrence === 'yearly' ? 'Annual date:' : 'Date:'}
              </span>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="min-w-0 max-w-full rounded-xl border px-2.5 py-1 text-xs font-bold"
                style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
              />
            </label>
          )}

          <label className="flex items-center gap-1.5 text-xs font-semibold">
            <Clock className="h-3.5 w-3.5 shrink-0 opacity-60" />
            <span style={{ color: 'var(--text-muted)' }}>Reminder:</span>
            <input
              type="time"
              value={reminderTime}
              onChange={(e) => setReminderTime(e.target.value)}
              className="min-w-0 max-w-full rounded-xl border px-2 py-1 text-xs font-bold"
              style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
            />
          </label>
        </div>

        {/* Duration & Flavor */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {SIZES.map((sz) => {
              const active = minutes === sz;
              return (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setMinutes(sz)}
                  className="rounded-xl border px-2.5 py-1 text-xs font-bold transition"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'var(--surface-2)',
                    color: active ? 'var(--accent-text)' : 'var(--text-muted)',
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                  }}
                >
                  {BLOCK_SIZE_META[sz].label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {FLAVORS.map((fl) => {
              const meta = FLAVOR_META[fl];
              const active = flavor === fl;
              return (
                <button
                  key={fl}
                  type="button"
                  onClick={() => setFlavor(fl)}
                  className="inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-semibold transition"
                  style={{
                    backgroundColor: active ? meta.softBg : 'var(--surface-2)',
                    borderColor: active ? meta.color : 'var(--border)',
                    color: active ? meta.color : 'var(--text-muted)',
                  }}
                >
                  <span>{meta.emoji}</span>
                  <span>{meta.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </form>

      {/* Starter Suggestions when empty */}
      {routines.length === 0 && (
        <div
          className="rounded-2xl border border-dashed p-4 space-y-3"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
        >
          <p className="inline-flex items-center gap-1.5 text-xs font-bold">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            Quick-add starter routines & reminders:
          </p>
          <div className="flex flex-wrap gap-2">
            {STARTER_ROUTINES.map((item) => {
              const meta = FLAVOR_META[item.flavor];
              return (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => handleQuickStarter(item)}
                  className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition hover:opacity-85 active:scale-95"
                  style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
                >
                  <span>{meta.emoji}</span>
                  <span>{item.title}</span>
                  <span style={{ color: 'var(--text-muted)' }}>
                    ({item.minutes}m • {item.recurrence})
                  </span>
                  <Plus className="h-3 w-3 opacity-70" />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Routines & Scheduled Items List */}
      {routines.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Sequence order: routines auto-pack into Today’s Bento from top to bottom (#1 → #{routines.length}).
          </p>
          {routines.map((item, idx) => {
            const meta = FLAVOR_META[item.flavor];
            const inToday = todayRoutineIds.has(item.id);
            const scheduleLabel = formatRecurrenceLabel(item);
            const isEditing = editingId === item.id;

            if (isEditing) {
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border p-3.5 shadow-sm space-y-3"
                  style={{ backgroundColor: 'var(--surface)', borderColor: meta.color }}
                >
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    maxLength={120}
                    autoFocus
                    className="w-full rounded-xl border px-3 py-2 text-sm font-semibold outline-none"
                    style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
                  />

                  <div className="flex flex-wrap items-center gap-1.5">
                    {RECURRENCE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setEditRecurrence(opt.id)}
                        className="rounded-xl border px-2.5 py-1 text-xs font-bold"
                        style={{
                          backgroundColor:
                            editRecurrence === opt.id ? 'var(--accent)' : 'var(--surface-2)',
                          color:
                            editRecurrence === opt.id ? 'var(--accent-text)' : 'var(--text-muted)',
                          borderColor:
                            editRecurrence === opt.id ? 'var(--accent)' : 'var(--border)',
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    {editRecurrence === 'weekly' && (
                      <div className="flex flex-wrap gap-1">
                        {WEEKDAY_SHORT.map((lbl, dIdx) => {
                          const active = editWeekdays.includes(dIdx);
                          return (
                            <button
                              key={lbl}
                              type="button"
                              onClick={() =>
                                setEditWeekdays((prev) =>
                                  prev.includes(dIdx)
                                    ? prev.length > 1
                                      ? prev.filter((d) => d !== dIdx)
                                      : prev
                                    : [...prev, dIdx]
                                )
                              }
                              className="rounded-lg border px-2 py-1 text-[11px] font-bold"
                              style={{
                                backgroundColor: active ? 'var(--accent)' : 'var(--surface-2)',
                                color: active ? 'var(--accent-text)' : 'var(--text-muted)',
                                borderColor: active ? 'var(--accent)' : 'var(--border)',
                              }}
                            >
                              {lbl}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {editRecurrence === 'monthly' && (
                      <label className="flex items-center gap-2 text-xs font-semibold">
                        <span style={{ color: 'var(--text-muted)' }}>Day:</span>
                        <input
                          type="number"
                          min={1}
                          max={31}
                          value={editDayOfMonth}
                          onChange={(e) =>
                            setEditDayOfMonth(
                              Math.min(31, Math.max(1, Number(e.target.value) || 1))
                            )
                          }
                          className="w-16 rounded-xl border px-2 py-1 text-xs font-bold"
                          style={{
                            backgroundColor: 'var(--surface-2)',
                            borderColor: 'var(--border)',
                          }}
                        />
                      </label>
                    )}

                    {(editRecurrence === 'once' || editRecurrence === 'yearly') && (
                      <input
                        type="date"
                        value={editTargetDate}
                        onChange={(e) => setEditTargetDate(e.target.value)}
                        className="rounded-xl border px-2.5 py-1 text-xs font-bold"
                        style={{
                          backgroundColor: 'var(--surface-2)',
                          borderColor: 'var(--border)',
                        }}
                      />
                    )}

                    <label className="flex items-center gap-1.5 text-xs font-semibold">
                      <Clock className="h-3.5 w-3.5 opacity-60" />
                      <input
                        type="time"
                        value={editReminderTime}
                        onChange={(e) => setEditReminderTime(e.target.value)}
                        className="rounded-xl border px-2 py-1 text-xs font-bold"
                        style={{
                          backgroundColor: 'var(--surface-2)',
                          borderColor: 'var(--border)',
                        }}
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      {SIZES.map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => setEditMinutes(sz)}
                          className="rounded-xl border px-2.5 py-1 text-xs font-bold"
                          style={{
                            backgroundColor:
                              editMinutes === sz ? 'var(--accent)' : 'var(--surface-2)',
                            color:
                              editMinutes === sz ? 'var(--accent-text)' : 'var(--text-muted)',
                            borderColor:
                              editMinutes === sz ? 'var(--accent)' : 'var(--border)',
                          }}
                        >
                          {BLOCK_SIZE_META[sz].label}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-1">
                      {FLAVORS.map((fl) => {
                        const fm = FLAVOR_META[fl];
                        const active = editFlavor === fl;
                        return (
                          <button
                            key={fl}
                            type="button"
                            onClick={() => setEditFlavor(fl)}
                            className="inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-xs font-semibold"
                            style={{
                              backgroundColor: active ? fm.softBg : 'var(--surface-2)',
                              borderColor: active ? fm.color : 'var(--border)',
                              color: active ? fm.color : 'var(--text-muted)',
                            }}
                          >
                            <span>{fm.emoji}</span>
                            <span className="hidden sm:inline">{fm.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="rounded-xl border px-3 py-1.5 text-xs font-bold"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={!editTitle.trim()}
                      onClick={() => saveEditing(item.id)}
                      className="rounded-xl px-4 py-1.5 text-xs font-bold disabled:opacity-40"
                      style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
                    >
                      Save Changes
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={item.id}
                draggable
                onDragStart={() => setDraggingId(item.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (draggingId) {
                    onReorderRoutines(draggingId, item.id);
                    setDraggingId(null);
                  }
                }}
                className={`flex flex-col gap-2.5 rounded-2xl border p-3 shadow-sm transition sm:flex-row sm:items-center sm:justify-between ${
                  item.enabled ? '' : 'opacity-60'
                }`}
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <div className="flex w-full items-start gap-2.5 min-w-0 sm:w-auto sm:flex-1 sm:items-center">
                  <span
                    className="hidden sm:inline-flex cursor-grab p-0.5 opacity-35 hover:opacity-80 active:cursor-grabbing"
                    title="Drag to reorder"
                  >
                    <GripVertical className="h-4 w-4" />
                  </span>
                  <span
                    className="mt-1 sm:mt-0 text-[11px] font-extrabold tabular-nums w-5 text-center shrink-0"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    #{idx + 1}
                  </span>
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-sm"
                    style={{ backgroundColor: meta.softBg }}
                  >
                    {meta.emoji}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold leading-snug">{item.title}</p>
                    <div
                      className="flex flex-wrap items-center gap-1.5 text-[11px]"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <span>{BLOCK_SIZE_META[item.minutes].label}</span>
                      <span>•</span>
                      <span>{meta.label}</span>
                      <span>•</span>
                      <span className="font-semibold">{scheduleLabel}</span>
                      {item.reminderTime && (
                        <>
                          <span>•</span>
                          <span className="inline-flex items-center gap-0.5">
                            <Bell className="h-3 w-3" /> {item.reminderTime}
                          </span>
                        </>
                      )}
                      {!item.enabled && <span>(Paused)</span>}
                    </div>
                  </div>
                </div>

                <div className="flex w-full flex-wrap items-center justify-end gap-1.5 sm:w-auto">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => onMoveRoutineStep(item.id, -1)}
                    className="flex h-8 w-8 items-center justify-center rounded-xl border transition disabled:opacity-30 hover:opacity-80"
                    style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
                    title="Move earlier in sequence"
                    aria-label={`Move ${item.title} earlier`}
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === routines.length - 1}
                    onClick={() => onMoveRoutineStep(item.id, 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-xl border transition disabled:opacity-30 hover:opacity-80"
                    style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
                    title="Move later in sequence"
                    aria-label={`Move ${item.title} later`}
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>

                  {inToday ? (
                    <span
                      className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400"
                      style={{ backgroundColor: 'var(--surface-2)' }}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      In Today
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handlePack(item.id)}
                      className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold transition active:scale-95"
                      style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
                    >
                      <ArrowRight className="h-3 w-3" />
                      Pack Today
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => startEditing(item)}
                    className="flex h-8 w-8 items-center justify-center rounded-xl border transition hover:opacity-80"
                    style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
                    title="Edit routine"
                    aria-label={`Edit ${item.title}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleRoutine(item.id)}
                    className="inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition hover:opacity-80"
                    style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
                    title={item.enabled ? 'Pause schedule' : 'Resume schedule'}
                  >
                    {item.enabled ? (
                      <>
                        <PauseCircle className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Pause</span>
                      </>
                    ) : (
                      <>
                        <PlayCircle className="h-3.5 w-3.5 text-emerald-500" />
                        <span className="hidden sm:inline">Enable</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteRoutine(item.id)}
                    className="flex h-8 w-8 items-center justify-center rounded-xl border text-rose-500 transition hover:bg-rose-500/10"
                    style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
                    title="Delete schedule"
                    aria-label={`Delete ${item.title}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
