import { describe, it, expect, vi } from 'vitest';
import { createHash } from 'crypto';

vi.mock('@main/logging', () => ({
  platformLogger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { fingerprintFromGuid, parseGuidToBytes } from '@main/platform/hardware-identity';

describe('fingerprintFromGuid', () => {
  const UUID = 'B8B9E4F2-6F1A-4B2C-9B47-1C123456789A';

  it('is 8 lowercase hex chars and deterministic', () => {
    const fp = fingerprintFromGuid(UUID);
    expect(fp).toMatch(/^[0-9a-f]{8}$/);
    expect(fingerprintFromGuid(UUID)).toBe(fp);
  });

  it('equals the legacy byte-path hash (macOS/Linux folder name unchanged)', () => {
    const legacy = createHash('sha256').update(parseGuidToBytes(UUID)).digest('hex').slice(0, 8);
    expect(fingerprintFromGuid(UUID)).toBe(legacy);
  });
});
