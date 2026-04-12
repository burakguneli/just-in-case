// ============================================================
// ORBITAL MECHANICS SIMULATOR
// Inspired by "An Astronaut's Guide to Life on Earth" - Chris Hadfield
// ============================================================

var G = 0.1;
var dt = 1;
var body = [];
var stars = [];

// Moon orbital parameters
var moonAngle = 0;
var MOON_ORBIT_R = 1500;
var MOON_ANGULAR_VEL = 0.00036;

// Camera state
var zoom = 1.0;
var targetZoom = 1.0;
var camX = 0;
var camY = 0;
var targetCamX = 0;
var targetCamY = 0;

// Rocket state
var rocketX, rocketY;
var rocketVX = 0;
var rocketVY = 0;
var rocketAngle = -Math.PI / 2;
var fuel = 1000;
var THRUST_POWER = 0.0055;

// Trail
var trail = [];
var MAX_TRAIL = 900;

// Game state
var orbitAchieved = false;
var orbitTimer = 0;
var currentAtmoDrag = 0; // 0 = vacuum, 1 = max drag at surface
var ORBIT_STABLE_FRAMES = 150;
var hasLaunched = false;

// Explosion state
var isExploding = false;
var explosionX = 0, explosionY = 0;
var explosionParticles = [];
var explosionFrame = 0;

// ---- Planet Constructor ----
function Planet(x, y, size, mass) {
    this.mass = mass;
    this.px = x;
    this.py = y;
    this.size = size;
    this.vx = 0;
    this.vy = 0;
    this.fx = 0;
    this.fy = 0;
    this.col = color(200, 200, 200);
    this.name = "";
}

// ---- Setup ----
function setup() {
    createCanvas(windowWidth, windowHeight);
    background(0);
    textFont('monospace');
    
    // Generate an even larger starfield so the background isn't empty when panning to the moon
    for (var i = 0; i < 1800; i++) {
        stars.push({
            x: random(-width * 4, width * 5),
            y: random(-height * 4, height * 5),
            r: random(0.5, 2.5),
            b: random(150, 255)
        });
    }
    initBodies();
}

function initBodies() {
    body = [];
    // Earth
    body[0] = new Planet(width / 2, height / 2, 560, 4410);
    body[0].col = color(50, 110, 200);
    body[0].name = "Earth";
    
    // Moon (Realistic 1:81 mass ratio to Earth)
    body[1] = new Planet(0, 0, 100, 55); 
    body[1].col = color(180, 180, 180);
    body[1].name = "Moon";
    
    // Initialize camera center on Earth
    camX = body[0].px;
    camY = body[0].py;
    targetCamX = camX;
    targetCamY = camY;

    resetRocket();
}

function resetRocket() {
    var earthRadius = body[0].size / 2;
    // Rocket sits on top of Earth pointing straight up
    rocketX = body[0].px;
    rocketY = body[0].py - earthRadius - 14;
    rocketVX = 0;
    rocketVY = 0;
    rocketAngle = -Math.PI / 2;
    fuel = 1000;
    orbitAchieved = false;
    orbitTimer = 0;
    hasLaunched = false;
    isExploding = false;
    trail = [];
    moonAngle = -Math.PI / 4; // Start the moon top-right
}

// ---- Physics ----
function updateBodies() {
    // Move the moon along its orbit
    moonAngle += MOON_ANGULAR_VEL * dt;
    if (body.length > 1) {
        body[1].px = body[0].px + cos(moonAngle) * MOON_ORBIT_R;
        body[1].py = body[0].py + sin(moonAngle) * MOON_ORBIT_R;
    }
}

function applyGravityToRocket() {
    // N-body gravity: sum the pull from all bodies
    for (var i = 0; i < body.length; i++) {
        var dx = body[i].px - rocketX;
        var dy = body[i].py - rocketY;
        var distSq = dx * dx + dy * dy;
        if (distSq > 0) {
            var distance = sqrt(distSq);
            var f = (G * body[i].mass) / distSq;
            rocketVX += f * (dx / distance) * dt;
            rocketVY += f * (dy / distance) * dt;
        }
    }
}

