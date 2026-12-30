// Cache the branches and the name canopy separately so only the petals pulse.
export function growTree(canvas) {
  const size = 1500;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let seed = 2027;
  function random() {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  }
  function layer() {
    const surface = document.createElement('canvas');
    surface.width = surface.height = size;
    const pen = surface.getContext('2d');
    pen.translate(750, 0);
    return pen;
  }
  function halo(pen, x, y, radius, color) {
    const light = pen.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, color);
    light.addColorStop(1, 'transparent');
    pen.fillStyle = light;
    pen.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  const wood = layer();
  const flowers = layer();
  const branches = [];
  function branch(x, y, angle, length, width, level) {
    const endX = x + Math.sin(angle) * length;
    const endY = y - Math.cos(angle) * length;
    const bend = (random() - .5) * length * .65;
    branches.push({ x, y, endX, endY, bend, width, level });
    if (level >= 7) return;
    for (const side of [-1, 1]) {
      branch(endX, endY, angle * .8 + side * (.24 + .48 * random()),
        length * (.63 + random() * .14), width * .63, level + 1);
    }
  }
  branch(0, 986, 0, 185, 23, 1);
  const gold = wood.createLinearGradient(-75, 0, 78, 0);
  ['#ffcc8d','#a1483e','#552033','#ce7951','#ffe6aa'].forEach((c,i) => gold.addColorStop(i / 4,c));
  wood.lineCap = 'round';
  let lastStep = -1;
  function grow(t) {
    const step = Math.floor(t * 240);
    if (step === lastStep) return;
    lastStep = step;
    wood.clearRect(-750, 0, size, size);
    wood.save();
    wood.beginPath();
    wood.rect(-750, 1330 - Math.min(1, t * 5) * 403, size, 410);
    wood.clip();
    wood.fillStyle = gold;
    wood.fill(new Path2D('M-176 1298 C-10 1278 -128 1165 -14 970 L14 970 C-64 1170 8 1282 176 1298 Q0 1284 -176 1298'));
    wood.strokeStyle = '#ffdea1';
    wood.lineWidth = 3;
    wood.stroke(new Path2D('M-108 1292 C6 1264 -105 1156 0 980'));
    wood.restore();
    for (const b of branches) {
      const f = Math.min(1, t * 12 - b.level - 1);
      if (f <= 0) continue;
      const x = b.x + (b.endX - b.x) * f;
      const y = b.y + (b.endY - b.y) * f;
      wood.beginPath();
      wood.moveTo(b.x, b.y);
      wood.bezierCurveTo(b.x + (x-b.x)*.16 + b.bend*f, b.y + (y-b.y)*.52,
        b.x + (x-b.x)*.72, b.y + (y-b.y)*.64, x, y);
      wood.strokeStyle = '#ae5c46';
      wood.lineWidth = b.width;
      wood.stroke();
      wood.lineWidth = Math.max(.8,b.width * .19);
      wood.strokeStyle = '#ffd99f';
      wood.stroke();
    }
  }

  const petals = ['#ff6b99','#ffb5c1','#ffdebc','#fa497d','#f390ac'];
  function blossom(pen, x, y, radius, color, angle) {
    pen.save();
    pen.translate(x, y);
    pen.rotate(angle);
    pen.fillStyle = color;
    for (let i = 0; i < 5; i++) {
      pen.rotate(Math.PI * .4);
      pen.beginPath();
      pen.ellipse(0, -radius * .55, radius * .37, radius * .61, 0, 0, 2 * Math.PI);
      pen.fill();
    }
    pen.fillStyle = '#fff2bd';
    pen.fillRect(-1.5,-1.5,3,3);
    pen.restore();
  }
  function canopy() {
    halo(flowers, 0, 490, 745, '#ff426455');
    const points = [];
    for (let i = 0; i < 4400; i++) {
      const a = random() * Math.PI * 2;
      const radius = Math.sqrt(random());
      const x = 596 * Math.sin(a) ** 3;
      const y = -30 * (13 * Math.cos(a) - 5 * Math.cos(2*a) - 2 * Math.cos(3*a) - Math.cos(4*a));
      const px = x * radius + random() * 24 - 12;
      const py = 503 + y * radius + random() * 24 - 12;
      const color = petals[Math.floor(random() * petals.length)];
      points.push([px,py,color]);
      flowers.globalAlpha = .15 + random() * .65;
      blossom(flowers, px, py, 3 + random() * 13, color, a);
    }
    flowers.globalAlpha = 1;
    // Stagger fine script between clusters of five-petal flowers.
    for (const [x,y,color] of points.slice(0,2600)) {
      flowers.save();
      flowers.translate(x,y);
      flowers.rotate((random() - .5) * 1.4);
      flowers.font = 'italic ' + (8 + random() * 8) + 'px Georgia';
      flowers.fillStyle = color;
      flowers.fillText('Anshu', -14, 0);
      flowers.restore();
    }
    for (const [x,y,color] of points.slice(0,210)) {
      halo(flowers,x,y,28,'#ffad7a95');
      blossom(flowers,x,y,6 + random() * 13,color,x);
    }
  }

  const dust = Array.from({length:165}, () => ({
    x: random()*1420-710, y: random()*1350, z: random(), phase: random()*6.28
  }));
  let frame = 0;
  let visible = false;
  let progress = 0;
  let prepared = false;
  let last = -100;
  function paint(time) {
    frame = 0;
    if (!visible || document.hidden) return;
    if (!prepared) {
      canopy();
      prepared = true;
    }
    if (!reduced.matches) frame = requestAnimationFrame(paint);
    if (!reduced.matches && time - last < 32) return;
    last = time;
    const clock = reduced.matches ? 0 : time / 1000;
    ctx.clearRect(0,0,size,size);
    ctx.save();
    ctx.translate(750,0);
    halo(ctx,0,720,740,'#9a325d4a');
    grow(progress);
    for (let i = 0; i < 5; i++) {
      const wave = (clock * .18 + i / 5) % 1;
      ctx.strokeStyle = 'rgba(255,187,133,' + (1-wave)*.52 + ')';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0,1296,90 + wave*445,12 + wave*56,0,0,Math.PI*2);
      ctx.stroke();
    }
    ctx.drawImage(wood.canvas,-750,0);
    const phase = clock % 1.55;
    const beat = Math.exp(-((phase-.32)**2)*65) + .48*Math.exp(-((phase-.62)**2)*85);
    const bloom = Math.min(1,Math.max(0,(progress-.18)/.63));
    const scale = 1 - (1-bloom)**3 + .038*beat;
    ctx.save();
    ctx.globalAlpha = Math.sqrt(bloom);
    ctx.translate(0,980);
    ctx.scale(scale,scale);
    ctx.drawImage(flowers.canvas,-750,-980);
    ctx.restore();
    for (const p of dust) {
      const depth = 1 / (1.35 - p.z*.62);
      const x = p.x + Math.sin(clock*.55 + p.phase)*42*depth;
      const y = (p.y + clock*45*depth) % 1360;
      ctx.globalAlpha = (.55 + .4*Math.sin(clock*2+p.phase)) * Math.min(1,y/90,(1360-y)/130);
      if (p.z > .78 && bloom > .2) {
        blossom(ctx,x,y,6*depth,'#ffabc0',clock+p.phase);
      } else {
        ctx.fillStyle='#ffe1a2';
        ctx.beginPath();
        ctx.arc(x,y,2.6*depth,0,2*Math.PI);
        ctx.fill();
      }
    }
    ctx.restore();
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && visible && !frame) frame = requestAnimationFrame(paint);
  });
  return (show, amount) => {
    visible = show;
    progress = amount;
    if (show && !frame) frame = requestAnimationFrame(paint);
  };
}
