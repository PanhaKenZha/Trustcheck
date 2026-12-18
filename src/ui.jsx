import React from 'react';

export function Icon({ name }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
    dangerouslySetInnerHTML={{ __html: icons[name] || icons.box }} />;
}

export function Avatar({ account, small = false }) {
  const picture = picFor(account.initial);
  const className = ['avatar', account.color || 'green', small && 'small', picture && 'has-pic'].filter(Boolean).join(' ');
  return picture
    ? <span className={className} dangerouslySetInnerHTML={{ __html: picture }} />
    : <span className={className}>{account.initial}</span>;
}

