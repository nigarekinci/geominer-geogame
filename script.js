const miningSites = [
    { name: "Eskisehir - Sivrihisar Mineral Cavern", lat: 39.4500, lng: 31.5300 },
    { name: "Artvin - Murgul Deep Ore Vein", lat: 41.2750, lng: 41.5650 },
    { name: "Kutahya - Emet Crystal Cavern", lat: 39.3400, lng: 29.2550 },
    { name: "Elazig - Maden Subsurface Quarry", lat: 38.3900, lng: 39.6750 }
];

// 1. CLOSURE KULLANIMI: Oyun durumunu ve yeralti matrisini kapsulleyen yonetici
function createMiningGameManager() {
    const rows = 10;
    const cols = 12;
    let grid = [];
    let playerPos = { r: 0, c: 5 };
    let facing = 'RIGHT';
    let score = 0;
    let lives = 3;
    let timeLeft = 60;
    let isRunning = false;
    let currentSite = null;
    let stats = { Diamond: 0, Gold: 0, Ruby: 0, Fossil: 0 };
    let highScore = Number(localStorage.getItem("geoMinerHighScore")) || 0;

    return {
        getDimensions: () => ({ rows, cols }),
        initGame: (site) => {
            score = 0;
            lives = 3;
            timeLeft = 60;
            isRunning = true;
            currentSite = site;
            playerPos = { r: 0, c: 5 };
            facing = 'RIGHT';
            stats = { Diamond: 0, Gold: 0, Ruby: 0, Fossil: 0 };
        },
        setGrid: (newGrid) => { grid = newGrid; },
        getGrid: () => grid,
        getPlayerPos: () => ({ ...playerPos }),
        setPlayerPos: (r, c) => { playerPos = { r, c }; },
        setFacing: (dir) => { if (dir === 'LEFT' || dir === 'RIGHT') facing = dir; },
        getFacing: () => facing,
        getScore: () => score,
        addScore: (pts) => {
            score = Math.max(0, score + pts);
            if (score > highScore) {
                highScore = score;
                localStorage.setItem("geoMinerHighScore", highScore);
            }
            return score;
        },
        getLives: () => lives,
        loseLife: () => { lives -= 1; return lives; },
        getTime: () => timeLeft,
        tickTime: () => { timeLeft -= 1; return timeLeft; },
        isActive: () => isRunning,
        stopGame: () => { isRunning = false; },
        getSite: () => currentSite,
        recordMineral: (type) => {
            if (stats[type] !== undefined) stats[type] += 1;
            return { ...stats };
        },
        getStats: () => ({ ...stats }),
        getHighScore: () => highScore
    };
}

const game = createMiningGameManager();
let timerInterval = null;
let radarActive = false;

// DOM Elemanlari
const introOverlay = document.getElementById('intro-overlay');
const introStartBtn = document.getElementById('intro-start-btn');
const helpBtn = document.getElementById('help-btn');
const timerEl = document.getElementById('timer');
const scoreEl = document.getElementById('score');
const livesEl = document.getElementById('lives');
const highScoreEl = document.getElementById('high-score');
const missionBox = document.getElementById('mission-box');
const startBtn = document.getElementById('start-btn');
const radarBtn = document.getElementById('radar-btn');
const feedbackLog = document.getElementById('feedback-log');
const dirButtons = document.querySelectorAll('.dir-btn');
const mapContainer = document.getElementById('map');

mapContainer.style.position = 'relative';
mapContainer.style.overflow = 'hidden';

const caveCanvas = document.createElement('canvas');
caveCanvas.style.position = 'absolute';
caveCanvas.style.inset = '0';
caveCanvas.style.width = '100%';
caveCanvas.style.height = '100%';
caveCanvas.style.zIndex = '500';
caveCanvas.style.pointerEvents = 'none';
mapContainer.appendChild(caveCanvas);
const caveCtx = caveCanvas.getContext('2d');

let leafletMap = null;
try {
    if (typeof L !== 'undefined') {
        leafletMap = L.map('map', {
            zoomControl: false,
            dragging: false,
            scrollWheelZoom: false,
            doubleClickZoom: false
        }).setView([39.4500, 31.5300], 16);

        L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
            attribution: 'Tiles &copy; Esri'
        }).addTo(leafletMap);
    }
} catch (err) {
    leafletMap = null;
}

