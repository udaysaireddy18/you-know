import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import SiteHeader from '../components/layout/SiteHeader';
import Footer from '../components/layout/Footer';
import BackgroundFX from '../components/landing/BackgroundFX';
import PageHeader from '../components/layout/PageHeader';
import PlayingCard from '../components/game/PlayingCard';
import { useEffect } from 'react';

const STEPS = [
  {
    n: '01',
    title: 'Match the top card',
    copy: 'Play a card that matches the discard pile by colour, number or symbol. Wild cards can be played at any time.',
  },
  {
    n: '02',
    title: 'No match? Draw one',
    copy: 'Draw a single card from the draw pile. If it is playable you may play it immediately — otherwise your turn passes.',
  },
  {
    n: '03',
    title: 'Call UNO at one card',
    copy: 'When you are down to one card you must declare UNO. Miss the call and an opponent can report you: draw two cards.',
  },
  {
    n: '04',
    title: 'Empty your hand to win',
    copy: 'The first player to play their final card wins the round and scores the value of every card left in opposing hands.',
  },
];

const CARD_RULES = [
  { color: 'red', value: '7', title: 'Number cards', copy: '0–9 in four colours. The workhorse of your hand.' },
  { color: 'blue', value: 'skip', title: 'Skip', copy: 'The next player loses their turn. 20 points.' },
  { color: 'green', value: 'reverse', title: 'Reverse', copy: 'Flip play direction. With two players it acts as a skip. 20 points.' },
  { color: 'yellow', value: 'draw2', title: 'Draw Two', copy: 'Next player draws two and is skipped. Stacking is off by default. 20 points.' },
  { color: 'wild', value: 'wild', title: 'Wild', copy: 'Choose the next colour. Playable on anything. 50 points.' },
  { color: 'wild', value: 'wild4', title: 'Wild Draw Four', copy: 'Choose a colour; next player draws four and is skipped. Challengable. 50 points.' },
];

export default function HowToPlayPage() {
  useEffect(() => {
    document.title = 'How to Play — YOU KNOW';
  }, []);

  return (
    <div className="page">
      <BackgroundFX variant="inner" />
      <SiteHeader variant="inner" />

      <PageHeader
        eyebrow="The rulebook"
        title={<>LEARN IT.<br /><span className="gradient-text">THEN BREAK THEM.</span></>}
        copy="Classic four-colour rules, tournament-grade enforcement. No stacking, no house-rule chaos — just clean, fast, server-validated play."
        backLabel="Home"
      >
        <div className="page-head__actions">
          <Link to="/play" className="btn btn-primary">Play now</Link>
          <a href="#card-types" className="btn btn-ghost">Card types</a>
        </div>
      </PageHeader>

      <main className="container">
        <section className="rule-section" id="basics">
          <div className="rule-section__head">
            <span className="eyebrow">The flow</span>
            <h2 className="section-title">FOUR MOVES<br />TO <span className="gradient-text">VICTORY.</span></h2>
          </div>
          <div className="rule-steps">
            {STEPS.map((step, i) => (
              <motion.div
                key={step.n}
                className="rule-step glass"
                initial={{ opacity: 0, y: 22 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ delay: i * 0.07, duration: 0.55 }}
              >
                <span className="rule-step__n font-display">{step.n}</span>
                <h3 className="rule-step__title font-display">{step.title}</h3>
                <p>{step.copy}</p>
              </motion.div>
            ))}
          </div>
        </section>

        <section className="rule-section" id="card-types">
          <div className="rule-section__head">
            <span className="eyebrow">Know your deck</span>
            <h2 className="section-title">EVERY CARD.<br /><span className="gradient-text">EVERY EDGE.</span></h2>
          </div>
          <div className="card-rules">
            {CARD_RULES.map((card, i) => (
              <motion.div
                key={card.title}
                className="card-rule"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ delay: i * 0.05, duration: 0.5 }}
              >
                <PlayingCard color={card.color} value={card.value} size="sm" className="card-rule__card" />
                <div>
                  <h4 className="font-display">{card.title}</h4>
                  <p>{card.copy}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </section>

        <section className="rule-split" id="uno">
          <div className="rule-panel glass">
            <span className="eyebrow">One card left</span>
            <h3 className="font-display">THE UNO CALL</h3>
            <p>
              Hit <b>UNO</b> as soon as you play down to one card. In online play,
              the table gets a short catch window. If a rival catches you first,
              the penalty is <b>two cards</b>.
            </p>
            <div className="rule-callout">
              <span className="rule-callout__icon">!</span>
              <span>Press UNO before your next turn passes. The button lights up automatically.</span>
            </div>
          </div>
          <div className="rule-panel glass" id="fair-play">
            <span className="eyebrow">Wild Draw Four</span>
            <h3 className="font-display">THE CHALLENGE</h3>
            <p>
              A +4 is only legal if you have no card matching the current colour.
              The next player may challenge. If the play was legal, the challenger
              draws <b>six</b>. If it was a bluff, the player who played it draws
              <b> four</b> — and the challenge target still draws four.
            </p>
            <div className="rule-callout rule-callout--magenta">
              <span className="rule-callout__icon">?</span>
              <span>Challenges are available in online and local matches. AI opponents will call your bluff.</span>
            </div>
          </div>
        </section>

        <section className="rule-section" id="scoring">
          <div className="rule-section__head">
            <span className="eyebrow">The scoreboard</span>
            <h2 className="section-title">POINTS,<br /><span className="gradient-text">PROPERLY.</span></h2>
          </div>
          <div className="score-grid">
            <div className="score-card glass"><span className="font-display">0–9</span><b>Face value</b><p>Number cards score the number printed on them.</p></div>
            <div className="score-card glass"><span className="font-display">20</span><b>Action cards</b><p>Skip, Reverse and Draw Two are worth 20 points each.</p></div>
            <div className="score-card glass"><span className="font-display">50</span><b>Wild cards</b><p>Wild and Wild Draw Four are worth 50 points each.</p></div>
            <div className="score-card glass"><span className="font-display">500</span><b>Match target</b><p>First player to reach 500 points wins the match. Rounds continue until then.</p></div>
          </div>
        </section>

        <section className="rule-cta">
          <span className="eyebrow">You know the rules</span>
          <h2 className="font-display">NOW <span className="gradient-text">PROVE IT.</span></h2>
          <p>Pick a mode, pick your rivals, and take the first turn.</p>
          <div className="final-cta__actions">
            <Link to="/play" className="btn btn-primary btn-lg">Enter the arena</Link>
            <Link to="/leaderboard" className="btn btn-ghost btn-lg">View leaderboard</Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
