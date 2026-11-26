
import { useEffect, useMemo, useRef, useState } from 'react';

const LEVELS = {
  Easy: { size: 9, max: 17 },
  Medium: { size: 15, max: 23 },
  Hard: { size: 21, max: 29 },
  Extreme: { size: 29, max: 39 },
};

const DIRS = [[-1, 0], [0, 1], [1, 0], [0, -1]];
const OPP = [2, 3, 0, 1];

const KEYS = {
  ArrowUp: 0,
  ArrowRight: 1,
  ArrowDown: 2,
  ArrowLeft: 3,
  w: 0, d: 1, s: 2, a: 3,
  W: 0, D: 1, S: 2, A: 3,
};

function formatTime(ms) {
  const total = Math.floor(ms / 10);
  const minutes = String(Math.floor(total / 6000)).padStart(2, '0');
  const seconds = String(Math.floor(total / 100) % 60).padStart(2, '0');
  const hundredths = String(total % 100).padStart(2, '0');
  return `${minutes}:${seconds}.${hundredths}`;
}

function buildMaze(difficulty, level, previous = '') {
  const { size, max } = LEVELS[difficulty];
  const n = Math.min(max, size + (level - 1) * 2);

  let walls;
  let signature;

  do {
    walls = Array.from(
      { length: n * n },
      () => [true, true, true, true]
    );

    const visited = new Set([0]);
    const stack = [0];

    while (stack.length) {
      const current = stack[stack.length - 1];
      const row = Math.floor(current / n);
      const col = current % n;
      const choices = [];

      DIRS.forEach(([dr, dc], direction) => {
        const nr = row + dr;
        const nc = col + dc;
        const next = nr * n + nc;

        if (
          nr >= 0 && nr < n &&
          nc >= 0 && nc < n &&
          !visited.has(next)
        ) {
          choices.push({ direction, next });
        }
      });

      if (!choices.length) {
        stack.pop();
        continue;
      }

      const choice = choices[Math.floor(Math.random() * choices.length)];
      const { direction, next } = choice;

      walls[current][direction] = false;
      walls[next][OPP[direction]] = false;

      visited.add(next);
      stack.push(next);
    }

    signature = walls.map(w => w.map(Number).join('')).join('');
  } while (signature === previous);

  // Find a reachable exit and shortest path.
  const queue = [0];
  const distance = Array(n * n).fill(-1);
  const parent = Array(n * n).fill(-1);

  distance[0] = 0;
  let exit = 0;

  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    const row = Math.floor(cell / n);
    const col = cell % n;

    DIRS.forEach(([dr, dc], direction) => {
      if (walls[cell][direction]) return;

      const next = (row + dr) * n + col + dc;
      if (distance[next] !== -1) return;

      distance[next] = distance[cell] + 1;
      parent[next] = cell;
      queue.push(next);

      if (distance[next] > distance[exit]) {
        exit = next;
      }
    });
  }

  const route = [];

  for (let cell = exit; cell !== -1; cell = parent[cell]) {
    route.push(cell);
  }

  route.reverse();

  return { n, walls, exit, route, signature };
}

function freshGame(difficulty = 'Easy', level = 1, previous = '') {
  return {
    difficulty,
    level,
    maze: buildMaze(difficulty, level, previous),
    player: 0,
    steps: 0,
    status: 'ready',
    showPath: false,
  };
}

