(() => {
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('#site-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      const open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
    });
    nav.addEventListener('click', (event) => {
      if (event.target.matches('a')) { nav.classList.remove('is-open'); toggle.setAttribute('aria-expanded', 'false'); }
    });
  }

  const canvas = document.querySelector('#game-canvas');
  const startButton = document.querySelector('#start-game');
  const pauseButton = document.querySelector('#pause-game');
  const restartButton = document.querySelector('#restart-game');
  const scoreElement = document.querySelector('#score');
  const highScoreElement = document.querySelector('#high-score');
  const statusElement = document.querySelector('#game-status');
  const chainStatusElement = document.querySelector('#chain-status');
  const chainEventElement = document.querySelector('#chain-event');
  if (!canvas || !startButton || !pauseButton || !restartButton) return;

  const ctx = canvas.getContext('2d');
  const CELL = 50;
  const COLS = 6;
  const ROWS = 12;
  const COLORS = ['#ff5a36', '#ffd166', '#62d7d0', '#8e7dff'];
  const OFFSETS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  let board;
  let piece;
  let score = 0;
  let best = Number.parseInt(localStorage.getItem('pocabi-puyo-best') || '0', 10) || 0;
  let timer = null;
  let gameState = 'ready';
  highScoreElement.textContent = best;

  const freshBoard = () => Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  const randomColor = () => Math.floor(Math.random() * COLORS.length);
  const newPiece = () => ({ x: 2, y: 0, rotation: 0, colors: [randomColor(), randomColor()] });
  const cells = (item) => {
    const [dx, dy] = OFFSETS[item.rotation];
    return [{ x: item.x, y: item.y, color: item.colors[0] }, { x: item.x + dx, y: item.y + dy, color: item.colors[1] }];
  };
  const canPlace = (item) => cells(item).every((cell) => cell.x >= 0 && cell.x < COLS && cell.y < ROWS && (cell.y < 0 || !board[cell.y][cell.x]));

  function reset() { stopTimer(); board = freshBoard(); piece = newPiece(); score = 0; scoreElement.textContent = score; if (chainStatusElement) chainStatusElement.textContent = 'Chain 0'; if (chainEventElement) chainEventElement.textContent = '연쇄를 만들어보세요.'; draw(); }
  function drawBlob(x, y, color, ghost = false) {
    if (y < 0) return;
    ctx.fillStyle = ghost ? 'rgba(255,255,255,.16)' : COLORS[color];
    ctx.beginPath(); ctx.arc(x * CELL + CELL / 2, y * CELL + CELL / 2, CELL * .38, 0, Math.PI * 2); ctx.fill();
    if (!ghost) { ctx.fillStyle = 'rgba(255,255,255,.38)'; ctx.beginPath(); ctx.arc(x * CELL + CELL * .38, y * CELL + CELL * .36, CELL * .09, 0, Math.PI * 2); ctx.fill(); }
  }
  function draw() {
    ctx.fillStyle = '#15171c'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.strokeStyle = 'rgba(255,255,255,.055)';
    for (let x = 0; x <= COLS; x += 1) { ctx.beginPath(); ctx.moveTo(x * CELL, 0); ctx.lineTo(x * CELL, canvas.height); ctx.stroke(); }
    for (let y = 0; y <= ROWS; y += 1) { ctx.beginPath(); ctx.moveTo(0, y * CELL); ctx.lineTo(canvas.width, y * CELL); ctx.stroke(); }
    board.forEach((row, y) => row.forEach((color, x) => { if (color !== null) drawBlob(x, y, color); }));
    if (!piece) return;
    cells(piece).forEach((cell) => drawBlob(cell.x, cell.y, cell.color));
    let ghost = { ...piece };
    while (canPlace({ ...ghost, y: ghost.y + 1 })) ghost = { ...ghost, y: ghost.y + 1 };
    cells(ghost).forEach((cell) => { if (cell.y !== piece.y) drawBlob(cell.x, cell.y, cell.color, true); });
  }
  function setState(next) { gameState = next; statusElement.textContent = { ready: 'Ready', playing: 'Playing', paused: 'Paused', over: 'Game over' }[next]; pauseButton.disabled = next !== 'playing' && next !== 'paused'; pauseButton.textContent = next === 'paused' ? 'Resume' : 'Pause'; }
  function stopTimer() { if (timer !== null) { clearInterval(timer); timer = null; } }
  function start() { if (gameState === 'playing') return; if (gameState === 'over') reset(); setState('playing'); stopTimer(); timer = setInterval(tick, 420); }
  function pause() { if (gameState === 'playing') { stopTimer(); setState('paused'); } else if (gameState === 'paused') { setState('playing'); timer = setInterval(tick, 420); } }
  function finish() { stopTimer(); setState('over'); if (score > best) { best = score; highScoreElement.textContent = best; localStorage.setItem('pocabi-puyo-best', String(best)); } }
  function tick() { const next = { ...piece, y: piece.y + 1 }; if (canPlace(next)) { piece = next; draw(); return; } lock(); gravity(); if (!clearGroups()) { piece = newPiece(); if (!canPlace(piece)) finish(); } draw(); }
  function lock() { cells(piece).forEach((cell) => { if (cell.y >= 0) board[cell.y][cell.x] = cell.color; }); }
  function clearGroups() {
    let cleared = false; let chain = 0;
    while (true) {
      const groups = findGroups(); if (!groups.length) break; cleared = true; chain += 1; let count = 0;
      groups.forEach((group) => group.forEach((cell) => { board[cell.y][cell.x] = null; count += 1; }));
      const gained = count * 10 * chain; score += gained; scoreElement.textContent = score; if (chainStatusElement) chainStatusElement.textContent = `${chain} Chain`; if (chainEventElement) { chainEventElement.textContent = `${chain} Chain · +${gained} points`; chainEventElement.classList.remove('is-active'); void chainEventElement.offsetWidth; chainEventElement.classList.add('is-active'); } gravity();
    }
    if (cleared && score > best) { best = score; highScoreElement.textContent = best; localStorage.setItem('pocabi-puyo-best', String(best)); }
    return cleared;
  }
  function findGroups() {
    const visited = new Set(); const groups = [];
    board.forEach((row, y) => row.forEach((color, x) => {
      const key = `${x},${y}`; if (color === null || visited.has(key)) return;
      const queue = [{ x, y }]; const group = []; visited.add(key);
      while (queue.length) {
        const cell = queue.shift(); group.push(cell);
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const nx = cell.x + dx; const ny = cell.y + dy; const next = `${nx},${ny}`; if (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS && !visited.has(next) && board[ny][nx] === color) { visited.add(next); queue.push({ x: nx, y: ny }); } });
      }
      if (group.length >= 4) groups.push(group);
    }));
    return groups;
  }
  function gravity() { for (let x = 0; x < COLS; x += 1) { const filled = board.map((row) => row[x]).filter((color) => color !== null); for (let y = ROWS - 1; y >= 0; y -= 1) board[y][x] = filled[ROWS - 1 - y] ?? null; } }
  function horizontal(delta) { if (gameState !== 'playing') return; const next = { ...piece, x: piece.x + delta }; if (canPlace(next)) { piece = next; draw(); } }
  function down() { if (gameState !== 'playing') return; const next = { ...piece, y: piece.y + 1 }; if (canPlace(next)) { piece = next; score += 1; scoreElement.textContent = score; draw(); } else tick(); }
  function rotate() { if (gameState !== 'playing') return; const next = { ...piece, rotation: (piece.rotation + 1) % OFFSETS.length }; if (canPlace(next)) piece = next; else if (canPlace({ ...next, x: next.x - 1 })) piece = { ...next, x: next.x - 1 }; else if (canPlace({ ...next, x: next.x + 1 })) piece = { ...next, x: next.x + 1 }; draw(); }
  function drop() { if (gameState !== 'playing') return; while (canPlace({ ...piece, y: piece.y + 1 })) piece = { ...piece, y: piece.y + 1 }; tick(); }
  function action(name) { if (gameState === 'ready' || gameState === 'over') start(); if (name === 'left') horizontal(-1); if (name === 'right') horizontal(1); if (name === 'down') down(); if (name === 'rotate') rotate(); if (name === 'drop') drop(); }
  document.addEventListener('keydown', (event) => { const map = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowDown: 'down', s: 'down', S: 'down', ArrowUp: 'rotate', w: 'rotate', W: 'rotate' }; if (map[event.key]) { event.preventDefault(); action(map[event.key]); } if (event.code === 'Space') { event.preventDefault(); drop(); } if (event.code === 'KeyP') { event.preventDefault(); pause(); } });
  document.querySelectorAll('[data-action]').forEach((button) => button.addEventListener('click', () => action(button.dataset.action)));
  startButton.addEventListener('click', start); pauseButton.addEventListener('click', pause); restartButton.addEventListener('click', () => { reset(); setState('ready'); }); reset(); setState('ready');
})();
