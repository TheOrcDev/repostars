import { memo } from "react";

// A fixed seed keeps the silhouette identical on server and client.
function randomSequence() {
  let seed = 41;
  return () => {
    seed = (seed * 16_807) % 2_147_483_647;
    return seed / 2_147_483_647;
  };
}

const contours = [
  [
    354, 301, 386, 360, 411, 389, 457, 412, 455, 391, 418, 349, 385, 306, 330,
    268, 298,
  ],
  [
    376, 401, 358, 430, 421, 488, 456, 512, 480, 469, 430, 451, 404, 438, 360,
    387, 342,
  ],
  [
    420, 452, 434, 492, 525, 494, 530, 566, 560, 516, 532, 479, 497, 425, 453,
    408, 389,
  ],
  [
    454, 482, 526, 520, 574, 598, 615, 612, 619, 610, 585, 573, 524, 542, 499,
    469, 432,
  ],
  [
    533, 552, 614, 635, 658, 698, 712, 724, 724, 720, 694, 649, 635, 598, 574,
    535, 509,
  ],
];

function ridge(heights: number[], forest: boolean) {
  const random = randomSequence();
  let path = "";
  for (let x = 0; x < 1440; x += 2) {
    const index = Math.floor(x / 90);
    const y =
      heights[index] + ((heights[index + 1] - heights[index]) * (x % 90)) / 90;
    const edge = Math.round(
      y +
        63 * Math.sin((Math.PI * x) / 1440) ** 2 +
        Math.sin(x / 11) * 4 +
        Math.sin(x / 5) * 2 +
        random() * 5
    );
    path += `${x === 0 ? "M" : "L"}${x} ${edge}`;
    if (forest && x % 6 === 0) {
      const h = Math.round(4 + random() ** 3 * 26);
      path += `l3 -${h} 3 ${h}`;
    }
  }
  return `${path}h2V1100H0Z`;
}
const layers = contours.map((heights, index) => ridge(heights, index > 2));

function stars() {
  const random = randomSequence();
  return Array.from({ length: 320 }, () => {
    const x = Math.round(random() * 1440);
    const y = Math.round(random() * 445);
    if (x > 350 && x < 1090 && y > 110) {
      return "";
    }
    const size = random() > 0.9 ? 4 : 1;
    return `M${x} ${y}v${size}m${-size / 2} ${-size / 2}h${size}`;
  }).join("");
}
const dust = stars();

export const Landscape = memo(function Landscape() {
  return (
    <div aria-hidden className="landscape">
      <svg
        aria-hidden="true"
        fill="currentColor"
        preserveAspectRatio="none"
        viewBox="0 0 1440 800"
      >
        <defs>
          <path
            d="M0 -18 Q1 -1 14 0 Q1 1 0 18 Q-1 1 -14 0 Q-1 -1 0 -18"
            id="spark"
          />
          <linearGradient id="tail">
            <stop stopColor="currentColor" stopOpacity="0" />
            <stop offset="1" stopColor="currentColor" />
          </linearGradient>
        </defs>
        <path d={dust} opacity=".7" stroke="currentColor" />
        <g className="meteors">
          <path
            d="M1120 267Q1220 185 1280 105Q1222 188 1120 267M75 310Q184 251 227 197Q187 253 75 310"
            fill="url(#tail)"
          />
          <use href="#spark" transform="translate(1280 105) scale(1.3)" />
          <use href="#spark" transform="translate(227 197) scale(.8)" />
          <use href="#spark" transform="translate(296 108) scale(.4)" />
          <use href="#spark" transform="translate(1191 287) scale(.5)" />
          <use href="#spark" transform="translate(104 124) scale(.35)" />
        </g>
        <g className="ridges">
          {layers.map((d, i) => (
            <path d={d} fill={`var(--ridge-${i})`} key={contours[i][0]} />
          ))}
        </g>
      </svg>
    </div>
  );
});
