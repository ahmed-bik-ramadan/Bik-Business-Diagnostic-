import React from 'react';
import { Link } from 'react-router-dom';

export default function Footer() {
  const link = 'inline-flex min-h-11 items-center underline underline-offset-4';

  return (
    <footer className="r1-footer bg-[var(--raised)] text-[var(--text-2)]">
      <div className="r1-marketing flex flex-wrap items-center justify-between gap-x-6 py-4 text-sm">
        <p dir="ltr" lang="en" className="font-bold">BIK Business Solutions</p>
        <nav className="flex flex-wrap gap-x-5">
          <Link to="/privacy" className={link}>سياسة الخصوصية</Link>
          <Link to="/terms" className={link}>الشروط</Link>
        </nav>
      </div>
    </footer>
  );
}
