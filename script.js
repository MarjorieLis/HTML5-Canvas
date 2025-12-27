
// ─── CONFIGURACIÓN GLOBAL ───────────────────────────────────────
const CONFIG = {
  PARTICLE_COUNT: 50,       // Partículas iniciales
  MAX_PARTICLES: 200,       // Límite total (evita sobrecarga)
  GRAVITY: 0.15,            // Aceleración hacia abajo (para nuevas partículas)
  FRICTION: 0.98,           // Coeficiente de fricción (simula resistencia)
  INTERACTION_RADIUS: 120,  // Radio de influencia del mouse (repulsión/atracción)
  COLLISION_RADIUS: 20,     // Radio para detección de colisión (hover)
  MAX_FORCE: 8              // Fuerza máxima aplicable
};

// ─── INICIALIZACIÓN DEL CANVAS ──────────────────────────────────
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

// Ajusta el tamaño del canvas al viewport (evita desborde y pixelación)
function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// ─── ESTADO DEL MOUSE ───────────────────────────────────────────
const mouse = {
  x: -1000,         // Posición actual (fuera al inicio)
  y: -1000,
  isLeftDown: false,   // Para saber si se mantiene clic izquierdo
  isRightDown: false,  // Para saber si se mantiene clic derecho
  lastClick: 0         // Timestamp del último clic (anti-spam)
};

// Eventos del mouse
canvas.addEventListener('mousemove', (e) => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
});

canvas.addEventListener('mousedown', (e) => {
  if (e.button === 0) mouse.isLeftDown = true;   // Clic izquierdo
  if (e.button === 2) mouse.isRightDown = true;  // Clic derecho
});

canvas.addEventListener('mouseup', (e) => {
  if (e.button === 0) mouse.isLeftDown = false;
  if (e.button === 2) mouse.isRightDown = false;
});

// Evita el menú contextual del clic derecho
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// ─── CLASE PARTÍCULA ────────────────────────────────────────────
class Particle {
  constructor(x, y, isInteractive = true) {
    // Posición inicial
    this.x = x ?? Math.random() * canvas.width;
    this.y = y ?? Math.random() * canvas.height;

    // Velocidad inicial aleatoria (pequeña)
    this.vx = (Math.random() - 0.5) * 1.2;
    this.vy = (Math.random() - 0.5) * 1.2;

    // Propiedades visuales
    this.baseRadius = 3 + Math.random() * 5;   // Tamaño base
    this.radius = this.baseRadius;              // Radio actual (cambia en colisión)
    this.baseColor = `hsl(${Math.random() * 360}, 80%, 60%)`;
    this.color = this.baseColor;

    // Estado para efectos temporales
    this.isColliding = false;
    this.collisionTimer = 0;

    // ¿Puede ser generada por clic? (las nuevas sí tienen gravedad)
    this.hasGravity = !isInteractive;
  }

  // ── ACTUALIZACIÓN: física + interacciones ─────────────────────
  update() {
    // ► 1. Gravedad (solo para partículas generadas por clic)
    if (this.hasGravity) {
      this.vy += CONFIG.GRAVITY;
    }

    // ► 2. Interacción con el mouse (repulsión o atracción)
    const dx = this.x - mouse.x;
    const dy = this.y - mouse.y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    // Si el mouse está dentro del radio de influencia
    if (distance > 0 && distance < CONFIG.INTERACTION_RADIUS) {
      // Normalizar vector (dirección unitaria de la partícula al mouse)
      const nx = dx / distance;
      const ny = dy / distance;

      // Intensidad: mayor cuanto más cerca (lineal para estabilidad)
      const intensity = CONFIG.MAX_FORCE * (1 - distance / CONFIG.INTERACTION_RADIUS);

      // Aplicar fuerza:
      //   - Clic izquierdo activo → REPULSIÓN (empujar en dirección opuesta al mouse)
      //   - Clic derecho activo → ATRACCIÓN (jalar hacia el mouse)
      if (mouse.isLeftDown) {
        this.vx += nx * intensity * 0.03;   // Fuerza en dirección (dx, dy)
        this.vy += ny * intensity * 0.03;
      } else if (mouse.isRightDown) {
        this.vx -= nx * intensity * 0.03;   // Fuerza en dirección opuesta
        this.vy -= ny * intensity * 0.03;
      }
    }

    // ► 3. Detección de colisión con cursor (hover)
    if (distance < CONFIG.COLLISION_RADIUS) {
      if (!this.isColliding) {
        // Cambiar color y aumentar tamaño brevemente
        this.color = '#ffcc00';
        this.radius = this.baseRadius * 1.8;
        this.isColliding = true;
        this.collisionTimer = 15; // Duración del efecto (frames)
      }
    }

    // Decrementar temporizador de colisión
    if (this.isColliding) {
      this.collisionTimer--;
      if (this.collisionTimer <= 0) {
        // Restaurar estado original
        this.color = this.baseColor;
        this.radius = this.baseRadius;
        this.isColliding = false;
      }
    }

    // ► 4. Aplicar fricción (simula resistencia del aire)
    this.vx *= CONFIG.FRICTION;
    this.vy *= CONFIG.FRICTION;

    // ► 5. Actualizar posición
    this.x += this.vx;
    this.y += this.vy;

    // ► 6. Rebote suave en bordes
    if (this.x < this.radius) {
      this.x = this.radius;
      this.vx *= -0.6;
    } else if (this.x > canvas.width - this.radius) {
      this.x = canvas.width - this.radius;
      this.vx *= -0.6;
    }

    if (this.y < this.radius) {
      this.y = this.radius;
      this.vy *= -0.6;
    } else if (this.y > canvas.height - this.radius) {
      this.y = canvas.height - this.radius;
      this.vy *= -0.6;
    }
  }

  // ── DIBUJADO ───────────────────────────────────────────────────
  draw() {
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = this.color;
    ctx.fill();

    // Opcional: borde fino para mejor contraste
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 0.5;
    ctx.stroke();
  }
}

// ─── SISTEMA DE PARTÍCULAS ──────────────────────────────────────
const particles = [];

// Crear partículas iniciales (50)
for (let i = 0; i < CONFIG.PARTICLE_COUNT; i++) {
  particles.push(new Particle());
}

// Evento de clic: generar nuevas partículas con gravedad
canvas.addEventListener('click', (e) => {
  // Anti-spam: máximo 1 clic cada 100ms
  const now = Date.now();
  if (now - mouse.lastClick < 100) return;
  mouse.lastClick = now;

  // Generar 5 partículas en posición del clic
  for (let i = 0; i < 5; i++) {
    if (particles.length >= CONFIG.MAX_PARTICLES) break;
    // Pequeña dispersión alrededor del clic
    const offsetX = (Math.random() - 0.5) * 20;
    const offsetY = (Math.random() - 0.5) * 20;
    particles.push(new Particle(
      e.clientX + offsetX,
      e.clientY + offsetY,
      false // ← no interactiva (tiene gravedad)
    ));
  }
});

// ─── BUCLE DE ANIMACIÓN ─────────────────────────────────────────
function animate() {
  // Fondo semitransparente para efecto de persistencia visual
  ctx.fillStyle = 'rgba(12, 12, 22, 0.1)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Actualizar y dibujar todas las partículas
  for (let i = particles.length - 1; i >= 0; i--) {
    particles[i].update();
    particles[i].draw();
  }

  requestAnimationFrame(animate);
}

// Iniciar animación
animate();