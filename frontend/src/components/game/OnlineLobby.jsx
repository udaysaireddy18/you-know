import { useState } from 'react';
import { motion } from 'framer-motion';
import Logo from '../brand/Logo';

function BotIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="7" width="16" height="12" rx="3" />
      <path d="M12 4v3M8.5 12h.01M15.5 12h.01M9 16h6" />
    </svg>
  );
}

export default function OnlineLobby({
  room,
  selfId,
  busy,
  error,
  connection,
  onReady,
  onAddBot,
  onRemoveBot,
  onStart,
  onLeave,
  onCopy,
}) {
  const [difficulty, setDifficulty] = useState('medium');
  const [copied, setCopied] = useState(false);
  if (!room) return null;

  const self = room.players.find((p) => p.id === selfId);
  const isHost = self?.isHost;
  const humans = room.players.filter((p) => !p.isAI);
  const allReady = humans.length >= 1 && humans.every((p) => p.ready);
  const canStart = isHost && room.players.length >= 2 && allReady;
  const slots = Array.from({ length: room.settings.maxPlayers }, (_, i) => room.players[i]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
      onCopy?.();
    } catch { /* ignore */ }
  };

  return (
    <div className="game game--lobby">
      <div className="game__aurora" aria-hidden="true" />
      <div className="game__grid" aria-hidden="true" />

      <header className="lobbybar">
        <Logo size={34} />
        <div className="lobbybar__status">
          <span className={`live-dot ${connection !== 'connected' ? 'is-offline' : ''}`} />
          {connection === 'connected' ? 'CONNECTED' : connection === 'reconnecting' ? 'RECONNECTING' : 'CONNECTING'}
        </div>
        <button type="button" className="btn btn-sm btn-ghost" onClick={onLeave}>Leave lobby</button>
      </header>

      <main className="lobby">
        <motion.section
          className="lobby__hero"
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <span className="eyebrow">Private arena</span>
          <h1 className="font-display">YOUR TABLE IS <span className="gradient-text">LIVE.</span></h1>
          <p>Share the room code. When everyone is ready, the host starts the match.</p>

          <button type="button" className="lobby__code" onClick={copy} title="Copy room code">
            <span>ROOM CODE</span>
            <b className="font-display">{room.code}</b>
            <em>{copied ? 'COPIED ✓' : 'CLICK TO COPY'}</em>
          </button>

          <div className="lobby__meta">
            <span>{room.settings.maxPlayers} SEATS</span>
            <span>{room.settings.turnTimer}S TURN CLOCK</span>
            <span>TARGET {room.settings.targetScore}</span>
            <span>{humans.length} HUMAN{humans.length === 1 ? '' : 'S'}</span>
          </div>
        </motion.section>

        <section className="lobby__grid">
          <div className="lobby__seats glass">
            <div className="lobby__section-head">
              <h2 className="font-display">PLAYERS <b>{room.players.length}/{room.settings.maxPlayers}</b></h2>
              <span className="badge">TARGET {room.settings.targetScore}</span>
            </div>

            <div className="lobby__seat-list">
              {slots.map((player, i) => (
                <motion.div
                  key={player?.id || `empty-${i}`}
                  className={`lobbyslot ${player ? 'is-filled' : 'is-empty'} ${player?.id === selfId ? 'is-self' : ''}`}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.05 * i }}
                >
                  <span className="lobbyslot__num">{String(i + 1).padStart(2, '0')}</span>
                  {player ? (
                    <>
                      <span className="lobbyslot__avatar" data-color={player.color}>{player.avatar}</span>
                      <span className="lobbyslot__meta">
                        <b>{player.name}{player.id === selfId && <em>YOU</em>}</b>
                        <span>
                          {player.isAI ? `BOT · ${player.difficulty || 'medium'}` : player.connected ? 'CONNECTED' : 'RECONNECTING'}
                          {player.isHost ? ' · HOST' : ''}
                        </span>
                      </span>
                      {player.isAI ? (
                        <>
                          <span className="lobbyslot__ready is-ready">READY</span>
                          {isHost && (
                            <button type="button" className="lobbyslot__remove" onClick={() => onRemoveBot(player.id)} aria-label={`Remove ${player.name}`}>✕</button>
                          )}
                        </>
                      ) : (
                        <span className={`lobbyslot__ready ${player.ready ? 'is-ready' : ''}`}>
                          {player.ready ? 'READY' : 'WAITING'}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="lobbyslot__empty">Open seat</span>
                  )}
                </motion.div>
              ))}
            </div>

            {self && (
              <button
                type="button"
                className={`btn btn-block ${self.ready ? 'btn-ghost' : 'btn-cyan'}`}
                onClick={() => onReady(!self.ready)}
                disabled={busy}
              >
                {self.ready ? 'Ready — cancel' : 'I am ready'}
              </button>
            )}
            {error && <p className="lobby__error" role="alert">{error}</p>}
          </div>

          <div className="lobby__side">
            <div className="lobby__host glass">
              <div className="lobby__section-head">
                <h2 className="font-display">HOST CONTROLS</h2>
                {isHost && <span className="badge badge--host">YOU</span>}
              </div>
              {isHost ? (
                <>
                  <label className="lobby__field">
                    <span>Add a bot</span>
                    <div className="lobby__botrow">
                      <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} aria-label="Bot difficulty">
                        <option value="easy">Easy</option>
                        <option value="medium">Medium</option>
                        <option value="hard">Hard</option>
                      </select>
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={() => onAddBot(difficulty)}
                        disabled={busy || room.players.length >= room.settings.maxPlayers}
                      >
                        <BotIcon /> Add bot
                      </button>
                    </div>
                  </label>
                  <div className="lobby__rules">
                    <span><b>{room.settings.turnTimer}s</b> turn timer</span>
                    <span><b>{room.settings.targetScore}</b> target score</span>
                    <span><b>{room.settings.maxPlayers}</b> player table</span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-lg btn-block"
                    onClick={onStart}
                    disabled={busy || !canStart}
                  >
                    {room.players.length < 2
                      ? 'Add a player or bot'
                      : !allReady
                        ? 'Waiting for ready players'
                        : 'Start match'}
                  </button>
                  {!allReady && room.players.length >= 2 && (
                    <p className="lobby__hint">Every human player must press “I am ready”.</p>
                  )}
                </>
              ) : (
                <p className="lobby__waiting">
                  The host is setting the table. Your seat is locked in — the match will start automatically.
                </p>
              )}
            </div>

            <div className="lobby__tips glass">
              <h3 className="font-display">TABLE PROTOCOL</h3>
              <ul>
                <li><span>01</span> Every move is validated by the arena server.</li>
                <li><span>02</span> Disconnect and rejoin — your seat stays warm for 60s.</li>
                <li><span>03</span> Calling UNO is on you. Forget, and rivals can catch you.</li>
                <li><span>04</span> Challenge a Wild Draw Four if you suspect a bluff.</li>
              </ul>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
