const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const GAME_WIDTH = canvas.width;
const GAME_HEIGHT = canvas.height;

// Game Constants
const CRANE_SPEED = 5;
const DROP_SPEED = 3;
const LIFT_SPEED = 2;
const ROPE_COLOR = '#546e7a';
const CLAW_COLOR = '#78909c';
const CLAW_SIZE = 40;

// Crane States
const STATE = {
    IDLE: 0,
    MOVING_DOWN: 1,
    GRABBING: 2,
    MOVING_UP: 3,
    RETURNING: 4,
    RELEASING: 5
};

// --- SOUND MANAGER ---
class SoundManager {
    constructor() {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.isPlayingBGM = false;
        this.bgmOscillator = null;
        this.nextNoteTime = 0;
    }

    resume() {
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    playBGM() {
        if (this.isPlayingBGM) return;
        this.isPlayingBGM = true;
        this.scheduleNote();
    }

    scheduleNote() {
        // Simple arcade loop melody
        if (!this.isPlayingBGM) return;

        const tempo = 0.2;
        const notes = [330, 392, 440, 494, 523, 494, 440, 392]; // E G A B C B A G
        const now = this.ctx.currentTime;

        if (this.nextNoteTime < now) this.nextNoteTime = now;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.frequency.value = notes[Math.floor(this.nextNoteTime / tempo) % notes.length];
        osc.type = 'square';

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        gain.gain.value = 0.03;

        osc.start(this.nextNoteTime);
        osc.stop(this.nextNoteTime + 0.1);

        this.nextNoteTime += tempo;

        // Loop check
        setTimeout(() => this.scheduleNote(), 100);
    }

    stopBGM() {
        this.isPlayingBGM = false;
    }

    playGrab() {
        this.resume();
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.frequency.setValueAtTime(440, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(880, this.ctx.currentTime + 0.1);
        osc.type = 'triangle';
        gain.gain.value = 0.1;
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.1);
    }

    playDrop() {
        this.resume();
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.frequency.setValueAtTime(300, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(100, this.ctx.currentTime + 0.2);
        osc.type = 'sawtooth';
        gain.gain.value = 0.1;
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.2);
    }

    playWin() {
        this.resume();
        const now = this.ctx.currentTime;
        const notes = [523, 659, 784, 1046];
        notes.forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.frequency.value = freq;
            osc.type = 'sine';
            gain.gain.setValueAtTime(0.1, now + i * 0.1);
            gain.gain.exponentialRampToValueAtTime(0.01, now + i * 0.1 + 0.3);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now + i * 0.1);
            osc.stop(now + i * 0.1 + 0.3);
        });
    }
}

class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.size = Math.random() * 8 + 4;
        this.vx = Math.random() * 8 - 4;
        this.vy = Math.random() * -10 - 5;
        this.life = 100;
        this.rotation = Math.random() * Math.PI * 2;
        this.rotSpeed = Math.random() * 0.2 - 0.1;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.vy += 0.3; // Gravity
        this.life -= 2;
        this.rotation += this.rotSpeed;
    }

    draw(ctx) {
        if (this.life <= 0) return;
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rotation);
        ctx.globalAlpha = this.life / 100;
        ctx.fillStyle = this.color;
        ctx.fillRect(-this.size / 2, -this.size / 2, this.size, this.size);
        ctx.restore();
    }
}

class Prize {
    constructor(x, y, color, shape) {
        this.x = x;
        this.y = y;
        this.size = 50;
        this.color = color;
        this.shape = shape; // 0: Square, 1: Circle, 2: Star, 3: Triangle
        this.isLifted = false;
        this.inGoal = false;
        this.vx = 0;
        this.vy = 0;
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x + this.size / 2, this.y + this.size / 2);

        ctx.fillStyle = this.color;

        if (this.shape === 0) { // Square
            ctx.fillRect(-this.size / 2, -this.size / 2, this.size, this.size);
            // Highlight
            ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
            ctx.fillRect(-this.size / 2, -this.size / 2, this.size, 10);

        } else if (this.shape === 1) { // Circle
            ctx.beginPath();
            ctx.arc(0, 0, this.size / 2, 0, Math.PI * 2);
            ctx.fill();
            // Highlight
            ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
            ctx.beginPath();
            ctx.arc(0, -10, this.size / 4, 0, Math.PI * 2);
            ctx.fill();

        } else if (this.shape === 2) { // Star
            ctx.beginPath();
            for (let i = 0; i < 5; i++) {
                ctx.lineTo(Math.cos((18 + i * 72) * Math.PI / 180) * this.size / 2,
                    -Math.sin((18 + i * 72) * Math.PI / 180) * this.size / 2);
                ctx.lineTo(Math.cos((54 + i * 72) * Math.PI / 180) * this.size / 4,
                    -Math.sin((54 + i * 72) * Math.PI / 180) * this.size / 4);
            }
            ctx.closePath();
            ctx.fill();

        } else if (this.shape === 3) { // Triangle
            ctx.beginPath();
            ctx.moveTo(0, -this.size / 2);
            ctx.lineTo(this.size / 2, this.size / 2);
            ctx.lineTo(-this.size / 2, this.size / 2);
            ctx.closePath();
            ctx.fill();
        }

