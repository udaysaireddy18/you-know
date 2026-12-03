import { motion } from 'framer-motion';

const reveal = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] } },
};

function FeatureShell({ children, className = '', delay = 0 }) {
  return (
    <motion.article
      className={`feature ${className}`}
      variants={reveal}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '-60px' }}
      transition={{ delay }}
    >
      {children}
    </motion.article>
  );
}

export default function FeaturesSection() {
  return (
    <section className="section features" id="features">
      <div className="container">
        <div className="section-head">
          <div className="stack">
            <span className="eyebrow">Engineered to win</span>
            <h2 className="section-title">NOT LUCK.<br /><span className="gradient-text">ARCHITECTURE.</span></h2>
          </div>
          <p className="section-copy">
            Every card, turn and colour change is validated by the same deterministic
            engine — on your machine and on the server.
          </p>
        </div>

        <div className="features__grid">
          <FeatureShell className="feature--wide feature--sync">
            <div className="feature__body">
              <span className="feature__kicker"><span className="live-dot" /> REALTIME CORE</span>
              <h3 className="feature__title font-display">SERVER-AUTHORITATIVE.<br />ZERO CHEATS.</h3>
              <p className="feature__copy">
                Hidden hands never touch another screen. Socket.IO rooms sync every legal
                move, enforce turn order, and restore state after a reconnect.
              </p>
            </div>
            <div className="sync-viz" aria-hidden="true">
              <div className="sync-viz__ring" />
              <div className="sync-viz__core">
                <span>SOCKET</span>
                <b>SYNC</b>
              </div>
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className={`sync-viz__node sync-viz__node--${i}`}>
                  {['YOU', 'NOVA', 'ECHO', 'ZERO'][i]}
                </div>
              ))}
              <span className="sync-viz__packet sync-viz__packet--1" />
              <span className="sync-viz__packet sync-viz__packet--2" />
            </div>
          </FeatureShell>

          <FeatureShell className="feature--ai" delay={0.05}>
            <span className="feature__kicker">ADAPTIVE OPPONENTS</span>
            <h3 className="feature__title font-display">AI THAT<br />READS THE TABLE.</h3>
            <p className="feature__copy">
              Three difficulty tiers weigh colour control, card economy and endgame threats.
            </p>
            <div className="ai-viz" aria-hidden="true">
              {[
                { label: 'Colour control', value: 82, color: 'var(--cyan)' },
                { label: 'Threat response', value: 67, color: 'var(--purple)' },
                { label: 'Endgame instinct', value: 91, color: 'var(--magenta)' },
              ].map((bar) => (
                <div className="ai-viz__row" key={bar.label}>
                  <span>{bar.label}</span>
                  <div className="ai-viz__track">
                    <motion.i
                      initial={{ width: 0 }}
                      whileInView={{ width: `${bar.value}%` }}
                      viewport={{ once: true }}
                      transition={{ duration: 1.1, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
                      style={{ background: bar.color }}
                    />
                  </div>
                  <b>{bar.value}</b>
                </div>
              ))}
            </div>
          </FeatureShell>

          <FeatureShell className="feature--devices" delay={0.1}>
            <span className="feature__kicker">CROSS-PLATFORM</span>
            <h3 className="feature__title font-display">ONE ARENA.<br />EVERY SCREEN.</h3>
            <div className="devices-viz" aria-hidden="true">
              <div className="device device--desktop"><i /><i /><i /></div>
              <div className="device device--tablet"><i /><i /></div>
              <div className="device device--phone"><i /></div>
            </div>
            <p className="feature__copy">Desktop-grade depth, touch-first controls.</p>
          </FeatureShell>

          <FeatureShell className="feature--ranked" delay={0.15}>
            <span className="feature__kicker">RANKED PROGRESSION</span>
            <h3 className="feature__title font-display">CLIMB.<br />EARN. REPEAT.</h3>
            <div className="rank-viz" aria-hidden="true">
              <div className="rank-viz__badge">
                <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M24 4l6 12 13 2-9.5 9 2.3 13L24 34l-11.8 6 2.3-13L5 18l13-2 6-12Z" />
                </svg>
                <span>DIAMOND</span>
              </div>
              <div className="rank-viz__bar"><i /></div>
              <div className="rank-viz__labels"><span>2,840 RP</span><span>NEXT: 3,000</span></div>
            </div>
          </FeatureShell>

          <FeatureShell className="feature--secure" delay={0.2}>
            <span className="feature__kicker">PRIVATE BY DESIGN</span>
            <h3 className="feature__title font-display">YOUR STATS.<br />ON YOUR DEVICE.</h3>
            <p className="feature__copy">Local-first profiles, hidden opponent hands and moves verified by the arena server.</p>
            <div className="secure-viz" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <path d="M12 3l7 3v6c0 4.2-2.9 7.6-7 9-4.1-1.4-7-4.8-7-9V6l7-3Z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
              <span>LOCAL + SERVER</span>
            </div>
          </FeatureShell>
        </div>
      </div>
    </section>
  );
}
