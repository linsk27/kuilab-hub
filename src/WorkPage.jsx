import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, DownloadSimple, UploadSimple, Trash, Check, LockSimple, CloudCheck, CloudSlash } from '@phosphor-icons/react';
import ThemeToggle from './ThemeToggle';
import { useTheme } from './theme';
import SiteNav from './SiteNav';
import { useRole, setRole } from './role';
import {
  clearWorkIdentity,
  hasPendingWork,
  localDay,
  markWorkSynced,
  markUnsyncedChanges,
  mergeWorkItems,
  parseWorkImport,
  readDraft,
  readLocalOnly,
  readWorkPass,
  readWorkState,
  saveDraft,
  saveLocalOnly,
  saveWork,
  saveWorkPass,
  todayKey,
  WORK_SCHEMA_VERSION,
} from './workStore';
import {
  requestWork,
  retryDelay,
  syncFailureKind,
  syncFailureMessage,
  toRemoteWorkItems,
} from './workSync';
import { buildWorkWeekReport, getWorkWeekRange } from './workReport';
import './work.css';

// #/work —— 上班时用的待办页。
//
// 本地优先：每次改动先写 localStorage（key: hub-work-v1），再防抖推去服务器。
// 服务器那边按「一句口令的 sha256」分空间，口令不对就是空列表；
// 所以换设备输入同一句就能接着用，忘了口令则只剩本机这一份。
//
// 删除是软删除（deleted: true）—— 多设备之间必须能传达"这条被删了"，
// 直接物理删除的话，另一台设备下次同步会把它重新插回来。

