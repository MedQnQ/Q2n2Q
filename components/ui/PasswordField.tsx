'use client';

import React, { useState } from 'react';
import { EyeOpenIcon, EyeClosedIcon } from './Icons';
import { getPwChecks, normalizePasswordInput } from '@/lib/qnq-utils';
import { trAuth } from '@/lib/i18n';
import { LangCode } from '@/lib/types';

export function PasswordField({
  id,
  name,
  value,
  onChange,
  placeholder,
  autoComplete,
  required = false,
  height,
  marginBottom,
  lang = 'en'
}: {
  id: string;
  name?: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  autoComplete?: string;
  required?: boolean;
  height?: string;
  marginBottom?: string;
  lang?: LangCode;
}) {
  const [visible, setVisible] = useState(false);
  const toggleLabel = visible ? trAuth('hidePassTitle', lang) : trAuth('showPassTitle', lang);

  return (
    <div className="pw-wrap" style={marginBottom !== undefined ? { marginBottom } : undefined}>
      <input
        id={id}
        name={name}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={e => onChange(e.target.value)}
        autoComplete={autoComplete}
        required={required}
        placeholder={placeholder || ''}
        style={height ? { height } : undefined}
      />
      <button
        type="button"
        className="pw-toggle"
        title={toggleLabel}
        aria-label={toggleLabel}
        aria-pressed={visible}
        onClick={() => setVisible(v => !v)}
      >
        {visible ? <EyeClosedIcon /> : <EyeOpenIcon />}
      </button>
    </div>
  );
}

export function PasswordChecklist({
  id,
  password,
  confirmPassword,
  includeMatch = true,
  lang = 'en'
}: {
  id?: string;
  password: string;
  confirmPassword?: string;
  includeMatch?: boolean;
  lang?: LangCode;
}) {
  const val1 = normalizePasswordInput(password);
  const val2 = confirmPassword !== undefined ? normalizePasswordInput(confirmPassword) : '';
  const hasAny = val1.length > 0;
  const c = getPwChecks(val1);
  const matched = val1.length > 0 && val1 === val2;

  const rules: { key: keyof typeof c; label: string }[] = [
    { key: 'len', label: trAuth('pwRuleLen', lang) },
    { key: 'upper', label: trAuth('pwRuleUpper', lang) },
    { key: 'lower', label: trAuth('pwRuleLower', lang) },
    { key: 'sym', label: trAuth('pwRuleSym', lang) }
  ];

  return (
    <div className="pw-checks" id={id}>
      {rules.map(r => {
        const pass = !!c[r.key];
        const cls = pass ? 'pw-chk ok' : hasAny ? 'pw-chk bad' : 'pw-chk';
        const dot = pass ? '✓' : hasAny ? '✗' : '○';
        return (
          <div key={r.key} className={cls} data-rule={r.key}>
            <span className="dot">{dot}</span>
            <span>{r.label}</span>
          </div>
        );
      })}
      {includeMatch && val2.length > 0 && (
        <div
          className={`pw-chk pw-match-lbl ${matched ? 'ok' : 'bad'}`}
          data-rule="match"
          style={{ display: 'flex' }}
        >
          <span className="dot">{matched ? '✓' : '✗'}</span>
          <span className="match-txt">
            {matched ? trAuth('pwRuleMatchOk', lang) : trAuth('pwRuleMatchBad', lang)}
          </span>
        </div>
      )}
    </div>
  );
}
