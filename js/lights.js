// Draws a string of fairy lights draped around the picture frame,
// like the twinkly lights in the original Music Shrine photo.

const SVG = "http://www.w3.org/2000/svg";

// A wobbly loop around the frame, in a 100 x 100 box (the frame sits from about 8 to 92).
const WIRE_PATH = [
  "M 14 6",
  "C 26 13, 34 4, 46 9",
  "S 66 4, 76 10",
  "S 94 6, 93 18",
  "S 98 34, 92 44",
  "S 97 62, 92 72",
  "S 96 90, 84 93",
  "S 66 97, 56 92",
  "S 36 98, 26 93",
  "S 6 94, 8 80",
  "S 3 62, 8 52",
  "S 3 34, 7 24",
  "S 4 8, 14 6",
].join(" ");

const BULB_COUNT = 24;

function el(name, attrs = {}) {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}

function glowFilter() {
  const filter = el("filter", { id: "bulb-glow", x: "-200%", y: "-200%", width: "500%", height: "500%" });
  const merge = el("feMerge");
  merge.append(el("feMergeNode", { in: "blur" }), el("feMergeNode", { in: "blur" }), el("feMergeNode", { in: "SourceGraphic" }));
  filter.append(el("feGaussianBlur", { in: "SourceGraphic", stdDeviation: "0.9", result: "blur" }), merge);
  return filter;
}

export function drawFairyLights(svg) {
  const defs = el("defs");
  defs.append(glowFilter());
  const wire = el("path", { d: WIRE_PATH, class: "wire" });
  svg.append(defs, wire);

  const length = wire.getTotalLength();
  for (let i = 0; i < BULB_COUNT; i++) {
    const point = wire.getPointAtLength((i + 0.5) * (length / BULB_COUNT));
    // Bulbs hang off the wire pointing away from the middle, with a little jiggle.
    const outward = Math.atan2(point.y - 50, point.x - 50) * (180 / Math.PI);
    const angle = outward + 90 + (i % 2 ? 14 : -14);

    const group = el("g", {
      transform: `translate(${point.x.toFixed(2)} ${point.y.toFixed(2)}) rotate(${angle.toFixed(1)})`,
    });
    const bulb = el("ellipse", { cx: 0, cy: -2.1, rx: 0.95, ry: 1.55, class: i % 6 === 3 ? "bulb pink" : "bulb" });
    // Each bulb twinkles on its own schedule so the string feels alive.
    bulb.style.animationDelay = `${(-(i * 0.73) % 3).toFixed(2)}s`;
    bulb.style.animationDuration = `${(2.4 + ((i * 37) % 10) / 10).toFixed(2)}s`;
    group.append(el("rect", { x: -0.6, y: -0.9, width: 1.2, height: 1.1, rx: 0.2, class: "socket" }), bulb);
    svg.append(group);
  }
}
