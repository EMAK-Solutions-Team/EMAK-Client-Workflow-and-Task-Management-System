import { pool } from './db';

export interface DeadlineReminderCandidate {
  taskId: number;
  taskTitle: string;
  dueDate: string;
  projectName: string;
  recipientName: string;
  recipientEmail: string;
}

export async function listUnsentDeadlineReminders(): Promise<DeadlineReminderCandidate[]> {
  if (!process.env.DATABASE_URL) return [];

  const result = await pool.query<DeadlineReminderCandidate>(
    `SELECT
       t.id AS "taskId",
       t.title AS "taskTitle",
       t.due_date::text AS "dueDate",
       p.name AS "projectName",
       u.name AS "recipientName",
       u.email AS "recipientEmail"
     FROM tasks t
     JOIN projects p ON p.id = t.project_id
     JOIN users u ON u.id = t.assigned_to
     WHERE t.due_date IS NOT NULL
       AND t.status <> 'Completed'
       AND u.role = 'Team Member'
       AND NOT EXISTS (
         SELECT 1
         FROM task_deadline_notifications n
         WHERE n.task_id = t.id AND n.due_date = t.due_date
       )
     ORDER BY t.due_date, t.id`
  );
  return result.rows;
}

export async function recordDeadlineReminderSent(candidate: DeadlineReminderCandidate): Promise<void> {
  await pool.query(
    `INSERT INTO task_deadline_notifications (task_id, due_date, recipient_email)
     VALUES ($1, $2, $3)
     ON CONFLICT (task_id, due_date) DO NOTHING`,
    [candidate.taskId, candidate.dueDate, candidate.recipientEmail]
  );
}
