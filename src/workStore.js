// 工作台的数据边界：页面只通过这里读写，避免各组件各自处理 localStorage。

export const WORK_KEY = 'hub-work-v1';
export const WORK_BACKUP_KEY = 'hub-work-backup-v1';
export const WORK_PASS_KEY = 'hub-work-pass';
export const WORK_LOCAL_ONLY_KEY = 'hub-work-local';
export const WORK_DRAFT_KEY = 'hub-work-draft-v1';
export const WORK_SCHEMA_VERSION = 2;

export function todayKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function localDay(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : todayKey(d);
}

export function stampOf(item) {
  return new Date(item?.upd || item?.doneAt || item?.at || 0).getTime() || 0;
}

function browserStorage() {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

function normalizeItem(item) {
  if (!item || typeof item !== 'object' || typeof item.text !== 'string') return null;
  const id = String(item.id || '').trim().slice(0, 64);
  if (!id) return null;

  const at = typeof item.at === 'string' && item.at ? item.at : new Date().toISOString();
  const upd = typeof item.upd === 'string' && item.upd ? item.upd : at;
  const doneAt = typeof item.doneAt === 'string' && item.doneAt ? item.doneAt : null;
  return {
    id,
    text: item.text.slice(0, 500),
    at,
    done: Boolean(item.done),
    deleted: Boolean(item.deleted),
    doneAt,
    upd,
    pending: Boolean(item.pending),
    ...(typeof item.syncedAt === 'string' && item.syncedAt ? { syncedAt: item.syncedAt } : {}),
  };
}

export function normalizeWorkItems(value) {
  if (!Array.isArray(value)) return [];
  const map = new Map();
  value.forEach(raw => {
    const item = normalizeItem(raw);
    if (item) map.set(item.id, item);
  });
  return [...map.values()];
}

function parseSnapshot(raw) {
  if (!raw) return null;
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('invalid_work_snapshot');
  }
  if (Array.isArray(parsed)) {
    return {
      items: normalizeWorkItems(parsed),
      savedAt: '',
    };
  }
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.items)) {
    throw new Error('invalid_work_snapshot');
  }
  return {
    items: normalizeWorkItems(parsed.items),
    savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : '',
  };
}

function safeParseSnapshot(raw) {
  try {
    return { snapshot: parseSnapshot(raw), error: '' };
  } catch (error) {
    return { snapshot: null, error: String(error?.message || 'parse_error') };
  }
}

function snapshotTime(snapshot) {
  const value = Date.parse(snapshot?.savedAt || '');
  return Number.isFinite(value) ? value : 0;
}

// 主快照和恢复副本都读；取较新的那一份。旧版直接存数组也能继续读。
export function readWorkState(storage = browserStorage()) {
  if (!storage) {
    return {
      items: [],
      source: 'unavailable',
      savedAt: '',
      error: 'storage_unavailable',
    };
  }

  let primaryRaw = null;
  let backupRaw = null;
  let storageReadError = '';
  try { primaryRaw = storage.getItem(WORK_KEY); } catch { storageReadError = 'storage_read_failed'; }
  try { backupRaw = storage.getItem(WORK_BACKUP_KEY); } catch { storageReadError = 'storage_read_failed'; }

  const primary = safeParseSnapshot(primaryRaw);
  const backup = safeParseSnapshot(backupRaw);
  const candidates = [];
  if (primary.snapshot) candidates.push({ ...primary.snapshot, source: 'primary', raw: primaryRaw });
  if (backup.snapshot) candidates.push({ ...backup.snapshot, source: 'backup', raw: backupRaw });

  if (!candidates.length) {
    return {
      items: [],
      source: 'empty',
      savedAt: '',
      error: storageReadError || primary.error || backup.error || '',
    };
  }

  candidates.sort((a, b) => snapshotTime(b) - snapshotTime(a));
  const best = candidates[0];

  // 主快照损坏或落后时，顺手从恢复副本修回来；修不回来也不影响本次读取。
  if (best.source === 'backup' && backupRaw) {
    try { storage.setItem(WORK_KEY, backupRaw); } catch { /* best effort */ }
  }

  return {
    items: best.items,
    source: best.source,
    savedAt: best.savedAt,
    error: storageReadError || primary.error || backup.error || '',
  };
}

// 返回结果而不是吞错：页面只有拿到 ok 才能清空输入框或更新界面。
export function saveWork(items, storage = browserStorage(), { now = new Date(), notify = true } = {}) {
  if (!storage) return { ok: false, error: 'storage_unavailable' };

  const normalized = normalizeWorkItems(items);
  const snapshot = {
    version: WORK_SCHEMA_VERSION,
    savedAt: now.toISOString(),
    items: normalized,
  };
  let raw;
  try {
    raw = JSON.stringify(snapshot);
  } catch {
    return { ok: false, error: 'snapshot_serialize_failed' };
  }
  let backupOk = false;
  let primaryOk = false;

  // 先留恢复副本，再写主快照。任意一份写成功，下一次启动都能读回来。
  try {
    storage.setItem(WORK_BACKUP_KEY, raw);
    backupOk = true;
  } catch { /* try primary */ }
  try {
    storage.setItem(WORK_KEY, raw);
    primaryOk = true;
  } catch { /* report below */ }

  if (!backupOk && !primaryOk) {
    return { ok: false, error: 'storage_write_failed' };
  }

  if (notify && typeof window !== 'undefined') {
    window.dispatchEvent(new Event('hub:work'));
  }
  return {
    ok: true,
    savedAt: snapshot.savedAt,
    primaryOk,
    backupOk,
    warning: primaryOk ? '' : 'primary_write_failed',
  };
}

