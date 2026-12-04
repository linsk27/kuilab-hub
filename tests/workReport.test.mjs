import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWorkWeekReport,
  getWorkWeekRange,
  workItemsForWeek,
} from '../src/workReport.js';

function at(year, month, day, hour = 12) {
  return new Date(year, month - 1, day, hour).toISOString();
}

function item(id, createdAt, overrides = {}) {
  return {
    id,
    text: id,
    done: false,
    deleted: false,
    at: createdAt,
    doneAt: null,
    upd: createdAt,
    ...overrides,
  };
}

test('本周按周一零点到周日结束筛选，并排除删除记录', () => {
  const now = new Date(2026, 11, 4, 12);
  const items = [
    item('上周日', at(2026, 11, 29, 23)),
    item('周一', at(2026, 11, 30, 0)),
    item('周日', at(2026, 12, 6, 23)),
    item('下周一', at(2026, 12, 7, 0)),
    item('已删除', at(2026, 12, 2), { deleted: true }),
  ];

  assert.deepEqual(
    workItemsForWeek(items, now).map(entry => entry.id),
    ['周一', '周日'],
  );
});

test('周日仍属于从上一个周一开始的同一周', () => {
  const range = getWorkWeekRange(new Date(2026, 11, 6, 18));

  assert.equal(range.startKey, '2026-11-30');
  assert.equal(range.endKey, '2026-12-06');
});

test('周报按日期分组并保留完成状态与时间', () => {
  const now = new Date(2026, 11, 4, 20);
  const items = [
    item('整理需求', at(2026, 12, 1, 9), {
      done: true,
      doneAt: at(2026, 12, 1, 18),
    }),
    item('提交周报', at(2026, 12, 3, 10)),
  ];

  const report = buildWorkWeekReport(items, now);

  assert.match(report, /共 2 条，已完成 1 条，待办 1 条/);
  assert.match(report, /## 12 月 1 日（周二）[\s\S]*- \[x\] 整理需求/);
  assert.match(report, /记录 09:00 · 完成 18:00/);
  assert.match(report, /## 12 月 3 日（周四）[\s\S]*- \[ \] 提交周报/);
});

test('本周没有记录时导出可直接补写的空白周报', () => {
  const report = buildWorkWeekReport([], new Date(2026, 11, 4, 12));

  assert.match(report, /共 0 条，已完成 0 条，待办 0 条/);
  assert.match(report, /本周还没有记录。/);
});
