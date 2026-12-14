const { createAdmin } = require('../../scripts/createAdmin');
const { User } = require('../../src/models');

const admin = { name: 'Admin', email: 'Admin@Example.com', password: 'Str0ng!AdminPass' };

describe('createAdmin script (the only way to create an admin)', () => {
  test('creates an admin with a hashed password', async () => {
    const { status } = await createAdmin(admin);
    expect(status).toBe('created');
    const stored = await User.findOne({ email: 'admin@example.com' }).select('+password');
    expect(stored.role).toBe('admin');
    expect(stored.password).not.toBe(admin.password);
    await expect(stored.comparePassword(admin.password)).resolves.toBe(true);
  });

  test('is idempotent: running twice does not create a duplicate', async () => {
    await createAdmin(admin);
    const { status } = await createAdmin(admin);
    expect(status).toBe('exists');
    expect(await User.countDocuments()).toBe(1);
  });

  test.each(['short1!A', 'alllowercase123!', 'NoNumbersHere!!', 'NoSymbols12345', 'replace_with_a_strong_password'])(
    'rejects weak password %s',
    async (password) => {
      await expect(createAdmin({ ...admin, password })).rejects.toThrow(/ADMIN_PASSWORD must contain/);
      expect(await User.countDocuments()).toBe(0);
    }
  );

  test('refuses to silently promote an existing normal user', async () => {
    await User.create({ name: 'Normal', email: 'admin@example.com', password: 'Password123' });
    await expect(createAdmin(admin)).rejects.toThrow(/--promote/);
    expect((await User.findOne({ email: 'admin@example.com' })).role).toBe('user');
  });

  test('promotes an existing user only with promote: true', async () => {
    await User.create({ name: 'Normal', email: 'admin@example.com', password: 'Password123' });
    const { status } = await createAdmin({ ...admin, promote: true });
    expect(status).toBe('promoted');
    expect((await User.findOne({ email: 'admin@example.com' })).role).toBe('admin');
  });

  test('requires name and email', async () => {
    await expect(createAdmin({ password: admin.password })).rejects.toThrow(/ADMIN_NAME and ADMIN_EMAIL/);
  });
});
