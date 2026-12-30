// Unit tests for the workflow state machine (no database needed).
const { checkTransition } = require('../src/utils/workflow');

const developer = { id: 'dev1', role: 'developer' };
const tester = { id: 'test1', role: 'tester' };
const admin = { id: 'admin1', role: 'admin' };
const bug = { assignee: 'dev1', resolvedBy: 'dev1' };
const proof = { fixSummary: 'Fixed the null check', fixCommitUrl: 'https://github.com/x/y/commit/abc' };

describe('workflow transitions', () => {
  test('allows open -> in_progress for the assignee/developer', () => {
    expect(checkTransition({ from: 'open', to: 'in_progress', user: developer, bug }).ok).toBe(true);
  });

  test('tester who is not assignee cannot start work', () => {
    const result = checkTransition({ from: 'open', to: 'in_progress', user: tester, bug });
    expect(result.ok).toBe(false);
    expect(result.status).toBe(403);
  });

  test('rejects skipping steps: open -> verified is 400', () => {
    const result = checkTransition({ from: 'open', to: 'verified', user: tester, bug });
    expect(result.ok).toBe(false);
    expect(result.status).toBe(400);
  });

  test('rejects open -> resolved directly', () => {
    expect(checkTransition({ from: 'open', to: 'resolved', user: developer, bug, ...proof }).status).toBe(400);
  });

  test('resolve without fix proof is 400', () => {
    const result = checkTransition({ from: 'in_progress', to: 'resolved', user: developer, bug });
    expect(result.ok).toBe(false);
    expect(result.status).toBe(400);
    expect(result.message).toMatch(/fix proof/i);
  });

  test('resolve with only half the proof is still 400', () => {
    const result = checkTransition({
      from: 'in_progress', to: 'resolved', user: developer, bug, fixSummary: 'done',
    });
    expect(result.status).toBe(400);
  });

  test('resolve with full proof by developer is allowed', () => {
    expect(checkTransition({ from: 'in_progress', to: 'resolved', user: developer, bug, ...proof }).ok).toBe(true);
  });

  test('tester cannot resolve', () => {
    expect(checkTransition({ from: 'in_progress', to: 'resolved', user: tester, bug, ...proof }).status).toBe(403);
  });

  test('developer cannot verify (own fix)', () => {
    const result = checkTransition({ from: 'resolved', to: 'verified', user: developer, bug });
    expect(result.ok).toBe(false);
    expect(result.status).toBe(403);
  });

  test('admin who resolved it cannot verify their own fix', () => {
    const ownBug = { assignee: 'admin1', resolvedBy: 'admin1' };
    expect(checkTransition({ from: 'resolved', to: 'verified', user: admin, bug: ownBug }).status).toBe(403);
  });

  test('tester can verify someone else\'s fix', () => {
    expect(checkTransition({ from: 'resolved', to: 'verified', user: tester, bug }).ok).toBe(true);
  });

  test('reopen is tester/admin only', () => {
    expect(checkTransition({ from: 'verified', to: 'open', user: developer, bug }).status).toBe(403);
    expect(checkTransition({ from: 'verified', to: 'open', user: tester, bug }).ok).toBe(true);
    expect(checkTransition({ from: 'resolved', to: 'open', user: admin, bug }).ok).toBe(true);
  });

  test('in_progress -> open is allowed for developer', () => {
    expect(checkTransition({ from: 'in_progress', to: 'open', user: developer, bug }).ok).toBe(true);
  });

  test('invalid status name is 400', () => {
    expect(checkTransition({ from: 'open', to: 'closed', user: admin, bug }).status).toBe(400);
  });
});