function hhmm(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

// 创建/完成时间的显示：和"这一页是哪天"同一天只给时分，跨天就带上「月/日」，
// 否则在 23 号那页看一条 24 号才勾掉的事，会读成 23 号 10:00。
function stampLabel(iso, base) {
  const day = localDay(iso);
  if (!day) return '—';
  const time = hhmm(iso);
  const sameDay = base === undefined ? day === todayKey() : day === base;
  if (sameDay) return time;
  const month = Number(day.slice(5, 7));
  const date = Number(day.slice(8, 10));
  return `${month}/${date} ${time}`;
}

function dayLabel(key) {
  const today = todayKey();
  const yest = todayKey(new Date(Date.now() - 86400000));
  if (key === today) return '今天';
  if (key === yest) return '昨天';
  const [, m, d] = key.split('-');
  return `${Number(m)} 月 ${Number(d)} 日`;
}

function nextStamp(items, id) {
  const previous = items
    .filter(item => item.id === id)
    .map(item => Date.parse(item.upd || ''))
    .filter(Number.isFinite);
  return new Date(Math.max(Date.now(), ...previous.map(value => value + 1))).toISOString();
}

export default function WorkPage() {
  const { theme, toggle } = useTheme();
  const role = useRole();
  const initialState = useRef(null);
  if (initialState.current === null) initialState.current = readWorkState();

  const [items, setItems] = useState(initialState.current.items);
  const [draft, setDraft] = useState(readDraft);
  // day 为空 = 全部（进页面默认看全部）；选了某天就只看那天。
  // pickMonth 只是月历翻到哪个月。
  const [pickMonth, setPickMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [day, setDay] = useState('');
  const [pass, setPass] = useState(readWorkPass);
  const [localOnly, setLocalOnly] = useState(readLocalOnly);
  const [draftPass, setDraftPass] = useState('');
  const [passError, setPassError] = useState('');
  const [sync, setSync] = useState('idle');   // idle | pulling | pushing | offline | error
  const [syncMessage, setSyncMessage] = useState('');
  const [actionError, setActionError] = useState('');
  const [storageError, setStorageError] = useState(() => (
    initialState.current.error
      ? initialState.current.source === 'backup'
        ? '主本机快照异常，已经从恢复副本载入。请重新修改一次以确认可以保存。'
        : '浏览器本地存储不可用，这次修改可能无法保留。'
      : ''
  ));
  const inputRef = useRef(null);
  const fileRef = useRef(null);
  const pushTimer = useRef(0);
  const retryTimer = useRef(0);
  const retryAttempt = useRef(0);
  const retryAction = useRef('pull');
  const syncLock = useRef(false);
  const mounted = useRef(true);
  const latest = useRef(items);
  const today = todayKey();

  const alive = useMemo(() => items.filter(item => !item.deleted), [items]);
  const locked = !pass && !localOnly;
  const pendingCount = useMemo(() => items.filter(item => item.pending).length, [items]);

  // ---- 同步 ----
  const persistLocally = next => {
    const result = saveWork(next);
    if (!result.ok) {
      setStorageError('本机保存失败，这次修改没有提交。请保留输入并检查浏览器存储空间。');
      return false;
    }
    latest.current = next;
    setItems(next);
    setStorageError(result.warning
      ? '主快照写入失败，但恢复副本已经保存。下次打开会从恢复副本读取。'
      : '');
    return true;
  };

  const queueRetry = (action, error) => {
    if (!pass || localOnly || !mounted.current) return;
    if (error?.retryable === false) {
      retryAttempt.current = 0;
      return;
    }
    retryAction.current = action;
    window.clearTimeout(retryTimer.current);
    const delay = retryDelay(retryAttempt.current);
    retryAttempt.current += 1;
    retryTimer.current = window.setTimeout(() => {
      if (!mounted.current || !pass || localOnly) return;
      if (action === 'push' && hasPendingWork(latest.current)) pushNow(latest.current);
      else pull();
    }, delay);
  };

  const pushNow = async list => {
    if (!pass || localOnly || syncLock.current) return;
    const currentList = Array.isArray(list) ? list : latest.current;
    const pendingItems = currentList.filter(item => item.pending);
    if (!pendingItems.length) return;

    syncLock.current = true;
    setSync('pushing');
    setSyncMessage('');
    try {
      const result = await requestWork('push', pass, {
        items: toRemoteWorkItems(pendingItems),
      });
      const accepted = Number(result?.count);
      if (Number.isFinite(accepted) && accepted < pendingItems.length) {
        setSync('error');
        setSyncMessage('云端保留了较新的版本，正在重新对账；本机改动没有丢失。');
        queueRetry('pull', { retryable: true });
        return;
      }
      const current = readWorkState().items;
      const cleared = markWorkSynced(current, pendingItems);
      if (persistLocally(cleared)) {
        retryAttempt.current = 0;
        setSync('idle');
        if (hasPendingWork(cleared)) schedulePush(cleared, 500);
      } else {
        setSync('error');
        setSyncMessage('云端已经收到，但本机状态没有写回。请先导出备份。');
      }
    } catch (error) {
      setSync(syncFailureKind(error));
      setSyncMessage(syncFailureMessage(error));
      queueRetry('push', error);
    } finally {
      syncLock.current = false;
    }
  };

  const schedulePush = (list, delay = 1200) => {
    if (!pass || localOnly || !hasPendingWork(list)) return;
    latest.current = list;
    window.clearTimeout(pushTimer.current);
    pushTimer.current = window.setTimeout(() => pushNow(latest.current), delay);
  };

  const pull = async () => {
    if (!pass || localOnly || syncLock.current) return;
    syncLock.current = true;
    setSync('pulling');
    setSyncMessage('');
    try {
      const data = await requestWork('pull', pass);
      const local = readWorkState().items;
      const remoteItems = data.items || [];
      const merged = markUnsyncedChanges(mergeWorkItems(local, remoteItems), remoteItems);
      if (persistLocally(merged)) {
        retryAttempt.current = 0;
        setSync('idle');
        // 本地新加的、或旧版本留下但云端没有的，都要补推。
        if (hasPendingWork(merged)) schedulePush(merged, 600);
      } else {
        setSync('error');
        setSyncMessage('云端读取成功，但本机保存失败，没有覆盖现有界面数据。');
      }
    } catch (error) {
      setSync(syncFailureKind(error));
      setSyncMessage(syncFailureMessage(error));
      queueRetry('pull', error);
    } finally {
      syncLock.current = false;
    }
  };

  const retryNow = () => {
    window.clearTimeout(retryTimer.current);
    retryAttempt.current = 0;
    setSyncMessage('');
    if (retryAction.current === 'push' && hasPendingWork(latest.current)) pushNow(latest.current);
    else pull();
  };

  useEffect(() => {
    if (pass && !localOnly) pull();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pass, localOnly]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      window.clearTimeout(pushTimer.current);
      window.clearTimeout(retryTimer.current);
    };
  }, []);

  // 切回这一页时补一次，免得两台设备之间长期各说各话
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === 'visible' && pass && !localOnly) pull(); };
    const onOnline = () => retryNow();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pass, localOnly]);

  // 另一标签页保存后立即刷新这一页，不在旧列表上继续覆盖。
  useEffect(() => {
    const refresh = () => {
      const state = readWorkState();
      latest.current = state.items;
      setItems(state.items);
      if (state.error) {
        setStorageError(state.source === 'backup'
          ? '主快照异常，已从恢复副本载入。'
          : '浏览器本地存储读取异常。');
      } else setStorageError('');
    };
    const onStorage = event => {
      if (!event.key || event.key === 'hub-work-v1' || event.key === 'hub-work-backup-v1') refresh();
    };
    window.addEventListener('hub:work', refresh);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('hub:work', refresh);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const open = useMemo(
    () => alive.filter(item => !item.done).sort((a, b) => (b.at || '').localeCompare(a.at || '')),
    [alive],
  );

  // day 为空时两栏都放全部：左栏所有没勾的，右栏所有勾掉的
  const dayOpen = useMemo(
    () => alive.filter(item => !item.done && (!day || localDay(item.at) === day))
      .sort((a, b) => (b.at || '').localeCompare(a.at || '')),
    [alive, day],
  );

  // 已完成只算「那天记下的、已经勾掉的」。一条待办只属于它被记下的那天，
  // 24 号勾掉 23 号写的，它仍然在 23 号，不重复出现在 24 号。
  const dayDone = useMemo(
    () => alive.filter(item => item.done && (!day || localDay(item.at) === day))
      .sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || '')),
    [alive, day],
  );

  // 更早还挂着没勾的。这一页只看当天，但漏在旧日子里的不能让它们悄悄消失，
  // 所以只在「待办」下面留一行指路，不把旧条目摊进来。
  const olderOpen = useMemo(
    () => open.filter(item => { const k = localDay(item.at); return day && k && k < day; }),
    [open, day],
  );
  const oldestOpenDay = olderOpen.length ? localDay(olderOpen[olderOpen.length - 1].at) : '';

  // 每天记下几条、其中勾掉几条。月历的深浅用这两个数：
  // 全勾完 = 浅，还有没勾 = 中，一半一半 = 深 —— 看颜色就知道那天收没收尾。
  const createdByDay = useMemo(() => {
    const map = new Map();
    alive.forEach(item => {
      const key = localDay(item.at);
      if (key) map.set(key, (map.get(key) || 0) + 1);
    });
    return map;
  }, [alive]);

  const doneOfCreatedByDay = useMemo(() => {
    const map = new Map();
    alive.forEach(item => {
      if (!item.done) return;
      const key = localDay(item.at);
      if (key) map.set(key, (map.get(key) || 0) + 1);
    });
    return map;
  }, [alive]);

  // 窄屏那个日期下拉的选项：今天 + 所有记过东西的日子，从新到旧
  const dayOptions = useMemo(() => {
    const keys = new Set([today, day, ...createdByDay.keys()]);
    return [...keys].sort((a, b) => b.localeCompare(a));
  }, [today, day, createdByDay]);

  // 月历格子：周一开头，前面用空位补齐；顺手数一下这个月有几天留下过东西
  const cal = useMemo(() => {
    const y = pickMonth.getFullYear();
    const m = pickMonth.getMonth();
    const lead = (new Date(y, m, 1).getDay() + 6) % 7;
    const total = new Date(y, m + 1, 0).getDate();
    const days = [];
    for (let i = 0; i < lead; i += 1) days.push('');
    let count = 0;
    for (let d = 1; d <= total; d += 1) {
      const key = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      days.push(key);
      if (createdByDay.get(key)) count += 1;
    }
    return { y, m, days, count };
  }, [pickMonth, createdByDay]);

  function commit(updater) {
    // 每次都从持久层取最新值；另一个标签页刚写入的数据不会被旧闭包覆盖。
    const current = readWorkState().items;
    const proposed = typeof updater === 'function' ? updater(current) : updater;
    const before = new Map(current.map(item => [item.id, item]));
    const next = proposed.map(item => {
      const previous = before.get(item.id);
      const changed = !previous
        || previous.upd !== item.upd
        || previous.text !== item.text
        || previous.done !== item.done
        || previous.deleted !== item.deleted;
      return changed ? { ...item, pending: true } : item;
    });
    if (!persistLocally(next)) return false;
    latest.current = next;
    setActionError('');
    schedulePush(next);
    return true;
  }

  // 选某一天：整页跟着走，月历也翻到那个月（窄屏下拉可能跨月）
  function selectDay(key) {
    setDay(key);
    const [y, m] = key.split('-').map(Number);
    setPickMonth(new Date(y, m - 1, 1));
  }

  function goToday() {
    const now = new Date();
    setDay(todayKey(now));
    setPickMonth(new Date(now.getFullYear(), now.getMonth(), 1));
  }

  const shiftMonth = step => setPickMonth(cur => new Date(cur.getFullYear(), cur.getMonth() + step, 1));

  function updateDraft(value) {
    setDraft(value);
    setActionError('');
    if (!saveDraft(value)) {
      setStorageError('输入草稿也无法保存到本机。请不要关闭页面，先复制内容。');
    }
  }

  function add(event) {
    event.preventDefault();
    const text = draft.trim();
    if (!text) { inputRef.current?.focus(); return; }
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const saved = commit(current => {
      const now = nextStamp(current, id);
      return [{ id, text, done: false, deleted: false, at: now, doneAt: null, upd: now }, ...current];
    });
    if (!saved) {
      inputRef.current?.focus();
      return;
    }
    setDraft('');
    saveDraft('');
    inputRef.current?.focus();
  }

  function toggleDone(id) {
    commit(current => {
      const now = nextStamp(current, id);
      return current.map(item => (item.id === id
        ? { ...item, done: !item.done, doneAt: item.done ? null : now, upd: now }
        : item));
    });
  }

  function remove(id) {
    commit(current => {
      const now = nextStamp(current, id);
      return current.map(item => (item.id === id ? { ...item, deleted: true, upd: now } : item));
    });
  }

  function unlock(event) {
    event.preventDefault();
    const value = draftPass.trim();
    if (value.length < 6) { setPassError('至少要 6 个字符，长一点才安全'); return; }
    if (!saveWorkPass(value)) {
      setStorageError('口令这次可以使用，但浏览器无法保存它；刷新后需要重新输入。');
    }
    setPass(value);
    setPassError('');
    setDraftPass('');
  }

  function useLocalOnly() {
    if (!saveLocalOnly(true)) {
      setStorageError('无法保存“仅本机”设置；关闭页面后需要重新选择。');
    }
    setLocalOnly(true);
  }

  function signOut() {
    clearWorkIdentity();
    window.clearTimeout(pushTimer.current);
    window.clearTimeout(retryTimer.current);
    setLocalOnly(false);
    setPass('');
    setSync('idle');
    setSyncMessage('');
  }

  function exportAll() {
    const snapshot = {
      version: WORK_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      items,
    };
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `work-backup-${today}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function exportWeek() {
    const now = new Date();
    const range = getWorkWeekRange(now);
    const report = buildWorkWeekReport(items, now);
    const blob = new Blob([`${report}\n`], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `work-week-${range.startKey}_${range.endKey}.md`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function importAll(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = parseWorkImport(reader.result);
        if (!imported.length) throw new Error('empty_import');
        const saved = commit(current => mergeWorkItems(current, imported));
        if (saved) setActionError('');
      } catch {
        setActionError('这个备份文件无法识别，请选择工作台导出的 JSON 文件。');
      }
    };
    reader.readAsText(file);
  }

  const rows = (list, done) => (
    <ul className="wk-list">
      {list.map(item => (
        <li className={`wk-item${done ? ' is-done' : ''}`} key={item.id}>
          <button
            type="button"
            className="wk-check"
            onClick={() => toggleDone(item.id)}
            aria-pressed={done}
            aria-label={done ? `撤销完成：${item.text}` : `完成：${item.text}`}
          >
            {done && <Check size={11} weight="bold" aria-hidden="true" />}
          </button>
          <span className="wk-text">{item.text}</span>
          <span className="wk-meta">
            <span className="wk-stamp">建 {stampLabel(item.at, day)}</span>
            {done && <span className="wk-stamp is-done-at">完 {stampLabel(item.doneAt, day)}</span>}
          </span>
          <button type="button" className="wk-del" onClick={() => remove(item.id)} aria-label={`删除：${item.text}`}>
            <Trash size={13} weight="light" aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );

  const syncLabel = storageError ? '本机保存需检查'
    : localOnly ? (pendingCount ? `仅本机 · ${pendingCount} 条待同步` : '仅本机 · 已保存')
      : sync === 'pulling' ? '正在取云端…'
        : sync === 'pushing' ? '正在存入云端…'
          : sync === 'offline' ? '离线 · 本机已保存'
            : sync === 'error' ? '云端未同步 · 本机已保存'
              : pendingCount ? `本机已保存 · ${pendingCount} 条待同步`
                : '本机已保存';
  const syncTone = storageError ? 'error' : sync;
  const notice = storageError
    || actionError
    || ((sync === 'offline' || sync === 'error') ? syncMessage : '');

  return (
    <div className="page uses-page">
      <main className="uses-sheet work-sheet">
        <header className="uses-head">
          <div className="uses-bar">
            <a className="uses-back" href="#/">
              <ArrowLeft size={14} weight="light" aria-hidden="true" />
              回到首页
            </a>
            <SiteNav current="Work" />
          </div>
          <div className="uses-top">
            <span className="uses-kicker">10 — Work</span>
            <span className="uses-meta">
              {/* 数字已经在标签上，这里只说状态，别重复一遍 */}
              {role === 'guest' ? '访客' : locked ? '还没开锁' : open.length ? `共 ${open.length} 件没做完` : '手上没有待办'}
            </span>
          </div>
          <h1>
            {role === 'guest' ? '这一页是私人的'
              : day ? (day === today ? '今天做点什么' : '那天做了什么')
                : '记下的都在这儿'}
          </h1>
          <p className="uses-lede">
            {role === 'guest'
              ? '这一页只对站主开放。访客看到的是一个空房间 —— 不过你可以回去重新认一下身份。'
              : locked
                ? '先给这份清单上一把锁。开锁之后待办会存到云端，换一台设备输入同一句就能接着用。'
                : day
                  ? '这天记下的，和这天勾掉的。'
                  : '左边点哪天就只看哪天；不选，就是全部。'}
          </p>
        </header>

        <div className="wk-layout">
          {/* 左栏日期索引：纸面左边原来空着一大条，正好放一张月历。
              有记录的日子点一个小点，点一天就去那天；窄屏没有这栏，改用「已完成」里的日期下拉。 */}
          {role !== 'guest' && !locked && (
            <nav className="wk-side" aria-label="选择日期">
              <div className="wk-side-head">
                <span className="wk-side-title">日期</span>
                <span className="wk-side-nav">
                  <button type="button" onClick={() => shiftMonth(-1)} aria-label="上个月">‹</button>
                  <button
                    type="button"
                    className="wk-side-month"
                    onClick={() => { const d = new Date(); setPickMonth(new Date(d.getFullYear(), d.getMonth(), 1)); }}
                    title="回到本月"
                  >
                    {cal.y}.{String(cal.m + 1).padStart(2, '0')}
                  </button>
                  <button type="button" onClick={() => shiftMonth(1)} aria-label="下个月">›</button>
                </span>
              </div>

              <div className="wk-cal">
                {['一', '二', '三', '四', '五', '六', '日'].map(w => (
                  <span className="wk-cal-w" key={w} aria-hidden="true">{w}</span>
                ))}
                {cal.days.map((key, index) => {
                  if (!key) return <span className="wk-cal-gap" key={`gap-${index}`} aria-hidden="true" />;
                  const made = createdByDay.get(key) || 0;
                  const did = doneOfCreatedByDay.get(key) || 0;
                  // 三档深浅按"那天记下的收没收尾"：都勾完 = 浅，还有没勾 = 中，一半一半 = 深
                  const level = !made ? 0 : did === made ? 1 : did === 0 ? 2 : 3;
                  const isOn = key === day;
                  const marks = made ? `记下 ${made} 件，勾掉 ${did} 件` : '';
                  return (
                    <button
                      type="button"
                      key={key}
                      className={`wk-cal-d${level ? ` lv${level}` : ''}${key === today ? ' is-today' : ''}${isOn ? ' is-on' : ''}`}
                      onClick={() => selectDay(key)}
                      aria-pressed={isOn}
                      aria-label={`${dayLabel(key)}${marks ? `，${marks}` : ''}`}
                      title={`${dayLabel(key)}${marks ? ` · ${marks}` : ''}`}
                    >
                      {Number(key.slice(8))}
                    </button>
                  );
                })}
              </div>

              {/* 三档深浅要说清楚，不然只看得出"有深有浅" */}
              <div className="wk-side-key">
                <span><i className="wk-key lv1" aria-hidden="true" />都勾完</span>
                <span><i className="wk-key lv2" aria-hidden="true" />有没勾</span>
                <span><i className="wk-key lv3" aria-hidden="true" />各半</span>
              </div>

              <div className="wk-side-foot">
                <div className="wk-side-picks" role="group" aria-label="看哪一段">
                  <button
                    type="button"
                    className={`wk-side-all${!day ? ' is-on' : ''}`}
                    onClick={() => setDay('')}
                    aria-pressed={!day}
                  >
                    全部
                  </button>
                  <button
                    type="button"
                    className={`wk-side-all${day === today ? ' is-on' : ''}`}
                    onClick={goToday}
                    aria-pressed={day === today}
                  >
                    今天
                  </button>
                </div>
                <span className="wk-side-count">本月 {cal.count} 天记过</span>
              </div>
            </nav>
          )}

          <div className="wk-main">
        {role === 'guest' ? (
          <div className="wk-guest">
            <p className="wk-guest-title">这是 Linda 的私人待办</p>
            <p className="wk-guest-text">
              访客进来只会看到这一页空房间。如果你想记自己的事，回去重新认一下身份，
              用一句只有你知道的话给自己开一页。
            </p>
            <div className="wk-guest-actions">
              <a className="wk-add-btn" href="#/">回首页</a>
              <button
                type="button"
                className="wk-lock-skip"
                onClick={() => { setRole(''); window.location.hash = '#/'; }}
              >
                我是 Linda
              </button>
            </div>
          </div>
        ) : locked ? (
          <form className="wk-lock" onSubmit={unlock}>
            <label className="wk-lock-label" htmlFor="wk-pass">空间口令 · 一句只有你知道的话</label>
            <div className="wk-lock-row">
              <input
                id="wk-pass"
                type="password"
                value={draftPass}
                onChange={event => { setDraftPass(event.target.value); setPassError(''); }}
                placeholder="至少 6 个字符，第一次输就是设置"
                autoComplete="new-password"
              />
              <button type="submit" className="wk-add-btn">开锁</button>
            </div>
            {passError && <p className="wk-error" role="alert">{passError}</p>}
            <p className="wk-lock-note">
              这句就是你的<b>空间名</b>：同一句进同一份清单，<b>换一句就是一个空白的新空间</b>，
              旧的那份还在，只是要原来那句才进得去。服务器只存它的哈希、不存原文；
              忘了就找不回云端那份 —— 本机还留着一份，可以先导出。
            </p>
            <button type="button" className="wk-lock-skip" onClick={useLocalOnly}>
              先只用这台设备，不同步
            </button>
          </form>
        ) : (
          <>
            {/* 全部模式下随时能写；翻到过去某天时只让看 */}
            {!day || day === today ? (
              <form className="wk-add" onSubmit={add}>
                <input
                  ref={inputRef}
                  value={draft}
                  onChange={event => updateDraft(event.target.value)}
                  placeholder="写一件事，回车记到今天"
                  aria-label="新的待办"
                  maxLength={160}
                  autoComplete="off"
                />
                <button type="submit" className="wk-add-btn">加上</button>
              </form>
            ) : (
              <div className="wk-daybar">
                <span>这天只翻看，不加新条目</span>
                <button type="button" onClick={goToday}>回到今天</button>
              </div>
            )}

            {/* 窄屏没有月历：这一行下拉换日子，第一项就是「全部」 */}
            <label className="wk-date-pick">
              <span>看哪天</span>
              <select
                value={day}
                onChange={event => (event.target.value ? selectDay(event.target.value) : setDay(''))}
                aria-label="选择日期"
              >
                <option value="">全部</option>
                {dayOptions.map(key => (
                  <option key={key} value={key}>{dayLabel(key)}</option>
                ))}
              </select>
              <i aria-hidden="true">▾</i>
            </label>

            {notice && (
              <div className={`wk-offline${storageError ? ' is-storage' : ''}`} role={storageError ? 'alert' : 'status'}>
                <span>{notice}</span>
                {!localOnly && !storageError && (sync === 'offline' || sync === 'error') && (
                  <button type="button" onClick={retryNow}>
                    立即重试
                  </button>
                )}
              </div>
            )}

            {/* 两栏并排：左边还没勾的，右边勾掉的；不选日期就是全部 */}
            <div className="wk-groups">
              <section className="wk-group">
                <div className="wk-group-head"><span>待办</span><b>{dayOpen.length}</b></div>
                {dayOpen.length
                  ? rows(dayOpen, false)
                  : <p className="wk-empty">
                      {!day
                        ? '手上没有待办。上面写好回车，就记上一条。'
                        : day === today
                          ? '今天还没有待办。上面写好回车，就加到今天。'
                          : '这天没有留下待办。'}
                    </p>}
                {day && olderOpen.length > 0 && (
                  <button type="button" className="wk-older" onClick={() => selectDay(oldestOpenDay)}>
                    更早还有 {olderOpen.length} 件没勾 · 最早在 {dayLabel(oldestOpenDay)}
                  </button>
                )}
              </section>

              <section className="wk-group">
                <div className="wk-group-head"><span>已完成</span><b>{dayDone.length}</b></div>
                {dayDone.length
                  ? rows(dayDone, true)
                  : <p className="wk-empty">
                      {!day
                        ? '还没有勾掉的事。勾一条，它就会落到这里。'
                        : day === today
                          ? '今天还没勾掉任何一条。'
                          : '这天没有勾掉任何一条。'}
                    </p>}
              </section>
            </div>

          </>
        )}
          </div>
        </div>

        {role !== 'guest' && !locked && (
          <footer className="uses-foot">
            <span className="wk-foot-left">
              <span className={`wk-sync is-${syncTone}${localOnly ? ' is-local' : ''}`}>
                {(localOnly || storageError || sync === 'offline' || sync === 'error')
                  ? <CloudSlash size={11} weight="light" aria-hidden="true" />
                  : <CloudCheck size={11} weight="light" aria-hidden="true" />}
                {syncLabel}
              </span>
              <button type="button" className="wk-foot-btn" onClick={exportAll}>
                <DownloadSimple size={12} weight="light" aria-hidden="true" />备份全部
              </button>
              <button type="button" className="wk-foot-btn" onClick={exportWeek}>
                <DownloadSimple size={12} weight="light" aria-hidden="true" />导出本周
              </button>
              <button type="button" className="wk-foot-btn" onClick={() => fileRef.current?.click()}>
                <UploadSimple size={12} weight="light" aria-hidden="true" />导入
              </button>
              <input ref={fileRef} type="file" accept="application/json,.json" onChange={importAll} hidden />
              <button type="button" className="wk-foot-btn" onClick={signOut}>
                <LockSimple size={12} weight="light" aria-hidden="true" />换一把锁
              </button>
            </span>
            <span className="uses-foot-right">
              <a className="wk-foot-link" href="#/uses">这站怎么搭的 <ArrowUpRight size={11} weight="light" aria-hidden="true" /></a>
              <ThemeToggle theme={theme} onToggle={toggle} />
            </span>
          </footer>
        )}
      </main>
    </div>
  );
}
