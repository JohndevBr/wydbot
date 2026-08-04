import { describe, expect, it } from 'vitest';
import {
  MissingPatchError,
  runAssetUpdate,
  type AssetUpdateDeps,
} from '@main/asset-update/asset-update-controller';

const STORE = '/store';
const STAGING = '/staging';

interface Calls {
  extract: string[];
  writeVersion: [string, number][];
  promote: number;
  resetDir: number;
  copyStore: number;
  progress: string[];
}

async function* oneChunk(): AsyncGenerator<Uint8Array> {
  yield new Uint8Array([0x50, 0x4b]);
}

const makeDeps = (over: Partial<AssetUpdateDeps> = {}): { deps: AssetUpdateDeps; calls: Calls } => {
  const calls: Calls = {
    extract: [],
    writeVersion: [],
    promote: 0,
    resetDir: 0,
    copyStore: 0,
    progress: [],
  };
  const deps: AssetUpdateDeps = {
    storeRoot: STORE,
    stagingRoot: STAGING,
    fetchSource: async () => ({
      name: 'WYD Global',
      version: 3,
      baseZipUrl: 'https://b/Global.zip',
      patchBaseUrl: 'https://b/wyd/Global/',
    }),
    localVersion: async () => 0,
    storeComplete: async (root) => root === STAGING, // cold store, complete staging
    openZipStream: async () => oneChunk(),
    extract: async (chunks, dest) => {
      for await (const _ of chunks) void _;
      calls.extract.push(dest);
      return { written: [] };
    },
    writeVersion: async (root, v) => {
      calls.writeVersion.push([root, v]);
    },
    promote: async () => {
      calls.promote += 1;
    },
    resetDir: async () => {
      calls.resetDir += 1;
    },
    copyStore: async () => {
      calls.copyStore += 1;
    },
    validate: async () => [], // all boot-critical assets parse by default
    isMissingPatch: (err) => err instanceof MissingPatchError,
    onProgress: (s) => calls.progress.push(s),
    logger: { info: () => {}, warn: () => {}, error: () => {} },
    ...over,
  };
  return { deps, calls };
};

describe('runAssetUpdate', () => {
  it('proceeds without downloading when up-to-date', async () => {
    const { deps, calls } = makeDeps({
      localVersion: async () => 3,
      storeComplete: async () => true,
    });
    expect(await runAssetUpdate(deps)).toBe('proceed');
    expect(calls.extract).toHaveLength(0);
    expect(calls.promote).toBe(0);
  });

  it('cold bootstrap: base + patches → staging, verify, promote, write version', async () => {
    const { deps, calls } = makeDeps(); // local 0, version 3
    expect(await runAssetUpdate(deps)).toBe('proceed');
    expect(calls.resetDir).toBe(1);
    // base + patch 1,2,3 = 4 extracts, all into staging
    expect(calls.extract).toEqual([STAGING, STAGING, STAGING, STAGING]);
    expect(calls.promote).toBe(1);
    expect(calls.writeVersion).toEqual([[STORE, 3]]);
  });

  it('blocks when the staged store is incomplete after bootstrap', async () => {
    const { deps, calls } = makeDeps({ storeComplete: async () => false });
    expect(await runAssetUpdate(deps)).toBe('blocked');
    expect(calls.promote).toBe(0);
    expect(calls.writeVersion).toHaveLength(0);
  });

  it('blocks bootstrap (no promote) when the staged assets fail validation', async () => {
    const { deps, calls } = makeDeps({
      validate: async () => [
        { asset: 'SkillData.bin', reason: 'truncated', expected: 'x', actual: 'y' },
      ],
    });
    expect(await runAssetUpdate(deps)).toBe('blocked');
    expect(calls.promote).toBe(0);
    expect(calls.writeVersion).toHaveLength(0);
  });

  it('warm patch: stages a store copy, patches + validates it, promotes once', async () => {
    const { deps, calls } = makeDeps({
      localVersion: async () => 1,
      storeComplete: async () => true,
    });
    expect(await runAssetUpdate(deps)).toBe('proceed');
    expect(calls.copyStore).toBe(1);
    expect(calls.extract).toEqual([STAGING, STAGING]); // patches 2,3 applied to the staged copy
    expect(calls.promote).toBe(1);
    expect(calls.writeVersion).toEqual([[STORE, 3]]); // bumped once, after validation + promote
  });

  it('warm patch blocks (store untouched) when the staged patch fails validation', async () => {
    const { deps, calls } = makeDeps({
      localVersion: async () => 1,
      storeComplete: async () => true,
      validate: async () => [
        { asset: 'ItemList.bin', reason: 'unknown-layout', expected: 'x', actual: 'y' },
      ],
    });
    expect(await runAssetUpdate(deps)).toBe('blocked');
    expect(calls.promote).toBe(0); // never overwrite the good store
    expect(calls.writeVersion).toHaveLength(0); // never bump the version
  });

  it('tolerates a 404 on the TOP version (manifest ahead of published zip)', async () => {
    const { deps, calls } = makeDeps({
      localVersion: async () => 1,
      storeComplete: async () => true,
      openZipStream: async (url) => {
        if (url.includes('/3.zip')) throw new MissingPatchError(url); // top version missing
        return oneChunk();
      },
    });
    expect(await runAssetUpdate(deps)).toBe('proceed');
    expect(calls.extract).toEqual([STAGING]); // only patch 2, into the staged copy
    expect(calls.promote).toBe(1);
    expect(calls.writeVersion).toEqual([[STORE, 2]]); // only patch 2 applied
  });

  it('warm patch with only the top version unpublished leaves the store untouched', async () => {
    const { deps, calls } = makeDeps({
      localVersion: async () => 2,
      storeComplete: async () => true,
      openZipStream: async (url) => {
        if (url.includes('/3.zip')) throw new MissingPatchError(url); // only pending patch missing
        return oneChunk();
      },
    });
    expect(await runAssetUpdate(deps)).toBe('proceed');
    expect(calls.promote).toBe(0); // nothing applied → don't rewrite the store
    expect(calls.writeVersion).toHaveLength(0);
  });

  it('blocks on a 404 gap below the top version', async () => {
    const { deps, calls } = makeDeps({
      localVersion: async () => 1,
      storeComplete: async () => true,
      openZipStream: async (url) => {
        if (url.includes('/2.zip')) throw new MissingPatchError(url); // mid gap (top is 3)
        return oneChunk();
      },
    });
    expect(await runAssetUpdate(deps)).toBe('blocked');
    expect(calls.promote).toBe(0);
  });

  it('blocks (fail-closed) when the manifest fetch throws', async () => {
    const { deps } = makeDeps({
      fetchSource: async () => {
        throw new Error('offline');
      },
    });
    expect(await runAssetUpdate(deps)).toBe('blocked');
  });
});
