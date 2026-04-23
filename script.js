const canvas = document.getElementById('tetris');
const context = canvas.getContext('2d');
const nextCanvas = document.getElementById('next');
const nextContext = nextCanvas.getContext('2d');
const scoreElement = document.getElementById('score');
const highScoreElement = document.getElementById('high-score');
const levelElement = document.getElementById('level');
const overlay = document.getElementById('overlay');
const startBtn = document.getElementById('start-btn');
const statusText = document.getElementById('status-text');
const bgCanvas = document.getElementById('bg-particles');
const bgContext = bgCanvas.getContext('2d');

let gameRunning = false;
let gamePaused = false;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

context.scale(30, 30);
nextContext.scale(30, 30);

let particles = [];
let backgroundParticles = [];

function initBackgroundParticles() {
    if (!bgCanvas) return;
    bgCanvas.width = window.innerWidth;
    bgCanvas.height = window.innerHeight;
    backgroundParticles = [];
    // 화면 크기에 비례하여 파티클 개수 조절
    const count = Math.floor((bgCanvas.width * bgCanvas.height) / 15000);
    for (let i = 0; i < count; i++) {
        backgroundParticles.push({
            x: Math.random() * bgCanvas.width,
            y: Math.random() * bgCanvas.height,
            size: Math.random() * 2 + 1,
            vx: (Math.random() - 0.5) * 0.3,
            vy: (Math.random() - 0.5) * 0.3,
            alpha: Math.random() * 0.3 + 0.1
        });
    }
}

function animateBackground() {
    if (!bgCanvas) return;
    bgContext.clearRect(0, 0, bgCanvas.width, bgCanvas.height);
    backgroundParticles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0) p.x = bgCanvas.width;
        if (p.x > bgCanvas.width) p.x = 0;
        if (p.y < 0) p.y = bgCanvas.height;
        if (p.y > bgCanvas.height) p.y = 0;
        bgContext.fillStyle = `rgba(255, 255, 255, ${p.alpha})`; // 다시 밝은 파티클로 변경
        bgContext.beginPath();
        bgContext.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        bgContext.fill();
    });
    requestAnimationFrame(animateBackground);
}

function spawnParticles(x, y, color) {
    const particleCount = 8;
    for (let i = 0; i < particleCount; i++) {
        particles.push({
            x: x + 0.5,
            y: y + 0.5,
            vx: (Math.random() - 0.5) * 0.4,
            vy: (Math.random() - 0.5) * 0.4,
            life: 1.0,
            color: color
        });
    }
}

function updateParticles(deltaTime) {
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.01; // 중력 효과
        p.life -= deltaTime * 0.002;
        if (p.life <= 0) {
            particles.splice(i, 1);
        }
    }
}

async function arenaSweep() {
    let rowCount = 1;
    let rowsThisTurn = 0;
    let fullRows = [];

    for (let y = 0; y < arena.length; y++) {
        let isFull = true;
        for (let x = 0; x < arena[y].length; x++) {
            if (arena[y][x] === 0) {
                isFull = false;
                break;
            }
        }
        if (isFull) fullRows.push(y);
    }

    if (fullRows.length === 0) return;

    const originalPaused = gamePaused;
    gamePaused = true;
    const shouldAnimate = fullRows.length >= 2;

    // 줄이 사라지기 전 하얀색으로 반짝이는 효과를 위해 원본 데이터 백업
    const savedRows = fullRows.map(y => [...arena[y]]);
    fullRows.forEach(y => arena[y].fill(-1));
    draw();
    await sleep(100);

    // 콤보 계산 로직
    rowsThisTurn = fullRows.length;
    if (rowsThisTurn > 0) {
        player.combo++;
    } else {
        player.combo = 0;
    }

    for (let i = 0; i < fullRows.length; i++) {
        const y = fullRows[i];
        const rowData = savedRows[i];

        // 파티클 생성 (백업된 원본 색상 사용)
        for (let x = 0; x < rowData.length; x++) {
            const val = rowData[x];
            const pColor = val === 8 ? '#ffd700' : colors[val]; // 황금 파티클 효과
            spawnParticles(x, y, pColor);
            if (val === 8) player.score += 50; // 황금 블록 개당 추가 보너스
        }

        arena.splice(y, 1);
        arena.unshift(new Array(arena[0].length).fill(0));

        player.score += (rowCount * 10) + (player.combo * 50);
        rowCount *= 2;

        updateScore();
        draw();
        if (shouldAnimate) await sleep(150);
    }

    showCombo();
    gamePaused = originalPaused;
    lastTime = performance.now();
}

