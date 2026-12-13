import { advanceMobileMeteor } from "./mobileMeteor";

// Perspective projection gives nearer stars greater parallax and longer trails
// during a scene change. The still background also works without a canvas.
export function createStarField(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d");
  if (!context) return;

  const stars = Array.from({ length: 440 }, () => ({
    x: Math.random() * 2 - 1,
    y: Math.random() * 2 - 1,
    z: .2 + Math.random() * 1.8,
    magnitude: .25 + Math.random() ** 4,
    phase: Math.random() * Math.PI * 2,
  }));
  let width = 0, height = 0;
  let nextMeteor = 3.5;
  let meteor: Parameters<typeof advanceMobileMeteor>[0] | undefined;

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const scale = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    context!.setTransform(scale, 0, 0, scale, 0, 0);
  }

  function draw(time: number, dt: number, px: number, py: number, speed: number) {
    const ctx = context!;
    ctx.clearRect(0, 0, width, height);
    const count = Math.min(stars.length, Math.max(160, width * height / 2800));
    const centerX = width * .5;
    const centerY = height * .49;

    ctx.fillStyle = "#e0efff";
    ctx.strokeStyle = "#c1d9ff";
    for (let i = 0; i < count; i++) {
      const star = stars[i];
      star.z -= dt * (.009 + 1.95 * speed);
      if (star.z < .2) star.z += 1.8;
      const u = (star.x * width - px * 15) / star.z;
      const v = (star.y * height - py * 15) / star.z;
      const x = u + centerX;
      const y = v + centerY;
      if (x < 0 || x > width || y < 0 || y > height) continue;
      const size = Math.min(1.4, .19 + star.magnitude / star.z);
      ctx.globalAlpha = Math.min(1, (.48 + .38 * Math.sin(star.phase + time)) * size + speed);
      if (speed > .02) {
        const stretch = Math.min(.58, .21 * speed / star.z);
        ctx.lineWidth = size;
        ctx.beginPath();
        ctx.moveTo(x - u * stretch, y - v * stretch);
        ctx.lineTo(x, y);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(x, y, size, 0, 2 * Math.PI);
        ctx.fill();
      }
    }
    if (time > nextMeteor) {
      meteor = {
        x: width * (.4 + Math.random() * .7), y: height * (.03 + Math.random() * .15),
        angle: .3 + Math.random() * .33, opacity: 0, speed: Math.min(11, width / 120),
      };
      nextMeteor = time + 4 + Math.random() * 6;
    }
    if (meteor) {
      if (advanceMobileMeteor(meteor, dt * 1000)) {
        const { x, y, speed, angle, opacity } = meteor;
        const endX = x + 17 * speed * Math.cos(angle);
        const endY = y - 17 * speed * Math.sin(angle);
        const trail = ctx.createLinearGradient(x, y, endX, endY);
        trail.addColorStop(0, "white");
        trail.addColorStop(.2, "#83c6ff");
        trail.addColorStop(1, "#76aff000");
        ctx.globalAlpha = opacity * .8;
        ctx.strokeStyle = trail;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(endX, endY);
        ctx.stroke();
      } else meteor = undefined;
    }
    ctx.globalAlpha = 1;
  }

  return { resize, draw };
}