let mineralChart = null;
try {
    if (typeof Chart !== 'undefined') {
        const chartCanvas = document.getElementById('mineralChart');
        mineralChart = new Chart(chartCanvas.getContext('2d'), {
            type: 'bar',
            data: {
                labels: ['Diamond', 'Gold', 'Ruby', 'Fossil'],
                datasets: [{
                    label: 'Extracted Count',
                    data: [0, 0, 0, 0],
                    backgroundColor: ['#38bdf8', '#facc15', '#f43f5e', '#d6d3d1'],
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                scales: {
                    y: { beginAtZero: true, ticks: { stepSize: 1, color: '#e7e5e4' } },
                    x: { ticks: { color: '#e7e5e4' } }
                },
                plugins: {
                    legend: { display: false }
                }
            }
        });
    }
} catch (err) {
    mineralChart = null;
}

highScoreEl.textContent = game.getHighScore();

function generateSubsurfaceGrid(centerLat, centerLng) {
    const { rows, cols } = game.getDimensions();
    const cellLatSize = 0.00046;
    const cellLngSize = 0.00060;
    const startLat = centerLat + (rows / 2) * cellLatSize;
    const startLng = centerLng - (cols / 2) * cellLngSize;

    const newGrid = [];
    for (let r = 0; r < rows; r++) {
        const rowArr = [];
        for (let c = 0; c < cols; c++) {
            const lat = startLat - (r + 0.5) * cellLatSize;
            const lng = startLng + (c + 0.5) * cellLngSize;

            let content = 'DIRT';
            if (r === 0) {
                content = c === 5 ? 'BASE_CAMP' : 'CAVE_ROOF';
            } else {
                const rand = Math.random();
                if (rand < 0.09 + r * 0.01) content = 'DIAMOND';
                else if (rand < 0.19 + r * 0.012) content = 'GOLD';
                else if (rand < 0.28) content = 'RUBY';
                else if (rand < 0.35) content = 'FOSSIL';
                else if (rand < 0.48) content = 'ROCK';
            }

            rowArr.push({
                r, c,
                lat, lng,
                dug: r === 0,
                verticalTunnel: false,
                content
            });
        }
        newGrid.push(rowArr);
    }
    newGrid[1][5].content = 'DIRT';
    game.setGrid(newGrid);
}

function updateGeophysicalStatus() {
    const grid = game.getGrid();
    const pos = game.getPlayerPos();
    const cell = grid[pos.r][pos.c];
    const centerLat = cell.lat.toFixed(4);
    const centerLng = cell.lng.toFixed(4);

    let remainingGems = 0;
    for (let r = 1; r < grid.length; r++) {
        for (let c = 0; c < grid[r].length; c++) {
            if (!grid[r][c].dug && ['DIAMOND', 'GOLD', 'RUBY', 'FOSSIL'].includes(grid[r][c].content)) {
                remainingGems++;
            }
        }
    }

    if (remainingGems === 0) {
        const site = game.getSite();
        generateSubsurfaceGrid(site.lat, site.lng);
        game.setPlayerPos(0, 5);
        game.addScore(150);
        feedbackLog.innerHTML = "<strong>All Gems Extracted!</strong> +150 Sector Bonus! Opened a deeper cavern.";
        renderGrid();
        return;
    }

    missionBox.innerHTML = `Coord: <strong>${centerLat}N, ${centerLng}E</strong> | Depth: <strong>-${pos.r * 10}m</strong> | Gems Left: <strong>${remainingGems}</strong> | Use <strong>WASD / Arrows</strong>`;
}

// Maden ve Kaya Sekillerini Cizen Yardimci Fonksiyon
function drawMineralShape(ctx, type, cx, cy, size) {
    ctx.save();
    ctx.translate(cx, cy);

    if (type === 'DIAMOND') {
        // Parlayan fasetli mavi elmas sekli
        const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, size * 0.85);
        glow.addColorStop(0, 'rgba(56, 189, 248, 0.65)');
        glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.85, 0, Math.PI * 2);
        ctx.fill();

        const r = size * 0.48;
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.lineTo(r * 0.9, -r * 0.25);
        ctx.lineTo(0, r);
        ctx.lineTo(-r * 0.9, -r * 0.25);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Ust faset cizgisi
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-r * 0.9, -r * 0.25);
        ctx.lineTo(r * 0.9, -r * 0.25);
        ctx.moveTo(-r * 0.45, -r * 0.25);
        ctx.lineTo(0, r);
        ctx.lineTo(r * 0.45, -r * 0.25);
        ctx.stroke();
    } else if (type === 'GOLD') {
        // Altin kulce / parlak kume sekli
        const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, size * 0.75);
        glow.addColorStop(0, 'rgba(250, 204, 21, 0.5)');
        glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.75, 0, Math.PI * 2);
        ctx.fill();

        const w = size * 0.52;
        const h = size * 0.34;
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#854d0e';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-w * 0.65, -h);
        ctx.lineTo(w * 0.65, -h);
        ctx.lineTo(w, h);
        ctx.lineTo(-w, h);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Parlama cizgisi
        ctx.strokeStyle = '#fef9c3';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-w * 0.4, -h * 0.5);
        ctx.lineTo(w * 0.35, -h * 0.5);
        ctx.stroke();
    } else if (type === 'RUBY') {
        // Kirmizi yakut kristal sekli
        const r = size * 0.46;
        ctx.fillStyle = '#f43f5e';
        ctx.strokeStyle = '#ffe4e6';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.lineTo(r * 0.75, -r * 0.2);
        ctx.lineTo(r * 0.5, r * 0.85);
        ctx.lineTo(-r * 0.5, r * 0.85);
        ctx.lineTo(-r * 0.75, -r * 0.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    } else if (type === 'FOSSIL') {
        // Spiral ammonit fosil sekli
        ctx.strokeStyle = '#e7e5e4';
        ctx.fillStyle = '#a8a29e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.38, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#292524';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.18, 0, Math.PI * 1.5);
        ctx.stroke();
    } else if (type === 'ROCK') {
        // Sert gri granit kaya sekli
        const r = size * 0.46;
        ctx.fillStyle = '#6b7280';
        ctx.strokeStyle = '#1f2937';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-r * 0.8, -r * 0.35);
        ctx.lineTo(-r * 0.2, -r * 0.85);
        ctx.lineTo(r * 0.75, -r * 0.55);
        ctx.lineTo(r * 0.9, r * 0.45);
        ctx.lineTo(r * 0.1, r * 0.85);
        ctx.lineTo(-r * 0.85, r * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Kaya catlak cizgisi
        ctx.strokeStyle = '#374151';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-r * 0.2, -r * 0.2);
        ctx.lineTo(r * 0.3, r * 0.25);
        ctx.stroke();
    }

    ctx.restore();
}

