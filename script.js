const canvas = document.getElementById('tetris');
const context = canvas.getContext('2d');
const nextCanvas = document.getElementById('next');
const nextContext = nextCanvas.getContext('2d');
const scoreElement = document.getElementById('score');
const levelElement = document.getElementById('level');
const overlay = document.getElementById('overlay');
const startBtn = document.getElementById('start-btn');
const statusText = document.getElementById('status-text');
const bgCanvas = document.getElementById('bg-particles');
const bgContext = bgCanvas.getContext('2d');

let gameRunning = false;
let gamePaused = false;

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

function arenaSweep() {
    let rowCount = 1;
    let rowsCleared = false;
    outer: for (let y = arena.length - 1; y >= 0; --y) {
        for (let x = 0; x < arena[y].length; ++x) {
            if (arena[y][x] === 0) {
                continue outer;
            }
        }
        // 줄이 지워지기 전 파티클 생성
        arena[y].forEach((value, x) => {
            if (value !== 0) {
                spawnParticles(x, y, colors[value]);
            }
        });
        rowsCleared = true;
        const row = arena.splice(y, 1)[0].fill(0);
        arena.unshift(row);
        ++y;
        player.score += rowCount * 10;
        rowCount *= 2;
    }
    updateScore();

    if (rowsCleared) {
        const gameContainer = document.querySelector('.game-container');
        gameContainer.classList.remove('shake');
        // 브라우저가 애니메이션을 다시 실행하도록 강제 리플로우(Reflow) 발생
        void gameContainer.offsetWidth; 
        gameContainer.classList.add('shake');
    }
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
        bg: '#202028',
        blocks: [null, '#FF0D72', '#0DC2FF', '#0DFF72', '#F538FF', '#FF8E0D', '#FFE138', '#3877FF']
    },
    {
        bg: '#0a192f', // 심해 테마
        blocks: [null, '#64ffda', '#48cae4', '#00b4d8', '#0077b6', '#023e8a', '#03045e', '#90e0ef']
    },
    {
        bg: '#1a0f0f', // 화산 테마
        blocks: [null, '#ff4d4d', '#ff9900', '#ffcc00', '#cc3300', '#990000', '#ff6600', '#ff3333']
    },
    {
        bg: '#0d1a12', // 숲 테마
        blocks: [null, '#2ecc71', '#27ae60', '#a2d149', '#1abc9c', '#16a085', '#27ae60', '#82c91e']
    },
    {
        bg: '#2d0a31', // 네온 자색 테마
        blocks: [null, '#bc13fe', '#ff00ff', '#8a2be2', '#9400d3', '#9932cc', '#ba55d3', '#e0b0ff']
    },
    {
        bg: '#2b213a', // 파스텔 테마
        blocks: [null, '#ffb7b2', '#ffdac1', '#e2f0cb', '#b5ead7', '#c7ceea', '#ff9aa2', '#dac4ff']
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
                ctx.fillStyle = colors[value];
                ctx.fillRect(x + offset.x, y + offset.y, 1, 1);
                
                // 블록에 입체감을 주기 위한 테두리 추가
                ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
                ctx.lineWidth = 0.05;
                ctx.strokeRect(x + offset.x, y + offset.y, 1, 1);
            }
        });
    });
}

function drawNext() {
    nextContext.fillStyle = '#000';
    nextContext.fillRect(0, 0, nextCanvas.width, nextCanvas.height);
    if (player.next) {
        // 미리보기 캔버스 중앙 정렬 (4x4 기준)
        drawMatrix(player.next, {x: 0.5, y: 0.5}, nextContext);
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

function playerDrop() {
    player.pos.y++;
    if (collide(arena, player)) {
        player.pos.y--;
        merge(arena, player);
        playerReset();
        arenaSweep();
        updateScore();
    }
    dropCounter = 0;
}

function playerHardDrop() {
    while (!collide(arena, player)) {
        player.pos.y++;
    }
    player.pos.y--;
    merge(arena, player);
    playerReset();
    arenaSweep();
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
    }
    player.matrix = player.next;
    player.next = createPiece(pieces[pieces.length * Math.random() | 0]);
    player.pos.y = 0;
    player.pos.x = (arena[0].length / 2 | 0) - (player.matrix[0].length / 2 | 0);
    drawNext();
    if (collide(arena, player)) {
        gameOver();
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
    if (!gameRunning || gamePaused) return;

    const deltaTime = time - lastTime;
    lastTime = time;
    dropCounter += deltaTime;
    updateParticles(deltaTime);
    if (dropCounter > dropInterval) {
        playerDrop();
    }
    draw();
    requestAnimationFrame(update);
}

function updateScore() {
    scoreElement.textContent = player.score;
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

    // 500점마다 100ms씩 빨라지며, 최소 100ms까지 감소
    dropInterval = Math.max(100, 1000 - (Math.floor(player.score / 500) * 100));
}

const arena = createMatrix(12, 20);
const player = {
    pos: {x: 0, y: 0},
    matrix: null,
    score: 0,
    level: 1,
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
            gameOver();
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
    requestAnimationFrame(update);
});

window.addEventListener('resize', initBackgroundParticles);
initBackgroundParticles();
animateBackground();
draw(); // 초기 화면 그리기