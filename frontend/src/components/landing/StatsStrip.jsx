import { useEffect, useRef, useState } from 'react';
import { motion, useInView } from 'framer-motion';

const STATS = [
  { value: 128, suffix: 'K+', decimals: 0, label: 'Active players', detail: 'Across every arena' },
  { value: 4.2, suffix: 'M', decimals: 1, label: 'Matches played', detail: 'And counting' },
  { value: 3, suffix: '', decimals: 0, label: 'Game modes', detail: 'Solo · Online · Local' },
  { value: 99.9, suffix: '%', decimals: 1, label: 'Server uptime', detail: 'Authoritative sync' },
];

function useCountUp(target, decimals, active) {
  const [value, setValue] = useState(0);
  const started = useRef(false);

  useEffect(() => {
    if (!active || started.current) return undefined;
    started.current = true;
    const duration = 1500;
    const start = performance.now();
    let raf;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - p) ** 3;
      setValue(target * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, target]);

  return value.toFixed(decimals);
}

function Stat({ stat, index }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-60px' });
  const display = useCountUp(stat.value, stat.decimals, inView);

  return (
    <motion.div
      ref={ref}
      className="stat"
      initial={{ opacity: 0, y: 20 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ delay: index * 0.08, duration: 0.6 }}
    >
      <span className="stat__value font-display">
        {display}<span className="stat__suffix">{stat.suffix}</span>
      </span>
      <span className="stat__label">{stat.label}</span>
      <span className="stat__detail">{stat.detail}</span>
    </motion.div>
  );
}

export default function StatsStrip() {
  return (
    <section className="stats-wrap" aria-label="Game statistics">
      <div className="container">
        <div className="stats glass">
          {STATS.map((stat, i) => <Stat key={stat.label} stat={stat} index={i} />)}
        </div>
      </div>
    </section>
  );
}