// Kafasında Feneri ve Kazması Olan Madenci Karakterini Cizer
function drawMiner(ctx, x, y, w, h, facing) {
    const cx = x + w / 2;
    const cy = y + h / 2;

    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, w * 0.9);
    grad.addColorStop(0, 'rgba(254, 240, 138, 0.65)');
    grad.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(cx, cy);
    if (facing === 'LEFT') ctx.scale(-1, 1);

    ctx.fillStyle = '#2563eb';
    ctx.fillRect(-8, 2, 16, 12);
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2;
    ctx.strokeRect(-8, 2, 16, 12);

    ctx.fillStyle = '#fed7aa';
    ctx.fillRect(-7, -9, 14, 11);
    ctx.strokeRect(-7, -9, 14, 11);

    ctx.fillStyle = '#090d16';
    ctx.fillRect(2, -6, 3, 3);

    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.arc(0, -9, 8, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(7, -10, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(8, 6);
    ctx.lineTo(18, -4);
    ctx.stroke();

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(16, -2, 6, -1.2, 0.7);
    ctx.stroke();

    ctx.restore();
}

function renderGrid() {
    const rect = mapContainer.getBoundingClientRect();
    const width = Math.max(600, Math.floor(rect.width));
    const height = Math.max(400, Math.floor(rect.height));

    caveCanvas.width = width;
    caveCanvas.height = height;
    caveCtx.clearRect(0, 0, width, height);

    caveCtx.fillStyle = '#120b09';
    caveCtx.fillRect(0, 0, width, height);

    const grid = game.getGrid();
    if (!grid || grid.length === 0) return;

    const { rows, cols } = game.getDimensions();
    const padX = Math.floor(width * 0.12);
    const padY = Math.floor(height * 0.06);
    const gridW = width - padX * 2;
    const gridH = height - padY * 2;
    const cellW = gridW / cols;
    const cellH = gridH / rows;
    const shapeSize = Math.min(cellW, cellH);
    const player = game.getPlayerPos();

    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const cell = grid[r][c];
            const x = padX + c * cellW;
            const y = padY + r * cellH;
            const cx = x + cellW / 2;
            const cy = y + cellH / 2;

            if (r === 0) {
                caveCtx.fillStyle = '#14532d';
                caveCtx.fillRect(x, y, cellW, cellH);
                caveCtx.strokeStyle = '#22c55e';
                caveCtx.lineWidth = 1.5;
                caveCtx.strokeRect(x, y, cellW, cellH);

                if (c === 5) {
                    // Kamp / Kulube sekli
                    caveCtx.fillStyle = '#b45309';
                    caveCtx.fillRect(cx - 10, cy - 4, 20, 12);
                    caveCtx.fillStyle = '#ef4444';
                    caveCtx.beginPath();
                    caveCtx.moveTo(cx - 13, cy - 4);
                    caveCtx.lineTo(cx, cy - 15);
                    caveCtx.lineTo(cx + 13, cy - 4);
                    caveCtx.closePath();
                    caveCtx.fill();
                }
            } else if (!cell.dug) {
                if (r < 4) caveCtx.fillStyle = '#78350f';
                else if (r < 7) caveCtx.fillStyle = '#57260b';
                else caveCtx.fillStyle = '#292524';

                caveCtx.fillRect(x, y, cellW, cellH);
                caveCtx.strokeStyle = '#1c1917';
                caveCtx.lineWidth = 1.5;
                caveCtx.strokeRect(x, y, cellW, cellH);

                caveCtx.fillStyle = 'rgba(0, 0, 0, 0.25)';
                caveCtx.fillRect(x + 6, y + 6, 4, 4);
                caveCtx.fillRect(x + cellW - 12, y + cellH - 12, 4, 4);

                if (['DIAMOND', 'GOLD', 'RUBY', 'FOSSIL', 'ROCK'].includes(cell.content)) {
                    drawMineralShape(caveCtx, cell.content, cx, cy, shapeSize);
                }

                if (radarActive && cell.content === 'DIAMOND') {
                    caveCtx.strokeStyle = '#38bdf8';
                    caveCtx.lineWidth = 3;
                    caveCtx.strokeRect(x + 2, y + 2, cellW - 4, cellH - 4);
                }
            } else {
                caveCtx.fillStyle = '#09070a';
                caveCtx.fillRect(x, y, cellW, cellH);
                caveCtx.strokeStyle = '#27272a';
                caveCtx.lineWidth = 1;
                caveCtx.strokeRect(x, y, cellW, cellH);

                if (cell.verticalTunnel) {
                    caveCtx.strokeStyle = '#d97706';
                    caveCtx.lineWidth = 2;
                    caveCtx.beginPath();
                    caveCtx.moveTo(x + cellW * 0.3, y + 3);
                    caveCtx.lineTo(x + cellW * 0.3, y + cellH - 3);
                    caveCtx.moveTo(x + cellW * 0.7, y + 3);
                    caveCtx.lineTo(x + cellW * 0.7, y + cellH - 3);
                    for (let step = 8; step < cellH - 4; step += 10) {
                        caveCtx.moveTo(x + cellW * 0.3, y + step);
                        caveCtx.lineTo(x + cellW * 0.7, y + step);
                    }
                    caveCtx.stroke();
                }
            }

            if (player.r === r && player.c === c) {
                drawMiner(caveCtx, x, y, cellW, cellH, game.getFacing());
            }
        }
    }
}

