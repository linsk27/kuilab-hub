// 服务端最多做两轮 12 秒上游请求（约 24.25 秒），浏览器再留 3.75 秒给
// Vercel 返回 JSON。三层预算从内到外递增，内层重试不会先被外层掐断。
export const WORK_REQUEST_TIMEOUT_MS = 28000;
const RETRY_DELAYS_MS = [4000, 8000, 16000, 30000];

function requestError(message, fields = {}) {
  const error = new Error(message);
  Object.assign(error, fields);
  return error;
}

export function toRemoteWorkItems(items) {
  return items.map(item => ({
    id: item.id,
    text: item.text,
    done: Boolean(item.done),
    deleted: Boolean(item.deleted),
    at: item.at,
    doneAt: item.doneAt || '',
    upd: item.upd,
  }));
}

export async function requestWork(
  action,
  pass,
  payload = {},
  { fetchImpl = globalThis.fetch, timeoutMs = WORK_REQUEST_TIMEOUT_MS } = {},
) {
  const controller = typeof AbortController === 'undefined' ? null : new AbortController();
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  let response;
  let text;
  try {
    response = await fetchImpl('/api/work', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, payload: { pass, ...payload } }),
      cache: 'no-store',
      signal: controller?.signal,
    });
    text = await response.text();
  } catch (error) {
    const aborted = error?.name === 'AbortError' || /abort|timeout/i.test(String(error?.message || ''));
    throw requestError(aborted ? 'sync_timeout' : 'sync_network', {
      name: aborted ? 'TimeoutError' : 'NetworkError',
      code: aborted ? 'timeout' : 'network',
      retryable: true,
      cause: error,
    });
  } finally {
    if (timer) clearTimeout(timer);
  }

  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* mapped below */ }

  if (!response.ok || !data?.ok) {
    const invalidResponse = !data
      || typeof data !== 'object'
      || (!data.ok && typeof data.error !== 'string');
    const code = String(data?.error || (invalidResponse ? 'invalid_response' : `work_${response.status}`));
    throw requestError(code, {
      code,
      status: response.status,
      retryable: response.status === 408
        || response.status === 429
        || response.status >= 500
        || code === 'upstream_unavailable'
        || code === 'upstream_timeout'
        || invalidResponse,
    });
  }

  return data;
}

export function syncFailureKind(error) {
  if (error?.name === 'TimeoutError' || error?.code === 'timeout') return 'offline';
  if (error?.code === 'network') return 'offline';
  return 'error';
}

export function syncFailureMessage(error) {
  const code = String(error?.code || '');
  if (code === 'timeout' || error?.name === 'TimeoutError') {
    return '云端响应超时。记录已经保存在本机，联网稳定后会自动重试。';
  }
  if (code === 'network') {
    return '暂时连不上云端。记录已经保存在本机，网络恢复后会自动补传。';
  }
  if (code === 'bad_pass' || code === 'weak_pass') return '空间口令无效，云端同步已暂停。';
  if (code === 'origin_not_allowed') return '当前域名没有云端访问权限，已保留本机数据。';
  if (code === 'upstream_unavailable' || code === 'upstream_timeout') {
    return '云端代理暂时不可用。记录已经保存在本机，稍后会自动重试。';
  }
  if (code === 'payload_too_large') return '这次同步的数据太大，已保留本机数据，请先导出备份。';
  if (error?.retryable === false) {
    return '云端没有接受这次同步。记录已经保存在本机，请检查后手动重试。';
  }
  return '这次没有同步上。记录已经保存在本机，稍后会继续重试。';
}

export function retryDelay(attempt) {
  const index = Math.max(0, Math.min(RETRY_DELAYS_MS.length - 1, Number(attempt) || 0));
  return RETRY_DELAYS_MS[index];
}
