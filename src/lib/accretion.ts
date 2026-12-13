// Coordinates are in the source panoramas. The canvas and the image share the
// same object-fit and transform so the disk stays aligned as the camera moves.
const landscape = { width: 1586, height: 992, x: 1151, y: 477, radius: 213 };
const portrait = { width: 852, height: 1846, x: 494, y: 1280, radius: 131 };

export function createAccretionDisk(canvas: HTMLCanvasElement) {
  const media = matchMedia(canvas.parentElement!.querySelector("source")!.media);
  const trails = Array.from({ length: 148 }, (_, i) => {
    const halo = i < 52;
    const radius = halo ? 1.05 + Math.random() ** 2 * .44 : 1.3 + Math.random() * 2.35;
    return {
      radius, halo,
      phase: Math.random() * 2 * Math.PI,
      thickness: .002 + Math.random() ** 3 * .009,
      length: .04 + Math.random() ** 2 * .36,
      tilt: halo ? 1 : .068 + Math.random() * .067,
      speed: 1.6 / radius ** 1.5,
    };
  });

  return (time: number) => {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { width, height, x, y, radius } = media.matches ? portrait : landscape;
    if (canvas.width !== width) {
      canvas.width = width;
      canvas.height = height;
      ctx.translate(x, y);
      ctx.rotate(-.342);
      ctx.scale(radius, radius);
      ctx.lineCap = "round";
      ctx.globalCompositeOperation = "lighter";
    }
    ctx.clearRect(-9, -13, 18, 26);
    for (const trail of trails) {
      const { radius: r, halo, phase, speed, tilt, thickness, length } = trail;
      const angle = phase + time * speed;
      // The dark center occludes the far side of the disk.
      const depth = Math.sin(angle + length / 2);
      if (!halo && depth < 0 && r * Math.abs(Math.cos(angle)) < 1.38) continue;
      ctx.strokeStyle = halo ? "#ffa765" : "#ffad72";
      ctx.globalAlpha = (.22 + .15 * Math.sin(phase * 20 + time * 2)) * (halo ? 1 : .7 + depth * .3);
      ctx.lineWidth = thickness;
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * tilt, 0, angle, angle + length);
      ctx.stroke();
    }
  };
}