function updateHUD() {
    timerEl.textContent = game.getTime();
    scoreEl.textContent = game.getScore();
    livesEl.textContent = game.getLives();
    highScoreEl.textContent = game.getHighScore();

    if (mineralChart) {
        const s = game.getStats();
        mineralChart.data.datasets[0].data = [s.Diamond, s.Gold, s.Ruby, s.Fossil];
        mineralChart.update();
    }
}

function stopMining(reason) {
    game.stopGame();
    clearInterval(timerInterval);
    radarBtn.disabled = true;
    missionBox.innerHTML = `<strong>Shift Ended!</strong> ${reason} | Final Score: <strong>${game.getScore()}</strong>`;
}

function moveAndDig(direction) {
    if (!game.isActive()) return;

    const { rows, cols } = game.getDimensions();
    const pos = game.getPlayerPos();
    let newR = pos.r;
    let newC = pos.c;

    game.setFacing(direction);

    if (direction === 'UP') newR -= 1;
    if (direction === 'DOWN') newR += 1;
    if (direction === 'LEFT') newC -= 1;
    if (direction === 'RIGHT') newC += 1;

    if (newR < 0 || newR >= rows || newC < 0 || newC >= cols) return;

    const grid = game.getGrid();
    const targetCell = grid[newR][newC];

    if (!targetCell.dug && targetCell.content === 'ROCK') {
        const livesLeft = game.loseLife();
        feedbackLog.innerHTML = "<strong>SOLID GRANITE BOULDER!</strong> Cannot dig through rock! (-1 Pickaxe Life)";
        renderGrid();
        updateHUD();
        if (livesLeft <= 0) {
            stopMining("Your pickaxe shattered against granite!");
        }
        return;
    }

    if (!targetCell.dug) {
        targetCell.dug = true;
        if (direction === 'DOWN' || direction === 'UP') {
            targetCell.verticalTunnel = true;
        }

        if (targetCell.content === 'DIAMOND') {
            game.addScore(150);
            game.recordMineral('Diamond');
            feedbackLog.innerHTML = "<strong>DIAMOND EXTRACTED!</strong> +150 pts!";
        } else if (targetCell.content === 'GOLD') {
            game.addScore(100);
            game.recordMineral('Gold');
            feedbackLog.innerHTML = "<strong>GOLD NUGGET FOUND!</strong> +100 pts!";
        } else if (targetCell.content === 'RUBY') {
            game.addScore(80);
            game.recordMineral('Ruby');
            feedbackLog.innerHTML = "<strong>RUBY GEMSTONE!</strong> +80 pts!";
        } else if (targetCell.content === 'FOSSIL') {
            game.addScore(60);
            game.recordMineral('Fossil');
            feedbackLog.innerHTML = "<strong>RARE FOSSIL!</strong> +60 pts!";
        } else {
            game.addScore(5);
            feedbackLog.innerHTML = `Tunneled to Depth -${newR * 10}m (Col ${newC}). (+5 pts)`;
        }
    } else if (direction === 'UP' && newR > 0) {
        targetCell.verticalTunnel = true;
    }

    game.setPlayerPos(newR, newC);
    renderGrid();
    updateHUD();
    updateGeophysicalStatus();
}

