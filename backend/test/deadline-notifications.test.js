const { after, before, beforeEach, mock, test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { PGlite } = require('@electric-sql/pglite');

process.env.DATABASE_URL = 'postgres://isolated-deadline-notifications-test';
process.env.NODE_ENV = 'test';

const { pool } = require('../dist/db');
const {
  getTorontoTaskDeadline,
  isTaskDueWithin24Hours,
  runDeadlineReminderCheck
} = require('../dist/deadlineNotifications');

let database;

before(async () => {
  database = new PGlite();
  await database.exec(readFileSync(path.join(__dirname, '../schema.sql'), 'utf8'));
  mock.method(pool, 'query', database.query.bind(database));
});

beforeEach(async () => {
  await database.query('DELETE FROM task_deadline_notifications');
  await database.query('DELETE FROM tasks');
  await database.query('DELETE FROM projects');
  await database.exec(`
    INSERT INTO projects (id, name, client_id, start_date, target_completion_date, created_by)
    VALUES (1, 'Reminder project', 3, '2026-11-01', '2026-12-31', 1);
    INSERT INTO tasks (id, project_id, assigned_to, title, due_date, status)
    VALUES
      (1, 1, 2, 'Due soon', '2026-12-03', 'In Progress'),
      (2, 1, 2, 'Already completed', '2026-12-03', 'Completed'),
      (3, 1, 2, 'Due later', '2026-12-05', 'Pending');
  `);
});

after(async () => {
  mock.restoreAll();
  await database?.close();
  await pool.end();
});

test('Toronto task deadlines use the correct standard and daylight offsets', () => {
  assert.equal(getTorontoTaskDeadline('2026-12-03').toISOString(), '2026-12-04T04:59:59.999Z');
  assert.equal(getTorontoTaskDeadline('2026-07-10').toISOString(), '2026-07-11T03:59:59.999Z');
  assert.equal(isTaskDueWithin24Hours('2026-12-03', new Date('2026-12-03T04:59:59.998Z')), false);
  assert.equal(isTaskDueWithin24Hours('2026-12-03', new Date('2026-12-03T04:59:59.999Z')), true);
});

test('one reminder is sent for an incomplete task due within 24 hours', async () => {
  const delivered = [];
  const send = async (candidate) => delivered.push(candidate);
  const now = new Date('2026-12-03T05:30:00Z');

  assert.deepEqual(await runDeadlineReminderCheck({ now, send }), {
    checked: 2,
    eligible: 1,
    sent: 1,
    failed: 0
  });
  assert.deepEqual(delivered.map(({ taskId, recipientEmail }) => ({ taskId, recipientEmail })), [
    { taskId: 1, recipientEmail: 'member@emak.ca' }
  ]);
  assert.equal((await database.query('SELECT COUNT(*)::int AS count FROM task_deadline_notifications')).rows[0].count, 1);

  assert.deepEqual(await runDeadlineReminderCheck({ now, send }), {
    checked: 1,
    eligible: 0,
    sent: 0,
    failed: 0
  });
  assert.equal(delivered.length, 1);
});

test('a failed delivery is not recorded and can be tried again', async () => {
  const now = new Date('2026-12-03T05:30:00Z');
  const originalError = console.error;
  console.error = () => {};
  try {
    assert.deepEqual(await runDeadlineReminderCheck({
      now,
      send: async () => { throw new Error('Mailpit unavailable'); }
    }), {
      checked: 2,
      eligible: 1,
      sent: 0,
      failed: 1
    });
  } finally {
    console.error = originalError;
  }
  assert.equal((await database.query('SELECT COUNT(*)::int AS count FROM task_deadline_notifications')).rows[0].count, 0);

  assert.equal((await runDeadlineReminderCheck({ now, send: async () => {} })).sent, 1);
  assert.equal((await database.query('SELECT COUNT(*)::int AS count FROM task_deadline_notifications')).rows[0].count, 1);
});
