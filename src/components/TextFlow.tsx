import { useEffect, useRef } from "react";
import gsap from "gsap";

type Column = {
  x: number;
  amp1: number;
  amp2: number;
  freq1: number;
  freq2: number;
  phase1: number;
  phase2: number;
  speed: number;
  branches: number;
  congestion: number;
  spread: number;
};

const CHARS = ["G", "H", "B", "i", "j", "c", "n", "q", "r", "z", "o", "x", "a", ".", "'"];
const ACCENT = "0, 89, 179";
const BACKGROUND = "#000000";

const CONFIG = {
  columnCount: 15,
  minBranches: 2,
  maxBranches: 4,
  minCongestion: 1,
  maxCongestion: 2,
  minSpeed: 0.1,
  maxSpeed: 0.9,
  minAmp1: 12,
  maxAmp1: 30,
  minAmp2: 9,
  maxAmp2: 10,
};

function randomBetween(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function randomInt(min: number, max: number) {
  return Math.floor(randomBetween(min, max + 1));
}

function createColumns(width: number): Column[] {
  return Array.from({ length: CONFIG.columnCount }, (_, i) => {
    const baseX = ((i + 0.5) * width) / CONFIG.columnCount;

    return {
      x: baseX + randomBetween(-16, 16),
      amp1: randomBetween(CONFIG.minAmp1, CONFIG.maxAmp1),
      amp2: randomBetween(CONFIG.minAmp2, CONFIG.maxAmp2),
      freq1: randomBetween(1.0, 2.8),
      freq2: randomBetween(3.8, 7.8),
      phase1: randomBetween(0, Math.PI * 2),
      phase2: randomBetween(0, Math.PI * 2),
      speed: randomBetween(CONFIG.minSpeed, CONFIG.maxSpeed),
      branches: randomInt(CONFIG.minBranches, CONFIG.maxBranches),
      congestion: randomBetween(CONFIG.minCongestion, CONFIG.maxCongestion),
      spread: randomBetween(6, 14),
    };
  });
}

function getY(progress: number, height: number) {
  return height - 8 - progress * (height * 0.98);
}

function getX(column: Column, progress: number, time: number, branchIndex: number) {
  const bottomWeight = Math.pow(1 - progress, 0.72);

  const branchOffset =
    (branchIndex - (column.branches - 1) / 2) * column.spread;

  let x = column.x + branchOffset;

  x +=
    Math.sin(progress * Math.PI * 2 * column.freq1 + column.phase1 + time * 2.8) *
    column.amp1 *
    (0.35 + 0.65 * bottomWeight);

  x +=
    Math.sin(progress * Math.PI * 2 * column.freq2 + column.phase2 + time * 3.4 + branchIndex * 0.6) *
    column.amp2;

  // sharper zig-zag feeling
  x += Math.asin(Math.sin(progress * 18 + time * 5.2 + branchIndex)) * 4.5 * bottomWeight;

  return x;
}

export default function ClutteredTextFlow() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const columnsRef = useRef<Column[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const canvasEl = canvas;
    const context = ctx;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvasEl.width = width * dpr;
      canvasEl.height = height * dpr;
      canvasEl.style.width = `${width}px`;
      canvasEl.style.height = `${height}px`;

      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      columnsRef.current = createColumns(width);
    }

    function drawBackground() {
      context.fillStyle = BACKGROUND;
      context.fillRect(0, 0, width, height);
    }

    function drawDenseHaze(x: number, y: number, radius: number, alpha: number) {
      const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
      gradient.addColorStop(0, `rgba(${ACCENT}, ${alpha})`);
      gradient.addColorStop(1, `rgba(${ACCENT}, 0)`);

      context.fillStyle = gradient;
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
    }

    function drawGlyph(
      char: string,
      x: number,
      y: number,
      size: number,
      alpha: number
    ) {
      context.save();

      context.font = `700 ${size}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
      context.textAlign = "center";
      context.textBaseline = "middle";

      // soft glow
      context.fillStyle = `rgba(${ACCENT}, ${alpha * 0.45})`;
      context.shadowColor = `rgba(${ACCENT}, ${alpha * 0.85})`;
      context.shadowBlur = 5;
      context.fillText(char, x, y);

      // crisp but subtle main glyph
      context.shadowBlur = 0;
      context.fillStyle = `rgba(${ACCENT}, ${alpha})`;
      context.fillText(char, x, y);

      context.restore();
    }

    function drawFrame() {
      const time = performance.now() * 0.001;

      drawBackground();

      // draw all columns
      columnsRef.current.forEach((column, columnIndex) => {
        // more congestion => more characters => visually thicker
        const count = Math.floor(20 * column.congestion);
        const base = (time * column.speed + columnIndex * 0.11) % 1;

        for (let branch = 0; branch < column.branches; branch++) {
          for (let i = 0; i < count; i++) {
            // closer stacking to make it more cluttered
            const progress = (base + i * (0.016 + branch * 0.0025)) % 1;

            // keeps more chars in the lower area and fewer at the top
            const mappedProgress = Math.pow(progress, 1.58);

            const x = getX(column, mappedProgress, time, branch);
            const y = getY(mappedProgress, height);

            if (y < -20 || y > height + 20) continue;

            const densityBoost = i < count * 0.45 ? 1.25 : 1;
            const strength = Math.pow(1 - mappedProgress, 1.35) * densityBoost;

            // hard to read / subtle visibility
            let alpha = 0.08 + strength * 0.45;

            // flicker
            alpha *= 0.8 + Math.abs(Math.sin(time * 12 + i * 0.8 + branch)) * 0.22;
            alpha = Math.min(0.55, Math.max(0.06, alpha));

            // tiny sizes only
            let size = 8;
            if (mappedProgress < 0.18 && Math.random() < 0.15) {
              size = 12;
            } else if (mappedProgress < 0.45 && Math.random() < 0.28) {
              size = 10;
            }

            const char = CHARS[(columnIndex * 5 + branch * 3 + i) % CHARS.length];

            // little jitter so chars stay separate, not forming words
            const jitterX = randomBetween(-1.1, 1.1);
            const jitterY = randomBetween(-1.3, 1.3);

            drawGlyph(char, x + jitterX, y + jitterY, size, alpha);

            // extra local haze where char density is high
            if (mappedProgress < 0.30 && column.congestion > 1.4 && i % 4 === 0) {
              drawDenseHaze(
                x,
                y,
                7 + column.congestion * 3,
                Math.min(0.08, alpha * 0.18)
              );
            }
          }
        }
      });
    }

    resize();
    window.addEventListener("resize", resize);
    gsap.ticker.add(drawFrame);

    return () => {
      window.removeEventListener("resize", resize);
      gsap.ticker.remove(drawFrame);
    };
  }, []);

  return <canvas ref={canvasRef} className="text-canvas" />;
}