function startNewExpedition() {
    const site = miningSites[Math.floor(Math.random() * miningSites.length)];
    game.initGame(site);
    radarActive = false;

    if (leafletMap) {
        try {
            leafletMap.invalidateSize();
            leafletMap.setView([site.lat, site.lng], 16);
        } catch (err) {}
    }

    generateSubsurfaceGrid(site.lat, site.lng);
    renderGrid();
    updateHUD();
    updateGeophysicalStatus();

    radarBtn.disabled = false;
    feedbackLog.innerHTML = `Entered <strong>${site.name}</strong>! Use <strong>W A S D</strong> or <strong>Arrow Keys</strong> to dig!`;

    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        const remaining = game.tickTime();
        updateHUD();
        if (remaining <= 0) {
            stopMining("Time is up!");
        }
    }, 1000);
}

if (introStartBtn) {
    introStartBtn.addEventListener('click', () => {
        introOverlay.style.display = 'none';
        startNewExpedition();
    });
}

if (helpBtn && introOverlay) {
    helpBtn.addEventListener('click', () => {
        introOverlay.style.display = 'flex';
    });
}

// EVENT HANDLER 1: Yeni Magara Sektoru Butonu
startBtn.addEventListener('click', () => {
    startNewExpedition();
});

// EVENT HANDLER 2: Klavye Yon Tuslari / WASD ile Kazi Kontrolu
document.addEventListener('keydown', (e) => {
    if (!game.isActive()) return;
    const key = e.key.toLowerCase();
    if (key === 'arrowup' || key === 'w') { e.preventDefault(); moveAndDig('UP'); }
    else if (key === 'arrowdown' || key === 's') { e.preventDefault(); moveAndDig('DOWN'); }
    else if (key === 'arrowleft' || key === 'a') { e.preventDefault(); moveAndDig('LEFT'); }
    else if (key === 'arrowright' || key === 'd') { e.preventDefault(); moveAndDig('RIGHT'); }
});

dirButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        moveAndDig(btn.getAttribute('data-dir'));
    });
});

// EVENT HANDLER 3: Jeofizik Sonar Butonu
radarBtn.addEventListener('click', () => {
    if (!game.isActive() || game.getScore() < 15) {
        feedbackLog.innerHTML = "Need at least <strong>15 pts</strong> to pulse Geophysical Sonar!";
        return;
    }

    game.addScore(-15);
    updateHUD();
    radarActive = true;
    renderGrid();

    feedbackLog.innerHTML = "<strong>Sonar Pulse Active!</strong> Highlighting all Diamond veins for 2 seconds (-15 pts).";
    setTimeout(() => {
        radarActive = false;
        renderGrid();
    }, 2000);
});