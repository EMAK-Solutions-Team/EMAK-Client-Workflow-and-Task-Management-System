import { runDeadlineReminderCheck } from './deadlineNotifications';

let timer: NodeJS.Timeout | undefined;
let running = false;

function intervalMilliseconds(): number {
  const minutes = Number(process.env.DEADLINE_REMINDER_INTERVAL_MINUTES || 60);
  return Number.isFinite(minutes) && minutes > 0 ? minutes * 60 * 1000 : 60 * 60 * 1000;
}

async function runScheduledCheck(): Promise<void> {
  if (running) return;
  running = true;
  try {
    const result = await runDeadlineReminderCheck();
    console.log(`Deadline reminders checked: ${result.checked}; sent: ${result.sent}; failed: ${result.failed}.`);
  } catch (error) {
    console.error('Deadline reminder check failed.', error);
  } finally {
    running = false;
  }
}

export function startDeadlineReminderScheduler(): NodeJS.Timeout | undefined {
  if (process.env.DEADLINE_REMINDERS_ENABLED !== 'true' || timer) return timer;
  void runScheduledCheck();
  timer = setInterval(() => void runScheduledCheck(), intervalMilliseconds());
  timer.unref();
  return timer;
}
