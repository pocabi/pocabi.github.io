(() => {
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('#site-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      const isOpen = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(isOpen));
    });
    nav.addEventListener('click', (event) => {
      if (event.target.matches('a')) {
        nav.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  const canvas = document.querySelector('#game-canvas');
  const startButton = document.querySelector('#start-game');
  const pauseButton = document.querySelector('#pause-game');
  const restartButton = document.querySelector('#restart-game');
  const scoreElement = document.querySelector('#score');
  const highScoreElement = document.querySelector('#high-score');
  const statusElement = document.querySelector('#game-status');
  if (!canvas || !startButton || !pauseButton || !restartButton) return;

  const context = canvas.getContext('2d');
  const cellSize = 20;
  const columns = canvas.width / cellSize;
  const rows = canvas.height / cellSize;
  const directions = {
    up: { x: 0, y: -1 }, down: { x: 0, y: 1 },
    left: { x: -1, y: 0 }, right: { x: 1, y: 0 }
  };
  const opposite = { up: 'down', down: 'up', left: 'right', right: 'left' };
  let snake;
  let food;
  let direction;
  let nextDirection;
  let score;
  let timer = null;
  let status = 'ready';
  let highScore = Number.parseInt(localStorage.getItem('pocabi-worm-best') || '0', 10) || 0;
  highScoreElement.textContent = highScore;

  function resetGame() {
    snake = [{ x: 7, y: 8 }, { x: 6, y: 8 }, { x: 5, y: 8 }];
    direction = 'right';
    nextDirection = 'right';
    score = 0;
    food = makeFood();
    scoreElement.textContent = score;
    draw();
  }

  function makeFood() {
    let candidate;
    do {
      candidate = { x: Math.floor(Math.random() * columns), y: Math.floor(Math.random() * rows) };
    } while (snake && snake.some((part) => part.x === candidate.x && part.y === candidate.y));
    return candidate;
  }

  function draw() {
    context.fillStyle = '#15171c';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = 'rgba(255,255,255,.045)';
    for (let x = 0; x <= columns; x += 1) { context.beginPath(); context.moveTo(x * cellSize, 0); context.lineTo(x * cellSize, canvas.height); context.stroke(); }
    for (let y = 0; y <= rows; y += 1) { context.beginPath(); context.moveTo(0, y * cellSize); context.lineTo(canvas.width, y * cellSize); context.stroke(); }
    context.fillStyle = '#ff957d';
    context.beginPath();
    context.arc(food.x * cellSize + cellSize / 2, food.y * cellSize + cellSize / 2, 6, 0, Math.PI * 2);
    context.fill();
    snake.forEach((part, index) => {
      context.fillStyle = index === 0 ? '#ff5a36' : '#ff8065';
      context.fillRect(part.x * cellSize + 2, part.y * cellSize + 2, cellSize - 4, cellSize - 4);
    });
  }

  function setStatus(nextStatus) {
    status = nextStatus;
    const labels = { ready: 'Ready', playing: 'Playing', paused: 'Paused', over: 'Game over' };
    statusElement.textContent = labels[nextStatus];
    pauseButton.disabled = nextStatus !== 'playing' && nextStatus !== 'paused';
    pauseButton.textContent = nextStatus === 'paused' ? 'Resume' : 'Pause';
    startButton.textContent = nextStatus === 'playing' ? 'Playing' : 'Start game';
  }

  function stopTimer() {
    if (timer !== null) { clearInterval(timer); timer = null; }
  }

  function startGame() {
    if (status === 'playing') return;
    if (status === 'over') resetGame();
    setStatus('playing');
    stopTimer();
    timer = setInterval(tick, 125);
  }

  function togglePause() {
    if (status === 'playing') { stopTimer(); setStatus('paused'); }
    else if (status === 'paused') { setStatus('playing'); timer = setInterval(tick, 125); }
  }

  function endGame() {
    stopTimer();
    setStatus('over');
    if (score > highScore) {
      highScore = score;
      localStorage.setItem('pocabi-worm-best', String(highScore));
      highScoreElement.textContent = highScore;
    }
  }

  function tick() {
    direction = nextDirection;
    const head = { x: snake[0].x + directions[direction].x, y: snake[0].y + directions[direction].y };
    const hitWall = head.x < 0 || head.x >= columns || head.y < 0 || head.y >= rows;
    const willEat = head.x === food.x && head.y === food.y;
    const body = willEat ? snake : snake.slice(0, -1);
    if (hitWall || body.some((part) => part.x === head.x && part.y === head.y)) { endGame(); return; }
    snake.unshift(head);
    if (willEat) { score += 10; scoreElement.textContent = score; food = makeFood(); }
    else snake.pop();
    draw();
  }

  function requestDirection(next) {
    if (status === 'ready' || status === 'over') startGame();
    if (status !== 'playing' && status !== 'paused') return;
    if (next !== opposite[direction]) nextDirection = next;
  }

  document.addEventListener('keydown', (event) => {
    const keyMap = { ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down', ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right' };
    if (keyMap[event.key]) { event.preventDefault(); requestDirection(keyMap[event.key]); }
    if (event.code === 'Space') { event.preventDefault(); togglePause(); }
  });
  document.querySelectorAll('[data-direction]').forEach((button) => button.addEventListener('click', () => requestDirection(button.dataset.direction)));
  startButton.addEventListener('click', startGame);
  pauseButton.addEventListener('click', togglePause);
  restartButton.addEventListener('click', () => { stopTimer(); resetGame(); setStatus('ready'); });
  resetGame();
  setStatus('ready');
})();
