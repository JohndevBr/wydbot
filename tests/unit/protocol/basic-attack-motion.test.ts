import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MovementState } from '@main/session';
import { ClientControl } from '@main/protocol/command-sender';
import type { ClientConnection } from '@main/protocol/protocol-handler';
import { PacketSecurity } from '@main/protocol/packet-security';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe('basic attack motion', () => {
  it.each([
    ['golden-glory', [5, 6, 4, 5]],
    ['golden-glory-lab', [5, 6, 4, 5]],
    ['goldoffglory-oficial', [5, 6, 4, 5]],
    ['', [4, 4, 4, 4]],
  ] as const)('writes the expected motion for profile %j', (profile, expected) => {
    vi.stubEnv('WYDBOT_SERVER_PROFILE', profile);
    vi.useFakeTimers();
    vi.setSystemTime(1000);

    const send = vi.fn<(packet: Buffer) => void>();
    const control = new ClientControl(
      { send, security: new PacketSecurity() } as unknown as ClientConnection,
      {} as MovementState,
    );
    const attack = (): void =>
      control.singleAttack(1, { x: 100, y: 100 }, { x: 101, y: 100 }, 2, 0);

    attack();
    vi.setSystemTime(1999);
    attack();
    for (const time of [2000, 3000, 4000]) {
      vi.setSystemTime(time);
      attack();
    }

    expect(send.mock.calls.map(([packet]) => packet.readUInt8(0x2e))).toEqual(expected);
  });
});
