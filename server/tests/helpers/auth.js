/**
 * Test helpers for logging in. A Supertest "agent" keeps cookies between
 * requests, just like a browser, so the httpOnly auth cookie is sent automatically.
 */
const request = require('supertest');
const app = require('../../src/app');
const { User } = require('../../src/models');

let counter = 0;

async function loginAs(role = 'user') {
  counter += 1;
  const credentials = { email: `${role}${counter}@example.com`, password: 'Password123' };
  const user = await User.create({ name: `${role} ${counter}`, role, ...credentials });
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send(credentials);
  if (res.status !== 200) throw new Error(`login failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { agent, user };
}

module.exports = { loginAs };
