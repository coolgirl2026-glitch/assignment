import { describe, expect, test } from 'vitest';
import { validateLogin, validateRegister } from '../validation';
import { safeNext } from '../navigation';

describe('validateLogin', () => {
  test('requires a valid email and a password', () => {
    expect(validateLogin({ email: '', password: '' })).toEqual({ email: 'Email is required', password: 'Password is required' });
    expect(validateLogin({ email: 'not-an-email', password: 'x' }).email).toBe('Please enter a valid email address');
    expect(validateLogin({ email: ' a@b.co ', password: 'x' })).toEqual({});
  });
});

describe('validateRegister (mirrors the server rules)', () => {
  const ok = { name: 'Asha', email: 'asha@example.com', password: 'Password123', confirmPassword: 'Password123' };

  test('accepts a valid form', () => {
    expect(validateRegister(ok)).toEqual({});
  });

  test.each([
    ['password', 'short1'], // too short
    ['password', 'onlyletters'], // no digit
    ['password', '12345678'], // no letter
    ['password', `a1${'x'.repeat(71)}`], // 73 chars: bcrypt only uses the first 72
  ])('rejects weak %s %j', (field, password) => {
    expect(validateRegister({ ...ok, password, confirmPassword: password })[field]).toBeDefined();
  });

  test('name must be 2–50 characters and passwords must match', () => {
    const errors = validateRegister({ ...ok, name: ' A ', confirmPassword: 'Password124' });
    expect(Object.keys(errors).sort()).toEqual(['confirmPassword', 'name']);
  });
});

describe('safeNext (open-redirect protection)', () => {
  test.each([
    ['/favourites', '/favourites'],
    ['/admin/pgs/new?x=1', '/admin/pgs/new?x=1'],
    [null, '/'],
    ['', '/'],
    ['https://evil.example', '/'],
    ['//evil.example', '/'],
    ['/\\evil.example', '/'],
    ['javascript:alert(1)', '/'],
    ['/\tadmin', '/'],
  ])('%j → %j', (input, expected) => {
    expect(safeNext(input)).toBe(expected);
  });
});