        // Face (Generic for all)
        ctx.fillStyle = '#333';
        // Eyes
        ctx.beginPath();
        ctx.arc(-10, 0, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(10, 0, 3, 0, Math.PI * 2);
        ctx.fill();
        // Mouth
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0.2 * Math.PI, 0.8 * Math.PI);
        ctx.stroke();

        ctx.restore();
    }
}

class Crane {
    constructor(soundManager) {
        this.startX = GAME_WIDTH - 100;
        this.x = this.startX;
        this.y = 80;
        this.ropeLength = 50;
        this.state = STATE.IDLE;
        this.grabTimer = 0;
        this.caughtPrize = null;
        this.clawOpenAmount = 1;
        this.releaseTimer = 0;

        this.willDropPrize = false;
        this.dropHeight = 0;

        this.soundManager = soundManager;
    }

    update(input, prizes, onDropAttempt) {
        if (this.state === STATE.IDLE) {
            if (input.keys['ArrowLeft']) {
                this.x -= CRANE_SPEED;
                this.soundManager.resume(); // Ensure audio context starts
                this.soundManager.playBGM();
            }
            if (input.keys['ArrowRight']) {
                this.x += CRANE_SPEED;
                this.soundManager.resume();
                this.soundManager.playBGM();
            }
            this.x = Math.max(50, Math.min(this.startX, this.x));

            if (input.keys[' ']) {
                this.state = STATE.MOVING_DOWN;
                this.soundManager.resume();
                this.soundManager.playBGM();

                if (onDropAttempt) {
                    const dropInfo = onDropAttempt();
                    this.willDropPrize = dropInfo.shouldDrop;
                }
            }
        }

        if (this.state === STATE.MOVING_DOWN) {
            this.ropeLength += DROP_SPEED;

            if (this.ropeLength + CLAW_SIZE > GAME_HEIGHT - 50) {
                this.state = STATE.GRABBING;
                this.grabTimer = 60;
            }

            const clawY = this.y + this.ropeLength + CLAW_SIZE;
            for (let prize of prizes) {
                if (!prize.isLifted && !prize.inGoal &&
                    this.x > prize.x && this.x < prize.x + prize.size &&
                    clawY >= prize.y + 10 && clawY <= prize.y + prize.size / 2) {

                    this.state = STATE.GRABBING;
                    this.grabTimer = 60;
                }
            }
        }

        if (this.state === STATE.GRABBING) {
            this.clawOpenAmount -= 0.05;
            if (this.clawOpenAmount < 0) this.clawOpenAmount = 0;

            this.grabTimer--;
            if (this.grabTimer <= 0) {
                this.state = STATE.MOVING_UP;
                this.checkCatch(prizes);
                if (this.caughtPrize) this.soundManager.playGrab();

                // --- REFINED DROP HEIGHT LOGIC ---
                // Random height between 30% and 80% of the total ascent distance
                if (this.willDropPrize && this.caughtPrize) {
                    const totalDist = this.ropeLength - 50;
                    // Lower percentage (e.g. 0.3) means closer to bottom (large remaining length)
                    // High percentage (0.8) means closer to top (small remaining length)

                    // Actually, if we want to drop AT 30%-80% of ascent:
                    // Ascent starts at Current Length, ends at 50.
                    // Dropping at 30% means we traveled 30% up.

                    const minTravel = totalDist * 0.3; // 30% up
                    const maxTravel = totalDist * 0.8; // 80% up
                    const travelDist = Math.random() * (maxTravel - minTravel) + minTravel;

                    this.dropHeight = this.ropeLength - travelDist;
                }
            }
        }

        if (this.state === STATE.MOVING_UP) {
            this.ropeLength -= LIFT_SPEED;

            if (this.caughtPrize) {
                this.caughtPrize.y = this.y + this.ropeLength + CLAW_SIZE - 20;
                this.caughtPrize.x = this.x - this.caughtPrize.size / 2;

                if (this.willDropPrize && this.ropeLength <= this.dropHeight) {
                    this.clawOpenAmount = 1;
                    this.caughtPrize.isLifted = false;
                    this.caughtPrize = null;
                    this.soundManager.playDrop(); // Sound!
                }
            }

            if (this.ropeLength <= 50) {
                this.ropeLength = 50;
                this.state = STATE.RETURNING;
            }
        }

        if (this.state === STATE.RETURNING) {
            if (this.x < this.startX) {
                this.x += CRANE_SPEED;
                if (this.x > this.startX) this.x = this.startX;
                if (this.caughtPrize) {
                    this.caughtPrize.x = this.x - this.caughtPrize.size / 2;
                }
            } else {
                this.state = STATE.RELEASING;
                this.releaseTimer = 30;
            }
        }

        if (this.state === STATE.RELEASING) {
            this.clawOpenAmount += 0.05;
            if (this.clawOpenAmount > 1) this.clawOpenAmount = 1;

            if (this.clawOpenAmount >= 0.8 && this.caughtPrize) {
                this.caughtPrize.isLifted = false;
                if (this.x >= GAME_WIDTH - 150) {
                    this.caughtPrize.inGoal = true;
                    this.soundManager.playWin(); // Win Sound!
                }
                this.caughtPrize = null;
            }

            this.releaseTimer--;
            if (this.releaseTimer <= 0 && this.clawOpenAmount >= 1) {
                this.state = STATE.IDLE;
            }
        }
    }