function applyAtmosphere() {
    var dx = rocketX - body[0].px;
    var dy = rocketY - body[0].py;
    var altitude = sqrt(dx * dx + dy * dy) - body[0].size / 2;
    var ATMO_HEIGHT = 200;
    if (altitude > 0 && altitude < ATMO_HEIGHT) {
        var drag = map(altitude, 0, ATMO_HEIGHT, 0.991, 1.0);
        rocketVX *= drag;
        rocketVY *= drag;
        currentAtmoDrag = map(altitude, 0, ATMO_HEIGHT, 1.0, 0.0);
    } else {
        currentAtmoDrag = 0;
    }
}

function handleControls() {
    if (keyIsDown(LEFT_ARROW))  rocketAngle -= 0.015;
    if (keyIsDown(RIGHT_ARROW)) rocketAngle += 0.015;
    if (fuel > 0) {
        if (keyIsDown(UP_ARROW)) {
            hasLaunched = true;
            rocketVX += THRUST_POWER * cos(rocketAngle) * dt;
            rocketVY += THRUST_POWER * sin(rocketAngle) * dt;
            fuel -= 0.4;
        }
        if (keyIsDown(DOWN_ARROW)) {
            hasLaunched = true;
            rocketVX -= THRUST_POWER * cos(rocketAngle) * dt;
            rocketVY -= THRUST_POWER * sin(rocketAngle) * dt;
            fuel -= 0.4;
        }
    }
    fuel = max(0, fuel);
}

function getOrbitInfo() {
    var dx = rocketX - body[0].px;
    var dy = rocketY - body[0].py;
    var r = max(sqrt(dx * dx + dy * dy), 1);
    var altitude = r - body[0].size / 2;
    var v = sqrt(rocketVX * rocketVX + rocketVY * rocketVY);
    
    var mu = G * body[0].mass; // Standard gravitational parameter
    var vCircular = sqrt(mu / r);
    var totalE = 0.5 * v * v - mu / r;
    var isBound = totalE < 0;
    var speedRatio = v / vCircular;
    
    // Angular momentum
    var angMom = abs(dx * rocketVY - dy * rocketVX);
    var hasAngularMomentum = angMom > r * vCircular * 0.3;

    // Calculate Periapsis (the actual lowest altitude of the trajectory)
    var periapsis = 0;
    if (isBound) {
        var a = -mu / (2 * totalE); // Semi-major axis
        var eSq = 1 + (2 * totalE * angMom * angMom) / (mu * mu); // Eccentricity squared
        var e = sqrt(max(0, eSq)); // Eccentricity
        periapsis = a * (1 - e); // Distance from center of Earth at lowest point
    }

    return { r, altitude, v, vCircular, speedRatio, isBound, hasAngularMomentum, periapsis };
}

// ---- Drawing ----
function drawStars() {
    noStroke();
    for (var i = 0; i < stars.length; i++) {
        var s = stars[i];
        fill(s.b, s.b, min(255, s.b + 30), 210);
        circle(s.x, s.y, s.r);
    }
}

function drawOrbitGuides() {
    push();
    noFill();
    strokeWeight(1 / zoom); // Keep line thickness crisp when zoomed
    // Reference orbit rings — all above the 200px atmosphere
    stroke(255, 255, 255, 15);
    circle(body[0].px, body[0].py, (body[0].size / 2 + 230) * 2); // low orbit
    circle(body[0].px, body[0].py, (body[0].size / 2 + 400) * 2); // medium orbit
    circle(body[0].px, body[0].py, (body[0].size / 2 + 600) * 2); // high orbit
    
    // Moon orbit path
    stroke(255, 255, 255, 8);
    circle(body[0].px, body[0].py, MOON_ORBIT_R * 2);
    pop();
}

function drawEarth() {
    var ex = body[0].px;
    var ey = body[0].py;
    var er = body[0].size / 2;

    // Atmosphere glow
    for (var g = er * 2.4; g > er; g -= 6) {
        fill(60, 140, 255, map(g, er, er * 1.8, 40, 0));
        noStroke();
        circle(ex, ey, g * 2);
    }

    // Ocean
    noStroke();
    fill(40, 100, 200);
    circle(ex, ey, body[0].size);

    // Continents
    fill(60, 140, 65);
    ellipse(ex - 73, ey - 20, 101, 151); // Americas
    ellipse(ex + 65, ey - 49,  157, 80); // Europe / N Africa
    ellipse(ex + 30, ey + 53,  58,  127); // Africa / S Asia
    ellipse(ex + 101, ey +  15,  65,  47); // Asia east

    // Thin cloud overlay
    fill(255, 255, 255, 28);
    circle(ex, ey, body[0].size);

    // Crisp bright border
    noFill();
    stroke(160, 210, 255, 240);
    strokeWeight(2.5 / zoom);
    circle(ex, ey, body[0].size);

    // Label (counteracts zoom to stay readable)
    fill(200, 220, 255, 170);
    noStroke();
    textSize(12 / zoom); 
    textAlign(CENTER, BASELINE);
    text("Earth", ex, ey + er + (16 / zoom));
    textAlign(LEFT, BASELINE);
}

