import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WORK_BACKUP_KEY,
  WORK_KEY,
  markUnsyncedChanges,
  markWorkSynced,
  mergeWorkItems,
  parseWorkImport,
  readDraft,
  readWorkState,
  saveDraft,
  saveWork,
} from '../src/workStore.js';

const OLD_TIME = '2026-11-30T02:00:00.000Z';
const NEW_TIME = '2026-12-03T02:00:00.000Z';

function memoryStorage(initial = {}, blockedKeys = []) {
  const data = new Map(Object.entries(initial));
  const blocked = new Set(blockedKeys);
  return {
    getItem(key) {
      if (blocked.has(`read:${key}`)) throw new Error('read_blocked');
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      if (blocked.has(key)) throw new Error('write_blocked');
      data.set(key, String(value));
    },
    removeItem(key) {
      data.delete(key);
    },
    raw(key) {
      return data.get(key);
    },
  };
}

function item(overrides = {}) {
  return {
    id: 'item-1',
    text: '整理工作台',
    done: false,
    deleted: false,
    at: OLD_TIME,
    doneAt: null,
    upd: OLD_TIME,
    ...overrides,
  };
}

test('读取旧版数组并补上同步时间戳', () => {
  const storage = memoryStorage({
    [WORK_KEY]: JSON.stringify([{ ...item(), upd: undefined, ignored: 'field' }]),
  });

  const state = readWorkState(storage);

  assert.equal(state.source, 'primary');
  assert.equal(state.items.length, 1);
  assert.equal(state.items[0].upd, OLD_TIME);
  assert.equal('ignored' in state.items[0], false);
});

test('主快照较旧时读取恢复副本并修回主槽位', () => {
  const oldRaw = JSON.stringify({
    version: 2,
    savedAt: OLD_TIME,
    items: [item({ text: '旧快照' })],
  });
  const newRaw = JSON.stringify({
    version: 2,
    savedAt: NEW_TIME,
    items: [item({ text: '恢复副本' })],
  });
  const storage = memoryStorage({
    [WORK_KEY]: oldRaw,
    [WORK_BACKUP_KEY]: newRaw,
  });

  const state = readWorkState(storage);

  assert.equal(state.source, 'backup');
  assert.equal(state.items[0].text, '恢复副本');
  assert.equal(storage.raw(WORK_KEY), newRaw);
});

test('主快照损坏时从恢复副本读取并报告异常', () => {
  const newRaw = JSON.stringify({
    version: 2,
    savedAt: NEW_TIME,
    items: [item()],
  });
  const storage = memoryStorage({
    [WORK_KEY]: '{broken-json',
    [WORK_BACKUP_KEY]: newRaw,
  });

  const state = readWorkState(storage);

  assert.equal(state.source, 'backup');
  assert.equal(state.error, 'invalid_work_snapshot');
  assert.equal(state.items.length, 1);
  assert.equal(storage.raw(WORK_KEY), newRaw);
});

test('两份快照都写不进去时返回失败而不是假装成功', () => {
  const storage = memoryStorage({}, [WORK_KEY, WORK_BACKUP_KEY]);

  const result = saveWork([item()], storage, {
    now: new Date(NEW_TIME),
    notify: false,
  });

  assert.equal(result.ok, false);
  assert.equal(result.error, 'storage_write_failed');
  assert.equal(readWorkState(storage).items.length, 0);
});

test('主槽位失败但恢复副本成功时仍可恢复', () => {
  const storage = memoryStorage({}, [WORK_KEY]);

  const result = saveWork([item()], storage, {
    now: new Date(NEW_TIME),
    notify: false,
  });

  assert.equal(result.ok, true);
  assert.equal(result.warning, 'primary_write_failed');
  assert.equal(readWorkState(storage).source, 'backup');
  assert.equal(readWorkState(storage).items[0].id, 'item-1');
});

test('读取 API 失败会暴露存储异常', () => {
  const storage = memoryStorage({}, [`read:${WORK_KEY}`, `read:${WORK_BACKUP_KEY}`]);

  const state = readWorkState(storage);

  assert.equal(state.source, 'empty');
  assert.equal(state.error, 'storage_read_failed');
});

test('pull 读到同一远端版本时清除已经确认的待同步标记', () => {
  const local = item({ pending: true });
  const remote = item({ pending: false });

  const merged = mergeWorkItems([local], [remote]);
  const reconciled = markUnsyncedChanges(merged, [remote], NEW_TIME);

  assert.equal(reconciled[0].pending, false);
  assert.equal(reconciled[0].syncedAt, NEW_TIME);
});

test('database 的 +00:00 时间格式与浏览器 ISO 时间视为同一版本', () => {
  const local = item({ pending: true });
  const remote = item({
    at: '2026-11-30T02:00:00+00:00',
    upd: '2026-11-30T02:00:00+00:00',
    pending: false,
  });

  const merged = mergeWorkItems([local], [remote]);
  const reconciled = markUnsyncedChanges(merged, [remote], NEW_TIME);

  assert.equal(reconciled[0].pending, false);
  assert.equal(reconciled[0].syncedAt, NEW_TIME);
});

test('本地新版本与云端新版本仍按时间戳合并', () => {
  const local = item({
    text: '本地新文本',
    upd: '2026-12-03T03:00:00.000Z',
    pending: true,
  });
  const remoteTombstone = item({
    deleted: true,
    upd: '2026-12-03T04:00:00.000Z',
    pending: false,
  });

  const merged = mergeWorkItems([local], [remoteTombstone]);

  assert.equal(merged.length, 1);
  assert.equal(merged[0].deleted, true);
  assert.equal(merged[0].upd, remoteTombstone.upd);
});

test('只清除与发送快照完全一致的待同步标记', () => {
  const sent = item({ pending: true });
  const unchanged = item({ id: 'item-2', pending: true });
  const changedAfterSend = { ...sent, text: '发送后又被修改' };

  const result = markWorkSynced([changedAfterSend, unchanged], [sent, unchanged], NEW_TIME);

  assert.equal(result[0].pending, true);
  assert.equal(result[1].pending, false);
  assert.equal(result[1].syncedAt, NEW_TIME);
});

test('导入兼容旧数组和新版备份，并拒绝损坏文件', () => {
  const legacy = parseWorkImport(JSON.stringify([item()]));
  const versioned = parseWorkImport(JSON.stringify({
    version: 2,
    items: [item({ id: 'item-2' })],
  }));

  assert.equal(legacy[0].id, 'item-1');
  assert.equal(versioned[0].id, 'item-2');
  assert.throws(() => parseWorkImport('{broken-json'), /invalid_work_snapshot/);
});

test('输入草稿可以跨刷新保留和清除', () => {
  const originalWindow = globalThis.window;
  const storage = memoryStorage();
  globalThis.window = { localStorage: storage };
  try {
    assert.equal(saveDraft('还没写完'), true);
    assert.equal(readDraft(), '还没写完');
    assert.equal(saveDraft(''), true);
    assert.equal(readDraft(), '');
  } finally {
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
  }
});
