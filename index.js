// ============================================================
// ORBITAL MECHANICS SIMULATOR: PLAYABLE SCALE EDITION
// An Astronaut's Guide to Life on Earth - Chris Hadfield
// Giant Earth Edition - Upcoming vs Future Apsides Update
// ============================================================

var G = 0.5; 
var dt = 1;
var body = [];
var stars = [];

// Moon orbital parameters 
var moonAngle = 0;
var MOON_ORBIT_R = 6000; 
var MOON_ANGULAR_VEL = 0.00007; 
var MOON_SOI = 2200; 

// Camera state
var zoom = 1.0;
var targetZoom = 1.0;
var camX = 0;
var camY = 0;
var targetCamX = 0;
var targetCamY = 0;
var autoCamera = true; 

// Rocket & Staging state
var rocketX, rocketY;
var rocketVX = 0;
var rocketVY = 0;
var rocketAngle = -Math.PI / 2;
var fuel = 4750; 
var THRUST_POWER = 0.02498;
var throttle = 1.0; 
var currentStage = 0; 
var debrisList = []; 

// Autopilot State
var sasMode = "FREE"; // "FREE", "PROGRADE", "RETROGRADE"

// Landing State
var parachuteDeployed = false;
var hasLanded = false;

// Civilian State
var boats = [];

// Trail
var trail = [];
var MAX_TRAIL = 1200;

// Game state
var orbitAchieved = false;
var orbitTimer = 0;
var postOrbitTimer = 0; 
var currentAtmoDrag = 0; 
var ORBIT_STABLE_FRAMES = 150;
var hasLaunched = false;

// Explosion state
var isExploding = false;
var explosionX = 0, explosionY = 0;
var explosionParticles = [];
var explosionFrame = 0;
var massiveExplosions = []; 

// Tutorial State
var showTutorial = true;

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
    
    for (var i = 0; i < 2000; i++) {
        stars.push({
            x: random(-width * 5, width * 6),
            y: random(-height * 5, height * 6),
            r: random(0.5, 2.5),
            b: random(150, 255)
        });
    }
    initBodies();
    setupDonationUI();
}

function setupDonationUI() {
    var style = document.createElement('style');
    style.innerHTML = `
        #donation-btn {
            position: fixed;
            bottom: 20px;
            right: 20px;
            background-color: #ffb833;
            color: #111;
            border: none;
            padding: 12px 18px;
            font-family: monospace;
            font-weight: bold;
            font-size: 15px;
            border-radius: 8px;
            cursor: pointer;
            z-index: 1000;
            box-shadow: 0 4px 15px rgba(0,0,0,0.5);
            transition: all 0.2s ease;
            border: 2px solid #e69900;
        }
        #donation-btn:hover {
            transform: translateY(-3px) scale(1.05);
            box-shadow: 0 6px 20px rgba(255, 184, 51, 0.4);
            background-color: #ffc759;
        }
        #donation-modal {
            display: none;
            position: fixed;
            top: 0; left: 0; width: 100%; height: 100%;
            background: rgba(0,0,0,0.85);
            z-index: 1001;
            justify-content: center;
            align-items: center;
            backdrop-filter: blur(4px);
        }
        #donation-content {
            background: #181822;
            padding: 35px;
            border-radius: 12px;
            border: 2px solid #50a0ff;
            text-align: center;
            color: white;
            font-family: monospace;
            max-width: 450px;
            box-shadow: 0 0 30px rgba(80,160,255,0.3);
            position: relative;
        }
        #donation-content h2 { margin-top: 0; color: #ffb833; font-size: 24px; text-transform: uppercase; }
        #donation-content p { line-height: 1.6; color: #d0d0d0; font-size: 14px; margin-bottom: 15px; }
        #donation-content .hype-text { color: #50a0ff; font-weight: bold; font-size: 15px; }
        #donation-content img { max-width: 200px; margin: 10px 0; border-radius: 8px; border: 4px solid white; }
        .donate-link {
            display: inline-block;
            background: #0070ba;
            color: white;
            text-decoration: none;
            padding: 12px 24px;
            border-radius: 6px;
            font-weight: bold;
            font-size: 15px;
            margin-top: 10px;
            transition: background 0.2s;
            border: 1px solid #005ea6;
        }
        .donate-link:hover { background: #005ea6; }
        #close-modal {
            margin-top: 25px;
            background: transparent;
            color: #888;
            border: 1px solid #555;
            padding: 8px 20px;
            font-family: monospace;
            cursor: pointer;
            border-radius: 4px;
            transition: all 0.2s;
        }
        #close-modal:hover { background: #333; color: white; border-color: #888; }
    `;
    document.head.appendChild(style);

    var btn = document.createElement('button');
    btn.id = 'donation-btn';
    btn.innerHTML = 'Buy me a beer';
    document.body.appendChild(btn);

    var modal = document.createElement('div');
    modal.id = 'donation-modal';
    modal.innerHTML = `
        <div id="donation-content">
            <h2>Buy Me a Beer!</h2>
            <p>Enjoying the Orbital Mechanics Simulator? I run on caffeine, code, and occasionally, beer.</p>
            <p class="hype-text">Keep your engines warm: This simulation will expand soon to new planets, star systems, and beyond!</p>
            <p>If you'd like to support my development and fund future planetary expansions, consider leaving a tip!</p>
            
            <img src="qr.png" alt="Donate QR Code" />
            <br />
            
            <a class="donate-link" href="https://www.paypal.com/donate/?hosted_button_id=DVMMJE7BPLZZW" target="_blank">Donate via PayPal</a>
            <br />
            <button id="close-modal">Close Jettison Panel</button>
        </div>
    `;
    document.body.appendChild(modal);

    btn.onclick = function() { modal.style.display = 'flex'; };
    document.getElementById('close-modal').onclick = function() { modal.style.display = 'none'; };
    modal.onclick = function(e) { if(e.target === modal) modal.style.display = 'none'; };
}

function initBodies() {
    body = [];
    body[0] = new Planet(width / 2, height / 2, 2000, 50000);
    body[0].col = color(50, 110, 200);
    body[0].name = "Earth";
    
    body[1] = new Planet(0, 0, 218, 1500); 
    body[1].col = color(180, 180, 180);
    body[1].name = "Moon";
    
    resetRocket();
}

function resetRocket() {
    var earthRadius = body[0].size / 2;
    rocketX = body[0].px;
    rocketY = body[0].py - earthRadius - 15; 
    rocketVX = 0;
    rocketVY = 0;
    rocketAngle = -Math.PI / 2;
    fuel = 4750;
    throttle = 1.0; 
    currentStage = 0;
    debrisList = [];
    orbitAchieved = false;
    orbitTimer = 0;
    postOrbitTimer = 0;
    hasLaunched = false;
    hasLanded = false;
    parachuteDeployed = false;
    isExploding = false;
    massiveExplosions = [];
    trail = [];
    moonAngle = -Math.PI / 4; 
    sasMode = "FREE";
    
    boats = [];
    var startAngles = [
        -Math.PI/2 - 0.26, -Math.PI/2 - 0.22, -Math.PI/2 - 0.18, -Math.PI/2 - 0.14,
        -Math.PI/2 + 0.14, -Math.PI/2 + 0.18, -Math.PI/2 + 0.22, -Math.PI/2 + 0.26, -Math.PI/2 + 0.30
    ];
    for(var i = 0; i < startAngles.length; i++) {
        boats.push({ angle: startAngles[i], alive: true });
    }

    autoCamera = true;
    camX = rocketX;
    camY = rocketY;
    targetCamX = rocketX;
    targetCamY = rocketY;
    zoom = 2.0;
    targetZoom = 2.0;
}

