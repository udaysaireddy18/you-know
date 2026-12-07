import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import SiteHeader from '../components/layout/SiteHeader';
import Footer from '../components/layout/Footer';
import BackgroundFX from '../components/landing/BackgroundFX';
import PageHeader from '../components/layout/PageHeader';
import PlayingCard from '../components/game/PlayingCard';
import { AVATARS } from '../services/profile';
import { IS_LOCAL_HOST, wakeArena } from '../services/socket';
import { useAuth } from '../context/AuthContext';
import { useSound } from '../context/SoundContext';

const MODES = [
  {
    id: 'single',
    label: 'Single player',
    tag: 'SOLO',
    copy: 'Face three AI rivals with distinct personalities. Learn the deck, then climb difficulty.',
    meta: ['3 AI rivals', '3 difficulties', 'Classic 108'],
    icon: (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="16" cy="11" r="4.6" />
        <path d="M6.5 27a9.5 9.5 0 0 1 19 0" />
        <path d="M23.5 7.5l1.3 2.7 3 .4-2.2 2 .6 3-2.7-1.4-2.7 1.4.6-3-2.2-2 3-.4 1.3-2.7Z" opacity=".55" />
      </svg>
    ),
  },
  {
    id: 'online',
    label: 'Online match',
    tag: 'LIVE',
    copy: 'Private rooms, real opponents, server-validated moves and reconnect protection.',
    meta: ['Private code', 'Live sync', 'Server checked'],
    icon: (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="16" cy="16" r="11" />
        <path d="M5.5 13h21M5.5 19h21M16 5c3 3.2 4.5 6.9 4.5 11S19 23.8 16 27c-3-3.2-4.5-6.9-4.5-11S13 8.2 16 5Z" />
      </svg>
    ),
  },
  {
    id: 'local',
    label: 'Local table',
    tag: 'PASS & PLAY',
    copy: 'Two to four players, one device. A privacy curtain keeps every hand secret.',
    meta: ['2–4 players', 'Pass device', 'Privacy screen'],
    icon: (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M10 6v18M16 6v18M22 6v18" />
        <rect x="5" y="9" width="5" height="12" rx="1.6" />
        <rect x="13.5" y="9" width="5" height="12" rx="1.6" />
        <rect x="22" y="9" width="5" height="12" rx="1.6" />
      </svg>
    ),
  },
];

const DIFFICULTIES = [
  { id: 'easy', label: 'Easy', copy: 'Forgiving bots. Great for learning the flow.' },
  { id: 'medium', label: 'Medium', copy: 'Bots defend, attack and punish missed UNO calls.' },
  { id: 'hard', label: 'Hard', copy: 'Ruthless colour control, bluff challenges and tempo play.' },
];

const TARGETS = [200, 500, 1000];

const AI_PERSONAS = [
  { id: 'ai_nova', name: 'Nova', avatar: '✦', color: 'purple' },
  { id: 'ai_echo', name: 'Echo', avatar: '◍', color: 'cyan' },
  { id: 'ai_vex', name: 'Vex', avatar: '⟁', color: 'magenta' },
];

const DEFAULT_NAMES = ['Player 1', 'Player 2', 'Player 3', 'Player 4'];
const PROFILE_COLORS = ['purple', 'cyan', 'magenta', 'blue', 'pink', 'green', 'amber', 'red'];

function Segmented({ options, value, onChange, ariaLabel }) {
  return (
    <div className="segmented" role="group" aria-label={ariaLabel}>
      {options.map((opt) => (
        <button
          key={opt.value ?? opt}
          type="button"
          className={`segmented__btn ${value === (opt.value ?? opt) ? 'is-active' : ''}`}
          onClick={() => onChange(opt.value ?? opt)}
          aria-pressed={value === (opt.value ?? opt)}
        >
          {opt.label ?? opt}
        </button>
      ))}
    </div>
  );
}

