import React, { useEffect, useState } from 'react';
import { ListChecks } from '@phosphor-icons/react';
import { openItems, readWork, todayDone } from './workStore';

// 首页左栏的「工作台」入口。
// 只读 localStorage 里的条数，就为了那一句「还剩几件」——
// 一个数字比一个图标更容易让人点进去。

function readOpen() {
  const items = readWork();
  // 未完成的都算；今天勾掉的写成"今天清完了"更有成就感。
  const open = openItems(items).length;
  if (open) return open;
  const done = todayDone(items).length;
  return done ? -done : 0;
}

export default function WorkEntry() {
  const [open, setOpen] = useState(readOpen);

  useEffect(() => {
    const read = () => setOpen(readOpen());
    read();
    window.addEventListener('hub:work', read);
    window.addEventListener('storage', read);
    return () => {
      window.removeEventListener('hub:work', read);
      window.removeEventListener('storage', read);
    };
  }, []);

  const cleared = open < 0;
  const count = Math.abs(open);
  const note = cleared ? `今天清完 ${count} 件` : count ? `${count} 件待办` : '空着';

  // 和联络站一样收成一个图标，未完成数做成角标
  return (
    <a className="dock-btn" href="#/work" aria-label={`工作台：${note}`} title={`工作台 · ${note}`}>
      <ListChecks size={18} weight="regular" aria-hidden="true" />
      {count > 0 && <span className={`dock-badge${cleared ? ' is-clear' : ''}`}>{cleared ? '✓' : count}</span>}
    </a>
  );
}
