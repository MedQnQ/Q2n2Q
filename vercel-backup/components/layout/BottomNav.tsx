'use client';

import React from 'react';
import Link from 'next/link';
import { useQnQ } from '@/lib/qnq-context';
import { faNum, trApp, trAuth } from '@/lib/i18n';
import { Icon } from '@/components/ui/Icons';

export function BottomNav() {
  const { bootStatus, lang, st, isGuestMode, activePath } = useQnQ();
  const pathname = activePath || '/';

  if (bootStatus !== 'authenticated') {
    return <nav className="bnav" id="bnav" aria-label={trAuth('menuAria', lang)}></nav>;
  }

  const markedCount = isGuestMode ? 0 : Object.keys(st.m).length;

  const navItems: [string, string, string, RegExp][] = [
    ['/', trApp('navHome', lang), 'home', /^\/?$/],
    ['/sessions', trApp('navSessions', lang), 'list', /^\/(sessions|s\/)/],
    ['/exams', trApp('navExams', lang), 'exam', /^\/(exams|e\/|run|r\/)/],
    ['/builder', trApp('navBuilder', lang), 'sliders', /^\/builder/],
    ['/saved', trApp('navSaved', lang), 'star', /^\/(saved|list\/marked)/],
    ['/traps', trApp('navTraps', lang), 'bolt', /^\/traps/],
    ['/dashboard', trApp('navDashboard', lang), 'user', /^\/(dashboard|settings)/]
  ];

  return (
    <nav className="bnav" id="bnav" aria-label={trAuth('menuAria', lang)}>
      {navItems.map(([href, label, iconName, re]) => {
        const isOn = re.test(pathname);
        return (
          <Link key={href} href={href} className={isOn ? 'on' : ''}>
            <Icon name={iconName} fill={iconName === 'star' && isOn} />
            <span>{label}</span>
            {iconName === 'star' && markedCount > 0 && (
              <span className="cnt" data-cnt>
                {faNum(markedCount, lang)}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
