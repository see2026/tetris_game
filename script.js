const canvas = document.getElementById('tetris');
const context = canvas.getContext('2d');
const nextCanvas = document.getElementById('next');
const nextContext = nextCanvas.getContext('2d');
const scoreElement = document.getElementById('score');
const overlay = document.getElementById('overlay');
const startBtn = document.getElementById('start-btn');
const statusText = document.getElementById('status-text');

let gameRunning = false;
let gamePaused = false;

context.scale(30, 30);
nextContext.scale(30, 30);

function arenaSweep() {
    let rowCount = 1;
    outer: for (let y = arena.length - 1; y >= 0; --y) {
        for (let x = 0; x < arena[y].length; ++x) {
            if (arena[y][x] === 0) {
                continue outer;
            }
        }
        const row = arena.splice(y, 1)[0].fill(0);
        arena.unshift(row);
        ++y;
        player.score += rowCount * 10;
        rowCount *= 2;
    }
    updateScore();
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
    context.fillStyle = '#000';
    context.fillRect(0, 0, canvas.width, canvas.height);
    drawMatrix(arena, {x: 0, y: 0});
    if (player.matrix) {
        drawMatrix(player.matrix, player.pos);
    }
}

const colors = [null, '#FF0D72', '#0DC2FF', '#0DFF72', '#F538FF', '#FF8E0D', '#FFE138', '#3877FF'];

function drawMatrix(matrix, offset, ctx = context) {
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                ctx.fillStyle = colors[value];
                ctx.fillRect(x + offset.x, y + offset.y, 1, 1);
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
    if (dropCounter > dropInterval) {
        playerDrop();
    }
    draw();
    requestAnimationFrame(update);
}

function updateScore() {
    scoreElement.textContent = player.score;
}

const arena = createMatrix(12, 20);
const player = {
    pos: {x: 0, y: 0},
    matrix: null,
    score: 0,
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

draw(); // 초기 화면 그리기