function updateBodies() {
    if (showTutorial) return; 

    moonAngle += MOON_ANGULAR_VEL * dt;
    if (body.length > 1) {
        var nx = body[0].px + cos(moonAngle) * MOON_ORBIT_R;
        var ny = body[0].py + sin(moonAngle) * MOON_ORBIT_R;
        body[1].vx = (nx - body[1].px) / dt;
        body[1].vy = (ny - body[1].py) / dt;
        body[1].px = nx;
        body[1].py = ny;
    }
}

function applyGravityToRocket() {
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
    var ATMO_HEIGHT = 550; 
    
    if (altitude > 0 && altitude < ATMO_HEIGHT) {
        var drag = map(altitude, 0, ATMO_HEIGHT, 0.97, 1.0);
        rocketVX *= drag;
        rocketVY *= drag;
        currentAtmoDrag = map(altitude, 0, ATMO_HEIGHT, 1.0, 0.0);
    } else {
        currentAtmoDrag = 0;
    }
}

function handleControls() {
    if (showTutorial || hasLanded) return; 
    if (document.activeElement && document.activeElement.tagName !== "BODY") return;

    var manualRotation = false;
    if (keyIsDown(LEFT_ARROW))  { rocketAngle -= 0.02; manualRotation = true; }
    if (keyIsDown(RIGHT_ARROW)) { rocketAngle += 0.02; manualRotation = true; }
    
    if (manualRotation) {
        sasMode = "FREE";
    } else if (sasMode !== "FREE" && hasLaunched) {
        var pIdx = getPrimaryBodyIdx();
        var pBody = body[pIdx];
        var relVX = rocketVX - pBody.vx;
        var relVY = rocketVY - pBody.vy;
        
        var velocityMag = sqrt(relVX * relVX + relVY * relVY);
        
        if (velocityMag > 0.05) { 
            var targetAngle = atan2(relVY, relVX);
            if (sasMode === "RETROGRADE") {
                targetAngle += Math.PI;
            }
            
            var diff = targetAngle - rocketAngle;
            while (diff < -Math.PI) diff += TWO_PI;
            while (diff > Math.PI) diff -= TWO_PI;
            
            var turnSpeed = 0.04;
            if (abs(diff) < turnSpeed) {
                rocketAngle = targetAngle;
            } else {
                rocketAngle += Math.sign(diff) * turnSpeed;
            }
        }
    }
    
    if (keyIsDown(16)) throttle += 0.015; 
    if (keyIsDown(17)) throttle -= 0.015; 
    if (keyIsDown(90)) throttle = 1.0;    
    if (keyIsDown(88)) throttle = 0.0;    
    
    throttle = constrain(throttle, 0, 1.0);
    
    if (fuel > 0) {
        if (keyIsDown(UP_ARROW) && throttle > 0) {
            hasLaunched = true;
            rocketVX += (THRUST_POWER * throttle) * cos(rocketAngle) * dt;
            rocketVY += (THRUST_POWER * throttle) * sin(rocketAngle) * dt;
            fuel -= 1.0 * throttle; 
        }
        
        if (keyIsDown(DOWN_ARROW)) {
            hasLaunched = true;
            rocketVX -= (THRUST_POWER * 0.4) * cos(rocketAngle) * dt;
            rocketVY -= (THRUST_POWER * 0.4) * sin(rocketAngle) * dt;
            fuel -= 0.4;
        }
    }
}

function triggerStaging() {
    if (hasLanded) return;
    if (currentStage === 0) {
        currentStage = 1;
        triggerSeparationParticles(rocketX, rocketY);
        
        debrisList.push({
            type: 'SRB_LEFT', x: rocketX, y: rocketY,
            vx: rocketVX + cos(rocketAngle - HALF_PI) * 1.5,
            vy: rocketVY + sin(rocketAngle - HALF_PI) * 1.5,
            angle: rocketAngle, rot: random(-0.02, 0.02)
        });
        
        debrisList.push({
            type: 'SRB_RIGHT', x: rocketX, y: rocketY,
            vx: rocketVX + cos(rocketAngle + HALF_PI) * 1.5,
            vy: rocketVY + sin(rocketAngle + HALF_PI) * 1.5,
            angle: rocketAngle, rot: random(-0.02, 0.02)
        });
        
    } else if (currentStage === 1) {
        currentStage = 2;
        triggerSeparationParticles(rocketX, rocketY);
        
        debrisList.push({
            type: 'CORE', x: rocketX, y: rocketY,
            vx: rocketVX + cos(rocketAngle + Math.PI) * 1.2,
            vy: rocketVY + sin(rocketAngle + Math.PI) * 1.2,
            angle: rocketAngle, rot: random(-0.01, 0.01)
        });
    }
}

function getPrimaryBodyIdx() {
    if (body.length < 2) return 0;
    var distToMoon = sqrt(pow(rocketX - body[1].px, 2) + pow(rocketY - body[1].py, 2));
    return distToMoon < MOON_SOI ? 1 : 0;
}

function getOrbitInfo() {
    var pIdx = getPrimaryBodyIdx();
    var pBody = body[pIdx];
    
    var dx = rocketX - pBody.px;
    var dy = rocketY - pBody.py;
    var r = max(sqrt(dx * dx + dy * dy), 1);
    var altitude = max((r - pBody.size / 2) - 7, 0); 
    
    var relVX = rocketVX - pBody.vx;
    var relVY = rocketVY - pBody.vy;
    var v = sqrt(relVX * relVX + relVY * relVY);
    
    var mu = G * pBody.mass; 
    var vCircular = sqrt(mu / r);
    var totalE = 0.5 * v * v - mu / r;
    var isBound = totalE < 0;
    var speedRatio = v / vCircular;
    
    var angMom = abs(dx * relVY - dy * relVX);
    var hasAngularMomentum = angMom > r * vCircular * 0.3;

    var periapsis = 0;
    if (isBound) {
        var a = -mu / (2 * totalE);
        var eSq = 1 + (2 * totalE * angMom * angMom) / (mu * mu);
        var e = sqrt(max(0, eSq)); 
        periapsis = a * (1 - e); 
    }

    return { primary: pIdx, pName: pBody.name, r, altitude, v, vCircular, speedRatio, isBound, hasAngularMomentum, periapsis };
}

// ---- Free Camera Mouse Events ----
function mouseWheel(e) {
    if (showTutorial) return;
    if (e.target && e.target.closest('#donation-modal')) return true;

    autoCamera = false; 
    var mx = mouseX - width / 2;
    var my = mouseY - height / 2;
    var worldX = mx / zoom + camX;
    var worldY = my / zoom + camY;
    
    if (e.delta > 0) zoom *= 0.9; 
    else zoom *= 1.1; 
    
    zoom = constrain(zoom, 0.015, 10.0);
    targetZoom = zoom; 
    
    camX = worldX - mx / zoom;
    camY = worldY - my / zoom;
    targetCamX = camX;
    targetCamY = camY;
    
    return false; 
}

function mouseDragged() {
    if (showTutorial) return;
    autoCamera = false; 
    camX -= movedX / zoom;
    camY -= movedY / zoom;
    targetCamX = camX;
    targetCamY = camY;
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
    strokeWeight(1 / zoom); 
    stroke(255, 255, 255, 12);
    
    var er = body[0].size / 2;
    circle(body[0].px, body[0].py, (er + 500) * 2); 
    circle(body[0].px, body[0].py, (er + 1000) * 2); 
    circle(body[0].px, body[0].py, (er + 2500) * 2); 
    
    stroke(200, 150, 255, 15);
    circle(body[1].px, body[1].py, MOON_SOI * 2);
    
    stroke(255, 255, 255, 6);
    circle(body[0].px, body[0].py, MOON_ORBIT_R * 2);
    pop();
}