function collide(arena, player) {
    const [m, o] = [player.matrix, player.pos];
    for (let y = 0; y < m.length; ++y) {
        for (let x = 0; x < m[y].length; ++x) {
            if (m[y][x] !== 0 &&
               (arena[y + o.y] && arena[y + o.y][x + o.x]) !== 0) {
                return true;
            }
        }
    }
    return false;
}

function createMatrix(w, h) {
    const matrix = [];
    while (h--) {
        matrix.push(new Array(w).fill(0));
    }
    return matrix;
}

function createPiece(type) {
    const pieces = {
        'I': [[0, 1, 0, 0], [0, 1, 0, 0], [0, 1, 0, 0], [0, 1, 0, 0]],
        'L': [[0, 2, 0], [0, 2, 0], [0, 2, 2]],
        'J': [[0, 3, 0], [0, 3, 0], [3, 3, 0]],
        'O': [[4, 4], [4, 4]],
        'Z': [[5, 5, 0], [0, 5, 5], [0, 0, 0]],
        'S': [[0, 6, 6], [6, 6, 0], [0, 0, 0]],
        'T': [[0, 7, 0], [7, 7, 7], [0, 0, 0]],
    };
    return pieces[type];
}

function draw() {
    context.fillStyle = '#000'; // 캔버스 배경을 다시 검은색으로 변경
    context.fillRect(0, 0, canvas.width, canvas.height);
    
    drawMatrix(arena, {x: 0, y: 0});

    if (player.matrix) {
        drawMatrix(player.matrix, player.pos);
    }
    // 파티클 그리기
    drawNext(); // NEXT 창의 황금 블록도 애니메이션을 위해 매 프레임 그림

    particles.forEach(p => {
        context.save();
        context.globalAlpha = p.life;
        context.fillStyle = p.color;
        context.fillRect(p.x, p.y, 0.15, 0.15);
        context.restore();
    });
}

const themes = [
    {
        bg: '#1a1a2e',
        blocks: [null, '#ff0055', '#00d2ff', '#00ff88', '#bc00ff', '#ff8800', '#546e7a', '#3366ff']
    },
    {
        bg: '#0a192f', // 심해 테마
        blocks: [null, '#00ffcc', '#00ccff', '#0099ff', '#3366ff', '#00ffff', '#b3e5fc', '#e1f5fe']
    },
    {
        bg: '#1a0f0f', // 화산 테마
        blocks: [null, '#ff1744', '#ff8f00', '#8d6e63', '#d50000', '#ff3d00', '#4e342e', '#ff5252']
    },
    {
        bg: '#0d1a12', // 숲 테마
        blocks: [null, '#00e676', '#76ff03', '#c6ff00', '#1de9b6', '#00c853', '#00bfa5', '#64dd17']
    },
    {
        bg: '#2d0a31', // 네온 자색 테마
        blocks: [null, '#ea00ff', '#ff00ff', '#aa00ff', '#6200ea', '#d500f9', '#f50057', '#e040fb']
    },
    {
        bg: '#2b213a', // 파스텔 테마
        blocks: [null, '#ff8a80', '#ffd180', '#ccff90', '#a7ffeb', '#82b1ff', '#b388ff', '#f8bbd0']
    },
    {
        bg: '#1a1a1a', // 모노톤 테마
        blocks: [null, '#ffffff', '#cccccc', '#999999', '#666666', '#444444', '#bbbbbb', '#eeeeee']
    }
];

let colors = [...themes[0].blocks];
let currentThemeIndex = 0;

function drawMatrix(matrix, offset, ctx = context) {
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                const bx = x + offset.x;
                const by = y + offset.y;

                // 블록 본체
                if (value === 8) {
                    // 황금 블록 반짝임 효과: HSL을 사용하여 밝기 변화를 크게 주어 시각적으로 돋보이게 개선
                    // 주기를 300ms로 당겨 더 역동적으로 반짝이게 설정
                    const pulse = Math.abs(Math.sin(Date.now() / 300));
                    ctx.fillStyle = `hsl(48, 100%, ${50 + pulse * 35}%)`;
                } else {
                    ctx.fillStyle = value === -1 ? '#fff' : colors[value];
                }
                ctx.fillRect(bx, by, 1, 1);
                
                // 하이라이트 (상단/좌측 선)
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
                ctx.lineWidth = 0.05;
                ctx.beginPath();
                ctx.moveTo(bx, by + 1); ctx.lineTo(bx, by); ctx.lineTo(bx + 1, by);
                ctx.stroke();

                // 그림자 (하단/우측 선)
                ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
                ctx.beginPath();
                ctx.moveTo(bx + 1, by); ctx.lineTo(bx + 1, by + 1); ctx.lineTo(bx, by + 1);
                ctx.stroke();
            }
        });
    });
}