function drawMoon() {
    if (body.length < 2) return;
    var mx = body[1].px;
    var my = body[1].py;
    var mr = body[1].size / 2;

    noStroke();
    // Base color
    fill(200, 200, 200);
    circle(mx, my, body[1].size);

    // Craters
    fill(160, 160, 160);
    circle(mx - mr*0.3, my - mr*0.3, mr*0.4);
    circle(mx + mr*0.4, my - mr*0.1, mr*0.3);
    circle(mx + mr*0.1, my + mr*0.4, mr*0.5);

    // Shadow mapping (fake 3d lighting from earth direction)
    fill(0, 0, 0, 40);
    arc(mx, my, body[1].size, body[1].size, -HALF_PI, HALF_PI);

    // Label (counteracts zoom to stay readable)
    fill(200, 220, 255, 170);
    textSize(12 / zoom);
    textAlign(CENTER, BASELINE);
    text("Moon", mx, my + mr + (16 / zoom));
    textAlign(LEFT, BASELINE);
}

function drawOrbitMarker(x, y, label, altKm, col) {
    push();
    translate(x, y);
    var s = 6 / zoom; // Scale diamond
    
    // Diamond outline
    noFill();
    stroke(red(col), green(col), blue(col), 220);
    strokeWeight(1.5 / zoom);
    quad(0, -s, s, 0, 0, s, -s, 0);
    
    // Label + altitude
    noStroke();
    fill(red(col), green(col), blue(col), 220);
    textFont('monospace');
    textSize(11 / zoom); // Scale text
    textAlign(LEFT, BASELINE);
    text(label + " " + nf(max(altKm, 0), 1, 0) + " km", s + (5 / zoom), (4 / zoom));
    pop();
}

function drawTrajectory() {
    if (!hasLaunched) return;

    var px = rocketX, py = rocketY;
    var pvx = rocketVX, pvy = rocketVY;
    var STEPS = 800;
    var SIM_DT = 5;
    var earthR = body[0].size / 2;

    // Simulate future moon position for accurate slingshot projections
    var simMoonAngle = moonAngle;

    // Determine if orbit is bound (needed to decide whether Ap is meaningful)
    var r0 = sqrt((px - body[0].px) * (px - body[0].px) + (py - body[0].py) * (py - body[0].py));
    var isBound = (0.5 * (pvx * pvx + pvy * pvy) - G * body[0].mass / max(r0, 1)) < 0;

    // Pe / Ap tracking
    var minDist = Infinity, maxDist = 0;
    var periX = px, periY = py;
    var apoX  = px, apoY  = py;

    push();
    noStroke();

    for (var i = 0; i < STEPS; i++) {
        // Advance simulated Moon
        simMoonAngle += MOON_ANGULAR_VEL * SIM_DT;
        var simMoonX = body[0].px + cos(simMoonAngle) * MOON_ORBIT_R;
        var simMoonY = body[0].py + sin(simMoonAngle) * MOON_ORBIT_R;

        var fvx = 0, fvy = 0;
        var hitPlanet = false;

        // Sum forces from all bodies in simulation
        for (var b = 0; b < body.length; b++) {
            var bpx = (b === 1) ? simMoonX : body[b].px;
            var bpy = (b === 1) ? simMoonY : body[b].py;
            
            var dx = bpx - px;
            var dy = bpy - py;
            var distSq = dx * dx + dy * dy;
            var distance = sqrt(distSq);

            if (distance <= body[b].size / 2) {
                hitPlanet = true;
                break;
            }

            var f = (G * body[b].mass) / distSq;
            fvx += f * (dx / distance);
            fvy += f * (dy / distance);
        }

        if (hitPlanet) {
            fill(255, 80, 60, 220);
            circle(px, py, 7 / zoom);
            break;
        }

        pvx += fvx * SIM_DT;
        pvy += fvy * SIM_DT;
        px += pvx * SIM_DT;
        py += pvy * SIM_DT;

        // Calculate Earth-relative Pe and Ap for markers
        var earthDist = sqrt((body[0].px - px) * (body[0].px - px) + (body[0].py - py) * (body[0].py - py));
        if (earthDist < minDist) { minDist = earthDist; periX = px; periY = py; }
        if (earthDist > maxDist) { maxDist = earthDist; apoX  = px; apoY  = py; }

        if (i % 8 === 0) {
            var t = i / STEPS;
            fill(lerpColor(color(200, 240, 255), color(60, 120, 255), t * 0.7),
                 map(t, 0, 1, 200, 0));
            circle(px, py, map(t, 0, 1, 2.5 / zoom, 1.0 / zoom)); // Scale dots
        }
    }

    pop();

    // Pe — skip if below surface or right at the rocket's current location
    var distPeFromRocket = sqrt((periX - rocketX) * (periX - rocketX) +
                                (periY - rocketY) * (periY - rocketY));
    if (minDist > earthR && distPeFromRocket > 40) {
        drawOrbitMarker(periX, periY, "Pe", minDist - earthR, color(255, 185, 50));
    }

    // Ap — only meaningful for a bound orbit
    if (isBound) {
        drawOrbitMarker(apoX, apoY, "Ap", maxDist - earthR, color(80, 210, 255));
    }
}