    checkCatch(prizes) {
        const clawY = this.y + this.ropeLength + CLAW_SIZE;
        for (let prize of prizes) {
            if (!prize.isLifted && !prize.inGoal &&
                Math.abs(this.x - (prize.x + prize.size / 2)) < 20 &&
                Math.abs(clawY - prize.y) < 40) {

                this.caughtPrize = prize;
                prize.isLifted = true;
                break;
            }
        }
    }

    draw(ctx) {
        // Draw Rope
        ctx.beginPath();
        ctx.moveTo(this.x, this.y);
        ctx.lineTo(this.x, this.y + this.ropeLength);
        ctx.lineWidth = 4;
        ctx.strokeStyle = ROPE_COLOR;
        ctx.stroke();

        // Draw Claw
        const clawY = this.y + this.ropeLength;
        const angle = 0.5 * this.clawOpenAmount; // Open angle

        ctx.save();
        ctx.translate(this.x, clawY);

        // Claw Base
        ctx.fillStyle = CLAW_COLOR;
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = CLAW_COLOR;
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';

        // Left Finger
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-20 - (10 * this.clawOpenAmount), 20, -10 - (20 * this.clawOpenAmount), 40);
        ctx.stroke();

        // Right Finger
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(20 + (10 * this.clawOpenAmount), 20, 10 + (20 * this.clawOpenAmount), 40);
        ctx.stroke();

        ctx.restore();

        // Mechanism Box at top
        ctx.fillStyle = '#ec407a';
        ctx.fillRect(this.x - 15, this.y - 10, 30, 20);
    }
}

class Game {
    constructor() {
        this.soundManager = new SoundManager();
        this.crane = new Crane(this.soundManager);
        this.prizes = [];
        this.particles = [];
        this.keys = {};

        this.turnCount = 1;
        this.winningTurn = Math.floor(Math.random() * 8) + 3; // 3 to 10
        console.log(`New Cycle! Winning Turn: ${this.winningTurn}`);

        this.initPrizes();
        this.addEventListeners();

        // Resume context on click as backup
        window.addEventListener('click', () => {
            this.soundManager.resume();
            this.soundManager.playBGM(); // Start only on interaction
        });
    }

    initPrizes() {
        // Create random prizes at bottom
        const colors = ['#e57373', '#81c784', '#64b5f6', '#fff176', '#ba68c8'];
        const safeWidth = GAME_WIDTH - 200;

        for (let i = 0; i < 6; i++) {
            const x = 50 + (i * (safeWidth / 6)) + (Math.random() * 20);
            const y = GAME_HEIGHT - 60; // Floor level
            const color = colors[i % colors.length];
            // Random Shape 0-3
            const shape = Math.floor(Math.random() * 4);
            this.prizes.push(new Prize(x, y, color, shape));
        }
    }

    onDropAttempt() {
        const isWinTurn = this.turnCount === this.winningTurn;
        const shouldDrop = !isWinTurn;
        const currentTurn = this.turnCount;

        if (isWinTurn) {
            this.pendingReset = true;
        } else {
            this.turnCount++;
            if (this.turnCount > 10) {
                this.turnCount = 1;
                this.winningTurn = Math.floor(Math.random() * 8) + 3; // 3 to 10
            }
        }

        return { shouldDrop, currentTurn };
    }