function drawNext() {
    if (!nextContext) return;
    nextContext.clearRect(0, 0, nextCanvas.width / 30, nextCanvas.height / 30);
    if (player.next) {
        drawMatrix(player.next, {x: 0, y: 0}, nextContext);
    }
}

function merge(arena, player) {
    player.matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                arena[y + player.pos.y][x + player.pos.x] = value;
            }
        });
    });
}

function rotate(matrix, dir) {
    for (let y = 0; y < matrix.length; ++y) {
        for (let x = 0; x < y; ++x) {
            [matrix[x][y], matrix[y][x]] = [matrix[y][x], matrix[x][y]];
        }
    }
    if (dir > 0) matrix.forEach(row => row.reverse());
    else matrix.reverse();
}

async function playerDrop() {
    if (gamePaused) return;
    player.pos.y++;
    if (collide(arena, player)) {
        player.pos.y--;
        merge(arena, player);
        playerReset();
        await arenaSweep();
        updateScore();
    }
    dropCounter = 0;
}

async function playerHardDrop() {
    if (gamePaused) return;
    while (!collide(arena, player)) {
        player.pos.y++;
    }
    player.pos.y--;
    merge(arena, player);
    playerReset();
    await arenaSweep();
    updateScore();
    dropCounter = 0;
}

function playerMove(offset) {
    player.pos.x += offset;
    if (collide(arena, player)) {
        player.pos.x -= offset;
    }
}

function playerReset() {
    const pieces = 'TJLOSZI';
    if (player.next === null) {
        player.next = createPiece(pieces[pieces.length * Math.random() | 0]);
        // 첫 조각도 황금 블록 기회 부여
        if (Math.random() < 0.07) {
            player.next.forEach(row => row.forEach((v, i) => { if (v !== 0) row[i] = 8; }));
        }
    }
    player.matrix = player.next;
    player.next = createPiece(pieces[pieces.length * Math.random() | 0]);

    // 7% 확률로 특수 황금 블록(값 8) 생성
    if (Math.random() < 0.07) {
        player.next.forEach(row => {
            row.forEach((val, x) => {
                if (val !== 0) row[x] = 8;
            });
        });
    }

    player.pos.y = 0;
    player.pos.x = (arena[0].length / 2 | 0) - (player.matrix[0].length / 2 | 0);
    drawNext();
    if (collide(arena, player)) {
        gameOver();
    }
    player.combo = 0; // 리셋 시 콤보 초기화
}

function showCombo() {
    const comboUI = document.getElementById('combo-ui');
    if (player.combo > 1) {
        comboUI.innerText = `COMBO x${player.combo}`;
        comboUI.classList.add('combo-active');
        setTimeout(() => {
            comboUI.classList.remove('combo-active');
        }, 800);
    } else if (player.combo === 0) {
        comboUI.classList.remove('combo-active');
    }
}

function togglePause() {
    if (!gameRunning) return;

    gamePaused = !gamePaused;
    if (gamePaused) {
        statusText.innerText = 'PAUSED';
        startBtn.innerText = 'RESUME';
        overlay.style.display = 'flex';
    } else {
        overlay.style.display = 'none';
        lastTime = performance.now();
        requestAnimationFrame(update);
    }
}

function gameOver() {
    gameRunning = false;
    gamePaused = false;
    statusText.innerText = 'GAME OVER';
    startBtn.innerText = 'RESTART';
    overlay.style.display = 'flex';
    arena.forEach(row => row.fill(0));
    updateScore();
}

function playerRotate(dir) {
    const pos = player.pos.x;
    let offset = 1;
    rotate(player.matrix, dir);
    while (collide(arena, player)) {
        player.pos.x += offset;
        offset = -(offset + (offset > 0 ? 1 : -1));
        if (offset > player.matrix[0].length) {
            rotate(player.matrix, -dir);
            player.pos.x = pos;
            return;
        }
    }
}

let dropCounter = 0;
let dropInterval = 1000;
let lastTime = 0;

