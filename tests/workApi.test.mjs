import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/work.js';

function responseShim() {
  const state = {
    statusCode: 200,
    headers: {},
    body: null,
  };
  return {
    state,
    setHeader(key, value) {
      state.headers[String(key).toLowerCase()] = value;
    },
    status(code) {
      state.statusCode = code;
      return this;
    },
    json(body) {
      state.body = body;
      return this;
    },
    send(body) {
      state.body = body;
      return this;
    },
    end(body) {
      state.body = body;
      return this;
    },
  };
}

function request(body, overrides = {}) {
  return {
    method: 'POST',
    headers: {
      host: 'www.kuilab.cn',
      origin: 'https://www.kuilab.cn',
      ...overrides.headers,
    },
    body,
    ...overrides,
  };
}

async function withFetch(fetchImpl, callback) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = fetchImpl;
  try {
    return await callback();
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test('工作接口转发成功响应并保持 no-store', async () => {
  const calls = [];
  await withFetch(async (url, options) => {
    calls.push({ url, options });
    return new Response(JSON.stringify({ ok: true, items: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }, async () => {
    const res = responseShim();
    await handler(request({
      action: 'pull',
      payload: { pass: 'secret-pass' },
    }), res);

    assert.equal(res.state.statusCode, 200);
    assert.equal(res.state.headers['cache-control'], 'no-store');
    assert.deepEqual(res.state.body, { ok: true, items: [] });
  });

  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /\/work_rpc$/);
  assert.deepEqual(JSON.parse(calls[0].options.body), {
    p_action: 'pull',
    p_payload: { pass: 'secret-pass' },
  });
});

test('上游 5xx 会在函数内自动再试一次', async () => {
  let attempts = 0;
  await withFetch(async () => {
    attempts += 1;
    if (attempts === 1) {
      return new Response(JSON.stringify({ ok: false, error: 'unavailable' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({ ok: true, items: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }, async () => {
    const res = responseShim();
    await handler(request({
      action: 'pull',
      payload: { pass: 'secret-pass' },
    }), res);

    assert.equal(res.state.statusCode, 200);
    assert.deepEqual(res.state.body, { ok: true, items: [] });
  });

  assert.equal(attempts, 2);
});

test('上游返回坏 JSON 时不污染前端响应', async () => {
  await withFetch(async () => new Response('<html>bad gateway</html>', {
    status: 200,
    headers: { 'Content-Type': 'text/html' },
  }), async () => {
    const res = responseShim();
    await handler(request({
      action: 'pull',
      payload: { pass: 'secret-pass' },
    }), res);

    assert.equal(res.state.statusCode, 502);
    assert.deepEqual(res.state.body, { ok: false, error: 'upstream_bad_response' });
  });
});

test('工作接口拒绝错误方法和未授权来源', async () => {
  let fetched = false;
  await withFetch(async () => {
    fetched = true;
    return new Response('{}');
  }, async () => {
    const methodRes = responseShim();
    await handler(request({}, { method: 'GET' }), methodRes);
    assert.equal(methodRes.state.statusCode, 405);

    const originRes = responseShim();
    await handler(request({
      action: 'pull',
      payload: { pass: 'secret-pass' },
    }, {
      headers: {
        host: 'www.kuilab.cn',
        origin: 'https://example.com',
      },
    }), originRes);
    assert.equal(originRes.state.statusCode, 403);
    assert.equal(originRes.state.body.error, 'origin_not_allowed');
  });

  assert.equal(fetched, false);
});
