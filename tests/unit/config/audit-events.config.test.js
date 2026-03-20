import { jest } from '@jest/globals';
import { AUDIT_EVENTS, getAuditEvent, getAllAuditEvents } from '../../../src/config/audit-events.config.js';

describe('audit-events.config', () => {
  test('AUDIT_EVENTS exports a non-empty object with expected keys', () => {
    expect(typeof AUDIT_EVENTS).toBe('object');
    expect(Object.keys(AUDIT_EVENTS).length).toBeGreaterThan(0);

    // Spot-check a few critical events
    expect(AUDIT_EVENTS.INITIATE_BOT).toMatchObject({
      action_value: 'INITIATE_BOT',
      category: 'Authentication',
    });

    expect(AUDIT_EVENTS.MV_REFRESH_CRON_FAILED).toMatchObject({
      action_value: 'MV_REFRESH_CRON_FAILED',
      category: 'Data Access',
      typical_outcome: 'FAILURE',
    });
  });

  test('getAuditEvent returns correct event by action_value', () => {
    const event = getAuditEvent('REPORTS_FETCHED');
    expect(event).not.toBeNull();
    expect(event).toMatchObject({
      action_value: 'REPORTS_FETCHED',
      category: 'Data Access',
    });
  });

  test('getAuditEvent returns null for unknown action_value', () => {
    const event = getAuditEvent('UNKNOWN_ACTION_VALUE');
    expect(event).toBeNull();
  });

  test('getAllAuditEvents returns the same object reference as AUDIT_EVENTS', () => {
    const all = getAllAuditEvents();
    expect(all).toBe(AUDIT_EVENTS);
    expect(Object.values(all)).toContain(AUDIT_EVENTS.REPORT_JOB_FAILED);
  });
});