export default function App() {
  const [game, setGame] = useState(() => freshGame());
  const [elapsed, setElapsed] = useState(0);

  const [bests, setBests] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('codyza-maze-bests') || '{}');
    } catch {
      return {};
    }
  });

  const started = useRef(null);
  const savedMs = useRef(0);

  const {
    difficulty, level, maze, player,
    steps, status, showPath
  } = game;

  const bestKey = `${difficulty}-${level}`;
  const personalBest = bests[bestKey];

  const pathCells = useMemo(
    () => new Set(showPath ? maze.route : []),
    [showPath, maze]
  );

  // Update the timer while playing.
  useEffect(() => {
    if (status !== 'playing') return;

    const timer = setInterval(() => {
      setElapsed(savedMs.current + performance.now() - started.current);
    }, 50);

    return () => clearInterval(timer);
  }, [status]);

  // Save personal best times.
  useEffect(() => {
    try {
      localStorage.setItem('codyza-maze-bests', JSON.stringify(bests));
    } catch {
      // Game still works when browser storage is unavailable.
    }
  }, [bests]);

  function move(direction) {
    if (status !== 'ready' && status !== 'playing') return;
    if (maze.walls[player][direction]) return;

    if (status === 'ready') {
      started.current = performance.now();
    }

    const row = Math.floor(player / maze.n);
    const col = player % maze.n;
    const [dr, dc] = DIRS[direction];
    const next = (row + dr) * maze.n + (col + dc);

    const won = next === maze.exit;

    if (won) {
      const finalTime =
        savedMs.current + performance.now() - started.current;

      savedMs.current = finalTime;
      started.current = null;
      setElapsed(finalTime);

      setBests(old =>
        old[bestKey] == null || finalTime < old[bestKey]
          ? { ...old, [bestKey]: finalTime }
          : old
      );
    }

    setGame(old => ({
      ...old,
      player: next,
      steps: old.steps + 1,
      status: won ? 'won' : 'playing',
    }));
  }

  // Keyboard controls.
  useEffect(() => {
    const handle = event => {
      if (
        ['INPUT', 'SELECT', 'TEXTAREA'].includes(
          event.target?.tagName
        )
      ) return;

      const direction = KEYS[event.key];

      if (direction === undefined) return;

      event.preventDefault();
      move(direction);
    };

    window.addEventListener('keydown', handle);

    return () => window.removeEventListener('keydown', handle);
  });

  function pauseOrResume() {
    if (status === 'playing') {
      savedMs.current += performance.now() - started.current;
      started.current = null;
      setElapsed(savedMs.current);
      setGame(old => ({ ...old, status: 'paused' }));
    } else if (status === 'paused') {
      started.current = performance.now();
      setGame(old => ({ ...old, status: 'playing' }));
    }
  }

  function reset(
    nextDifficulty = difficulty,
    nextLevel = level,
    newMaze = false
  ) {
    started.current = null;
    savedMs.current = 0;
    setElapsed(0);

    if (
      newMaze ||
      nextDifficulty !== difficulty ||
      nextLevel !== level
    ) {
      const previous =
        nextDifficulty === difficulty && nextLevel === level
          ? maze.signature
          : '';

      setGame(freshGame(nextDifficulty, nextLevel, previous));
    } else {
      setGame(old => ({
        ...old,
        player: 0,
        steps: 0,
        status: 'ready',
        showPath: false,
      }));
    }
  }

  return (
    <div className="app">
      <style>{styles}</style>

      <header className="topbar">
        <div className="logo">
          <img src="/logo.png" alt="Bhandari MazeEscape Logo" className="logoMark" />
          <div>
            <strong>Bhandari MazeEscape</strong>
            <small>by Codyza</small>
          </div>
        </div>
        <span className="tag">PROCEDURAL MAZE ADVENTURE</span>
      </header>

      <main className="layout">
        <section className="gamePane">
          <div className="heading">
            <div>
              <p className="eyebrow">FIND YOUR WAY OUT</p>
              <h1>Beat the maze.</h1>
              <p>Every level is different. How fast can you escape?</p>
            </div>
            <span className="levelTag">Level {level}</span>
          </div>

          <div className="stats">
            <div>
              <span>TIME</span>
              <b>{formatTime(elapsed)}</b>
            </div>
            <div>
              <span>MOVES</span>
              <b>{steps}</b>
            </div>
            <div>
              <span>DIFFICULTY</span>
              <b>{difficulty}</b>
            </div>
            <div>
              <span>PERSONAL BEST</span>
              <b>
                {personalBest != null
                  ? formatTime(personalBest)
                  : '—'}
              </b>
            </div>
          </div>

          <div className="boardFrame">
            <div
              className="board"
              style={{
                gridTemplateColumns: `repeat(${maze.n}, minmax(0,1fr))`,
              }}
            >
              {maze.walls.map((w, i) => {
                const fog =
                  difficulty === 'Extreme' &&
                  status !== 'won' &&
                  Math.abs(
                    Math.floor(i / maze.n) -
                    Math.floor(player / maze.n)
                  ) +
                  Math.abs(i % maze.n - player % maze.n) > 2;

                return (
                  <div
                    key={i}
                    className={`cell ${fog ? 'fog' : ''} ${
                      pathCells.has(i) ? 'solution' : ''
                    }`}
                    style={{
                      borderTop: w[0]
                        ? '2px solid #58799c'
                        : '2px solid transparent',
                      borderRight: w[1]
                        ? '2px solid #58799c'
                        : '2px solid transparent',
                      borderBottom: w[2]
                        ? '2px solid #58799c'
                        : '2px solid transparent',
                      borderLeft: w[3]
                        ? '2px solid #58799c'
                        : '2px solid transparent',
                    }}
                  >
                    {i === player && <i className="dot" />}
                    {i === maze.exit && i !== player && !fog && (
                      <i className="goal" />
                    )}
                  </div>
                );
              })}
            </div>

            {status === 'paused' && (
              <div className="overlay">
                <strong>PAUSED</strong>
                <button onClick={pauseOrResume}>Resume game</button>
              </div>
            )}
          </div>

          <div className="instructions">
            🟢 You &nbsp; 🟡 Exit &nbsp; • &nbsp;
            Arrow keys or WASD to move
          </div>

          <div className="controls">
            <button
              className="up"
              onClick={() => move(0)}
              aria-label="Up"
            >
              ↑
            </button>
            <button
              className="left"
              onClick={() => move(3)}
              aria-label="Left"
            >
              ←
            </button>
            <button
              className="down"
              onClick={() => move(2)}
              aria-label="Down"
            >
              ↓
            </button>
            <button
              className="right"
              onClick={() => move(1)}
              aria-label="Right"
            >
              →
            </button>
          </div>
        </section>

        <aside className="sidebar">
          <div className="panel">
            <h2>Game settings</h2>

            <label htmlFor="difficulty">Difficulty</label>
            <select
              id="difficulty"
              value={difficulty}
              onChange={e => reset(e.target.value, 1, true)}
            >
              {Object.keys(LEVELS).map(name => (
                <option key={name}>{name}</option>
              ))}
            </select>

            <button
              className="primary"
              onClick={() => reset(difficulty, level, true)}
            >
              ✦ New maze
            </button>

            <button onClick={() => reset()}>
              ↺ Restart same maze
            </button>

            <button
              onClick={pauseOrResume}
              disabled={!['playing', 'paused'].includes(status)}
            >
              {status === 'paused' ? '▶ Resume' : 'Ⅱ Pause'}
            </button>
          </div>

          <div className="panel">
            <h2>How to play</h2>
            <p>
              Move from the green start to the yellow exit.
              Walls block movement. The timer starts on your
              first valid move.
            </p>
            <p>
              Extreme mode only reveals nearby cells.
              Finish a level to unlock the next, harder maze.
            </p>
          </div>

          {status === 'won' && (
            <div className="panel win">
              <h2>🎉 Maze complete!</h2>
              <p>Level {level} • {difficulty}</p>

              <div className="resultLine">
                Completion time <b>{formatTime(elapsed)}</b>
              </div>
              <div className="resultLine">
                Your moves <b>{steps}</b>
              </div>
              <div className="resultLine">
                Shortest route <b>{maze.route.length - 1} moves</b>
              </div>
              <div className="resultLine">
                Personal best
                <b>
                  {formatTime(
                    Math.min(elapsed, bests[bestKey] ?? elapsed)
                  )}
                </b>
              </div>

              <button
                onClick={() =>
                  setGame(old => ({
                    ...old,
                    showPath: !old.showPath,
                  }))
                }
              >
                {showPath ? 'Hide' : 'Reveal'} shortest path
              </button>

              <button
                className="primary"
                onClick={() => reset(difficulty, level + 1, true)}
              >
                Next level →
              </button>
            </div>
          )}
        </aside>
      </main>

      <footer>
        Powered by <strong>Codyza</strong> · Real mazes. Real results.
      </footer>
    </div>
  );
}

