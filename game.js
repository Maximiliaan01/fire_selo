const holesContainer = document.getElementById('holes');
const scoreEl = document.getElementById('score');
const elapsedTimeEl = document.getElementById('elapsedTime');
const secondStatEl = document.getElementById('secondStat');
const secondStatLabel = document.getElementById('secondStatLabel');
const startScreen = document.getElementById('startScreen');
const startCountdown = document.getElementById('startCountdown');
const countdownNumber = document.getElementById('countdownNumber');
const gameOver = document.getElementById('gameOver');
const finalScore = document.getElementById('finalScore');
const finalSummary = document.getElementById('finalSummary');
const playerNameInput = document.getElementById('playerName');
const nicknameStatus = document.getElementById('nicknameStatus');
const board = document.getElementById('board');
const radioAudio = document.getElementById('radioAudio');
const radioButton = document.getElementById('radioButton');
const nextTrackButton = document.getElementById('nextTrackButton');
const trackName = document.getElementById('trackName');
const rewardOverlay = document.getElementById('rewardOverlay');
const rewardImage = document.getElementById('rewardImage');
const gameOverImage = document.getElementById('gameOverImage');
const gameImages = [
  'assets/Melih-Turan.png',
  'assets/Melih-Turan-2.png',
  'assets/Melih-Turan-3.png',
  'assets/Melih-Turan-4.png'
];
let currentGameImage = 0;

const playlist = [
  { src: 'assets/Neset-Ertas-Ah-Yalan-Dunya.mp3', name: 'Neşet Ertaş · Ah Yalan Dünya', title: 'Ah Yalan Dünya' },
  { src: 'assets/Kivircik-Ali-Isirgan-Otu.mp3', name: 'Kıvırcık Ali · Isırgan Otu', title: 'Isırgan Otu' },
  { src: 'assets/Ahmet-Kaya-Kum-Gibi.mp3', name: 'Ahmet Kaya · Kum Gibi', title: 'Kum Gibi' },
  { src: 'assets/Latif-Dogan-Zeynebim.mp3', name: 'Latif Doğan · Zeynebim', title: 'Zeynebim' },
  { src: 'assets/Manifest-Toz-Pembe.mp3', name: 'Manifest · Toz Pembe', title: 'Toz Pembe' }
];
let trackIndex = 0;

let score = 0;
let lives = 7;
let timeLeft = 30;
let elapsedSeconds = 0;
let gameStartedAt = 0;
let selectedMode = 'survivor';
let active = false;
let spawnTimer = null;
let countdownTimer = null;
let readyTimer = null;
let elapsedTimer = null;
let gameOverRevealTimer = null;
let rewardTimer = null;
let spawnDelay = 760;
let hideTimers = new Map();
let currentPlayerName = '';

const leaderboardModes = ['survivor', 'timed', 'hard'];
const leaderboardElements = Object.fromEntries(leaderboardModes.map(mode => [
  mode,
  {
    list: document.getElementById(`${mode}Leaderboard`),
    status: document.getElementById(`${mode}LeaderboardStatus`)
  }
]));
const aiBenchmarks = {
  survivor: {
    nickname: 'Melih Turan AI',
    score: 7939,
    elapsed_seconds: 1800,
    points_per_second: 4.4106,
    isBenchmark: true
  },
  timed: {
    nickname: 'Melih Turan AI',
    score: 113,
    elapsed_seconds: 30,
    points_per_second: 3.7667,
    isBenchmark: true
  },
  hard: {
    nickname: 'Melih Turan AI',
    score: 1000,
    elapsed_seconds: 1800,
    points_per_second: 1.8489,
    isBenchmark: true
  }
};
const supabaseConfig = window.SUPABASE_CONFIG || {};
const supabaseUrl = (supabaseConfig.url || '').replace(/\/+$/, '');
const supabaseAnonKey = supabaseConfig.anonKey || '';
const leaderboardTable = 'game_scores';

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
  const playerName = playerNameInput.value.trim();
  if (!playerName) {
    nicknameStatus.textContent = 'Oynamak için önce rumuzunu yaz.';
    playerNameInput.focus();
    return;
  }

  currentPlayerName = playerName;
  nicknameStatus.textContent = '';
  try {
    localStorage.setItem('cigarettePopPlayerName', playerName);
  } catch (error) {
    nicknameStatus.textContent = 'Rumuz bu cihazda saklanamadı.';
    console.error('Rumuz kaydedilemedi:', error);
  }

  clearInterval(spawnTimer);
  clearInterval(countdownTimer);
  clearInterval(elapsedTimer);
  clearInterval(readyTimer);
  clearTimeout(gameOverRevealTimer);
  clearTimeout(rewardTimer);
  hideTimers.forEach(clearTimeout);
  hideTimers.clear();
  selectedMode = mode;
  active = false;
  holes.forEach(hole => {
    hole.classList.remove('up');
    hole.querySelector('.cigarette').classList.remove('burning');
  });

  score = 0;
  currentGameImage = 0;
  updateGameImages();
  lives = selectedMode === 'hard' ? 4 : 7;
  timeLeft = 30;
  elapsedSeconds = 0;
  secondStatLabel.textContent = selectedMode === 'timed' ? 'Kalan' : 'Can';
  secondStatEl.textContent = selectedMode === 'timed' ? timeLeft : lives;
  elapsedTimeEl.textContent = formatClock(elapsedSeconds);
  rewardOverlay.classList.add('hidden');
  scoreEl.textContent = score;
  startCountdown.classList.remove('hidden');
  countdownNumber.textContent = '3';

  startScreen.classList.add('hidden');
  gameOver.classList.add('hidden');

  let countdown = 3;
  readyTimer = setInterval(() => {
    countdown--;
    if (countdown === 0) {
      clearInterval(readyTimer);
      startCountdown.classList.add('hidden');
      beginRound();
      return;
    }
    countdownNumber.textContent = String(countdown);
  }, 1000);
}