function sameInstant(left, right) {
  if (!left && !right) return true;
  if (!left || !right) return false;
  const leftTime = Date.parse(left);
  const rightTime = Date.parse(right);
  return Number.isFinite(leftTime) && leftTime === rightTime;
}

function sameWorkVersion(left, right) {
  return Boolean(left && right)
    && left.id === right.id
    && left.text === right.text
    && left.done === right.done
    && left.deleted === right.deleted
    && sameInstant(left.at, right.at)
    && sameInstant(left.doneAt, right.doneAt)
    && sameInstant(left.upd, right.upd);
}

export function mergeWorkItems(localItems, remoteItems) {
  const map = new Map();
  [...normalizeWorkItems(localItems), ...normalizeWorkItems(remoteItems)].forEach(item => {
    const prev = map.get(item.id);
    if (!prev) {
      map.set(item.id, item);
      return;
    }
    const prevTime = stampOf(prev);
    const nextTime = stampOf(item);
    if (nextTime > prevTime) {
      map.set(item.id, item);
      return;
    }
    // 同一时间戳时保留本地待同步标记，避免一次 pull 把“还没推上去”弄丢。
    if (nextTime === prevTime && prev.pending && !item.pending) return;
    if (nextTime === prevTime) map.set(item.id, item);
  });
  return [...map.values()];
}

export function markUnsyncedChanges(localItems, remoteItems, syncedAt = new Date().toISOString()) {
  const remote = new Map(normalizeWorkItems(remoteItems).map(item => [item.id, item]));
  return normalizeWorkItems(localItems).map(item => {
    const remoteItem = remote.get(item.id);
    if (!remoteItem) {
      return { ...item, pending: true };
    }
    if (stampOf(item) > stampOf(remoteItem)) {
      return { ...item, pending: true };
    }
    // pull 读到了同一版本的远端行，说明此前那次 push 已经落库，可以清掉标记。
    if (sameWorkVersion(item, remoteItem)) {
      return item.pending ? { ...item, pending: false, syncedAt } : item;
    }
    if (stampOf(item) < stampOf(remoteItem)) {
      return { ...remoteItem, pending: false, syncedAt };
    }
    // 同一毫秒但内容不同：宁可多推一次，也不误清待同步状态。
    return { ...item, pending: true };
  });
}

export function markWorkSynced(items, sentItems, syncedAt = new Date().toISOString()) {
  const sent = new Map(normalizeWorkItems(sentItems).map(item => [item.id, item]));
  return normalizeWorkItems(items).map(item => {
    if (!item.pending || !sameWorkVersion(item, sent.get(item.id))) return item;
    return { ...item, pending: false, syncedAt };
  });
}

export function hasPendingWork(items) {
  return normalizeWorkItems(items).some(item => item.pending);
}

export function readWorkPass() {
  const storage = browserStorage();
  if (!storage) return '';
  try { return storage.getItem(WORK_PASS_KEY) || ''; } catch { return ''; }
}

export function saveWorkPass(value) {
  const storage = browserStorage();
  if (!storage) return false;
  try {
    storage.setItem(WORK_PASS_KEY, value);
    return true;
  } catch {
    return false;
  }
}

export function readLocalOnly() {
  const storage = browserStorage();
  if (!storage) return false;
  try { return storage.getItem(WORK_LOCAL_ONLY_KEY) === '1'; } catch { return false; }
}

export function saveLocalOnly(value) {
  const storage = browserStorage();
  if (!storage) return false;
  try {
    if (value) storage.setItem(WORK_LOCAL_ONLY_KEY, '1');
    else storage.removeItem(WORK_LOCAL_ONLY_KEY);
    return true;
  } catch {
    return false;
  }
}

export function clearWorkIdentity() {
  const storage = browserStorage();
  if (!storage) return false;
  try {
    storage.removeItem(WORK_PASS_KEY);
    storage.removeItem(WORK_LOCAL_ONLY_KEY);
    return true;
  } catch {
    return false;
  }
}

export function readDraft() {
  const storage = browserStorage();
  if (!storage) return '';
  try { return storage.getItem(WORK_DRAFT_KEY) || ''; } catch { return ''; }
}

export function saveDraft(value) {
  const storage = browserStorage();
  if (!storage) return false;
  try {
    if (value) storage.setItem(WORK_DRAFT_KEY, String(value).slice(0, 500));
    else storage.removeItem(WORK_DRAFT_KEY);
    return true;
  } catch {
    return false;
  }
}

export function parseWorkImport(raw) {
  const snapshot = parseSnapshot(String(raw || ''));
  return normalizeWorkItems(snapshot?.items || []);
}

// 组件层仍需要“没删除的清单”；恢复、同步时必须使用 readWorkState().items。
export function readWork() {
  return readWorkState().items.filter(item => !item.deleted);
}

export function todayDone(items = readWork()) {
  const today = todayKey();
  return items
    .filter(item => item.done && localDay(item.doneAt) === today)
    .sort((a, b) => String(b.doneAt || '').localeCompare(String(a.doneAt || '')));
}

export function openItems(items = readWork()) {
  return items.filter(item => !item.done);
}
