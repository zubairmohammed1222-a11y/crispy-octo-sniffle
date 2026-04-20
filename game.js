const CONFIG = {
    worldWidth: 1000,
    gravity: 1.5,
    groundY: 0,
    hitStopActive: false 
};

const worldToScreen = (x) => (x / CONFIG.worldWidth) * window.innerWidth;

class Fighter {
    constructor(info) {
        this.id = info.id;
        this.element = document.getElementById(info.id);
        this.healthBar = document.getElementById(`${info.id}-health`);
        
        this.x = info.x;
        this.y = 0;
        this.velocityY = 0;
        this.isFlipped = info.flip;
        
        this.health = 100;
        this.speed = 9;
        this.jumpForce = 30;
        
        this.state = "idle";
        this.isLocked = false;
        this.isDead = false;
        this.deathTriggered = false; // New: Strict death gate
        this.animations = info.animations;
        
        // Ensure character appears immediately
        this.element.src = this.animations[this.state];
        this.updateVisuals();
    }

    setState(newState) {
        if (this.deathTriggered) return; // Hard block after death
        
        if (this.isLocked && newState !== "death" && newState !== "hit") return;
        
        if (this.state !== newState) {
            this.state = newState;
            this.element.src = this.animations[newState];
            
            if (newState === "death") {
                this.deathTriggered = true;
                this.isDead = true;
                this.isLocked = true;
            }
        }
    }

    lock(duration) {
        if (this.deathTriggered) return;
        this.isLocked = true;
        setTimeout(() => {
            if (!this.deathTriggered) {
                this.isLocked = false;
                this.setState(this.y > 0 ? "jump" : "idle");
            }
        }, duration);
    }

    takeDamage(amount, isSpecial = false) {
        if (this.deathTriggered) return;

        triggerHitStop(isSpecial ? 150 : 80);

        const arena = document.getElementById('arena');
        arena.classList.add('arena-shake');
        setTimeout(() => arena.classList.remove('arena-shake'), 200);

        createSpark(this.x, this.y + 150);

        this.health = Math.max(0, this.health - amount);
        this.healthBar.style.width = `${this.health}%`;
        
        this.element.classList.add("hit-flash");
        setTimeout(() => this.element.classList.remove("hit-flash"), 100);

        if (this.health <= 0) {
            this.setState("death");
            showKO(); // Trigger KO graphic
        } else {
            this.setState("hit");
            this.lock(350);
        }
    }

    attack(type, opponent) {
        if (this.isLocked || this.deathTriggered) return;

        const config = {
            punch: { damage: 5, dist: 140, dur: 300, isSpecial: false },
            kick: { damage: 12, dist: 160, dur: 500, isSpecial: false },
            special: { damage: 25, dist: 220, dur: 900, isSpecial: true }
        }[type];

        this.setState(type);
        this.lock(config.dur);

        const dist = Math.abs(this.x - opponent.x);
        if (dist < config.dist) {
            setTimeout(() => {
                opponent.takeDamage(config.damage, config.isSpecial);
            }, 100);
        }
    }

    update(opponentX) {
        if (this.deathTriggered) {
            this.updateVisuals();
            return;
        }

        this.isFlipped = (this.x > opponentX);

        if (this.y > 0 || this.velocityY !== 0) {
            this.velocityY -= CONFIG.gravity;
            this.y += this.velocityY;

            if (this.y <= 0) {
                this.y = 0;
                this.velocityY = 0;
                if (!this.isLocked) this.setState("idle");
            }
        }

        this.updateVisuals();
    }

    updateVisuals() {
        const screenX = worldToScreen(this.x);
        const scale = this.isFlipped ? -1 : 1;
        this.element.style.left = `${screenX}px`;
        this.element.style.bottom = `${this.y}px`;
        this.element.style.transform = `translateX(-50%) scaleX(${scale})`;
    }
}

// =========================
//  JUICE FUNCTIONS
// =========================

function showKO() {
    const ko = document.getElementById('ko-text');
    ko.classList.remove('hidden');
    ko.classList.add('ko-animation');
}

