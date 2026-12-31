const towns = [
  "Paderu",
  "Araku Valley",
  "Chintapalli",
  "G. Madugula",
  "Hukumpeta",
  "Dumbriguda",
  "Ananthagiri",
  "Pedabayalu",
  "Munchingiputtu",
  "G.K. Veedhi",
  "Koyyuru",
];
const works = [
  "Rural road improvement",
  "Primary school renovation",
  "Drinking water supply",
  "Community health centre",
  "Bridge construction",
  "Tribal hostel upgrade",
  "Village access road",
  "Water tank restoration",
];
export const fixtures = Array.from({ length: 248 }, (_, i) => {
  const n = (i * 73) % 248,
    j = i % 8,
    m = towns[i % 11];
  return {
    kind: "Project",
    id: "TEST-" + (1248 - i),
    name: works[j] + " – " + m,
    mandal: m,
    department: [
      "Panchayat Raj",
      "Education",
      "Rural Water Supply",
      "Health",
      "Roads & Buildings",
      "Tribal Welfare",
      "Panchayat Raj",
      "Rural Water Supply",
    ][j],
    category: [
      "Roads",
      "Schools",
      "Water",
      "Health",
      "Bridges",
      "Hostels",
      "Roads",
      "Water",
    ][j],
    status:
      n < 112
        ? "Ongoing"
        : n < 196
          ? "Completed"
          : n < 232
            ? "Sanctioned"
            : "Delayed",
    progress: n < 112 ? 25 + ((i * 13) % 60) : n < 196 ? 100 : n < 232 ? 0 : 37,
    budget: (22 + ((i * 17) % 87)) * 100000,
    released: 1500000,
    spent: n >= 196 ? undefined : 1250000,
    year: i % 4 ? "2026–27" : "2025–26",
    source: "Isolated test fixture",
    slot: i % 22,
  };
});
export function terrain() {
  const c = document.createElement("canvas");
  c.width = 1400;
  c.height = 700;
  const g = c.getContext("2d")!,
    im = g.createImageData(1400, 700);
  let seed = 23;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const noise = Float32Array.from({ length: 65536 }, rand);
  function f(x, y) {
    let i = Math.floor(x),
      j = Math.floor(y),
      a = x - i,
      b = y - j;
    a *= a * (3 - 2 * a);
    b *= b * (3 - 2 * b);
    let k = (i + 256 * j) & 65535;
    return (
      (noise[k] * (1 - a) + noise[(k + 1) & 65535] * a) * (1 - b) +
      (noise[(k + 256) & 65535] * (1 - a) + noise[(k + 257) & 65535] * a) * b
    );
  }
  let prev = new Float32Array(1400);
  for (let y = 0; y < 700; y++) {
    let left = 0;
    for (let x = 0; x < 1400; x++) {
      let h = 0;
      for (let i = 0; i < 7; i++)
        h +=
          (f(
            ((x + y * 0.55) * 2 ** i) / 163,
            ((y - x * 0.25 + 400) * 2 ** i) / 230,
          ) -
            0.5) *
          0.59 ** i;
      let v = Math.min(1, Math.max(0, h * 2 + 0.55)),
        d =
          Math.max(-45, Math.min(36, (left + prev[x] - 2 * h) * 580)) +
          rand() * 6 -
          3;
      left = prev[x] = h;
      let k = 4 * (y * 1400 + x);
      im.data[k] = 245 - v * 73 + d;
      im.data[k + 1] = 244 - v * 33 + d;
      im.data[k + 2] = 226 - v * 65 + d;
      im.data[k + 3] = 255;
    }
  }
  g.putImageData(im, 0, 0);
  function path(points, color, width, dash = []) {
    g.beginPath();
    g.moveTo(...(points[0] as [number, number]));
    for (let i = 1; i < points.length; i++) {
      let [x, y] = points[i - 1],
        [u, v] = points[i];
      const line = (a, b, c, d) => {
        if (Math.hypot(c - a, d - b) < 6) {
          g.lineTo(c, d);
          return;
        }
        let m = (a + c) / 2 + (b - d) * (rand() - 0.5) * 0.39,
          n = (b + d) / 2 + (c - a) * (rand() - 0.5) * 0.39;
        line(a, b, m, n);
        line(m, n, c, d);
      };
      line(x, y, u, v);
    }
    g.strokeStyle = color;
    g.lineWidth = width;
    g.setLineDash(dash);
    g.stroke();
  }
  for (let i = 0; i < 45; i++) {
    let x = rand() * 1400,
      y = rand() * 700;
    path(
      [
        [x, y],
        [x + rand() * 440 - 240, y + rand() * 440 - 220],
        [x + rand() * 660 - 330, y + rand() * 600 - 300],
      ],
      "#ffffffbd",
      2,
    );
  }
  path(
    [
      [0, 180],
      [327, 254],
      [469, 426],
      [700, 368],
      [937, 220],
      [1070, 295],
      [1400, 125],
    ],
    "#fff7ce",
    6,
  );
  path(
    [
      [280, 700],
      [520, 510],
      [720, 360],
      [915, 390],
      [1200, 560],
      [1400, 510],
    ],
    "#fff9d8",
    6,
  );
  path(
    [
      [1150, 0],
      [1000, 167],
      [1120, 343],
      [1050, 510],
      [1270, 700],
    ],
    "#86c6ec",
    5,
  );
  let outline = [
    [168, 446],
    [285, 330],
    [322, 212],
    [452, 182],
    [524, 97],
    [650, 145],
    [754, 60],
    [870, 117],
    [950, 82],
    [1040, 175],
    [1198, 220],
    [1232, 342],
    [1130, 440],
    [956, 410],
    [865, 515],
    [776, 468],
    [683, 555],
    [552, 513],
    [402, 608],
    [312, 530],
    [168, 446],
  ];
  path(outline, "#217965", 3.5, [10, 5]);
  for (let a of [
    [
      [322, 212],
      [468, 290],
      [524, 97],
    ],
    [
      [468, 290],
      [517, 411],
      [402, 608],
    ],
    [
      [285, 330],
      [517, 411],
      [715, 322],
      [650, 145],
    ],
    [
      [715, 322],
      [776, 468],
    ],
    [
      [715, 322],
      [904, 239],
      [870, 117],
    ],
    [
      [904, 239],
      [956, 410],
    ],
    [
      [904, 239],
      [1040, 175],
    ],
    [
      [1044, 186],
      [1060, 316],
      [1130, 440],
    ],
    [
      [517, 411],
      [683, 555],
    ],
  ])
    path(a, "#477e6a", 2, [6, 6]);
  return c.toDataURL();
}
export const positions = [
  [51, 50],
  [68, 26],
  [32, 65],
  [43, 62],
  [59, 43],
  [57, 25],
  [78, 39],
  [42, 36],
  [32, 39],
  [25, 59],
  [29, 76],
  [48, 68],
  [66, 49],
  [39, 51],
  [61, 65],
  [72, 44],
  [48, 32],
  [83, 48],
  [37, 26],
  [56, 59],
  [20, 68],
  [75, 55],
];
export { towns };