function drawTrail() {
    if (trail.length < 2) return;
    push();
    noFill();
    for (var i = 1; i < trail.length; i++) {
        stroke(80, 160, 255, map(i, 0, trail.length, 0, 180));
        strokeWeight(1 / zoom);
        line(trail[i-1].x, trail[i-1].y, trail[i].x, trail[i].y);
    }
    pop();
}

function drawRocket() {
    var thrustFwd  = keyIsDown(UP_ARROW)   && fuel > 0;
    var thrustBack = keyIsDown(DOWN_ARROW) && fuel > 0;

    push();
    translate(rocketX, rocketY);
    rotate(rocketAngle + HALF_PI);
    
    // Scale the rocket so we can see it during the massive zoom out
    var rScale = map(zoom, 1.0, 0.32, 1.0, 1.8);
    scale(rScale);

    // Main engine flame
    if (thrustFwd) {
        var len = random(18, 32);
        noStroke();
        fill(lerpColor(color(255, 80, 0), color(255, 240, 60), random()));
        triangle(-5, 14, 0, 14 + len, 5, 14);
        fill(255, 255, 200, 120);
        triangle(-3, 14, 0, 14 + len * 0.55, 3, 14);
    }

    // RCS thruster (retrograde)
    if (thrustBack) {
        noStroke();
        fill(100, 200, 255, 200);
        triangle(-3, -22, 0, -22 - random(6, 12), 3, -22);
    }

    // Atmospheric heat glow
    if (currentAtmoDrag > 0) {
        var spd = sqrt(rocketVX * rocketVX + rocketVY * rocketVY);
        var heat = currentAtmoDrag * min(spd, 2.0);
        if (heat > 0.01) {
            noStroke();
            for (var hg = 32; hg > 0; hg -= 5) {
                fill(255, map(hg, 0, 32, 30, 170), 0,
                     map(hg, 0, 32, heat * 200, 0));
                circle(0, -4, hg * 2);
            }
        }
    }

    // Body
    noStroke();
    fill(215, 215, 225);
    triangle(0, -22, -9, 14, 9, 14);

    // Cockpit window
    fill(100, 180, 255, 220);
    circle(0, -2, 8);

    // Engine bell
    fill(155, 155, 165);
    rect(-7, 12, 14, 7);

    // Fins
    fill(175, 175, 185);
    triangle(-9, 6, -17, 16, -9, 16);
    triangle(9, 6, 17, 16, 9, 16);

    pop();
}