    handleTurnEnd() {
        if (this.pendingReset) {
            this.turnCount = 1;
            this.winningTurn = Math.floor(Math.random() * 8) + 3; // 3 to 10
            this.pendingReset = false;
            console.log(`Reset! New Cycle! Winning Turn: ${this.winningTurn}`);
            if (this.prizes.length < 3) this.initPrizes();
        }
    }

    addEventListeners() {
        window.addEventListener('keydown', (e) => this.keys[e.key] = true);
        window.addEventListener('keyup', (e) => this.keys[e.key] = false);
    }

    spawnParticles(x, y, color) {
        for (let i = 0; i < 30; i++) {
            this.particles.push(new Particle(x, y, color));
        }
    }

    update() {
        this.crane.update({ keys: this.keys }, this.prizes, () => this.onDropAttempt());

        if (this.crane.state === STATE.IDLE && this.pendingReset) {
            this.handleTurnEnd();
        }

        for (let i = this.particles.length - 1; i >= 0; i--) {
            this.particles[i].update();
            if (this.particles[i].life <= 0) {
                this.particles.splice(i, 1);
            }
        }

        for (let i = this.prizes.length - 1; i >= 0; i--) {
            let prize = this.prizes[i];

            if (prize.inGoal) {
                prize.vy += 0.5;
                prize.y += prize.vy;

                if (prize.y > GAME_HEIGHT - 40) {
                    this.spawnParticles(prize.x + prize.size / 2, prize.y + prize.size / 2, prize.color);
                    this.prizes.splice(i, 1);
                    continue;
                }
            } else if (!prize.isLifted) {
                if (prize.y < GAME_HEIGHT - 60) {
                    prize.vy += 0.5; // Gravity
                    prize.y += prize.vy;
                    if (prize.y > GAME_HEIGHT - 60) {
                        prize.y = GAME_HEIGHT - 60;
                        prize.vy = 0 * -0.3;
                    }
                }
            } else {
                prize.vy = 0;
            }
        }
    }

    draw() {
        ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

        // --- DRAW LAMPS ---
        const lampY = 30;
        const lampSpacing = 30;
        const startX = GAME_WIDTH / 2 - (10 * lampSpacing) / 2;

        for (let i = 1; i <= 10; i++) {
            const lx = startX + (i - 1) * lampSpacing;
            ctx.beginPath();
            ctx.arc(lx, lampY, 10, 0, Math.PI * 2);

            if (i === this.winningTurn) {
                ctx.fillStyle = '#ff1744';
                ctx.shadowBlur = 15;
                ctx.shadowColor = '#ff1744';
            } else {
                ctx.fillStyle = '#37474f';
                ctx.shadowBlur = 0;
            }

            if (i === this.turnCount && !this.pendingReset) {
                ctx.lineWidth = 3;
                ctx.strokeStyle = '#00e676';
                ctx.stroke();
            } else if (this.pendingReset && i === this.winningTurn) {
                ctx.lineWidth = 3;
                ctx.strokeStyle = '#ffea00';
                ctx.stroke();
            }

            ctx.fill();
            ctx.shadowBlur = 0;

            ctx.fillStyle = '#fff';
            ctx.font = '10px Arial';
            ctx.textAlign = 'center';
            ctx.fillText(i, lx, lampY + 4);
        }

        ctx.fillStyle = '#f8bbd0';
        ctx.fillRect(GAME_WIDTH - 140, GAME_HEIGHT - 100, 140, 100);
        ctx.strokeStyle = '#f48fb1';
        ctx.lineWidth = 4;
        ctx.strokeRect(GAME_WIDTH - 140, GAME_HEIGHT - 100, 140, 100);

        ctx.fillStyle = '#880e4f';
        ctx.font = '20px Varela Round';
        ctx.textAlign = 'left';
        ctx.fillText("GOAL", GAME_WIDTH - 100, GAME_HEIGHT - 40);

        ctx.fillStyle = '#fff9c4';
        ctx.fillRect(0, GAME_HEIGHT - 10, GAME_WIDTH, 10);

        for (let prize of this.prizes) {
            prize.draw(ctx);
        }

        for (let particle of this.particles) {
            particle.draw(ctx);
        }

        this.crane.draw(ctx);
    }

    loop() {
        this.update();
        this.draw();
        requestAnimationFrame(() => this.loop());
    }
}

const game = new Game();
game.loop();
