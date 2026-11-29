const holesContainer = document.getElementById('holes');
const scoreEl = document.getElementById('score');
const secondStatEl = document.getElementById('secondStat');
const secondStatLabel = document.getElementById('secondStatLabel');
const startScreen = document.getElementById('startScreen');
const gameOver = document.getElementById('gameOver');
const finalScore = document.getElementById('finalScore');
const board = document.getElementById('board');
const radioAudio = document.getElementById('radioAudio');
const radioButton = document.getElementById('radioButton');
const nextTrackButton = document.getElementById('nextTrackButton');
const trackName = document.getElementById('trackName');
const rewardOverlay = document.getElementById('rewardOverlay');
const gameOverImage = document.getElementById('gameOverImage');

const playlist = [
  { src: 'assets/Neset-Ertas-Ah-Yalan-Dunya.mp3', name: 'Neşet Ertaş · Ah Yalan Dünya', title: 'Ah Yalan Dünya' },
  { src: 'assets/Kivircik-Ali-Isirgan-Otu.mp3', name: 'Kıvırcık Ali · Isırgan Otu', title: 'Isırgan Otu' },
  { src: 'assets/Ahmet-Kaya-Kum-Gibi.mp3', name: 'Ahmet Kaya · Kum Gibi', title: 'Kum Gibi' }
];
let trackIndex = 0;

let score = 0;
let lives = 10;
let timeLeft = 30;
let selectedMode = 'survivor';
let active = false;
let spawnTimer = null;
let countdownTimer = null;
let hideTimers = new Map();

for (let i = 0; i < 9; i++) {
  const hole = document.createElement('div');
  hole.className = 'hole';
  hole.dataset.index = i;
  hole.innerHTML = `
    <div class="cigarette">
      <div class="stick"></div>
      <div class="tip"></div>
      <div class="filter"></div>
    </div>`;
  hole.addEventListener('pointerdown', handleHolePress);
  holesContainer.appendChild(hole);
}

const holes = [...document.querySelectorAll('.hole')];

function startGame(mode = selectedMode) {
  clearInterval(spawnTimer);
  clearInterval(countdownTimer);
  hideTimers.forEach(clearTimeout);
  hideTimers.clear();
  selectedMode = mode;
  holes.forEach(hole => {
    hole.classList.remove('up');
    hole.querySelector('.cigarette').classList.remove('burning');
  });

  score = 0;
  lives = 10;
  timeLeft = 30;
  rewardOverlay.classList.add('hidden');
  gameOverImage.classList.add('hidden');
  active = true;
  scoreEl.textContent = score;

  if (selectedMode === 'timed') {
    secondStatLabel.textContent = 'Süre';
    secondStatEl.textContent = timeLeft;
    countdownTimer = setInterval(() => {
      timeLeft--;
      secondStatEl.textContent = timeLeft;
      if (timeLeft <= 0) endGame();
    }, 1000);
  } else {
    secondStatLabel.textContent = 'Can';
    secondStatEl.textContent = lives;
  }

  startScreen.classList.add('hidden');
  gameOver.classList.add('hidden');

  const spawnDelay = selectedMode === 'hard' ? 560 : selectedMode === 'timed' ? 420 : 700;
  spawnTimer = setInterval(() => {
    spawnCigarette();
    if (selectedMode === 'timed' && Math.random() < 0.42) spawnCigarette();
    if (selectedMode === 'hard' && Math.random() < 0.22) spawnCigarette();
  }, spawnDelay);
  spawnCigarette();
}

function spawnCigarette() {
  if (!active) return;

  const available = holes.filter(hole => !hole.classList.contains('up'));
  if (!available.length) return;

  const hole = available[Math.floor(Math.random() * available.length)];
  hole.classList.add('up');
  const cigarette = hole.querySelector('.cigarette');
  cigarette.classList.remove('burning');

  const timer = setTimeout(() => hideCigarette(hole), 900);
  hideTimers.set(hole, timer);
}

function hideCigarette(hole) {
  hole.classList.remove('up');
  hole.querySelector('.cigarette').classList.remove('burning');
  hideTimers.delete(hole);
}

function handleHolePress(event) {
  event.preventDefault();
  event.stopPropagation();
  if (!active) return;

  const hole = event.currentTarget;
  const cigarette = hole.querySelector('.cigarette');

  if (hole.classList.contains('up') && !cigarette.classList.contains('burning')) {
    cigarette.classList.add('burning');
    score++;
    scoreEl.textContent = score;

    if (selectedMode === 'survivor' && score % 20 === 0) showReward();

    const timer = hideTimers.get(hole);
    if (timer) clearTimeout(timer);
    hideTimers.delete(hole);
    setTimeout(() => hideCigarette(hole), 180);
  } else {
    missShot();
  }
}

function missShot() {
  if (!active) return;
  board.classList.remove('flash-miss');
  void board.offsetWidth;
  board.classList.add('flash-miss');

  if (selectedMode === 'timed') return;

  lives--;
  secondStatEl.textContent = lives;
  if (lives <= 0) endGame();
}

function showReward() {
  rewardOverlay.classList.remove('hidden');
  setTimeout(() => rewardOverlay.classList.add('hidden'), 1400);
}

function endGame() {
  active = false;
  clearInterval(spawnTimer);
  clearInterval(countdownTimer);
  hideTimers.forEach(clearTimeout);
  hideTimers.clear();
  holes.forEach(hole => hole.classList.remove('up'));
  finalScore.textContent = score;
  if (selectedMode === 'hard' || lives <= 0) gameOverImage.classList.remove('hidden');
  else gameOverImage.classList.add('hidden');
  setTimeout(() => gameOver.classList.remove('hidden'), 260);
}

board.addEventListener('pointerdown', event => {
  if (active && event.target === board) missShot();
});

async function playSelectedTrack() {
  const track = playlist[trackIndex];
  if (!radioAudio.src.endsWith(track.src)) radioAudio.src = track.src;
  trackName.title = track.name;
  trackName.textContent = track.title;
  try {
    await radioAudio.play();
  } catch (error) {
    trackName.textContent = `${track.title} · açılamadı`;
    console.error('Radyo şarkısı çalınamadı:', error);
  }
}

radioButton.addEventListener('click', () => {
  if (!radioAudio.paused) {
    radioAudio.pause();
    return;
  }
  playSelectedTrack();
});
nextTrackButton.addEventListener('click', () => {
  trackIndex = (trackIndex + 1) % playlist.length;
  playSelectedTrack();
});
radioAudio.addEventListener('ended', () => {
  trackIndex = (trackIndex + 1) % playlist.length;
  playSelectedTrack();
});
radioAudio.addEventListener('pause', () => {
  radioButton.classList.remove('playing');
  radioButton.textContent = '▶';
  radioButton.setAttribute('aria-label', 'Radyoyu devam ettir');
});
radioAudio.addEventListener('play', () => {
  trackName.title = playlist[trackIndex].name;
  trackName.textContent = playlist[trackIndex].title;
  radioButton.classList.add('playing');
  radioButton.textContent = 'Ⅱ';
  radioButton.setAttribute('aria-label', 'Radyoyu duraklat');
});

document.querySelectorAll('.mode-card').forEach(button => {
  button.addEventListener('click', () => startGame(button.dataset.mode));
});
document.getElementById('playAgain').addEventListener('click', () => startGame(selectedMode));
document.getElementById('restart').addEventListener('click', () => startGame(selectedMode));