function drawHUD(info) {
    push();
    textFont('monospace');
    textAlign(LEFT, BASELINE);

    // -- Telemetry panel --
    var px = 15, py = 15, pw = 275, ph = 193;
    fill(0, 0, 0, 170);
    noStroke();
    rect(px, py, pw, ph, 8);

    textSize(11);
    fill(70, 240, 110);
    text("ORBITAL MECHANICS SIMULATOR", px + 12, py + 22);
    fill(120, 120, 130);
    textSize(10);
    text("An Astronaut's Guide to Life on Earth", px + 12, py + 37);

    stroke(50, 50, 60);
    strokeWeight(1);
    line(px + 10, py + 43, px + pw - 10, py + 43);
    noStroke();

    fill(210, 210, 210);
    textSize(12);
    text("Altitude:    " + nf(max(info.altitude, 0), 1, 0) + " km", px + 12, py + 60);
    text("Speed:       " + nf(info.v * dt, 1, 2) + " km/s",         px + 12, py + 76);
    text("Orbital vel: " + nf(info.vCircular * dt, 1, 2) + " km/s", px + 12, py + 92);

    // Speed bar
    var bx = px + 12, by = py + 100, bw = pw - 24;
    fill(25, 25, 30);
    rect(bx, by, bw, 10, 3);

    var barColor;
    if (info.speedRatio > 0.85 && info.speedRatio < 1.45) barColor = color(0, 210, 90);
    else if (info.speedRatio > 0.55 && info.speedRatio < 1.75) barColor = color(255, 195, 0);
    else barColor = color(255, 55, 55);
    fill(barColor);
    rect(bx, by, bw * min(info.speedRatio / 2.0, 1.0), 10, 3);

    fill(130, 130, 130);
    textSize(9);
    text("0x", bx, by + 20);
    text("1x (orbital)", bx + bw * 0.47, by + 20);
    text("2x", bx + bw - 12, by + 20);

    // Orbit status + LUNAR SOI DETECTION
    textSize(11);
    var statusLabel, statusColor;
    var moonX = body[1] ? body[1].px : 0;
    var moonY = body[1] ? body[1].py : 0;
    var distToMoon = sqrt(pow(rocketX - moonX, 2) + pow(rocketY - moonY, 2));

    if (distToMoon < 400) {
        statusLabel = "LUNAR INFLUENCE";
        statusColor = color(200, 150, 255); // Purple alert for moon
    } else if (!info.isBound) {
        statusLabel = "ESCAPING EARTH";
        statusColor = color(255, 55, 55);
    } else if (info.periapsis > body[0].size / 2) {
        statusLabel = "ORBITING EARTH";
        statusColor = color(0, 210, 90);
    } else {
        statusLabel = "SUBORBITAL";
        statusColor = color(255, 195, 0);
    }
    fill(statusColor);
    text("Status: " + statusLabel, px + 12, py + 130);

    // Fuel bar
    var fuelFrac = fuel / 1000;
    fill(155, 155, 155);
    text("Fuel:", px + 12, py + 149);
    fill(25, 25, 30);
    rect(bx + 38, py + 138, bw - 38, 10, 3);
    fill(fuelFrac > 0.4 ? color(0, 180, 255) : fuelFrac > 0.15 ? color(255, 200, 0) : color(255, 55, 55));
    rect(bx + 38, py + 138, (bw - 38) * fuelFrac, 10, 3);

    // Atmosphere drag bar
    var dragColor = lerpColor(color(0, 200, 120), color(255, 80, 0), currentAtmoDrag);
    fill(155, 155, 155);
    textSize(11);
    text("Atmo:", px + 12, py + 170);
    fill(25, 25, 30);
    rect(bx + 38, py + 159, bw - 38, 10, 3);
    fill(dragColor);
    rect(bx + 38, py + 159, (bw - 38) * currentAtmoDrag, 10, 3);
    fill(200, 200, 200);
    textSize(9);
    text(nf(currentAtmoDrag * 100, 1, 1) + "%", bx + 38 + (bw - 38) * currentAtmoDrag + 4, py + 169);

    // -- Controls panel --
    var cx = 15, cy = height - 90;
    fill(0, 0, 0, 150);
    noStroke();
    rect(cx, cy, 320, 75, 8);
    fill(140, 140, 140);
    textSize(11);
    text("\u2190 \u2192 Rotate    \u2191 Thrust    \u2193 Retrograde", cx + 12, cy + 20);
    text("R   Reset", cx + 12, cy + 36);
    fill(90, 190, 255, 200);
    textSize(10);
    text("ORBIT = going sideways fast enough that you", cx + 12, cy + 55);
    text("keep falling and never hit the ground.", cx + 12, cy + 68);

    // -- Pre-launch hint --
    if (!hasLaunched) {
        fill(255, 230, 80, map(sin(frameCount * 0.06), -1, 1, 160, 255));
        textSize(15);
        textAlign(CENTER, BASELINE);
        text("On Earth's launchpad \u2014 Press \u2191 to launch!", width / 2, height / 2 + 120);
        textAlign(LEFT, BASELINE);
    }

    // -- Orbit forming indicator --
    if (hasLaunched && !orbitAchieved && orbitTimer > 30) {
        fill(255, 220, 50, map(sin(frameCount * 0.1), -1, 1, 100, 220));
        textSize(14);
        textAlign(CENTER, BASELINE);
        text("Orbit forming... maintain this trajectory!", width / 2, 50);
        textAlign(LEFT, BASELINE);
    }

    // -- Orbit achieved banner --
    if (orbitAchieved) {
        fill(0, 0, 0, 160);
        noStroke();
        rect(width / 2 - 280, 12, 560, 50, 8);
        textAlign(CENTER, BASELINE);
        fill(0, 245, 140, 220);
        textSize(16);
        text("\u2713 ORBIT ACHIEVED  \u2014  \"Going sideways fast enough to keep falling.\"", width / 2, 45);
        textAlign(LEFT, BASELINE);
    }

    pop();
}