function beginRound() {
  active = true;
  gameStartedAt = Date.now();

  if (selectedMode === 'timed') {
    countdownTimer = setInterval(() => {
      timeLeft--;
      secondStatEl.textContent = timeLeft;
      if (timeLeft <= 0) endGame();
    }, 1000);
  }
  elapsedTimer = setInterval(updateElapsedTime, 250);

  spawnDelay = selectedMode === 'hard' ? 660 : selectedMode === 'timed' ? 420 : getSurvivorSpawnDelay();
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

function formatClock(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function updateElapsedTime() {
  elapsedSeconds = Math.floor((Date.now() - gameStartedAt) / 1000);
  elapsedTimeEl.textContent = formatClock(elapsedSeconds);
}

function getSurvivorSpawnDelay() {
  const speedSteps = Math.floor(score / 20);
  return Math.max(220, 760 - speedSteps * 60);
}

function updateSurvivorSpeed() {
  if (selectedMode !== 'survivor') return;
  const nextDelay = getSurvivorSpawnDelay();
  if (nextDelay === spawnDelay) return;
  spawnDelay = nextDelay;
  clearInterval(spawnTimer);
  spawnTimer = setInterval(() => {
    spawnCigarette();
  }, spawnDelay);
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

    if (selectedMode !== 'timed' && score % 20 === 0) showReward();
    updateSurvivorSpeed();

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
  clearTimeout(rewardTimer);
  updateGameImages();
  currentGameImage = (currentGameImage + 1) % gameImages.length;
  rewardOverlay.classList.remove('hidden');
  rewardTimer = setTimeout(() => rewardOverlay.classList.add('hidden'), 3000);
}

function updateGameImages() {
  const image = gameImages[currentGameImage];
  rewardImage.src = image;
  gameOverImage.src = image;
}

function endGame() {
  if (!active) return;
  updateElapsedTime();
  active = false;
  clearInterval(spawnTimer);
  clearInterval(countdownTimer);
  clearInterval(elapsedTimer);
  clearTimeout(rewardTimer);
  rewardOverlay.classList.add('hidden');
  hideTimers.forEach(clearTimeout);
  hideTimers.clear();
  holes.forEach(hole => hole.classList.remove('up'));
  finalScore.textContent = score;
  const minutes = Math.floor(elapsedSeconds / 60);
  const seconds = elapsedSeconds % 60;
  finalSummary.textContent = `${minutes} dk ${String(seconds).padStart(2, '0')} sn içinde ${score} puan yaptın.`;
  gameOverRevealTimer = setTimeout(() => gameOver.classList.remove('hidden'), 260);
  submitScore();
}

function getLeaderboardOrder(mode) {
  return mode === 'survivor'
    ? 'points_per_second.desc,score.desc,elapsed_seconds.asc'
    : 'score.desc,elapsed_seconds.asc';
}

function setLeaderboardStatus(mode, message) {
  leaderboardElements[mode].status.textContent = message;
}

function renderLeaderboard(mode, rows) {
  const { list, status } = leaderboardElements[mode];
  list.replaceChildren();

  status.textContent = '';
  rows.forEach((row, index) => {
    const item = document.createElement('li');
    const player = document.createElement('span');
    const rank = document.createElement('b');
    const metric = document.createElement('strong');
    rank.textContent = `${index + 1}.`;
    player.textContent = row.nickname;
    if (row.isBenchmark) {
      const note = document.createElement('small');
      note.textContent = `AI · ${mode === 'timed' ? '30 sn' : '30 dk'}`;
      player.appendChild(note);
    }
    metric.textContent = mode === 'survivor'
      ? `${Number(row.points_per_second).toFixed(2)} puan/sn`
      : `${row.score} puan`;
    item.append(rank, player, metric);
    list.appendChild(item);
  });
}

async function loadLeaderboard(mode) {
  const { list } = leaderboardElements[mode];
  if (!supabaseUrl || !supabaseAnonKey) {
    renderLeaderboard(mode, [aiBenchmarks[mode]]);
    setLeaderboardStatus(mode, 'Çevrimiçi sıralama için Supabase ayarı gerekli.');
    return;
  }

  const params = new URLSearchParams({
    select: 'nickname,score,elapsed_seconds,points_per_second',
    mode: `eq.${mode}`,
    order: getLeaderboardOrder(mode),
    limit: '5'
  });

  try {
    const response = await fetch(`${supabaseUrl}/rest/v1/${leaderboardTable}?${params}`, {
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${supabaseAnonKey}`
      }
    });
    if (!response.ok) throw new Error(`Supabase yanıtı: ${response.status}`);
    const leaderboard = [...await response.json(), aiBenchmarks[mode]];
    leaderboard.sort((first, second) => {
      if (mode === 'survivor') {
        return Number(second.points_per_second) - Number(first.points_per_second)
          || second.score - first.score
          || first.elapsed_seconds - second.elapsed_seconds;
      }
      return second.score - first.score || first.elapsed_seconds - second.elapsed_seconds;
    });
    renderLeaderboard(mode, leaderboard.slice(0, 5));
  } catch (error) {
    renderLeaderboard(mode, [aiBenchmarks[mode]]);
    setLeaderboardStatus(mode, 'Çevrimiçi skorlar yüklenemedi; AI rekoru gösteriliyor.');
    console.error(`${mode} sıralaması yüklenemedi:`, error);
  }
}

function loadLeaderboards() {
  return Promise.all(leaderboardModes.map(loadLeaderboard));
}

async function submitScore() {
  if (!supabaseUrl || !supabaseAnonKey) {
    setLeaderboardStatus(selectedMode, 'Skor kaydedilmedi: Supabase ayarı gerekli.');
    return;
  }

  const payload = {
    nickname: currentPlayerName,
    mode: selectedMode,
    score,
    elapsed_seconds: Math.max(elapsedSeconds, 1)
  };

  try {
    const response = await fetch(`${supabaseUrl}/rest/v1/${leaderboardTable}`, {
      method: 'POST',
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${supabaseAnonKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal'
      },
      body: JSON.stringify(payload)
    });
    if (!response.ok) throw new Error(`Supabase yanıtı: ${response.status}`);
    await loadLeaderboard(selectedMode);
  } catch (error) {
    setLeaderboardStatus(selectedMode, 'Skor kaydedilemedi. Bağlantı ve Supabase ayarlarını kontrol et.');
    console.error('Skor kaydedilemedi:', error);
  }
}

function returnToMenu() {
  active = false;
  clearInterval(spawnTimer);
  clearInterval(countdownTimer);
  clearInterval(elapsedTimer);
  clearInterval(readyTimer);
  clearTimeout(gameOverRevealTimer);
  clearTimeout(rewardTimer);
  hideTimers.forEach(clearTimeout);
  hideTimers.clear();
  holes.forEach(hole => {
    hole.classList.remove('up');
    hole.querySelector('.cigarette').classList.remove('burning');
  });
  startCountdown.classList.add('hidden');
  rewardOverlay.classList.add('hidden');
  gameOver.classList.add('hidden');
  startScreen.classList.remove('hidden');
  loadLeaderboards();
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
document.getElementById('returnToMenu').addEventListener('click', returnToMenu);
document.getElementById('backToMenu').addEventListener('click', returnToMenu);

playerNameInput.addEventListener('input', () => {
  const playerName = playerNameInput.value.trim();
  nicknameStatus.textContent = '';
  if (!playerName) return;
  try {
    localStorage.setItem('cigarettePopPlayerName', playerName);
  } catch (error) {
    nicknameStatus.textContent = 'Rumuz bu cihazda saklanamadı.';
    console.error('Rumuz kaydedilemedi:', error);
  }
});

try {
  playerNameInput.value = localStorage.getItem('cigarettePopPlayerName') || '';
} catch (error) {
  nicknameStatus.textContent = 'Kayıtlı rumuz okunamadı; lütfen yeniden yaz.';
  console.error('Rumuz okunamadı:', error);
}

loadLeaderboards();
