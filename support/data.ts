import { randomUUID } from 'node:crypto';

/**
 * Generates data that is unique per test so parallel tests (and repeated
 * runs against a long-lived server) never collide.
 * The .test TLD is reserved (RFC 2606) and can never reach a real inbox.
 */
export function uniqueEmail(prefix = 'shopper'): string {
  return `${prefix}.${randomUUID().slice(0, 8)}@commerceqa.test`;
}

export const validShipping = {
  fullName: 'Avery Tester',
  email: 'avery.tester@commerceqa.test',
  address: '42 Test Lane',
  city: 'Springfield',
  postalCode: '12345',
};
