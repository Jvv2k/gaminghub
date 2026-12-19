import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

describe('App Store & Google Play compliance endpoints', () => {
  const app = createApp();

  it('serves Privacy Policy, Terms of Use, and Account Deletion HTML pages', async () => {
    const privacy = await request(app).get('/legal/privacy');
    expect(privacy.status).toBe(200);
    expect(privacy.text).toContain('Política de Privacidad');

    const terms = await request(app).get('/legal/terms');
    expect(terms.status).toBe(200);
    expect(terms.text).toContain('GamingHub Pro');

    const deletion = await request(app).get('/legal/account-deletion');
    expect(deletion.status).toBe(200);
    expect(deletion.text).toContain('Eliminar mi cuenta');
  });

  it('serves OpenAPI 3.1 specification document', async () => {
    const spec = await request(app).get('/api/docs/openapi.json');
    expect(spec.status).toBe(200);
    expect(spec.body.openapi).toBe('3.1.0');
    expect(spec.body.paths['/api/v1/profile/me']).toBeDefined();
    expect(spec.body.paths['/api/v1/moderation/reports']).toBeDefined();
  });

  it('requires authentication for account deletion and UGC content reporting', async () => {
    const deleteRes = await request(app).delete('/api/v1/profile/me');
    expect(deleteRes.status).toBe(401);

    const reportRes = await request(app).post('/api/v1/moderation/reports').send({
      reported_entity_type: 'setting_preset',
      reported_entity_id: '00000000-0000-0000-0000-000000000001',
      reason_category: 'spam',
    });
    expect(reportRes.status).toBe(401);
  });
});
