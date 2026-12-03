const assert = require('node:assert/strict');
const test = require('node:test');

process.env.ADMIN_OIDC_MODE = 'disabled';
const { AuthService } = require('../dist/modules/auth/auth.service.js');

const admin = { id: 'admin-id', status: 'active', role: { name: 'admin' } };
const customer = { id: 'customer-id', status: 'active', role: { name: 'customer' } };

test('local credentials remain disabled for administrators', async () => {
  const service = new AuthService({
    findByEmail: async () => admin,
    validatePassword: async () => assert.fail('admin password must not be checked'),
  }, {}, {});
  await assert.rejects(service.login({ email: 'admin@example.test', password: 'example' }), /Usa NexaLabs Identity/);
});

test('old admin JWTs are rejected and customer JWTs still work', async () => {
  const service = new AuthService({
    findById: async id => id === admin.id ? admin : customer,
  }, {}, {});
  await assert.rejects(service.validateCredential({ sub: admin.id }, {}), /Usa NexaLabs Identity/);
  assert.equal(await service.validateCredential({ sub: customer.id }, {}), customer);
});
