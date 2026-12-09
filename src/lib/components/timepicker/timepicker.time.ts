/** Horários são textos "HH:mm" (24 horas); segundos recebidos são ignorados. */

export function formatTime(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/**
 * Entende o que a pessoa digita: "9" → 09:00, "930" → 09:30, "9:5" → 09:05, "14h" → 14:00, "14.30" → 14:30.
 * Devolve `null` quando não é um horário.
 */
export function parseTime(text: string | null | undefined): string | null {
  const clean = (text ?? '').trim().toLowerCase().replace(/[h.]/, ':');
  const parts = /^(\d{1,2})(?::(\d{0,2})(?::\d{2})?)?$/.exec(clean) ?? /^(\d{1,2})(\d{2})$/.exec(clean);
  if (!parts) return null;
  const hour = Number(parts[1]);
  const minute = Number(parts[2] || 0);
  return hour <= 23 && minute <= 59 ? formatTime(hour, minute) : null;
}
