# NEON ARCADE

A self-contained browser arcade with **63 games** across action, party, puzzle, brain, classics, cards, sports and local 2-player modes.

No build step, no dependencies, no install. Unzip it and open `index.html` (double-click it, or serve the folder with any static server).

## Playing

- Click a game card to play. `Esc` or **← Arcade** returns to the hub.
- Keyboard, mouse, touch and swipe are supported; games that need buttons show a touch pad on phones.
- **2P games are local multiplayer on one keyboard:** player 1 uses **WASD**, player 2 uses the **arrow keys**. Shooting/dash/brake keys differ per game and are shown in-game.
- Best scores are saved in `localStorage` and shown on the hub cards.
- Sound can be muted from the top bar (the setting persists).

## The games

**Action (10)** — Snake, Pong, Breakout, Sky Hopper, Star Blaster, Jelly Jump, Neon Dash, Hop!, Asteroids, Sky Shield

**Party & quick play (10)** — Stacker, Beat Tiles, Whack-a-Mole, Target Rush, Reflex, Simon, Word Sprint, Hue Hunt, Perfect Timing, Fruit Frenzy

**Puzzle (11)** — 2048, Minesweeper, Slide Puzzle, Memory Match, Lights Out, Word Scramble, Maze Escape, Gem Cascade, Sokoban, Traffic Jam, Pipe Dream

**Brain (9)** — Mastermind, Sudoku, Nonogram, Trivia, Word Lock, Math Blitz, Color Clash, Focus Grid, Word Search

**Classics (9)** — Tetris, Tic-Tac-Toe, Connect Four, Hangman, Blackjack, Higher / Lower, Reversi, Battleship, Checkers

**Cards (3)** — Video Poker, Solitaire, Pyramid Solitaire

**Sports (4)** — Darts, Bowling, Dirt Bike, Basketball

**2P (7)** — Pong Duel, Snake Duel, Tron Duel, Sumo Push, Air Hockey, Drift Ring, Sky Duel

## Structure

```
index.html          shell + script order
styles.css          the whole visual theme
arcade.js           game registry, shell, API, sound, storage
games-action.js     action games
games-fun.js        party / quick games
games-puzzle.js     puzzle games
games-classic.js    classic arcade & table games
games-sports.js     darts, bowling, dirt bike
games-brain.js      mastermind, sudoku, nonogram, trivia
games-board.js      reversi, battleship
games-cards.js      video poker, solitaire
games-2p.js         local versus games
games-racing.js     drift racing, dirt biking, sky dueling
games-brain2.js     word lock, math blitz, color clash, focus grid
games-arcade2.js    asteroids, sky shield, fruit frenzy, basketball
games-puzzle2.js    gem cascade, sokoban, traffic jam, pipe dream
games-more.js       checkers, pyramid solitaire, word search
```

## Adding a game

Each game file calls `Arcade.register({...})`:

```js
Arcade.register({
  id: 'my-game',
  name: 'My Game',
  emoji: '🎮',
  cat: 'Party',
  blurb: 'One-line pitch.',
  glow: '#22d3ee',
  fmtBest: v => v + ' pts',
  mount(root, api) {
    const view = api.canvas(480, 480);
    const keys = api.keys();
    api.loop(dt => {
      // draw with view.ctx, update with dt seconds
      keys.end();
    });
  }
});
```

`api` provides `canvas`, `loop`, `keys`, `pointer`, `controls`, `onKey`, `hud`, `best`, `submit`, `sfx`, `tone`, `timeout`, `interval`, `cleanup` and `on`.