function drawEarth() {
    var ex = body[0].px;
    var ey = body[0].py;
    var er = body[0].size / 2;

    for (var g = er + 550; g > er; g -= 15) {
        fill(60, 140, 255, map(g, er, er + 550, 40, 0));
        noStroke();
        circle(ex, ey, g * 2);
    }

    noStroke();
    fill(40, 100, 200);
    circle(ex, ey, body[0].size);

    fill(60, 140, 65);
    ellipse(ex - 250, ey - 75, 375, 550); 
    ellipse(ex + 225, ey - 175, 550, 300); 
    ellipse(ex + 100, ey + 185, 225, 475); 
    ellipse(ex + 375, ey + 50, 250, 175); 

    fill(255, 255, 255, 28);
    circle(ex, ey, body[0].size);

    noFill();
    stroke(160, 210, 255, 240);
    strokeWeight(2.5 / zoom);
    circle(ex, ey, body[0].size);

    fill(200, 220, 255, 170);
    noStroke();
    var tSize = constrain(12 / zoom, 12, 1000);
    textSize(tSize); 
    textAlign(CENTER, BASELINE);
    text("Earth", ex, ey + er + (tSize * 1.5));
    textAlign(LEFT, BASELINE);
    
    push();
    var padY = ey - er; 
    
    fill(70, 75, 80);
    rect(ex - 20, padY - 2, 40, 4, 2, 2, 0, 0); 
    
    fill(140, 145, 150);
    rect(ex - 16, padY - 25, 3, 25);
    
    if (!hasLaunched) {
        stroke(160, 165, 170);
        strokeWeight(1.0 / zoom);
        line(ex - 13, padY - 20, ex - 4, padY - 20); 
        line(ex - 13, padY - 10, ex - 8, padY - 10); 
    }
    noStroke();

    var skinTones = [[255,224,189], [224,172,105], [141,85,36], [198,134,66], [241,194,125]];
    var shirtColors = [[255,80,80], [80,255,80], [80,200,255], [255,255,80], [200,80,255], [255,150,50], [255,255,255]];
    var hullColors = [[220,220,220], [150,180,220], [220,180,150], [150,220,180], [250,220,150]];
    var cabinColors = [[180,60,50], [60,120,200], [200,150,50], [60,160,100], [120,60,160]];

    for (var i = 0; i < boats.length; i++) {
        var bObj = boats[i];
        
        if (isExploding && bObj.alive) {
            var dir = (bObj.angle < -HALF_PI) ? -1 : 1; 
            var escapeOffset = pow(explosionFrame, 2) * 0.000015; 
            bObj.angle += dir * escapeOffset;
        }

        var waveBob = sin(frameCount * 0.05 + i * 1.5) * 2.0; 
        var rockAngle = cos(frameCount * 0.04 + i) * 0.08;    

        if (!bObj.alive) waveBob = -2 + sin(frameCount * 0.03 + i) * 0.5;

        var currentRadius = er + waveBob;
        var bx = ex + cos(bObj.angle) * currentRadius;
        var by = ey + sin(bObj.angle) * currentRadius;
        
        push();
        translate(bx, by);
        rotate(bObj.angle + HALF_PI + rockAngle); 
        
        fill(80, 160, 255, 150 - waveBob * 15);
        ellipse(0, 1 + waveBob * 0.5, 24 + waveBob, 4);
        
        if (bObj.alive) {
            var hCol = hullColors[i % hullColors.length];
            fill(hCol[0], hCol[1], hCol[2]);
            arc(0, 0, 20, 10, 0, Math.PI); 
            
            var cCol = cabinColors[i % cabinColors.length];
            fill(cCol[0], cCol[1], cCol[2]);
            rect(-4, -5, 8, 5, 1); 
            
            var pX = [-7, -3, 3, 7]; 
            for (var p = 0; p < pX.length; p++) {
                var px = pX[p];
                var py = -3; 
                var globalIdx = i * 4 + p;
                var jump = 0;
                
                if (hasLaunched && !isExploding) {
                    jump = max(0, sin(frameCount * 0.45 + globalIdx * 2.3)) * 4.5;
                    py -= jump;

                    if (globalIdx % 4 === 0) {
                        var fwTimer = (frameCount * 1.5 + globalIdx * 30) % 150;
                        var fwY = py - 45; 
                        
                        if (fwTimer < 50) {
                            var currentY = map(fwTimer, 0, 50, py, fwY);
                            fill(255, 200, 100);
                            circle(px, currentY, 1.5 / zoom); 
                            
                            stroke(255, 150, 50, 150);
                            strokeWeight(1.0 / zoom);
                            line(px, currentY, px, currentY + 3);
                            noStroke();
                        } else if (fwTimer < 140) {
                            var popRadius = (fwTimer - 50) * 0.8;
                            var fwAlpha = map(fwTimer, 80, 140, 255, 0);
                            var fCol = shirtColors[(globalIdx + 2) % shirtColors.length]; 
                            
                            stroke(fCol[0], fCol[1], fCol[2], fwAlpha);
                            strokeWeight(1.5 / zoom); 
                            for (var f = 0; f < 8; f++) {
                                var a = (f / 8) * TWO_PI + (frameCount * 0.02); 
                                var r1 = popRadius * 0.3;
                                var r2 = popRadius;
                                line(px + cos(a)*r1, fwY + sin(a)*r1, px + cos(a)*r2, fwY + sin(a)*r2);
                            }
                            noStroke();
                        }
                    }

                    if (jump > 2.0 && random() > 0.3) {
                        for(var c=0; c<3; c++) { 
                            var cx = px + random(-10, 10);
                            var cy = py - random(4, 25);
                            var confCol = shirtColors[floor(random(shirtColors.length))];
                            if (random() > 0.5) fill(255, 240, 180); 
                            else fill(confCol[0], confCol[1], confCol[2]);
                            noStroke();
                            circle(cx, cy, 1.5 / zoom);
                        }
                    }
                } 
                else if (isExploding) {
                    py += 1.5; 
                }
                
                var sTone = skinTones[globalIdx % skinTones.length];
                fill(sTone[0], sTone[1], sTone[2]);
                noStroke();
                circle(px, py - 3, 2.5); 
                
                var shCol = shirtColors[globalIdx % shirtColors.length];
                stroke(shCol[0], shCol[1], shCol[2]);
                strokeWeight(1.8 / zoom); 
                line(px, py - 2, px, py + 1.5); 
                
                strokeWeight(1.0 / zoom);
                if (hasLaunched && !isExploding) {
                    var wave = sin(frameCount * 0.7 + globalIdx) * 2;
                    line(px, py - 1, px - 2.5, py - 4 + wave); 
                    line(px, py - 1, px + 2.5, py - 4 - wave); 
                } else if (isExploding) {
                    line(px, py - 1, px - 1.5, py + 2.5); 
                    line(px, py - 1, px + 1.5, py + 2.5); 
                } else {
                    line(px, py - 1, px - 1.5, py + 1); 
                    line(px, py - 1, px + 1.5, py + 1); 
                }
                noStroke();
            }
        } else {
            fill(40, 40, 40); 
            arc(-3, 1, 12, 10, 0.1, Math.PI - 0.2); 
            arc(4, 3, 12, 8, 0.4, Math.PI);         
            
            fill(30, 30, 30);
            rect(-5, 0, 8, 3, 1); 
            
            var pX = [-8, -2, 4, 9]; 
            for (var p = 0; p < pX.length; p++) {
                var px = pX[p];
                var globalIdx = i * 4 + p;
                
                var deadBob = sin(frameCount * 0.03 + globalIdx * 3) * 1.5;
                var py = 1 + deadBob;
                
                var sTone = skinTones[globalIdx % skinTones.length];
                fill(sTone[0], sTone[1], sTone[2]);
                noStroke();
                circle(px, py, 2.5); 
                
                var shCol = shirtColors[globalIdx % shirtColors.length];
                stroke(shCol[0], shCol[1], shCol[2]);
                strokeWeight(1.8 / zoom); 
                line(px - 1.5, py - 0.5, px + 1.5, py - 0.5); 
                noStroke();
            }
        }
        pop();
    }
    pop();
}

