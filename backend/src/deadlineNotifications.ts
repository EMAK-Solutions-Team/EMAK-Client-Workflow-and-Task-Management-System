import {
  DeadlineReminderCandidate,
  listUnsentDeadlineReminders,
  recordDeadlineReminderSent
} from './deadlineNotificationRepository';
import { sendDeadlineReminder } from './deadlineEmailService';

const TORONTO_TIME_ZONE = 'America/Toronto';
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

const torontoPartsFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TORONTO_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23'
});

function formattedParts(date: Date): Record<string, number> {
  return Object.fromEntries(
    torontoPartsFormatter
      .formatToParts(date)
      .filter(({ type }) => type !== 'literal')
      .map(({ type, value }) => [type, Number(value)])
  );
}

function torontoLocalDateTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number
): Date {
  const target = Date.UTC(year, month - 1, day, hour, minute, second);
  let timestamp = target;

  for (let attempt = 0; attempt < 3; attempt++) {
    const observed = formattedParts(new Date(timestamp));
    const observedAsUtc = Date.UTC(
      observed.year,
      observed.month - 1,
      observed.day,
      observed.hour,
      observed.minute,
      observed.second
    );
    timestamp += target - observedAsUtc;
  }

  return new Date(timestamp);
}

export function getTorontoTaskDeadline(dueDate: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dueDate);
  if (!match) throw new Error(`Invalid task due date: ${dueDate}`);

  const followingDay = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + 1));
  const followingMidnight = torontoLocalDateTimeToUtc(
    followingDay.getUTCFullYear(),
    followingDay.getUTCMonth() + 1,
    followingDay.getUTCDate(),
    0,
    0,
    0
  );
  return new Date(followingMidnight.getTime() - 1);
}

export function isTaskDueWithin24Hours(dueDate: string, now = new Date()): boolean {
  const remaining = getTorontoTaskDeadline(dueDate).getTime() - now.getTime();
  return remaining >= 0 && remaining <= ONE_DAY_MS;
}

export interface DeadlineReminderRunResult {
  checked: number;
  eligible: number;
  sent: number;
  failed: number;
}

export async function runDeadlineReminderCheck(options: {
  now?: Date;
  send?: (candidate: DeadlineReminderCandidate) => Promise<void>;
} = {}): Promise<DeadlineReminderRunResult> {
  const now = options.now || new Date();
  const send = options.send || sendDeadlineReminder;
  const candidates = await listUnsentDeadlineReminders();
  const eligible = candidates.filter((candidate) => isTaskDueWithin24Hours(candidate.dueDate, now));
  let sent = 0;
  let failed = 0;

  for (const candidate of eligible) {
    try {
      await send(candidate);
      await recordDeadlineReminderSent(candidate);
      sent++;
    } catch (error) {
      failed++;
      console.error(`Unable to send deadline reminder for task ${candidate.taskId}.`, error);
    }
  }

  return { checked: candidates.length, eligible: eligible.length, sent, failed };
}
