import { CanvasTexture, SRGBColorSpace } from "three";
import { editorial, manrope } from "@/app/fonts";
import { clinic } from "@/lib/clinic-data";
import { chapters, actionLabel } from "@/lib/doctor-chapters";

type Ink = CanvasRenderingContext2D;
const green = "#064632",
  dark = "#162925",
  gold = "#a98348";
function label(
  c: Ink,
  s: string,
  x: number,
  y: number,
  size: number,
  serif = false,
  center = false,
  color = dark,
) {
  c.fillStyle = color;
  c.textAlign = center ? "center" : "left";
  c.font =
    (serif ? "400 " : "600 ") +
    size +
    "px " +
    (serif ? editorial.style.fontFamily : manrope.style.fontFamily);
  c.fillText(s, x, y);
}
function box(
  c: Ink,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string,
) {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}
function line(c: Ink, path: string, color = green, w = 3) {
  c.strokeStyle = color;
  c.lineWidth = w;
  c.lineJoin = "round";
  c.stroke(new Path2D(path));
}
function botanical(c: Ink, x: number, y: number, scale: number) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  line(c, "M0 0 Q80 -140 35 -295", "#698762");
  for (let i = 0; i < 6; i++) {
    c.save();
    c.translate(16 + 29 * Math.sin(i * 0.46), -35 - i * 43);
    c.scale(i % 2 ? 1 : -1, 1);
    const leaf = "M0 0 Q6 -56 68 -71 Q55 -8 0 0";
    c.fillStyle = "#91a37666";
    c.fill(new Path2D(leaf));
    line(c, leaf + " M0 0 L57 -60", "#71855e", 2);
    c.restore();
  }
  c.restore();
}
function wrap(c: Ink, text: string, y: number, size: number, serif = false) {
  label(c, "", 90, y, size, serif);
  let row = "";
  for (const word of text.split(" ")) {
    if (c.measureText(row + " " + word).width > 646) {
      c.fillText(row, 90, y);
      y += size * 1.28;
      row = "";
    }
    row += (row ? " " : "") + word;
  }
  c.fillText(row, 90, y);
  return y + size * 1.28;
}
const marks = [
  "M-12 -9a12 12 0 1 0 24 0a12 12 0 1 0 -24 0M-23 22Q-23 4 0 4T23 22Z",
  "M-17 22L12 -9M-12 16Q-32 -18 22 -21Q25 25 -12 16Z",
  "M-20 21V-18H10V21M-6 -13v15M-13 -6H2M-27 21H27V-3H10M-10 21V9H0V21",
  "M22 0a22 22 0 1 1 -22 -22M12 0a12 12 0 1 1 -12 -12M0 0L24 -24M14 -14V-24M14 -14H24",
  "M0 21L-19 2C-34 -16 -11 -28 0 -12C11 -28 34 -16 19 2Z",
];
function mark(c: Ink, i: number, x: number, y: number, color = green) {
  c.save();
  c.translate(x, y);
  line(c, marks[i], color, 3.5);
  c.restore();
}

function left(c: Ink, i: number, logo: HTMLImageElement) {
  if (!i) {
    box(c, 95, 90, 590, 611, 12, "#e3d9c7");
    box(c, 109, 104, 562, 583, 9, "#eee6d7");
    c.beginPath();
    c.arc(390, 367, 178, 0, Math.PI * 2);
    c.strokeStyle = gold;
    c.lineWidth = 2;
    c.stroke();
    label(c, "VJS", 390, 414, 140, true, true, green);
    label(c, "Portrait placeholder", 390, 623, 29, false, true, "#635745");
    label(c, clinic.doctor, 92, 799, 68, true, false, green);
    label(c, clinic.degree, 94, 870, 43);
    line(c, "M94 915h145", gold, 5);
    botanical(c, 632, 980, 0.94);
  } else {
    label(c, "AASTHA   /   0" + (i + 1), 94, 135, 30, false, false, green);
    if (i === 1) {
      botanical(c, 355, 688, 1.74);
      label(c, "Listening first", 388, 823, 78, true, true, green);
    } else {
      c.drawImage(logo, 282, 202, 222, 218);
      label(c, "Aastha Clinic", 390, 521, 82, true, true, green);
      if (i === 2) {
        line(
          c,
          "M150 790H640M188 790V660H296V594H500V660H607V790M365 790V718H434V790M399 615V686M363 650H435M220 705H262M530 705H572",
          green,
          5,
        );
        label(c, "Concept illustration", 395, 860, 30, false, true);
      } else {
        line(
          c,
          "M102 680H319L343 648L383 733L414 591L454 698L478 680H671",
          green,
          5,
        );
        botanical(c, 610, 981, 0.74);
      }
    }
  }
}
function right(c: Ink, i: number) {
  const data = chapters[i];
  box(c, 57, 61, 694, 158, 15, "#ede0ca");
  chapters.forEach(({ tab }, n) => {
    const x = 58 + n * 173,
      ink = n === i ? "#fffdf4" : dark;
    box(c, x, 58, 172, 155, 13, n === i ? green : "#fbf2e3");
    mark(c, n, x + 86, 111, ink);
    label(c, tab, x + 86, 183, 32, false, true, ink);
  });
  const y = wrap(c, data.title, 325, i === 0 ? 58 : 51, true);
  wrap(c, data.body, y + 24, 36);
  data.themes.forEach((theme, k) => {
    const x = 188 + k * 218;
    mark(c, [0, 1, 4][k], x, 701);
    theme
      .split(" ")
      .forEach((word, j) => label(c, word, x, 768 + 36 * j, 30, false, true));
    if (k) line(c, `M${x - 109} 676v129`, "#cebda2", 2);
  });
  if (i === 2)
    line(
      c,
      "M400 803Q297 683 400 671Q503 683 400 803 M380 716a20 20 0 1 0 40 0a20 20 0 1 0 -40 0",
    );
  if (i === 3) botanical(c, 585, 856, 0.74);
  box(c, 165, 861, 472, 100, 50, green);
  label(c, actionLabel(i), 376, 925, 34, false, true, "white");
  line(c, "M554 910h42l-16 -16M596 910l-16 16", "white", 4);
}
export function printPage(
  i: number,
  side: "left" | "right" | "title",
  logo: HTMLImageElement,
  small: boolean,
) {
  const canvas = document.createElement("canvas"),
    scale = small ? 0.65 : 1.25;
  canvas.width = 812 * scale;
  canvas.height = 1000 * scale;
  const c = canvas.getContext("2d")!;
  c.scale(scale, scale);
  c.fillStyle = "#fff6e7";
  c.fillRect(0, 0, 812, 1000);
  if (side === "left") left(c, i, logo);
  else if (side === "right") right(c, i);
  else {
    c.drawImage(logo, 293, 320, 226, 222);
    label(c, "Aastha Clinic", 406, 646, 72, true, true, green);
  }
  const shade = c.createLinearGradient(
    side === "left" ? 812 : 0,
    0,
    side === "left" ? 688 : 124,
    0,
  );
  shade.addColorStop(0, "#59301044");
  shade.addColorStop(0.45, "#8953230d");
  shade.addColorStop(1, "#fff6e700");
  c.fillStyle = shade;
  c.fillRect(0, 0, 812, 1000);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