function drawMoon() {
    if (body.length < 2) return;
    var mx = body[1].px;
    var my = body[1].py;
    var mr = body[1].size / 2;

    noStroke();
    fill(200, 200, 200);
    circle(mx, my, body[1].size);

    fill(160, 160, 160);
    circle(mx - mr*0.3, my - mr*0.3, mr*0.4);
    circle(mx + mr*0.4, my - mr*0.1, mr*0.3);
    circle(mx + mr*0.1, my + mr*0.4, mr*0.5);

    fill(0, 0, 0, 50);
    arc(mx, my, body[1].size, body[1].size, -HALF_PI, HALF_PI);

    fill(200, 220, 255, 170);
    var tSize = constrain(12 / zoom, 12, 1000);
    textSize(tSize);
    textAlign(CENTER, BASELINE);
    text("Moon", mx, my + mr + (tSize * 1.5));
    textAlign(LEFT, BASELINE);
}

function drawOrbitMarker(x, y, label, altKm, col) {
    push();
    translate(x, y);
    var s = 6 / zoom; 
    
    noFill();
    // Use the dynamic alpha from the passed color object
    stroke(red(col), green(col), blue(col), alpha(col));
    strokeWeight(1.5 / zoom);
    quad(0, -s, s, 0, 0, s, -s, 0);
    
    noStroke();
    // Use the dynamic alpha from the passed color object
    fill(red(col), green(col), blue(col), alpha(col));
    textFont('monospace');
    var tSize = constrain(11 / zoom, 11, 800);
    textSize(tSize); 
    textAlign(LEFT, BASELINE);
    text(label + " " + nf(max(altKm, 0), 1, 0) + " km", s + (5 / zoom), (4 / zoom));
    pop();
}

