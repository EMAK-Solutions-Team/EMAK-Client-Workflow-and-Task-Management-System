import nodemailer from 'nodemailer';
import { DeadlineReminderCandidate } from './deadlineNotificationRepository';

function smtpPort(): number {
  const value = Number(process.env.SMTP_PORT || 1025);
  return Number.isInteger(value) && value > 0 && value <= 65535 ? value : 1025;
}

export async function sendDeadlineReminder(candidate: DeadlineReminderCandidate): Promise<void> {
  const user = process.env.SMTP_USER;
  const password = process.env.SMTP_PASSWORD;
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST || '127.0.0.1',
    port: smtpPort(),
    secure: false,
    ...(user && password ? { auth: { user, pass: password } } : {})
  });

  await transport.sendMail({
    from: process.env.SMTP_FROM || 'EMAK Notifications <notifications@emak.local>',
    to: candidate.recipientEmail,
    subject: `Task deadline reminder: ${candidate.taskTitle}`,
    text: [
      `Hello ${candidate.recipientName},`,
      '',
      `The task "${candidate.taskTitle}" for project "${candidate.projectName}" is due on ${candidate.dueDate}.`,
      'Please review the task and update its progress before the deadline.',
      '',
      'EMAK Client Workflow and Task Management System'
    ].join('\n')
  });
}
