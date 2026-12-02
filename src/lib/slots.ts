export function getClinicTimeSlots(): string[] {
  const slots: string[] = [];
  for (let hour = 9; hour < 18; hour++) {
    if (hour === 13) continue; // Lunch break 1:00 PM – 2:00 PM
    for (let min = 0; min < 60; min += 15) {
      slots.push(`${hour.toString().padStart(2, "0")}:${min.toString().padStart(2, "0")}`);
    }
  }
  return slots;
}

export const CLINIC_TIME_SLOTS = getClinicTimeSlots();

export function getLocalDateStr(date = new Date()): string {
  const y = date.getFullYear();
  const m = (date.getMonth() + 1).toString().padStart(2, "0");
  const d = date.getDate().toString().padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getTomorrowDateStr(date = new Date()): string {
  const next = new Date(date);
  next.setDate(next.getDate() + 1);
  return getLocalDateStr(next);
}

export function parseUtcDayRange(dateStr: string): { startOfDay: Date; endOfDay: Date } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const startOfDay = new Date(`${dateStr}T00:00:00.000Z`);
  const endOfDay = new Date(`${dateStr}T23:59:59.999Z`);
  if (Number.isNaN(startOfDay.getTime())) return null;
  return { startOfDay, endOfDay };
}

export function isSlotPastForDate(slot: string, dateStr: string, now = new Date()): boolean {
  if (!dateStr) return false;
  const todayStr = getLocalDateStr(now);
  if (dateStr < todayStr) return true;
  if (dateStr > todayStr) return false;

  const [hh, mm] = slot.split(":").map(Number);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return false;
  const slotMinutes = hh * 60 + mm;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  return slotMinutes <= nowMinutes;
}

export function formatSlotLabel(slot: string): string {
  const [h, m] = slot.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return slot;
  const ampm = h >= 12 ? "PM" : "AM";
  const displayHour = h % 12 || 12;
  return `${displayHour}:${m.toString().padStart(2, "0")} ${ampm}`;
}