export default function PlayPage() {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const { playSound } = useSound();
  const [searchParams] = useSearchParams();
  const requestedMode = searchParams.get('mode');
  const initialMode = ['single', 'online', 'local'].includes(requestedMode) ? requestedMode : 'single';
  const [mode, setMode] = useState(initialMode);
  const [tab, setTab] = useState(initialMode);

  const [name, setName] = useState(profile?.username || 'Player');
  const [difficulty, setDifficulty] = useState('medium');
  const [targetScore, setTargetScore] = useState(500);
  const [localCount, setLocalCount] = useState(2);
  const [localNames, setLocalNames] = useState([profile?.username || 'Player 1', 'Player 2', 'Player 3', 'Player 4']);
  const [roomCode, setRoomCode] = useState('');
  const [maxPlayers, setMaxPlayers] = useState(4);
  const [turnTimer, setTurnTimer] = useState(30);
  const [error, setError] = useState('');

  useEffect(() => { document.title = 'Play — YOU KNOW'; }, []);

  useEffect(() => {
    if (profile?.username) {
      setName((n) => (n === 'Player' || !n ? profile.username : n));
      setLocalNames((names) => (names[0] === DEFAULT_NAMES[0] ? [profile.username, ...names.slice(1)] : names));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.username]);

  // Start waking a sleeping free-tier host while the player fills the form.
  useEffect(() => {
    if (mode === 'online') wakeArena();
  }, [mode]);

  const blurActive = () => {
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  const personas = useMemo(() => AI_PERSONAS.map((p) => ({
    ...p,
    id: `${p.id}_${difficulty}`,
    isAI: true,
    difficulty,
  })), [difficulty]);

  const pickMode = (id) => {
    setMode(id);
    setTab(id);
    setError('');
    playSound('click');
  };

  const enterLocal = (selectedMode) => {
    setError('');
    const safeName = name.trim().slice(0, 20) || 'Player';
    let setup;
    if (selectedMode === 'single') {
      setup = {
        mode: 'single',
        difficulty,
        targetScore,
        players: [
          { id: `human_${Date.now()}`, name: safeName, avatar: profile?.avatar || '◈', color: profile?.color || 'purple', isAI: false },
          ...personas,
        ],
      };
    } else {
      const names = localNames.slice(0, localCount).map((n, i) => n.trim() || DEFAULT_NAMES[i]);
      setup = {
        mode: 'local',
        targetScore,
        players: names.map((n, i) => ({
          id: `local_${i}_${Date.now()}`,
          name: n.slice(0, 20),
          avatar: i === 0 ? (profile?.avatar || '◈') : AVATARS[(i * 3 + 1) % AVATARS.length],
          color: i === 0 ? (profile?.color || 'purple') : PROFILE_COLORS[(i * 2 + 1) % PROFILE_COLORS.length],
          isAI: false,
        })),
      };
    }
    try {
      sessionStorage.setItem('yk_game_setup', JSON.stringify(setup));
      sessionStorage.removeItem('yk_room_session');
      sessionStorage.removeItem('yk_online_intent');
    } catch {
      setError('Your browser blocked local storage. Enable it to start a match.');
      return;
    }
    playSound('deal');
    navigate(`/game?mode=${selectedMode}`);
  };

  const createRoom = () => {
    setError('');
    blurActive();
    const safeName = name.trim().slice(0, 20) || 'Player';
    try {
      sessionStorage.setItem('yk_online_intent', JSON.stringify({
        action: 'create',
        payload: {
          name: safeName,
          avatar: profile?.avatar || '◈',
          color: profile?.color || 'purple',
          maxPlayers,
          targetScore,
          turnTimer,
        },
      }));
      sessionStorage.removeItem('yk_room_session');
    } catch {
      setError('Your browser blocked session storage. Enable it to play online.');
      return;
    }
    playSound('click');
    navigate('/game?mode=online');
  };

  const joinRoom = () => {
    setError('');
    blurActive();
    const code = roomCode.trim().toUpperCase();
    if (code.length < 4) {
      setError('Enter the full room code from your host.');
      return;
    }
    const safeName = name.trim().slice(0, 20) || 'Player';
    try {
      sessionStorage.setItem('yk_online_intent', JSON.stringify({
        action: 'join',
        payload: {
          code,
          name: safeName,
          avatar: profile?.avatar || '◈',
          color: profile?.color || 'purple',
        },
      }));
      sessionStorage.removeItem('yk_room_session');
    } catch {
      setError('Your browser blocked session storage. Enable it to play online.');
      return;
    }
    playSound('click');
    navigate('/game?mode=online');
  };

  return (
    <div className="page page--play">
      <BackgroundFX variant="inner" />
      <SiteHeader variant="inner" />
      <PageHeader
        eyebrow="Enter the arena"
        title={<>CHOOSE YOUR <span className="gradient-text">TABLE.</span></>}
        copy="Three ways to play. One rulebook. Pick a mode, set the stakes, and let the arena deal."
        backLabel="Home"
      />

      <main className="container playpage">
        <section className="playpage__modes" aria-label="Game modes">
          {MODES.map((m, i) => (
            <motion.button
              key={m.id}
              type="button"
              className={`modecard glass ${mode === m.id ? 'is-active' : ''}`}
              onClick={() => pickMode(m.id)}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
              aria-pressed={mode === m.id}
            >
              <span className="modecard__tag">{m.tag}</span>
              <span className="modecard__index font-display" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
              <span className="modecard__icon">{m.icon}</span>
              <span className="modecard__label font-display">{m.label}</span>
              <span className="modecard__copy">{m.copy}</span>
              <span className="modecard__meta">
                {m.meta.map((tag) => <span key={tag}>{tag}</span>)}
              </span>
              <span className="modecard__cta">
                {mode === m.id ? 'Selected' : 'Configure'}
                <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </span>
            </motion.button>
          ))}
        </section>

        <section className="setup glass" aria-label={`${mode} setup`} data-mode={mode}>
          <div className="setup__aside" data-mode={mode}>
            <span className="eyebrow">{mode === 'single' ? 'Solo arena' : mode === 'online' ? 'Private room' : 'Shared table'}</span>
            <h2 className="setup__title font-display">
              {mode === 'single' ? 'TRAIN AGAINST THE MACHINE.' : mode === 'online' ? 'OPEN A PRIVATE ROOM.' : 'ONE DEVICE. FOUR RIVALS.'}
            </h2>
            <p className="setup__copy">
              {mode === 'single'
                ? 'Three AI opponents, three personalities. Easy bots make mistakes. Hard bots remember every card you show.'
                : mode === 'online'
                  ? 'Every move is checked by the arena server. Share a five-character code — no accounts required to play.'
                  : 'Cards stay hidden between turns. Hand the device over, reveal your hand, and keep the table honest.'}
            </p>

            <div className="setup__visual" aria-hidden="true">
              <div className="setup__cards">
                <PlayingCard color="red" value="skip" size="sm" className="setup__card setup__card--a" />
                <PlayingCard color="blue" value="wild" size="sm" className="setup__card setup__card--b" />
                <PlayingCard color="yellow" value="draw2" size="sm" className="setup__card setup__card--c" />
              </div>
              <div className="setup__scan" />
            </div>

            <ul className="setup__facts">
              <li><b>108</b><span>cards, classic deck</span></li>
              <li><b>{targetScore}</b><span>target score</span></li>
              <li><b>{mode === 'single' ? '4' : mode === 'local' ? localCount : maxPlayers}</b><span>players</span></li>
            </ul>
          </div>

          <div className="setup__form">
            <div className="setup__console">
              <span className="setup__console-dot" aria-hidden="true" />
              MATCH CONFIG
              <b>{MODES.find((m) => m.id === mode)?.label}</b>
              <span className="setup__console-mode">ARENA READY</span>
            </div>
            <div className="setup__tabs" role="tablist" aria-label="Mode tabs">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  role="tab"
                  type="button"
                  aria-selected={tab === m.id}
                  className={`setup__tab ${tab === m.id ? 'is-active' : ''}`}
                  onClick={() => pickMode(m.id)}
                >
                  {m.tag}
                </button>
              ))}
            </div>

            {mode === 'single' && (
              <div className="setup__body">
                <label className="field">
                  <span>Display name</span>
                  <input
                    type="text"
                    maxLength={20}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your arena name"
                    autoComplete="nickname"
                  />
                </label>

                <div className="field">
                  <span>AI difficulty</span>
                  <div className="difficulty">
                    {DIFFICULTIES.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        className={`difficulty__btn ${difficulty === d.id ? 'is-active' : ''}`}
                        onClick={() => setDifficulty(d.id)}
                        aria-pressed={difficulty === d.id}
                      >
                        <b>{d.label}</b>
                        <span>{d.copy}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="field">
                  <span>Match target</span>
                  <Segmented
                    options={TARGETS.map((t) => ({ value: t, label: `${t} pts` }))}
                    value={targetScore}
                    onChange={setTargetScore}
                    ariaLabel="Target score"
                  />
                </div>

                <div className="setup__opponents">
                  <span>Tonight&apos;s rivals</span>
                  <div>
                    {personas.map((p) => (
                      <span key={p.id} className="rival-chip" data-color={p.color}>
                        <i>{p.avatar}</i>
                        {p.name}
                        <em>{difficulty}</em>
                      </span>
                    ))}
                  </div>
                </div>

                <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => enterLocal('single')}>
                  Start solo match
                  <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </button>
              </div>
            )}

            {mode === 'local' && (
              <div className="setup__body">
                <div className="field">
                  <span>Players at the table</span>
                  <Segmented
                    options={[2, 3, 4].map((n) => ({ value: n, label: `${n} players` }))}
                    value={localCount}
                    onChange={(n) => {
                      setLocalCount(n);
                      setLocalNames((names) => names.map((v, i) => (i < n ? (v || DEFAULT_NAMES[i]) : v)));
                    }}
                    ariaLabel="Local player count"
                  />
                </div>

                <div className="field">
                  <span>Player names</span>
                  <div className="localnames">
                    {localNames.slice(0, localCount).map((n, i) => (
                      <label key={i} className="localnames__row">
                        <span className="localnames__num">{String(i + 1).padStart(2, '0')}</span>
                        <input
                          type="text"
                          maxLength={20}
                          value={n}
                          onChange={(e) => setLocalNames((names) => names.map((v, idx) => (idx === i ? e.target.value : v)))}
                          placeholder={DEFAULT_NAMES[i]}
                        />
                        {i === 0 && <em>YOU</em>}
                      </label>
                    ))}
                  </div>
                </div>

                <div className="field">
                  <span>Match target</span>
                  <Segmented
                    options={TARGETS.map((t) => ({ value: t, label: `${t} pts` }))}
                    value={targetScore}
                    onChange={setTargetScore}
                    ariaLabel="Target score"
                  />
                </div>

                <div className="setup__notice">
                  <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="5" y="10" width="14" height="10" rx="2.4" />
                    <path d="M8.5 10V7.5a3.5 3.5 0 1 1 7 0V10" />
                  </svg>
                  A privacy screen appears before every turn. Pass the device, reveal, play, then hide.
                </div>

                <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => enterLocal('local')}>
                  Start local match
                </button>
              </div>
            )}

            {mode === 'online' && (
              <div className="setup__body">
                <label className="field">
                  <span>Display name</span>
                  <input
                    type="text"
                    maxLength={20}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your arena name"
                    autoComplete="nickname"
                  />
                </label>

                <div className="online__grid">
                  <div className="online__panel">
                    <span className="online__label">CREATE</span>
                    <h3 className="font-display">Host a private table</h3>
                    <div className="field field--tight">
                      <span>Target score</span>
                      <Segmented
                        options={TARGETS.map((t) => ({ value: t, label: String(t) }))}
                        value={targetScore}
                        onChange={setTargetScore}
                        ariaLabel="Online target score"
                      />
                    </div>
                    <div className="online__row">
                      <label className="field field--tight">
                        <span>Seats</span>
                        <select value={maxPlayers} onChange={(e) => setMaxPlayers(Number(e.target.value))}>
                          <option value={2}>2 players</option>
                          <option value={3}>3 players</option>
                          <option value={4}>4 players</option>
                        </select>
                      </label>
                      <label className="field field--tight">
                        <span>Turn timer</span>
                        <select value={turnTimer} onChange={(e) => setTurnTimer(Number(e.target.value))}>
                          <option value={15}>15 seconds</option>
                          <option value={30}>30 seconds</option>
                          <option value={45}>45 seconds</option>
                          <option value={60}>60 seconds</option>
                        </select>
                      </label>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-block"
                      onPointerDown={(e) => e.preventDefault()}
                      onClick={createRoom}
                    >
                      Create room
                    </button>
                  </div>

                  <div className="online__panel online__panel--join">
                    <span className="online__label">JOIN</span>
                    <h3 className="font-display">Enter a code</h3>
                    <form
                      className="online__joinform"
                      onSubmit={(e) => {
                        e.preventDefault();
                        joinRoom();
                      }}
                    >
                      <label className="field field--tight">
                        <span>Room code</span>
                        <input
                          type="text"
                          className="code-input"
                          maxLength={8}
                          value={roomCode}
                          onChange={(e) => setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                          placeholder="X7K2M"
                          autoCapitalize="characters"
                          autoComplete="off"
                          enterKeyHint="go"
                          spellCheck="false"
                        />
                      </label>
                      <button
                        type="submit"
                        className="btn btn-cyan btn-block"
                        onPointerDown={(e) => e.preventDefault()}
                      >
                        Join room
                      </button>
                    </form>
                    <p className="online__note">
                      <span className="live-dot" /> Rooms are server-authoritative. Opponent hands never reach your browser.
                    </p>
                  </div>
                </div>

                <div className="setup__notice">
                  {IS_LOCAL_HOST
                    ? <>Online play needs the arena server running (<code>npm run dev</code> starts both). If nobody is online, add bots from the lobby.</>
                    : 'Online rooms use the hosted arena server. If it has gone to sleep, the first connection can take up to a minute.'}
                </div>
              </div>
            )}

            {error && <p className="setup__error" role="alert">{error}</p>}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
