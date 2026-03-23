import { useEffect } from 'react';
import confetti from 'canvas-confetti';

const BRAND_COLORS = ['#E8762C', '#F59E0B', '#FFFFFF', '#FCD34D', '#FB923C'];
const GREEN_COLORS  = ['#22C55E', '#16A34A', '#FFFFFF', '#BBF7D0', '#4ADE80'];

export function fireConfetti() {
  confetti({
    particleCount: 120,
    spread: 70,
    origin: { y: 0.65 },
    colors: BRAND_COLORS,
    ticks: 200,
  });
}

export function fireCelebration() {
  const count = 180;
  const defaults = { origin: { y: 0.7 }, colors: [...BRAND_COLORS, ...GREEN_COLORS] };
  function fire(ratio, opts) {
    confetti({ ...defaults, ...opts, particleCount: Math.floor(count * ratio) });
  }
  fire(0.25, { spread: 26, startVelocity: 55 });
  fire(0.2,  { spread: 60 });
  fire(0.35, { spread: 100, decay: 0.91, scalar: 0.8 });
  fire(0.1,  { spread: 120, startVelocity: 25, decay: 0.92, scalar: 1.2 });
  fire(0.1,  { spread: 120, startVelocity: 45 });
}

export function fireCannonBoth() {
  [{ x: 0.1 }, { x: 0.9 }].forEach(origin => {
    confetti({
      particleCount: 100, angle: origin.x < 0.5 ? 60 : 120,
      spread: 55, origin: { ...origin, y: 0.8 },
      colors: [...BRAND_COLORS, ...GREEN_COLORS],
    });
  });
}

// Drop-in component: fires once on mount
export function ConfettiOnMount({ type = 'celebrate' }) {
  useEffect(() => {
    if (type === 'celebrate') fireCelebration();
    else if (type === 'both')  fireCannonBoth();
    else fireConfetti();
  }, [type]);
  return null;
}
