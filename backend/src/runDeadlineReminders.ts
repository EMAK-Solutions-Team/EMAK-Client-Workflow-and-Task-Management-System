import { pool } from './db';
import { runDeadlineReminderCheck } from './deadlineNotifications';

runDeadlineReminderCheck()
  .then((result) => {
    console.log(`Checked ${result.checked} task(s). Sent ${result.sent} reminder(s). Failed ${result.failed}.`);
  })
  .catch((error) => {
    console.error('Unable to run deadline reminders.', error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
