window.onload = function() {
    const canvas = document.getElementById("game");
    const ctx = canvas.getContext("2d");
    const scoreEl = document.getElementById("score");
    const livesEl = document.getElementById("lives");
    const highScoreEl = document.getElementById("high-score"); 

    // 1. EXTRACT DIFFICULTY FROM URL
    const urlParams = new URLSearchParams(window.location.search);
    const difficulty = urlParams.get('difficulty') || 'normal';

    const tile = 30;
    let score = 0;
    let lives = 3;
    let highScore = 0; 
    let powerModeTimer = 0; 
    let isGameOver = false;
    
    let animationActive = false;
    let animationTimer = 0;

    let lastTime = 0;
    const fps = 60;
    const interval = 1000 / fps; 

    const MAP_NORMAL = [
        "####################",
        "#........##........#",
        "#.####.#.##.#.####.#",
        "#o####.#.##.#.####o#",
        "#..................#",
        "#.####.######.####.#",
        "#......##..##......#",
        "######.##..##.######",
        "#..................#",
        "#.####.######.####.#",
        "#o................o#",
        "####################"
    ];

    const MAP_HARD = [
        "####################",
        "#o....#......#....o#",
        "#.###.#.####.#.###.#",
        "#.#......##......#.#",
        "#.##.##.####.##.##.#",
        "#....#...##...#....#",
        "####.###.##.###.####",
        "#........##........#",
        "#.######.##.######.#",
        "#.#o..............o#",
        "#.#.####.##.####.#.#",
        "####################"
    ];

    let layout = (difficulty === 'hard') ? MAP_HARD : MAP_NORMAL;
    let map = layout.map(r => r.split(""));

    canvas.width = map[0].length * tile;
    canvas.height = map.length * tile;

    function formatScore(num) {
        return num.toString().padStart(5, '0');
    }

    function fetchHighScore() {
        fetch('/api/highscores')
            .then(res => res.json())
            .then(data => {
                if (data && data.length > 0) {
                    highScore = data[0].score; 
                    highScoreEl.textContent = formatScore(highScore);
                }
            })
            .catch(() => {});
    }
    fetchHighScore();

    class Pacman {
        constructor() {
            this.reset();
            this.speed = 2;
            this.radius = tile / 2 - 4;
            this.mouthOpen = 0;
            this.mouthDir = 0.1;
        }

        reset() {
            this.x = tile * 1.5;
            this.y = tile * 1.5;
            this.dx = 0;
            this.dy = 0;
            this.nextDx = 0;
            this.nextDy = 0;
            this.rotation = 0;
        }

        draw() {
            if (this.dx !== 0 || this.dy !== 0) {
                this.mouthOpen += this.mouthDir;
                if (this.mouthOpen >= 0.2 || this.mouthOpen <= 0) this.mouthDir *= -1;
            } else { this.mouthOpen = 0.1; }

            ctx.save();
            ctx.translate(this.x, this.y);
            ctx.rotate(this.rotation);
            ctx.beginPath();
            ctx.arc(0, 0, this.radius, this.mouthOpen * Math.PI, (2 - this.mouthOpen) * Math.PI);
            ctx.lineTo(0, 0);
            ctx.fillStyle = "yellow";
            ctx.fill();
            ctx.beginPath();
            ctx.arc(this.radius/3, -this.radius/2, 2, 0, Math.PI * 2);
            ctx.fillStyle = "black";
            ctx.fill();
            ctx.restore();
        }

        move() {
            if (this.x < tile/2) this.x = tile/2;
            if (this.x > canvas.width - tile/2) this.x = canvas.width - tile/2;

            if (Math.abs((this.x - tile/2) % tile) < this.speed && Math.abs((this.y - tile/2) % tile) < this.speed) {
                let col = Math.round((this.x - tile/2) / tile);
                let row = Math.round((this.y - tile/2) / tile);

                if (map[row + this.nextDy] && map[row + this.nextDy][col + this.nextDx] !== "#") {
                    this.dx = this.nextDx;
                    this.dy = this.nextDy;
                    this.x = col * tile + tile/2; 
                    this.y = row * tile + tile/2; 
                    if (this.dx === 1) this.rotation = 0;
                    if (this.dx === -1) this.rotation = Math.PI;
                    if (this.dy === 1) this.rotation = Math.PI / 2;
                    if (this.dy === -1) this.rotation = -Math.PI / 2;
                }
                if (map[row + this.dy] && map[row + this.dy][col + this.dx] === "#") {
                    this.dx = 0;
                    this.dy = 0;
                }
            }
            this.x += this.dx * this.speed;
            this.y += this.dy * this.speed;
            this.eat();
        }

        eat() {
            let row = Math.floor(this.y / tile);
            let col = Math.floor(this.x / tile);
            if (!map[row]) return;
            let currentTile = map[row][col];

            if (currentTile === "." || currentTile === "o") {
                map[row][col] = " "; 
                score += (currentTile === ".") ? 10 : 50;
                if (currentTile === "o") powerModeTimer = 300;

                setTimeout(() => {
                    if (!isGameOver) {
                        map[row][col] = currentTile;
                    }
                }, 5000);
            }
        }
    }

    class Ghost {
        constructor(x, y, color, startX, startY) {
            this.startX = startX;
            this.startY = startY;
            this.x = x;
            this.y = y;
            this.color = color;
            this.dx = 1;
            this.dy = 0;
            this.speed = (difficulty === 'hard') ? 3 : 2;
        }

        draw() {
            let ghostColor = this.color;
            if (powerModeTimer > 0) {
                ghostColor = (powerModeTimer < 100 && Math.floor(powerModeTimer / 10) % 2 === 0) ? "white" : "#2121ff";
            }
            ctx.beginPath();
            ctx.arc(this.x, this.y, tile/2 - 4, Math.PI, 0);
            ctx.lineTo(this.x + tile/2 - 4, this.y + tile/2 - 4);
            ctx.lineTo(this.x - tile/2 + 4, this.y + tile/2 - 4);
            ctx.fillStyle = ghostColor;
            ctx.fill();
            
            ctx.fillStyle = "white";
            ctx.beginPath();
            ctx.arc(this.x - 5, this.y - 4, 3, 0, Math.PI * 2);
            ctx.arc(this.x + 5, this.y - 4, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "black";
            ctx.beginPath();
            ctx.arc(this.x - 5 + this.dx*2, this.y - 4 + this.dy*2, 2, 0, Math.PI * 2);
            ctx.arc(this.x + 5 + this.dx*2, this.y - 4 + this.dy*2, 2, 0, Math.PI * 2);
            ctx.fill();
        }

        move() {
            let currentSpeed = (powerModeTimer > 0) ? this.speed * 0.5 : this.speed;

            if (this.x < tile/2) this.x = tile/2;
            if (this.x > canvas.width - tile/2) this.x = canvas.width - tile/2;
            if (this.y < tile/2) this.y = tile/2;
            if (this.y > canvas.height - tile/2) this.y = canvas.height - tile/2;

            if (Math.abs((this.x - tile/2) % tile) < currentSpeed && Math.abs((this.y - tile/2) % tile) < currentSpeed) {
                const col = Math.round((this.x - tile/2) / tile);
                const row = Math.round((this.y - tile/2) / tile);
                const dirs = [{x:1,y:0}, {x:-1,y:0}, {x:0,y:1}, {x:0,y:-1}];
                const validMoves = dirs.filter(d => {
                    let nextR = row + d.y;
                    let nextC = col + d.x;
                    return map[nextR] && map[nextR][nextC] && map[nextR][nextC] !== "#" && !(d.x === -this.dx && d.y === -this.dy);
                });

                if (validMoves.length > 0) {
                    const move = validMoves[Math.floor(Math.random() * validMoves.length)];
                    this.dx = move.x; this.dy = move.y;
                    this.x = col * tile + tile/2; this.y = row * tile + tile/2;
                } else {
                    this.dx *= -1; this.dy *= -1;
                }
            }
            this.x += this.dx * currentSpeed;
            this.y += this.dy * currentSpeed;
        }

        respawn() { this.x = this.startX; this.y = this.startY; }
    }

    const pacman = new Pacman();
    const ghosts = [
        new Ghost(tile * 9.5, tile * 1.5, "red", tile * 9.5, tile * 1.5),
        new Ghost(tile * 10.5, tile * 1.5, "pink", tile * 10.5, tile * 1.5),
        new Ghost(tile * 1.5, tile * 10.5, "cyan", tile * 1.5, tile * 10.5),
        new Ghost(tile * 18.5, tile * 10.5, "orange", tile * 18.5, tile * 10.5)
    ];

    document.addEventListener("keydown", e => {
        if (e.key === "ArrowLeft") { pacman.nextDx = -1; pacman.nextDy = 0; }
        if (e.key === "ArrowRight") { pacman.nextDx = 1; pacman.nextDy = 0; }
        if (e.key === "ArrowUp") { pacman.nextDx = 0; pacman.nextDy = -1; }
        if (e.key === "ArrowDown") { pacman.nextDx = 0; pacman.nextDy = 1; }
    });

    function checkCollisions() {
        if (animationActive) return;
        ghosts.forEach(g => {
            let d = Math.hypot(pacman.x - g.x, pacman.y - g.y);
            if (d < tile * 0.7) {
                if (powerModeTimer > 0) {
                    score += 200;
                    g.respawn();
                } else {
                    lives--;
                    if (lives <= 0) {
                        saveScoreToDatabase(score); 
                    } else {
                        triggerLifeLostAnimation();
                    }
                }
            }
        });
    }

    function triggerLifeLostAnimation() {
        animationActive = true;
        animationTimer = 60; 
        pacman.reset();
        ghosts.forEach(ghost => ghost.respawn());
    }

    // 2. THIS SAVES THE DIFFICULTY TO YOUR DATABASE
    function saveScoreToDatabase(finalScore) {
        if (isGameOver) return;
        isGameOver = true;
        const name = prompt("Game Over! Score: " + finalScore + "\nEnter Name:") || "Anonymous";
        
        fetch('/api/save-score', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                name: name, 
                score: finalScore, 
                difficulty: difficulty 
            })
        }).then(() => { window.location.href = 'leaderboard.html'; });
    }

    function drawMap() {
        for (let r = 0; r < map.length; r++) {
            for (let c = 0; c < map[r].length; c++) {
                let ch = map[r][c];
                if (ch === "#") {
                    ctx.fillStyle = (difficulty === 'hard') ? "#ff0055" : "#2222bb";
                    ctx.fillRect(c * tile + 2, r * tile + 2, tile - 4, tile - 4);
                } else if (ch === ".") {
                    ctx.fillStyle = "white";
                    ctx.beginPath();
                    ctx.arc(c * tile + tile / 2, r * tile + tile / 2, 2, 0, Math.PI * 2);
                    ctx.fill();
                } else if (ch === "o") {
                    ctx.fillStyle = "white";
                    ctx.beginPath();
                    ctx.arc(c * tile + tile / 2, r * tile + tile / 2, 6, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }
    }

    function loop(currentTime) {
        if (isGameOver) return;
        const deltaTime = currentTime - lastTime;
        if (deltaTime < interval) {
            requestAnimationFrame(loop);
            return;
        }
        lastTime = currentTime - (deltaTime % interval);
        ctx.fillStyle = "black";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        if (animationActive) {
            drawMap();
            ctx.fillStyle = "white";
            ctx.font = "bold 30px 'Courier New'";
            ctx.textAlign = "center";
            ctx.fillText("LIFE LOST!", canvas.width / 2, canvas.height / 2);
            animationTimer--;
            if (animationTimer <= 0) animationActive = false;
        } else {
            if (powerModeTimer > 0) powerModeTimer--;
            drawMap();
            pacman.move();
            pacman.draw();
            ghosts.forEach(g => { g.move(); g.draw(); });
            checkCollisions();
            scoreEl.textContent = formatScore(score);
            livesEl.textContent = lives;
        }
        requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
};