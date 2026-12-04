import { localDay, todayKey } from './workStore.js';

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function dateOf(value) {
  const date = value instanceof Date ? new Date(value) : new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error('invalid_week_date');
  return date;
}

function timeLabel(iso) {
  const date = dateOf(iso);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function dayLabel(key) {
  const date = new Date(`${key}T12:00:00`);
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日（${WEEKDAYS[date.getDay()]}）`;
}

function fullDayLabel(key) {
  const date = new Date(`${key}T12:00:00`);
  return `${date.getFullYear()} 年 ${date.getMonth() + 1} 月 ${date.getDate()} 日（${WEEKDAYS[date.getDay()]}）`;
}

export function getWorkWeekRange(now = new Date()) {
  const start = dateOf(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));

  const end = new Date(start);
  end.setDate(end.getDate() + 6);

  return {
    start,
    end,
    startKey: todayKey(start),
    endKey: todayKey(end),
  };
}

export function workItemsForWeek(items, now = new Date()) {
  const { startKey, endKey } = getWorkWeekRange(now);
  return (Array.isArray(items) ? items : [])
    .filter(item => item && !item.deleted)
    .filter(item => {
      const day = localDay(item.at);
      return day && day >= startKey && day <= endKey;
    })
    .sort((a, b) => {
      const dayOrder = localDay(a.at).localeCompare(localDay(b.at));
      if (dayOrder) return dayOrder;
      return String(a.at || '').localeCompare(String(b.at || ''));
    });
}

export function buildWorkWeekReport(items, now = new Date()) {
  const range = getWorkWeekRange(now);
  const weekItems = workItemsForWeek(items, now);
  const completed = weekItems.filter(item => item.done).length;
  const open = weekItems.length - completed;
  const lines = [
    '# 本周工作记录',
    '',
    `**${fullDayLabel(range.startKey)} 至 ${fullDayLabel(range.endKey)}**`,
    '',
    `共 ${weekItems.length} 条，已完成 ${completed} 条，待办 ${open} 条。`,
    '',
  ];

  if (!weekItems.length) {
    lines.push('本周还没有记录。', '');
  } else {
    const groups = new Map();
    weekItems.forEach(item => {
      const day = localDay(item.at);
      if (!groups.has(day)) groups.set(day, []);
      groups.get(day).push(item);
    });

    groups.forEach((dayItems, day) => {
      lines.push(`## ${dayLabel(day)}`, '');
      dayItems.forEach(item => {
        const text = String(item.text || '').trim().replace(/\r?\n/g, '<br>');
        const stamps = [`记录 ${timeLabel(item.at)}`];
        if (item.done && item.doneAt) stamps.push(`完成 ${timeLabel(item.doneAt)}`);
        lines.push(`- [${item.done ? 'x' : ' '}] ${text}`);
        lines.push(`  - ${stamps.join(' · ')}`);
      });
      lines.push('');
    });
  }

  lines.push(
    '> 按记录日期归入本周（周一至周日）。',
    `> 导出时间：${new Date(dateOf(now)).toLocaleString('zh-CN', { hour12: false })}`,
    '',
  );
  return lines.join('\n');
}
