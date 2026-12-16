import type {
  BookingStatus,
  DepartureStatus,
  OccupancyType,
  TripDifficulty,
} from '@/types/database';

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function formatINRPrecise(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatDateRange(startDate: string, endDate: string): string {
  const start = new Date(`${startDate}T00:00:00+05:30`);
  const end = new Date(`${endDate}T00:00:00+05:30`);
  const sameMonth =
    start.getMonth() === end.getMonth() &&
    start.getFullYear() === end.getFullYear();

  const startDay = start.getDate();
  const endDay = end.getDate();
  const endMonth = end.toLocaleDateString('en-IN', {
    month: 'short',
    timeZone: 'Asia/Kolkata',
  });
  const year = end.getFullYear();

  if (sameMonth) {
    return `${startDay}–${endDay} ${endMonth} ${year}`;
  }
  const startMonth = start.toLocaleDateString('en-IN', {
    month: 'short',
    timeZone: 'Asia/Kolkata',
  });
  return `${startDay} ${startMonth} – ${endDay} ${endMonth} ${year}`;
}

export function formatShortDate(dateStr: string): string {
  const d = new Date(
    dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00+05:30`
  );
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
}

export function istTodayISO(): string {
  const now = new Date();
  const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
}

export function daysBetweenISO(fromISO: string, toISO: string): number {
  const a = new Date(`${fromISO}T00:00:00Z`).getTime();
  const b = new Date(`${toISO}T00:00:00Z`).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

export function addDaysISO(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const OCCUPANCY_LABELS: Record<
  OccupancyType,
  { label: string; subtitle: string }
> = {
  solo: { label: 'Solo Room', subtitle: 'Private room for 1' },
  couple: { label: 'Double / Couple', subtitle: '2 travellers per room' },
  triple: { label: 'Triple Sharing', subtitle: '3 travellers per room' },
  quad: { label: 'Quad Sharing', subtitle: '4 travellers per room' },
};

export const DIFFICULTY_LABELS: Record<TripDifficulty, string> = {
  easy: 'Easy · Relaxed pace',
  moderate: 'Moderate · Light trails',
  challenging: 'Challenging · High altitude',
};

export const BOOKING_STATUS_META: Record<
  BookingStatus,
  { label: string; className: string }
> = {
  pending: {
    label: 'Seat Held · Pay Advance',
    className: 'bg-[#fff3d6] text-[#8a5300] border-[#f2d084]',
  },
  confirmed: {
    label: 'Confirmed',
    className: 'bg-[#e3f3ec] text-[#155e42] border-[#a7d7c3]',
  },
  cancelled: {
    label: 'Cancelled',
    className: 'bg-[#fde8e8] text-[#9b1c1c] border-[#f5bcbc]',
  },
  expired: {
    label: 'Hold Expired',
    className: 'bg-[#eee8dc] text-[#526059] border-[#d8d0c1]',
  },
  completed: {
    label: 'Completed',
    className: 'bg-[#e1f1f7] text-[#0b6a8f] border-[#a9d5e6]',
  },
};

export const DEPARTURE_STATUS_META: Record<
  DepartureStatus,
  { label: string; className: string }
> = {
  open: {
    label: 'Open for Booking',
    className: 'bg-[#e3f3ec] text-[#155e42] border-[#a7d7c3]',
  },
  scheduled: {
    label: 'Scheduled',
    className: 'bg-[#fff3d6] text-[#8a5300] border-[#f2d084]',
  },
  closed: {
    label: 'Batch Full / Closed',
    className: 'bg-[#eee8dc] text-[#526059] border-[#d8d0c1]',
  },
  completed: {
    label: 'Completed',
    className: 'bg-[#e1f1f7] text-[#0b6a8f] border-[#a9d5e6]',
  },
  cancelled: {
    label: 'Cancelled',
    className: 'bg-[#fde8e8] text-[#9b1c1c] border-[#f5bcbc]',
  },
};
