import test from 'node:test';
import assert from 'node:assert/strict';
import {
  requestWork,
  retryDelay,
  syncFailureKind,
  syncFailureMessage,
  toRemoteWorkItems,
} from '../src/workSync.js';

function response(body, status = 200) {
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

test('请求把动作、口令和负载放进同一个 POST', async () => {
  let captured;
  const data = await requestWork(
    'push',
    'secret-pass',
    { items: [{ id: '1' }] },
    {
      timeoutMs: 1000,
      fetchImpl: async (url, options) => {
        captured = { url, options };
        return response({ ok: true, count: 1 });
      },
    },
  );

  assert.equal(data.count, 1);
  assert.equal(captured.url, '/api/work');
  assert.equal(captured.options.method, 'POST');
  assert.deepEqual(JSON.parse(captured.options.body), {
    action: 'push',
    payload: {
      pass: 'secret-pass',
      items: [{ id: '1' }],
    },
  });
  assert.equal(captured.options.signal.aborted, false);
});

test('永久性业务错误不进入自动重试', async () => {
  await assert.rejects(
    requestWork('pull', 'short', {}, {
      timeoutMs: 1000,
      fetchImpl: async () => response({ ok: false, error: 'weak_pass' }, 200),
    }),
    error => {
      assert.equal(error.code, 'weak_pass');
      assert.equal(error.retryable, false);
      return true;
    },
  );
});

test('5xx 和坏响应被标记为可重试', async () => {
  await assert.rejects(
    requestWork('pull', 'secret-pass', {}, {
      timeoutMs: 1000,
      fetchImpl: async () => response({ ok: false, error: 'upstream_timeout' }, 504),
    }),
    error => {
      assert.equal(error.code, 'upstream_timeout');
      assert.equal(error.retryable, true);
      return true;
    },
  );

  await assert.rejects(
    requestWork('pull', 'secret-pass', {}, {
      timeoutMs: 1000,
      fetchImpl: async () => response('<html>bad gateway</html>', 200),
    }),
    error => {
      assert.equal(error.code, 'invalid_response');
      assert.equal(error.retryable, true);
      return true;
    },
  );
});

test('网络错误被映射成统一错误码', async () => {
  await assert.rejects(
    requestWork('pull', 'secret-pass', {}, {
      timeoutMs: 1000,
      fetchImpl: async () => { throw new TypeError('Failed to fetch'); },
    }),
    error => {
      assert.equal(error.code, 'network');
      assert.equal(error.name, 'NetworkError');
      assert.equal(error.retryable, true);
      return true;
    },
  );
});

test('浏览器超时会中止请求并映射成 timeout', async () => {
  await assert.rejects(
    requestWork('pull', 'secret-pass', {}, {
      timeoutMs: 10,
      fetchImpl: async (_url, { signal }) => new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => {
          const error = new Error('aborted');
          error.name = 'AbortError';
          reject(error);
        }, { once: true });
      }),
    }),
    error => {
      assert.equal(error.code, 'timeout');
      assert.equal(error.name, 'TimeoutError');
      assert.equal(error.retryable, true);
      return true;
    },
  );
});

test('发送到云端的条目不包含本机同步标记', () => {
  const remote = toRemoteWorkItems([{
    id: '1',
    text: '一条待办',
    done: false,
    deleted: false,
    at: '2026-12-03T01:00:00.000Z',
    doneAt: null,
    upd: '2026-12-03T02:00:00.000Z',
    pending: true,
    syncedAt: '2026-12-03T03:00:00.000Z',
  }]);

  assert.deepEqual(remote, [{
    id: '1',
    text: '一条待办',
    done: false,
    deleted: false,
    at: '2026-12-03T01:00:00.000Z',
    doneAt: '',
    upd: '2026-12-03T02:00:00.000Z',
  }]);
  assert.equal('pending' in remote[0], false);
});

test('重试延迟封顶且失败类型和文案可区分', () => {
  assert.equal(retryDelay(0), 4000);
  assert.equal(retryDelay(2), 16000);
  assert.equal(retryDelay(99), 30000);
  assert.equal(syncFailureKind({ code: 'network' }), 'offline');
  assert.equal(syncFailureKind({ code: 'bad_pass', retryable: false }), 'error');
  assert.match(syncFailureMessage({ code: 'bad_pass', retryable: false }), /口令/);
  assert.match(syncFailureMessage({ code: 'unknown', retryable: false }), /手动重试/);
});