function drawTrajectory() {
    if (!hasLaunched || hasLanded) return;

    var px = rocketX, py = rocketY;
    var pvx = rocketVX, pvy = rocketVY;
    var STEPS = 900;
    var SIM_DT = 12; 
    var earthR = body[0].size / 2;
    var moonR = body[1].size / 2;

    var simMoonAngle = moonAngle;
    
    var r0 = sqrt((px - body[0].px) * (px - body[0].px) + (py - body[0].py) * (py - body[0].py));
    var isBoundEarth = (0.5 * (pvx * pvx + pvy * pvy) - G * body[0].mass / max(r0, 1)) < 0;

    var minEarthDist = Infinity, maxEarthDist = 0;
    var earthPeriX = px, earthPeriY = py;
    var earthApoX  = px, earthApoY  = py;

    var minMoonDist = Infinity;
    var moonPeriX = px, moonPeriY = py;

    // Tracker for the IMMEDIATE / UPCOMING turning points on the trajectory
    var firstEarthPeriX = null, firstEarthPeriY = null, firstEarthPeriDist = null;
    var firstEarthApoX = null, firstEarthApoY = null, firstEarthApoDist = null;
    
    var prevEarthDist = r0;
    var prevPx = px, prevPy = py;
    var trend = 0; // 1: increasing dist (moving away), -1: decreasing dist (falling back)

    push();
    noStroke(); 

    for (var i = 0; i < STEPS; i++) {
        simMoonAngle += MOON_ANGULAR_VEL * SIM_DT;
        var simMoonX = body[0].px + cos(simMoonAngle) * MOON_ORBIT_R;
        var simMoonY = body[0].py + sin(simMoonAngle) * MOON_ORBIT_R;

        var fvx = 0, fvy = 0;
        var hitPlanet = false;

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

        var earthDist = sqrt(pow(body[0].px - px, 2) + pow(body[0].py - py, 2));
        
        // Track the GLOBAL min/max over the full simulation line
        if (earthDist < minEarthDist) { minEarthDist = earthDist; earthPeriX = px; earthPeriY = py; }
        if (earthDist > maxEarthDist) { maxEarthDist = earthDist; earthApoX = px; earthApoY = py; }

        var moonDist = sqrt(pow(simMoonX - px, 2) + pow(simMoonY - py, 2));
        if (moonDist < minMoonDist) { minMoonDist = moonDist; moonPeriX = px; moonPeriY = py; }

        // --- NEW LOGIC: FIND THE UPCOMING TURNING POINTS ---
        if (i > 0) {
            if (earthDist > prevEarthDist) {
                // If we were getting closer, and are now moving away, we hit Periapsis
                if (trend === -1 && firstEarthPeriX === null) {
                    firstEarthPeriX = prevPx;
                    firstEarthPeriY = prevPy;
                    firstEarthPeriDist = prevEarthDist;
                }
                trend = 1;
            } else if (earthDist < prevEarthDist) {
                // If we were moving away, and are now getting closer, we hit Apoapsis
                if (trend === 1 && firstEarthApoX === null) {
                    firstEarthApoX = prevPx;
                    firstEarthApoY = prevPy;
                    firstEarthApoDist = prevEarthDist;
                }
                trend = -1;
            }
        }
        
        prevEarthDist = earthDist;
        prevPx = px;
        prevPy = py;
        // --------------------------------------------------

        if (i % 4 === 0) {
            var t = i / STEPS;
            var mFactor = constrain(map(moonDist, MOON_SOI, body[1].size, 0, 1), 0, 1);
            var baseCol = lerpColor(color(200, 240, 255), color(60, 120, 255), t * 0.7);
            var finalCol = lerpColor(baseCol, color(200, 100, 255), mFactor);
            
            fill(red(finalCol), green(finalCol), blue(finalCol), map(t, 0, 1, 200, 0));
            circle(px, py, map(t, 0, 1, 3.0 / zoom, 1.0 / zoom)); 
        }
    }
    
    pop();

    // Failsafe: if we crash or escape before a turning point happens, default to the global min/max
    if (firstEarthPeriX === null) {
        firstEarthPeriX = earthPeriX;
        firstEarthPeriY = earthPeriY;
        firstEarthPeriDist = minEarthDist;
    }
    if (firstEarthApoX === null) {
        firstEarthApoX = earthApoX;
        firstEarthApoY = earthApoY;
        firstEarthApoDist = maxEarthDist;
    }

    var firstPeFromRocket = sqrt(pow(firstEarthPeriX - rocketX, 2) + pow(firstEarthPeriY - rocketY, 2));

    // Calculate how far the Global Apsides are from the Upcoming Apsides
    var distPeDiff = sqrt(pow(firstEarthPeriX - earthPeriX, 2) + pow(firstEarthPeriY - earthPeriY, 2));
    var distApDiff = sqrt(pow(firstEarthApoX - earthApoX, 2) + pow(firstEarthApoY - earthApoY, 2));

    // DISTANT/FUTURE PERIAPSIS (Faded Out) - Only draws if it's different from the upcoming one
    if (minEarthDist > earthR && distPeDiff > 100) {
        drawOrbitMarker(earthPeriX, earthPeriY, "Future Pe", minEarthDist - earthR, color(255, 185, 50, 60));
    }
    // UPCOMING PERIAPSIS (Bright)
    if (firstEarthPeriDist > earthR && firstPeFromRocket > 40) {
        drawOrbitMarker(firstEarthPeriX, firstEarthPeriY, "Upcoming Pe", firstEarthPeriDist - earthR, color(255, 185, 50, 240));
    }

    if (isBoundEarth) {
        // DISTANT/FUTURE APOAPSIS (Faded Out) - Only draws if it's different from the upcoming one
        if (distApDiff > 100) {
            drawOrbitMarker(earthApoX, earthApoY, "Future Ap", maxEarthDist - earthR, color(80, 210, 255, 60));
        }
        // UPCOMING APOAPSIS (Bright)
        drawOrbitMarker(firstEarthApoX, firstEarthApoY, "Upcoming Ap", firstEarthApoDist - earthR, color(80, 210, 255, 240));
    }

    if (minMoonDist < MOON_SOI && minMoonDist > moonR) {
        drawOrbitMarker(moonPeriX, moonPeriY, "Lunar Pe", minMoonDist - moonR, color(200, 150, 255, 220));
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

function triggerSeparationParticles(x, y) {
    for (var i = 0; i < 25; i++) {
        var speed = random(0.5, 2.5);
        var angle = random(TWO_PI);
        var vx = cos(angle) * speed + rocketVX;
        var vy = sin(angle) * speed + rocketVY;
        explosionParticles.push({ 
            x: x, y: y, vx: vx, vy: vy, 
            life: random(15, 30), maxLife: 30, 
            col: color(255, 220, 100, 200), 
            size: random(1, 3.5), type: 'spark' 
        });
    }
}

function triggerDebrisImpact(x, y, hitBody) {
    var dx = x - hitBody.px;
    var dy = y - hitBody.py;
    var dist = sqrt(dx * dx + dy * dy);
    var nx = dx / dist;
    var ny = dy / dist;

    massiveExplosions.push({ x: x, y: y, frame: 0 });

    for (var i = 0; i < 300; i++) { 
        var type = random() < 0.5 ? 'fire' : (random() < 0.6 ? 'spark' : 'debris');
        var speed = random(2.0, 15.0);
        var spread = random(-3.0, 3.0);
        var vx = nx * speed + spread;
        var vy = ny * speed + spread;
        
        var life, col, size;
        if (type === 'fire') {
            life = random(30, 80);
            col = color(random(200, 255), random(50, 150), 0, 240);
            size = random(10, 35); 
        } else if (type === 'spark') {
            life = random(50, 120);
            col = color(255, random(200, 255), random(100, 200), 255);
            size = random(3, 8); 
        } else {
            life = random(60, 150);
            col = color(random(140, 200), random(130, 180), random(120, 160), 220);
            size = random(4, 12); 
        }
        explosionParticles.push({ 
            x: x, y: y, vx: vx, vy: vy, 
            life: life, maxLife: life, col: col, size: size, type: type 
        });
    }
}

function drawRocket(currentSysZoom) {
    var thrustFwd  = keyIsDown(UP_ARROW) && throttle > 0 && fuel > 0 && !showTutorial && !hasLanded;
    var thrustBack = keyIsDown(DOWN_ARROW) && fuel > 0 && !showTutorial && !hasLanded;

    if (document.activeElement && document.activeElement.tagName !== "BODY") {
        thrustFwd = false;
        thrustBack = false;
    }

    push();
    translate(rocketX, rocketY);
    rotate(rocketAngle + HALF_PI);
    
    var rScale = map(zoom, 2.0, currentSysZoom, 1.0, 2.5, true); 
    scale(rScale);

    if (orbitAchieved && getPrimaryBodyIdx() === 0 && postOrbitTimer < 1300 && !hasLanded) {
        var indicatorFade = map(zoom, currentSysZoom * 2.5, currentSysZoom, 0, 1, true);
        var timeFade = map(postOrbitTimer, 650, 800, 1, 0, true);
        var finalAlphaMult = indicatorFade * timeFade;
        
        if (finalAlphaMult > 0.01) {
            var maxScreenRadius = 35 / (zoom * rScale); 
            var pulse1 = (frameCount * 1.0) % maxScreenRadius;
            var pulse2 = (frameCount * 1.0 + maxScreenRadius / 2) % maxScreenRadius;
            
            noFill();
            strokeWeight(1.2 / (zoom * rScale)); 
            
            stroke(70, 255, 120, map(pulse1, 0, maxScreenRadius, 110 * finalAlphaMult, 0));
            circle(0, -10, pulse1 * 2);
            
            stroke(70, 255, 120, map(pulse2, 0, maxScreenRadius, 110 * finalAlphaMult, 0));
            circle(0, -10, pulse2 * 2);
            
            noStroke();
        }
    }

    if (thrustFwd) {
        var len = random(18, 35) * (0.2 + 0.8 * throttle);
        noStroke();
        
        if (currentStage === 0) {
            fill(lerpColor(color(255, 255, 200), color(255, 180, 0), random()));
            triangle(-9, 15, -4, 15, -6.5, 15 + len * 1.3); 
            triangle(4, 15, 9, 15, 6.5, 15 + len * 1.3);    
        }
        
        if (currentStage <= 1) {
            fill(lerpColor(color(150, 200, 255), color(255, 100, 0), random()));
            triangle(-3, 16, 3, 16, 0, 16 + len); 
        } else if (currentStage === 2) {
            fill(lerpColor(color(100, 150, 255), color(200, 230, 255), random()));
            triangle(-2, -10, 2, -10, 0, -10 + len * 0.6); 
        }
    }

    if (thrustBack) {
        noStroke();
        fill(100, 200, 255, 200);
        triangle(-3, -12, 0, -12 - random(4, 10), 3, -12);
    }

    if (currentAtmoDrag > 0 && !hasLanded) {
        var spd = sqrt(rocketVX * rocketVX + rocketVY * rocketVY);
        var heat = currentAtmoDrag * min(spd, 4.0);
        if (heat > 0.05) {
            noStroke();
            for (var hg = 30; hg > 0; hg -= 4) {
                fill(255, map(hg, 0, 30, 30, 170), 0, map(hg, 0, 30, heat * 100, 0));
                circle(0, -10, hg * 2);
            }
        }
    }

    if (parachuteDeployed) {
        push();
        stroke(200, 200, 200, 200);
        strokeWeight(1.0);
        line(0, -15, -20, -50); 
        line(0, -15, 0, -60);   
        line(0, -15, 20, -50);  
        
        noStroke();
        fill(255, 120, 50); 
        arc(-20, -50, 25, 25, PI, TWO_PI); 
        arc(20, -50, 25, 25, PI, TWO_PI);  
        
        fill(255, 160, 80); 
        arc(0, -60, 30, 30, PI, TWO_PI);   
        pop();
    }

    noStroke();
    
    fill(240, 240, 245);
    rect(-4, -16, 8, 6);
    
    triangle(-4, -16, 4, -16, 0, -26);
    stroke(240, 240, 245);
    strokeWeight(1.5);
    line(0, -26, 0, -32);
    noStroke();

    if (currentStage <= 1) {
        fill(210, 110, 40); 
        rect(-4, -10, 8, 24); 
        fill(120, 120, 130);
        rect(-4, 14, 8, 2);
    }

    if (currentStage === 0) {
        fill(235, 235, 240);
        rect(-9, -5, 5, 20); 
        rect(4, -5, 5, 20);  
        fill(220, 220, 225);
        triangle(-9, -5, -4, -5, -6.5, -12); 
        triangle(4, -5, 9, -5, 6.5, -12);    
        fill(40);
        rect(-9, -3, 5, 1);
        rect(-9, 12, 5, 1.5);
        rect(4, -3, 5, 1);
        rect(4, 12, 5, 1.5);
    }

    pop();
}

function drawHUD(info) {
    push();
    textFont('monospace');
    textAlign(LEFT, BASELINE);

    var px = 15, py = 15, pw = 275, ph = 230; 
    fill(0, 0, 0, 170);
    noStroke();
    rect(px, py, pw, ph, 8);

    textSize(11);
    fill(70, 240, 110);
    text("ORBITAL MECHANICS: MISSION CONTROL", px + 12, py + 22);
    fill(120, 120, 130);
    textSize(10);
    text("Artemis Lunar Transfer Protocol", px + 12, py + 37);

    stroke(50, 50, 60);
    strokeWeight(1);
    line(px + 10, py + 43, px + pw - 10, py + 43);
    noStroke();

    fill(210, 210, 210);
    textSize(12);
    text("Altitude:    " + nf(max(info.altitude, 0), 1, 0) + " km", px + 12, py + 60);
    text("Speed:       " + nf(info.v, 1, 2) + " km/s",         px + 12, py + 76);
    text("Orbital vel: " + nf(info.vCircular, 1, 2) + " km/s", px + 12, py + 92);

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

    fill(155, 155, 155);
    textSize(11);
    text("Power:", px + 12, py + 140);
    fill(25, 25, 30);
    rect(bx + 44, py + 129, bw - 44, 10, 3);
    var tColor = lerpColor(color(0, 200, 255), color(255, 80, 0), throttle);
    fill(tColor);
    rect(bx + 44, py + 129, (bw - 44) * throttle, 10, 3);
    fill(200, 200, 200);
    textSize(9);
    text(nf(throttle * 100, 1, 0) + "%", bx + 44 + (bw - 44) * throttle + 4, py + 138);

    textSize(11);
    var statusLabel, statusColor;
    
    if (hasLanded) {
        statusLabel = "SPLASHDOWN ACHIEVED";
        statusColor = color(0, 210, 255);
    } else if (info.primary === 1) { 
        if (!info.isBound) {
            statusLabel = "LUNAR FLYBY / ESCAPING";
            statusColor = color(255, 150, 50);
        } else if (info.periapsis > body[1].size / 2) {
            statusLabel = "ORBITING THE MOON";
            statusColor = color(200, 100, 255);
        } else {
            statusLabel = "LUNAR COLLISION COURSE";
            statusColor = color(255, 55, 55);
        }
    } else { 
        if (!info.isBound) {
            statusLabel = "ESCAPING EARTH";
            statusColor = color(255, 55, 55);
        } else if (info.periapsis > body[0].size / 2 + 560) { 
            statusLabel = "STABLE ORBIT";
            statusColor = color(0, 210, 90);
        } else {
            statusLabel = "SUBORBITAL / ATMOSPHERE";
            statusColor = color(255, 195, 0);
        }
    }
    
    fill(statusColor);
    text("Status: " + statusLabel, px + 12, py + 160);

    var fuelFrac = fuel / 4750; 
    fill(155, 155, 155);
    text("Fuel:", px + 12, py + 179);
    fill(25, 25, 30);
    rect(bx + 38, py + 168, bw - 38, 10, 3);
    fill(fuelFrac > 0.4 ? color(0, 180, 255) : fuelFrac > 0.15 ? color(255, 200, 0) : color(255, 55, 55));
    rect(bx + 38, py + 168, (bw - 38) * fuelFrac, 10, 3);

    var dragColor = lerpColor(color(0, 200, 120), color(255, 80, 0), currentAtmoDrag);
    fill(155, 155, 155);
    textSize(11);
    text("Atmo:", px + 12, py + 200);
    fill(25, 25, 30);
    rect(bx + 38, py + 189, bw - 38, 10, 3);
    fill(dragColor);
    rect(bx + 38, py + 189, (bw - 38) * currentAtmoDrag, 10, 3);

    var sasCol = sasMode === "FREE" ? color(120, 120, 130) : (sasMode === "PROGRADE" ? color(0, 210, 90) : color(255, 150, 50));
    fill(155, 155, 155);
    text("Autopilot:", px + 12, py + 220);
    fill(sasCol);
    text(sasMode, px + 85, py + 220);

    var quote = "";
    if (hasLanded) {
        quote = "\"A successful mission is a safe return.\"\n— Chris Hadfield";
    } else if (!hasLaunched) {
        quote = "\"To get to space, you have to be willing to\nride a controlled explosion.\"";
    } else if (currentAtmoDrag > 0) {
        quote = "\"There is no problem so bad that you can't\nmake it worse.\"";
    } else if (info.primary === 1) {
        quote = "\"A successful mission is a series of\nsuccessful small decisions.\"";
    } else if (orbitAchieved) {
        quote = "\"Orbit isn't flying; it's falling fast\nenough to miss the ground.\"";
    } else {
        quote = "\"Sweat the small stuff.\"\n— Chris Hadfield";
    }

    var cx = 15, cy = height - 165; 
    fill(0, 0, 0, 150);
    noStroke();
    rect(cx, cy, 415, 150, 8); 
    fill(140, 140, 140);
    textSize(11);
    
    text("\u2190 \u2192 Rotate        \u2191 HOLD TO BURN MAIN", cx + 12, cy + 20);
    text("SHIFT/CTRL Set Power   \u2193 Retrograde RCS", cx + 12, cy + 36);
    text("SPACEBAR Detach Stage  [P] Auto-Jettison & Chutes", cx + 12, cy + 52);
    
    fill(0, 210, 90);
    text("[A] Prograde Auto-Align", cx + 12, cy + 68);
    fill(255, 150, 50);
    text("[D] Retrograde Auto-Align", cx + 195, cy + 68);
    
    fill(255, 200, 50);
    text("SCROLL to Zoom  |  DRAG to Pan  |  [C] Auto-Camera", cx + 12, cy + 88);
    
    fill(200, 200, 220, 200);
    textStyle(ITALIC);
    text(quote, cx + 12, cy + 116);
    textStyle(NORMAL);

    if (hasLanded) {
        fill(0, 0, 0, 160);
        noStroke();
        rect(width / 2 - 280, 12, 560, 50, 8);
        textAlign(CENTER, BASELINE);
        fill(50, 200, 255, 220);
        textSize(16);
        text("\u2713 MISSION COMPLETE  \u2014  Safe Splashdown!", width / 2, 45);
        textAlign(LEFT, BASELINE);
    } else if (orbitAchieved && info.primary === 0) {
        fill(0, 0, 0, 160);
        noStroke();
        rect(width / 2 - 280, 12, 560, 50, 8);
        textAlign(CENTER, BASELINE);
        fill(0, 245, 140, 220);
        textSize(16);
        text("\u2713 ORBIT ACHIEVED  \u2014  Awaiting Lunar Transfer Burn.", width / 2, 45);
        textAlign(LEFT, BASELINE);
    }
    
    if (!autoCamera) {
        fill(0, 0, 0, 160);
        noStroke();
        rect(width / 2 - 150, height - 60, 300, 40, 8);
        textAlign(CENTER, BASELINE);
        fill(255, 150, 50, 220);
        textSize(14);
        text("FREE CAM  \u2014  Press [C] to Reset", width / 2, height - 35);
        textAlign(LEFT, BASELINE);
    }
    
    pop();
}

function drawTutorial() {
    push();
    fill(0, 0, 0, 220);
    rect(0, 0, width, height);

    var w = min(720, width - 40); 
    var h = 630; 
    var x = width / 2 - w / 2;
    var y = height / 2 - h / 2;

    fill(15, 15, 20, 240);
    stroke(80, 160, 255, 100);
    strokeWeight(2);
    rect(x, y, w, h, 12);

    noStroke();
    textAlign(CENTER, BASELINE);
    
    fill(255);
    textFont('monospace');
    textSize(24);
    text("MISSION BRIEFING", width / 2, y + 50);
    
    fill(100, 200, 255);
    textSize(14);
    text("Inspired by 'An Astronaut's Guide to Life on Earth'", width / 2, y + 75);

    textAlign(LEFT, BASELINE);
    fill(200);
    textSize(14);
    var padding = 50;
    var textY = y + 120; 
    var lineHeight = 24; 

    text("Welcome, Commander. Your objective is to achieve a stable orbit", x + padding, textY); textY += lineHeight;
    text("around Earth and successfully transfer to a Lunar Orbit.", x + padding, textY); textY += lineHeight * 1.5;

    fill(255, 200, 50);
    text("THE 'SOUP-O-SPHERE':", x + padding, textY); textY += lineHeight;
    fill(180);
    text("Earth's lower atmosphere is incredibly thick. If you pitch right", x + padding, textY); textY += lineHeight;
    text("too early, aerodynamic drag will destroy your velocity. Launch", x + padding, textY); textY += lineHeight;
    text("straight up to clear the thick air, then begin your 'Gravity Turn'.", x + padding, textY); textY += lineHeight * 1.5;

    fill(100, 200, 255);
    text("FLIGHT CONTROLS:", x + padding, textY); textY += lineHeight;
    fill(180);
    text("[UP ARROW]   Hold to fire Main Engines", x + padding, textY); textY += lineHeight;
    text("[LEFT/RIGHT] Rotate Spacecraft (Cancels Auto-Align)", x + padding, textY); textY += lineHeight;
    text("[A] / [D]    Auto-Align Prograde / Retrograde", x + padding, textY); textY += lineHeight;
    text("[SPACEBAR]   Manually detach exhausted rocket stages", x + padding, textY); textY += lineHeight;
    text("[P]          Auto-Jettison Stages & Deploy Parachutes", x + padding, textY); textY += lineHeight * 1.5;

    textAlign(CENTER, BASELINE);
    fill(200, 200, 220);
    textStyle(ITALIC);
    text('This is a project I coded after getting inspired', width / 2, textY); textY += lineHeight;
    text("by the book 'An Astronaut's Guide to Life on Earth' by Chris Hadfield.", width / 2, textY); textY += lineHeight;
    text("As he uses the 'just in case' phrase a lot, I thought it would", width / 2, textY); textY += lineHeight;
    text("be nice to build a project which simulates the flight of a spacecraft", width / 2, textY); textY += lineHeight;
    text("if anyone needs it 'just in case'.", width / 2, textY); textY += lineHeight;
    textStyle(NORMAL);

    var blink = map(sin(frameCount * 0.1), -1, 1, 100, 255);
    fill(80, 255, 120, blink);
    textSize(18);
    text("PRESS [ENTER] TO BEGIN MISSION", width / 2, y + h - 35);
    pop();
}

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

    for (var i = 0; i < 500; i++) {
        var type = random() < 0.5 ? 'fire' : (random() < 0.6 ? 'spark' : 'debris');
        var speed = random(2.0, 18.0);
        var spread = random(-3.0, 3.0);
        var vx = nx * speed + spread;
        var vy = ny * speed + spread;
        vx += rocketVX * 0.6;
        vy += rocketVY * 0.6;

        var life, col, size;
        if (type === 'fire') {
            life = random(30, 80);
            col = color(random(200, 255), random(50, 150), 0, 240);
            size = random(10, 40); 
        } else if (type === 'spark') {
            life = random(50, 120);
            col = color(255, random(200, 255), random(100, 200), 255);
            size = random(3, 8); 
        } else {
            life = random(60, 150);
            col = color(random(140, 200), random(130, 180), random(120, 160), 220);
            size = random(4, 15); 
        }
        explosionParticles.push({ x: x, y: y, vx: vx, vy: vy, life: life, maxLife: life, col: col, size: size, type: type });
    }
}

function updateAndDrawExplosion() {
    if (isExploding) explosionFrame++;

    if (isExploding && explosionFrame < 60) {
        var ringR = explosionFrame * 25; 
        var ringAlpha = map(explosionFrame, 0, 60, 255, 0);
        noFill();
        stroke(255, 200, 80, ringAlpha);
        strokeWeight(map(explosionFrame, 0, 60, 25 / zoom, 2 / zoom));
        circle(explosionX, explosionY, ringR * 2);
        noStroke();
    }

    if (isExploding && explosionFrame < 15) {
        var flashA = map(explosionFrame, 0, 15, 255, 0);
        noStroke();
        fill(255, 240, 180, flashA);
        circle(explosionX, explosionY, 800 / zoom); 
    }

    for (var e = massiveExplosions.length - 1; e >= 0; e--) {
        var exp = massiveExplosions[e];
        exp.frame++;
        
        if (exp.frame < 60) {
            var ringR = exp.frame * 20; 
            var ringAlpha = map(exp.frame, 0, 60, 255, 0);
            noFill();
            stroke(255, 200, 80, ringAlpha);
            strokeWeight(map(exp.frame, 0, 60, 20 / zoom, 2 / zoom));
            circle(exp.x, exp.y, ringR * 2);
            noStroke();
        }

        if (exp.frame < 12) {
            var flashA = map(exp.frame, 0, 12, 255, 0);
            noStroke();
            fill(255, 240, 180, flashA);
            circle(exp.x, exp.y, 600 / zoom); 
        }

        if (exp.frame > 60) {
            massiveExplosions.splice(e, 1);
        }
    }

    noStroke();
    var alive = 0;
    for (var i = 0; i < explosionParticles.length; i++) {
        var p = explosionParticles[i];
        if (p.life <= 0) continue;
        alive++;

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

    if (isExploding && alive === 0 && explosionFrame > 300) {
        isExploding = false;
        resetRocket();
    }
}

// ---- Main Loop ----
function draw() {
    background(8, 8, 22, 160); 
    
    if (showTutorial) {
        push();
        translate(width / 2, height / 2);
        scale(zoom);
        translate(-camX, -camY); 
        drawStars();
        drawOrbitGuides();
        drawEarth();
        drawMoon();
        drawRocket(1.0);
        pop();
        drawTutorial();
        return; 
    }

    updateBodies();

    var earthRadius = body[0].size / 2;
    var distToEarth = sqrt(pow(rocketX - body[0].px, 2) + pow(rocketY - body[0].py, 2));
    var altitude = distToEarth - earthRadius;
    var primaryIdx = getPrimaryBodyIdx();
    
    var currentSysZoom = min(width, height) / (MOON_ORBIT_R * 2 + 1000);
    
    if (autoCamera) {
        if (primaryIdx === 1) {
            targetCamX = body[1].px;
            targetCamY = body[1].py;
            
            var distToMoon = sqrt(pow(rocketX - body[1].px, 2) + pow(rocketY - body[1].py, 2));
            var idealMoonZoom = min(width, height) / ((distToMoon + 250) * 2);
            targetZoom = constrain(idealMoonZoom, currentSysZoom, 0.8);
        } else {
            if (orbitAchieved) {
                if (altitude < 575 && postOrbitTimer > 250) { 
                    var reEntryBlend = map(altitude, 100, 650, 0, 0.4, true);
                    targetCamX = lerp(rocketX, body[0].px, reEntryBlend);
                    targetCamY = lerp(rocketY, body[0].py, reEntryBlend);
                    targetZoom = map(altitude, 100, 650, 2.2, currentSysZoom * 1.05, true);
                } 
                else if (postOrbitTimer < 250) {
                    var swoop = map(postOrbitTimer, 0, 45, 0, 1, true);
                    
                    var baseCamBlend = map(altitude, 300, 700, 0, 1.6, true);
                    var baseCamX = lerp(rocketX, body[0].px, baseCamBlend);
                    var baseCamY = lerp(rocketY, body[0].py, baseCamBlend);
                    var baseZoom = map(altitude, 0, 700, 2, currentSysZoom, true);
                    
                    targetCamX = lerp(baseCamX, rocketX, swoop);
                    targetCamY = lerp(baseCamY, rocketY, swoop);
                    targetZoom = lerp(baseZoom, 1.2, swoop); 
                } else {
                    var zoomOut = map(postOrbitTimer, 140, 300, 0, 1, true);
                    targetCamX = lerp(rocketX, body[0].px, zoomOut);
                    targetCamY = lerp(rocketY, body[0].py, zoomOut);
                    targetZoom = lerp(1.2, currentSysZoom * 1.05, zoomOut);
                }
            } else {
                var earthFitZoom = min(width, height) / 4700; 
                var camBlend = map(altitude, 50, 175, 0, 0.5, true); 
                
                targetCamX = lerp(rocketX, body[0].px, camBlend);
                targetCamY = lerp(rocketY, body[0].py, camBlend);
                
                targetZoom = map(altitude, 50, 175, 2.0, earthFitZoom, true);
            }
        }
        zoom = lerp(zoom, targetZoom, 0.05);
        camX = lerp(camX, targetCamX, 0.08); 
        camY = lerp(camY, targetCamY, 0.08);
    } 

    if (isExploding) {
        push(); 
        translate(width / 2, height / 2);
        scale(zoom);
        translate(-camX, -camY); 

        drawStars();
        drawOrbitGuides();
        drawEarth();
        drawMoon();
        drawTrail();
        updateAndDrawExplosion();
        
        pop(); 
        return;
    }

    if (!hasLaunched) {
        rocketX = body[0].px;
        rocketY = body[0].py - earthRadius - 15;
        rocketVX = 0;
        rocketVY = 0;
    } else if (hasLanded) {
        var angle = atan2(rocketY - body[0].py, rocketX - body[0].px);
        rocketX = body[0].px + cos(angle) * (earthRadius + 2);
        rocketY = body[0].py + sin(angle) * (earthRadius + 2);
        rocketVX = 0;
        rocketVY = 0;
        rocketAngle = angle - HALF_PI; 
    } else {
        applyGravityToRocket();
        applyAtmosphere();

        var spd = sqrt(rocketVX * rocketVX + rocketVY * rocketVY);
        
        if (currentAtmoDrag > 0.6 && spd > 3.0 && !parachuteDeployed) {
            triggerExplosion(rocketX, rocketY, body[0]);
            return;
        }

        if (parachuteDeployed) {
            rocketVX *= 0.95; 
            rocketVY *= 0.95;
        }

        rocketX += rocketVX * dt;
        rocketY += rocketVY * dt;
    }
    
    handleControls();

    trail.push({ x: rocketX, y: rocketY });
    if (trail.length > MAX_TRAIL) trail.shift();

    var info = getOrbitInfo();

    if (!orbitAchieved) {
        var safeOrbit = info.isBound && info.periapsis > earthRadius + 560;

        if (hasLaunched && safeOrbit) {
            orbitTimer++;
        } else {
            orbitTimer = max(0, orbitTimer - 1);
        }
        
        if (orbitTimer >= ORBIT_STABLE_FRAMES) {
            orbitAchieved = true;
        }
    } else {
        postOrbitTimer++;
        if (currentStage === 0 && postOrbitTimer > 100) {
            triggerStaging();
        }
    }
    
    if (hasLaunched && !hasLanded) {
        var hitBody = -1;
        for (var i = 0; i < body.length; i++) {
            var distToBody = sqrt(pow(rocketX - body[i].px, 2) + pow(rocketY - body[i].py, 2));
            if (distToBody <= body[i].size / 2) {
                hitBody = i;
                break;
            }
        }

        var ex = body[0].px;
        var ey = body[0].py;
        var er = body[0].size / 2;
        for (var j = 0; j < boats.length; j++) {
            if (boats[j].alive) {
                var bx = ex + cos(boats[j].angle) * er;
                var by = ey + sin(boats[j].angle) * er;
                var distToBoat = sqrt(pow(rocketX - bx, 2) + pow(rocketY - by, 2));
                
                if (distToBoat < 100) {
                    boats[j].alive = false;
                }
            }
        }

        if (hitBody !== -1) {
            var impactSpd = sqrt(rocketVX * rocketVX + rocketVY * rocketVY);
            if (hitBody === 0 && parachuteDeployed && impactSpd < 0.8) {
                hasLanded = true;
            } else {
                triggerExplosion(rocketX, rocketY, body[hitBody]);
                return;
            }
        }
    }

    push(); 
    translate(width / 2, height / 2);
    scale(zoom);
    translate(-camX, -camY); 

    drawStars();
    drawOrbitGuides();
    drawEarth();
    drawMoon();
    drawTrail();
    drawTrajectory();
    
    for (var i = debrisList.length - 1; i >= 0; i--) {
        var d = debrisList[i];
        
        for (var b = 0; b < body.length; b++) {
            var dx = body[b].px - d.x;
            var dy = body[b].py - d.y;
            var distSq = dx * dx + dy * dy;
            if (distSq > 0) {
                var distance = sqrt(distSq);
                var f = (G * body[b].mass) / distSq;
                d.vx += f * (dx / distance) * dt;
                d.vy += f * (dy / distance) * dt;
            }
        }
        
        var alt = sqrt(pow(d.x - body[0].px, 2) + pow(d.y - body[0].py, 2)) - body[0].size / 2;
        if (alt > 0 && alt < 550) {
            var drag = map(alt, 0, 550, 0.97, 1.0);
            d.vx *= drag;
            d.vy *= drag;
        }
        
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.angle += d.rot * dt;
        
        var hit = false;
        for (var b = 0; b < body.length; b++) {
            if (sqrt(pow(d.x - body[b].px, 2) + pow(d.y - body[b].py, 2)) < body[b].size / 2) {
                triggerDebrisImpact(d.x, d.y, body[b]);
                hit = true;
                
                if (b === 0) {
                    var impactAngle = atan2(d.y - body[0].py, d.x - body[0].px);
                    for (var j = 0; j < boats.length; j++) {
                        if (boats[j].alive) {
                            var diff = abs(impactAngle - boats[j].angle);
                            diff = min(diff, TWO_PI - diff); 
                            
                            if (diff < 0.035) { 
                                boats[j].alive = false; 
                            }
                        }
                    }
                }
                break;
            }
        }
        
        if (hit) {
            debrisList.splice(i, 1);
            continue;
        }
        
        push();
        translate(d.x, d.y);
        rotate(d.angle + HALF_PI);
        var debrisScale = map(zoom, 2.0, currentSysZoom, 1.0, 2.5, true); 
        scale(debrisScale);
        
        if (d.type === 'SRB_LEFT') {
            fill(235, 235, 240); rect(-9, -5, 5, 20); 
            fill(220, 220, 225); triangle(-9, -5, -4, -5, -6.5, -12); 
            fill(40); rect(-9, -3, 5, 1); rect(-9, 12, 5, 1.5);
        } else if (d.type === 'SRB_RIGHT') {
            fill(235, 235, 240); rect(4, -5, 5, 20);  
            fill(220, 220, 225); triangle(4, -5, 9, -5, 6.5, -12);    
            fill(40); rect(4, -3, 5, 1); rect(4, 12, 5, 1.5);
        } else if (d.type === 'CORE') {
            fill(210, 110, 40); rect(-4, -10, 8, 24); 
            fill(120, 120, 130); rect(-4, 14, 8, 2);
        }
        
        pop();
    }
    
    updateAndDrawExplosion(); 
    drawRocket(currentSysZoom);
    
    pop(); 

    drawHUD(info);
}

function keyPressed() {
    if (showTutorial && keyCode === ENTER) {
        showTutorial = false;
        return;
    }
    
    if (document.activeElement && document.activeElement.tagName !== "BODY") return;

    if (!showTutorial) {
        if (key === 'r' || key === 'R') resetRocket();
        if (key === ' ') triggerStaging();
        if (key === 'c' || key === 'C') autoCamera = true; 
        
        if (key === 'a' || key === 'A') sasMode = "PROGRADE";
        if (key === 'd' || key === 'D') sasMode = "RETROGRADE";
        
        if (key === 'p' || key === 'P') {
            var dx = rocketX - body[0].px;
            var dy = rocketY - body[0].py;
            var alt = sqrt(dx * dx + dy * dy) - body[0].size / 2;
            var spd = sqrt(rocketVX * rocketVX + rocketVY * rocketVY);
            
            if (hasLaunched && alt < 400 && !parachuteDeployed && !hasLanded) {
                while (currentStage < 2) {
                    triggerStaging();
                }

                if (spd > 2.0) {
                    triggerExplosion(rocketX, rocketY, body[0]);
                } else {
                    parachuteDeployed = true;
                }
            }
        }
    }
}

function windowResized() {
    resizeCanvas(windowWidth, windowHeight);
}