import React from "react";
import type { ComponentPropsWithoutRef } from 'react';
import { Check } from 'lucide-react';

type Props = ComponentPropsWithoutRef<'button'> & { selected: boolean };

export function ChoiceRow({ selected, children, className = '', ...props }: Props) {
  return <button type="button" {...props} aria-pressed={selected} className={`r1-choice ${className}`}>
    {children}
    {selected && <Check size={20} strokeWidth={2.5} aria-hidden="true" />}
  </button>;
}
