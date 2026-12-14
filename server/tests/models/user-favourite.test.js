const { User, Favourite, PG } = require('../../src/models');
const { validUser, validPg } = require('../helpers/factories');

describe('User model', () => {
  test('hashes the password and never stores it in plain text', async () => {
    const user = await User.create(validUser());
    const stored = await User.findById(user._id).select('+password').lean();
    expect(stored.password).not.toBe('Password123');
    expect(stored.password).toMatch(/^\$2[aby]\$\d{2}\$/); // bcrypt hash format
  });

  test('comparePassword accepts the right password and rejects others', async () => {
    await User.create(validUser());
    const user = await User.findOne({ email: 'user@example.com' }).select('+password');
    await expect(user.comparePassword('Password123')).resolves.toBe(true);
    await expect(user.comparePassword('wrong-password')).resolves.toBe(false);
    await expect(user.comparePassword(undefined)).resolves.toBe(false);
  });

  test('password is excluded from queries and from JSON', async () => {
    const created = await User.create(validUser());
    expect(created.toJSON().password).toBeUndefined();
    const found = await User.findById(created._id);
    expect(found.password).toBeUndefined();
    const withPassword = await User.findById(created._id).select('+password');
    expect(withPassword.toJSON().password).toBeUndefined();
  });

  test('re-saving without changing the password does not re-hash it', async () => {
    const user = await User.create(validUser());
    const before = (await User.findById(user._id).select('+password')).password;
    user.name = 'Renamed';
    await user.save();
    const after = (await User.findById(user._id).select('+password')).password;
    expect(after).toBe(before);
  });

  test('defaults role to "user" and rejects unknown roles', async () => {
    expect((await User.create(validUser())).role).toBe('user');
    await expect(User.create(validUser({ email: 'b@example.com', role: 'superadmin' }))).rejects.toThrow(/not a valid role/);
  });

  test('stores email lowercase and enforces uniqueness case-insensitively', async () => {
    await User.create(validUser({ email: 'Asha@Example.com' }));
    expect(await User.exists({ email: 'asha@example.com' })).toBeTruthy();
    await expect(User.create(validUser({ email: 'ASHA@example.com' }))).rejects.toMatchObject({ code: 11000 });
  });

  test.each([
    [{ email: 'not-an-email' }, 'email'],
    [{ password: 'short' }, 'password'],
    [{ password: 'x'.repeat(73) }, 'password'],
    [{ name: 'A' }, 'name'],
  ])('rejects invalid input %j', async (override, field) => {
    await expect(User.create(validUser(override))).rejects.toMatchObject({
      name: 'ValidationError',
      errors: { [field]: expect.anything() },
    });
  });
});

describe('Favourite model', () => {
  test('a user cannot save the same PG twice (unique index)', async () => {
    const user = await User.create(validUser());
    const pg = await PG.create(validPg());
    await Favourite.create({ user: user._id, pg: pg._id });
    await expect(Favourite.create({ user: user._id, pg: pg._id })).rejects.toMatchObject({ code: 11000 });
  });

  test('different users can save the same PG', async () => {
    const [a, b] = await User.create([validUser(), validUser({ email: 'b@example.com' })]);
    const pg = await PG.create(validPg());
    await Favourite.create([{ user: a._id, pg: pg._id }, { user: b._id, pg: pg._id }]);
    expect(await Favourite.countDocuments({ pg: pg._id })).toBe(2);
  });

  test('requires user and pg, and populate() returns the full PG', async () => {
    await expect(Favourite.create({})).rejects.toMatchObject({
      errors: { user: expect.anything(), pg: expect.anything() },
    });
    const user = await User.create(validUser());
    const pg = await PG.create(validPg());
    await Favourite.create({ user: user._id, pg: pg._id });
    const [fav] = await Favourite.find({ user: user._id }).populate('pg');
    expect(fav.pg.name).toBe(pg.name);
  });
});