function update(time = 0) {
    if (!gameRunning) return;

    requestAnimationFrame(update);

    if (gamePaused) {
        lastTime = time;
        return;
    }

    const deltaTime = time - lastTime;
    lastTime = time;
    dropCounter += deltaTime;
    updateParticles(deltaTime);
    if (dropCounter > dropInterval) {
        playerDrop();
    }
    draw();
}

function updateScore() {
    const highScore = localStorage.getItem('tetris-high-score') || 0;
    scoreElement.textContent = player.score;
    highScoreElement.textContent = Math.max(player.score, highScore);

    if (player.score > highScore) {
        localStorage.setItem('tetris-high-score', player.score);
    }

    const newLevel = Math.floor(player.score / 500) + 1;
    
    // 점수 업데이트 시 애니메이션 효과 트리거
    scoreElement.classList.remove('bump');
    void scoreElement.offsetWidth; // Reflow 발생시켜 애니메이션 초기화
    scoreElement.classList.add('bump');

    if (newLevel !== player.level) {
        player.level = newLevel;
        levelElement.textContent = player.level;
        levelElement.classList.remove('bump');
        void levelElement.offsetWidth;
        levelElement.classList.add('bump');
    }
    
    // 500점마다 테마 변경
    const newThemeIndex = Math.floor(player.score / 500) % themes.length;
    if (newThemeIndex !== currentThemeIndex) {
        currentThemeIndex = newThemeIndex;
        const theme = themes[currentThemeIndex];
        colors = [...theme.blocks];
        document.body.style.background = theme.bg;
    }

    // 500점마다 70ms씩 빨라지며, 최소 150ms까지 감소 (난이도 조절)
    dropInterval = Math.max(150, 1000 - (Math.floor(player.score / 500) * 70));
}

const arena = createMatrix(12, 20);
const player = {
    pos: {x: 0, y: 0},
    matrix: null,
    score: 0,
    level: 1,
    combo: 0,
};

document.addEventListener('keydown', event => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
        event.preventDefault(); // 스크롤 방지
    }

    if (!gameRunning && !['p', 'P', 'Enter'].includes(event.key)) return;

    switch (event.key) {
        case 'ArrowLeft':
            playerMove(-1);
            break;
        case 'ArrowRight':
            playerMove(1);
            break;
        case 'ArrowDown':
            playerDrop();
            break;
        case ' ':
            playerHardDrop();
            break;
        case 'ArrowUp':
            playerRotate(1);
            break;
        case 'Escape':
            togglePause();
            break;
        case 'p':
        case 'P':
            togglePause();
            break;
    }
});

const mobileActions = {
    'move-left': () => playerMove(-1),
    'move-right': () => playerMove(1),
    'move-down': () => playerDrop(),
    'move-up': () => playerRotate(1),
    'move-space': () => playerHardDrop(),
};

let mobileRepeatTimer = null;

Object.keys(mobileActions).forEach(id => {
    const btn = document.getElementById(id);
    if (btn) {
        btn.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            if (!gameRunning || gamePaused) return;

            mobileActions[id]();

            // 방향 조작 버튼인 경우 연속 입력 처리
            if (['move-left', 'move-right', 'move-down'].includes(id)) {
                clearInterval(mobileRepeatTimer);
                const speed = id === 'move-down' ? 60 : 150; // 아래 버튼은 더 빠르게 설정
                mobileRepeatTimer = setInterval(() => {
                    if (gamePaused) return;
                    mobileActions[id]();
                }, speed);
            }
        });

        // 버튼에서 손을 떼거나 벗어나면 연속 입력 중단
        const stopRepeat = () => clearInterval(mobileRepeatTimer);
        btn.addEventListener('pointerup', stopRepeat);
        btn.addEventListener('pointerleave', stopRepeat);
        btn.addEventListener('pointercancel', stopRepeat);
    }
});

// 게임 화면 터치 시 일시정지/재개 기능 추가
document.querySelector('.game-container').addEventListener('pointerdown', (e) => {
    if (gameRunning && e.target !== startBtn) {
        togglePause();
    }
});

startBtn.addEventListener('click', () => {
    if (gamePaused) {
        togglePause();
        return;
    }

    overlay.style.display = 'none';
    player.score = 0;
    player.next = null;
    updateScore();
    gameRunning = true;
    gamePaused = false;
    playerReset();
    lastTime = performance.now();
    // 이중 루프 방지를 위해 한 번만 호출
    requestAnimationFrame(update);
});

window.addEventListener('resize', initBackgroundParticles);
initBackgroundParticles();
animateBackground();
draw(); // 초기 화면 그리기