// ---- Explosion ----
function triggerExplosion(x, y, hitBody) {
    hitBody = hitBody || body[0];
    isExploding = true;
    explosionX = x;
    explosionY = y;
    explosionFrame = 0;
    explosionParticles = [];

    var dx = x - hitBody.px;
    var dy = y - hitBody.py;
    var dist = sqrt(dx * dx + dy * dy);
    var nx = dx / dist;
    var ny = dy / dist;

    for (var i = 0; i < 60; i++) {
        var type = random() < 0.4 ? 'fire' : (random() < 0.5 ? 'spark' : 'debris');
        var speed = random(0.5, 3.5);
        var spread = random(-1.0, 1.0);
        var vx = nx * speed + spread * 0.8;
        var vy = ny * speed + spread * 0.8;
        vx += rocketVX * 0.4;
        vy += rocketVY * 0.4;

        var life, col, size;
        if (type === 'fire') {
            life = random(25, 55);
            col = color(random(200, 255), random(50, 150), 0, 240);
            size = random(4, 12);
        } else if (type === 'spark') {
            life = random(40, 80);
            col = color(255, random(200, 255), random(100, 200), 255);
            size = random(1.5, 3.5);
        } else {
            life = random(50, 100);
            col = color(random(140, 200), random(130, 180), random(120, 160), 220);
            size = random(2, 6);
        }
        explosionParticles.push({ x: x, y: y, vx: vx, vy: vy, life: life, maxLife: life, col: col, size: size, type: type });
    }
}

function updateAndDrawExplosion() {
    explosionFrame++;

    // Shockwave ring
    if (explosionFrame < 30) {
        var ringR = explosionFrame * 4;
        var ringAlpha = map(explosionFrame, 0, 30, 200, 0);
        noFill();
        stroke(255, 200, 80, ringAlpha);
        strokeWeight(map(explosionFrame, 0, 30, 4 / zoom, 1 / zoom));
        circle(explosionX, explosionY, ringR * 2);
        noStroke();
    }

    // Initial flash
    if (explosionFrame < 8) {
        var flashA = map(explosionFrame, 0, 8, 200, 0);
        noStroke();
        fill(255, 240, 180, flashA);
        circle(explosionX, explosionY, 80 / zoom);
    }

    // Particles
    noStroke();
    var alive = 0;
    for (var i = 0; i < explosionParticles.length; i++) {
        var p = explosionParticles[i];
        if (p.life <= 0) continue;
        alive++;

        // Gravity pull toward all bodies
        for(var b = 0; b < body.length; b++){
            var pdx = body[b].px - p.x;
            var pdy = body[b].py - p.y;
            var pdistSq = pdx * pdx + pdy * pdy;
            var gf = (G * body[b].mass) / pdistSq;
            var pdist = sqrt(pdistSq);
            p.vx += gf * (pdx / pdist) * dt;
            p.vy += gf * (pdy / pdist) * dt;
        }

        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life--;

        var alpha = map(p.life, 0, p.maxLife, 0, red(p.col) > 200 && blue(p.col) < 50 ? 180 : 255);
        var sz = p.size * map(p.life, 0, p.maxLife, 0.3 / zoom, 1.0 / zoom);
        fill(red(p.col), green(p.col), blue(p.col), alpha);
        circle(p.x, p.y, sz);
    }

    if (alive === 0 && explosionFrame > 30) {
        isExploding = false;
        resetRocket();
    }
}

