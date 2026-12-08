import React from 'react';
import { DIAGNOSTIC_DIMENSIONS } from '../../services/deterministicScoring';
import { axisIcons, GlassIcon } from './GlassIcon';

export default function WelcomeAxes() {
  return <section className="r1-axis-board" aria-labelledby="welcome-axes">
    <h2 id="welcome-axes">محاور التشخيص — ليست نتيجة لشركتك</h2>
    <ul>
      {Object.keys(DIAGNOSTIC_DIMENSIONS).map((axis, index) => <li key={axis}>
        <GlassIcon symbol={axisIcons[index]} /> <span>{axis}</span>
      </li>)}
    </ul>
  </section>;
}