const styles = `
* {
  box-sizing: border-box;
}

body {
  margin: 0 !important;
  display: block !important;
  min-width: 0 !important;
  background: #091221;
  color: #f4f7ff;
  font-family: Inter, system-ui, Arial, sans-serif;
}

button, select {
  font: inherit;
}

button {
  cursor: pointer;
}

#root {
  width: 100%;
  max-width: none;
  margin: 0;
  padding: 0;
}

.app {
  min-height: 100vh;
  background: radial-gradient(
    ellipse at 70% 0%,
    #1d3550 0%,
    #0b1526 54%,
    #091221 100%
  );
}

.topbar {
  border-bottom: 1px solid #2a3c53;
  padding: 18px max(22px, 4vw);
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.logo {
  display: flex;
  align-items: center;
  gap: 12px;
}

.logo strong {
  font-size: 23px;
}

.logo small {
  display: block;
  color: #8ca1bb;
  font-size: 12px;
}

.logoMark {
  width: 52px;
  height: 52px;
  object-fit: contain;
  border-radius: 12px;
  padding: 0;
  background: transparent;
}

.tag {
  color: #7cf9d4;
  letter-spacing: 1.5px;
  font-size: 11px;
}

.layout {
  max-width: 1280px;
  margin: 0 auto;
  padding: 32px 20px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 22px;
}

.gamePane, .panel {
  border: 1px solid #294059;
  border-radius: 20px;
  background: #111e32;
  padding: 20px;
}

.heading {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: center;
}

.heading h1 {
  font-size: clamp(26px, 4vw, 43px);
  margin: 3px 0;
}

.heading p {
  color: #a5b5c9;
  margin: 3px 0 18px;
}

.eyebrow {
  font-size: 11px;
  font-weight: 800;
  color: #59e9c3 !important;
  letter-spacing: 2px;
}

.levelTag {
  background: #1c3e4a;
  color: #80f4ce;
  padding: 9px 12px;
  border-radius: 30px;
  white-space: nowrap;
}

.stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  margin: 12px 0 22px;
}

.stats > div {
  background: #172840;
  border: 1px solid #2a405c;
  border-radius: 12px;
  padding: 12px;
}

.stats span {
  display: block;
  font-size: 10px;
  letter-spacing: 1px;
  color: #9db1ca;
}

.stats b {
  display: block;
  font-size: clamp(13px, 2.2vw, 22px);
  margin-top: 7px;
  font-variant-numeric: tabular-nums;
}

.boardFrame {
  width: min(100%, 620px);
  aspect-ratio: 1;
  margin: 0 auto;
  position: relative;
  background: #0b192b;
  border: 8px solid #21364f;
  border-radius: 12px;
  overflow: hidden;
}

.board {
  width: 100%;
  height: 100%;
  display: grid;
}

.cell {
  min-width: 0;
  min-height: 0;
  position: relative;
  background: #102137;
}

.cell.solution {
  background: #175b59;
}

.cell.fog {
  background: #07101d !important;
  border-color: #07101d !important;
}

.dot, .goal {
  position: absolute;
  inset: 23%;
  border-radius: 50%;
  z-index: 1;
}

.dot {
  background: #45f1b9;
  box-shadow: 0 0 9px #3bf8b7;
}

.goal {
  background: #ffd15c;
  box-shadow: 0 0 9px #f9bb40;
}

.overlay {
  position: absolute;
  inset: 0;
  background: #07101dda;
  display: grid;
  place-content: center;
  text-align: center;
  gap: 18px;
  font-size: 32px;
  font-weight: 800;
}

.instructions {
  text-align: center;
  color: #9caec5;
  font-size: 13px;
  margin: 16px 0;
}

.controls {
  display: grid;
  width: 174px;
  grid-template-columns: repeat(3, 54px);
  grid-template-rows: repeat(2, 54px);
  gap: 6px;
  margin: 0 auto;
}

.controls button {
  font-size: 25px;
  padding: 0;
}

.controls .up {
  grid-column: 2;
}

.controls .left {
  grid-column: 1;
  grid-row: 2;
}

.controls .down {
  grid-column: 2;
  grid-row: 2;
}

.controls .right {
  grid-column: 3;
  grid-row: 2;
}

.sidebar {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.panel h2 {
  margin: 0 0 16px;
  font-size: 19px;
}

.panel p {
  color: #a6b7cb;
  line-height: 1.65;
  font-size: 14px;
}

.panel label {
  display: block;
  color: #9caec5;
  margin-bottom: 8px;
  font-size: 13px;
}

.panel select,
.panel button,
.controls button,
.overlay button {
  width: 100%;
  background: #1b304a;
  color: #f4f7ff;
  border: 1px solid #36516e;
  border-radius: 10px;
  padding: 12px;
  margin: 0 0 10px;
}

.panel select {
  margin-bottom: 20px;
}

.panel button:hover,
.controls button:hover {
  background: #294363;
}

.panel button:disabled {
  cursor: not-allowed;
  opacity: .45;
}

.panel .primary,
.overlay button {
  background: #37deb3;
  color: #062c29;
  border-color: #37deb3;
  font-weight: 800;
}

.win {
  border-color: #39caa7;
}

.resultLine {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid #2a3c53;
  font-size: 13px;
}

.win button:first-of-type {
  margin-top: 20px;
}

footer {
  text-align: center;
  color: #8da4bd;
  padding: 20px 10px 34px;
}

footer strong {
  color: #70ebc5;
}

@media (max-width: 900px) {
  .layout {
    grid-template-columns: 1fr;
  }

  .sidebar {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .tag {
    display: none;
  }
}

@media (max-width: 540px) {
  .layout {
    padding: 16px 9px;
  }

  .gamePane, .panel {
    padding: 13px;
  }

  .stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .sidebar {
    grid-template-columns: 1fr;
  }

  .boardFrame {
    border-width: 4px;
  }

  .cell {
    border-width: 1px !important;
  }
}
`;