function triggerHitStop(duration) {
    CONFIG.hitStopActive = true;
    setTimeout(() => { CONFIG.hitStopActive = false; }, duration);
}

function createSpark(worldX, y) {
    const spark = document.createElement('div');
    spark.className = 'spark';
    spark.style.left = `${worldToScreen(worldX)}px`;
    spark.style.bottom = `${y}px`;
    document.getElementById('arena').appendChild(spark);
    setTimeout(() => spark.remove(), 300);
}

// =========================
//  ENGINE & INPUT
// =========================
const input = {
    keys: {},
    init() {
        window.onkeydown = (e) => this.keys[e.key.toLowerCase()] = true;
        window.onkeyup = (e) => this.keys[e.key.toLowerCase()] = false;
    }
};

const p1 = new Fighter({
    id: "p1", x: 250, flip: false,
    animations: {
        idle: "assets/fighter1/idle.gif", walk: "assets/fighter1/walk.gif",
        jump: "assets/fighter1/jump.gif", punch: "assets/fighter1/punch.gif",
        kick: "assets/fighter1/kick.gif", special: "assets/fighter1/special.gif",
        hit: "assets/fighter1/hit.gif", death: "assets/fighter1/death.gif"
    }
});

const p2 = new Fighter({
    id: "p2", x: 750, flip: true,
    animations: {
        idle: "assets/fighter2/idle.gif", walk: "assets/fighter2/walk.gif",
        jump: "assets/fighter2/jump.gif", punch: "assets/fighter2/punch.gif",
        kick: "assets/fighter2/kick.gif", special: "assets/fighter2/special.gif",
        hit: "assets/fighter2/hit.gif", death: "assets/fighter2/death.gif"
    }
});

let gameActive = true;
let timeLeft = 60;

function gameLoop() {
    if (CONFIG.hitStopActive) {
        requestAnimationFrame(gameLoop);
        return;
    }

    if (!gameActive) return;

    if (!p1.isLocked && !p1.isDead) {
        let moving = false;
        if (input.keys['a']) { p1.x -= p1.speed; moving = true; }
        if (input.keys['d']) { p1.x += p1.speed; moving = true; }
        
        if (input.keys['w'] && p1.y === 0) {
            p1.velocityY = p1.jumpForce;
            p1.setState("jump");
        } else if (p1.y === 0) {
            p1.setState(moving ? "walk" : "idle");
        }

        if (input.keys['j']) p1.attack("punch", p2);
        if (input.keys['k']) p1.attack("kick", p2);
        if (input.keys['l']) p1.attack("special", p2);
    }

    if (!p2.isLocked && !p2.isDead) {
        const dist = p2.x - p1.x;
        if (Math.abs(dist) > 140) {
            p2.x += (dist > 0 ? -1 : 1) * (p2.speed * 0.6);
            p2.setState("walk");
        } else {
            if (Math.random() < 0.03) p2.attack("punch", p1);
        }
    }

    p1.x = Math.max(50, Math.min(950, p1.x));
    p2.x = Math.max(50, Math.min(950, p2.x));

    p1.update(p2.x);
    p2.update(p1.x);

    if (p1.health <= 0 || p2.health <= 0) {
        gameActive = false;
        setTimeout(endGame, 1500);
    }

    requestAnimationFrame(gameLoop);
}

const timerInterval = setInterval(() => {
    if (!gameActive) return;
    timeLeft--;
    document.getElementById("timer").innerText = timeLeft;
    if (timeLeft <= 0) {
        gameActive = false;
        endGame();
    }
}, 1000);

function endGame() {
    clearInterval(timerInterval);
    const res = document.getElementById("result-text");
    if (p1.health > p2.health) res.innerText = "PLAYER 1 WINS!";
    else if (p2.health > p1.health) res.innerText = "PLAYER 2 WINS!";
    else res.innerText = "TIME UP - DRAW!";
    document.getElementById("end-screen").classList.remove("hidden");
}

input.init();
gameLoop();