// ---- Main Loop ----
function draw() {
    background(8, 8, 22, 38);

    updateBodies();

    // --- CAMERA LOGIC WITH DYNAMIC PANNING ---
    var earthRadius = body[0].size / 2;
    var distToEarth = sqrt(pow(rocketX - body[0].px, 2) + pow(rocketY - body[0].py, 2));
    
    var moonX = body[1] ? body[1].px : 0;
    var moonY = body[1] ? body[1].py : 0;
    var distToMoon = sqrt(pow(rocketX - moonX, 2) + pow(rocketY - moonY, 2));
    var MOON_SOI = 400; // Sphere of Influence radius
    
    if (distToMoon < MOON_SOI) {
        // PAN TO SPACESHIP: When approaching the moon, center the camera on the ship
        targetCamX = rocketX;
        targetCamY = rocketY;
        // Dynamically zoom in closer as we approach the surface
        targetZoom = map(distToMoon, MOON_SOI, body[1].size / 2, 0.32, 1.2, true);
    } else {
        // DEFAULT TO EARTH: Lock camera to Earth's center
        targetCamX = body[0].px;
        targetCamY = body[0].py;
        
        if (orbitAchieved) {
            targetZoom = 0.32; 
        } else {
            targetZoom = map(distToEarth, earthRadius, earthRadius + 300, 1.0, 0.32, true);
        }
    }

    // Smoothly transition both the zoom level AND the camera position (panning)
    zoom = lerp(zoom, targetZoom, 0.13);
    camX = lerp(camX, targetCamX, 0.08); // 0.08 gives a nice cinematic tracking pan
    camY = lerp(camY, targetCamY, 0.08);

    if (isExploding) {
        push(); // Start camera view
        translate(width / 2, height / 2);
        scale(zoom);
        translate(-camX, -camY); // Dynamic camera translation applied here!

        drawStars();
        drawOrbitGuides();
        drawEarth();
        drawMoon();
        drawTrail();
        updateAndDrawExplosion();
        
        pop(); // End camera view
        return;
    }

    // Rocket physics — pin to launchpad until player triggers launch
    if (!hasLaunched) {
        rocketX = body[0].px;
        rocketY = body[0].py - earthRadius - 14;
        rocketVX = 0;
        rocketVY = 0;
    } else {
        applyGravityToRocket();
        applyAtmosphere();
        rocketX += rocketVX * dt;
        rocketY += rocketVY * dt;
    }
    handleControls();

    trail.push({ x: rocketX, y: rocketY });
    if (trail.length > MAX_TRAIL) trail.shift();

    var info = getOrbitInfo();

    if (!orbitAchieved) {
        var safeOrbit = info.isBound && info.periapsis > earthRadius + 5;

        if (hasLaunched && safeOrbit) {
            orbitTimer++;
        } else {
            orbitTimer = max(0, orbitTimer - 1);
        }
        if (orbitTimer >= ORBIT_STABLE_FRAMES) orbitAchieved = true;
    } 
    
    // Crash detection (Checks all bodies)
    if (hasLaunched) {
        for (var i = 0; i < body.length; i++) {
            var distToBody = sqrt(pow(rocketX - body[i].px, 2) + pow(rocketY - body[i].py, 2));
            if (distToBody < body[i].size / 2) {
                triggerExplosion(rocketX, rocketY, body[i]);
                return;
            }
        }
    }

    // --- RENDER WORLD SPACE ---
    push(); // Start camera view
    translate(width / 2, height / 2);
    scale(zoom);
    translate(-camX, -camY); // Dynamic camera translation applied here!

    drawStars();
    drawOrbitGuides();
    drawEarth();
    drawMoon();
    drawTrail();
    drawTrajectory();
    drawRocket();
    
    pop(); // End camera view

    // --- RENDER SCREEN SPACE (HUD) ---
    // Because this happens after pop(), the UI stays locked to the screen
    drawHUD(info);
}

// ---- Input ----
function keyPressed() {
    if (key === 'r' || key === 'R') resetRocket();
}

function windowResized() {
    resizeCanvas(windowWidth, windowHeight);
}
