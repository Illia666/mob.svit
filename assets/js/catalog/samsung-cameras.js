// Coordinates on the constructor's 540 × 1080 canvas. Shared profiles are
// schematic previews. Exact catalogue labels select the profile, including suffixes.
const stacked = [[77,83],[77,164],[77,245]];
const pair = stacked.slice(0,2);
const profiles = {
  mid1: {plate:[228,61,84,84,17], lenses:[[270,103,30]], flash:[340,105]},
  mid2: {plate:[229,50,82,159,28], lenses:[[270,88,30],[270,165,30]], flash:[340,120]},
  left1: {lenses:[[70,81,30]],flash:[132,85]},
  zoom: {lenses:[[272,530,147]],flash:[115,210]},
  rings2: {lenses:pair,flash:[154,116]},
  rings3: {lenses:stacked,flash:[156,119]},
  rings4: {lenses:[...stacked,[143,128,17]],flash:[143,76]},
  pill2: {plate:[32,35,89,178,44],lenses:pair,flash:[149,96]},
  edge: {plate:[29,30,98,239,46],lenses:pair,flash:[77,228]},
  pill3: {plate:[28,31,96,263,47],lenses:stacked,flash:[153,109]},
  thin3: {plate:[40,36,68,188,33],lenses:[[74,69,23],[74,130,23],[74,190,23]],flash:[76,247]},
  thin4: {plate:[40,36,68,239,33],lenses:[[74,69,22],[74,125,22],[74,179,22],[74,235,22]],flash:[74,294]},
  rect2: {plate:[26,32,157,169,24],lenses:pair,flash:[141,89]},
  rect3: {plate:[24,27,159,265,24],lenses:stacked,flash:[143,82]},
  shoulder: {plate:[0,0,128,296,30],lenses:stacked,flash:[165,83]},
  square3: {plate:[25,31,170,166,25],lenses:[[69,75,28],[148,75,28],[69,151,28]],flash:[148,151]},
  quadSquare: {plate:[25,30,172,170,24],lenses:[[71,74,28],[151,74,28],[71,154,28],[151,154,28]],flash:[73,222]},
  quadL: {plate:[24,27,174,255,24],lenses:[...stacked,[153,204,23]],flash:[151,78]},
  horizontal2: {plate:[135,65,269,81,31],lenses:[[195,106,29],[260,106,29]],flash:[336,105]},
  horizontal3: {plate:[113,60,314,82,30],lenses:[[164,100,28],[226,100,28],[287,100,28]],flash:[365,100]},
  rotate: {plate:[127,59,285,82,41],lenses:[[179,100,30],[254,100,25],[306,100,15]],flash:[363,100]},
  ultra: {lenses:[...stacked,[160,164,25]], sensor:[160,83,21],flash:[160,124]},
  ultraIsland: {plate:[22,26,108,272,48],lenses:[...stacked,[166,164,24]],sensor:[166,83,20],flash:[166,125]},
  s21u: {plate:[0,0,217,308,33],lenses:[...stacked,[161,219,29]],sensor:[160,77,21],flash:[160,142]},
  s20plus: {plate:[23,29,171,263,25],lenses:stacked,sensor:[149,162,19],flash:[149,83]},
  s20u: {plate:[23,28,218,307,27],lenses:[[78,83],[163,128],[78,162]],periscope:[52,229,86,53,9],flash:[171,75]},
  notePlus: {plate:[36,32,77,217,37],lenses:[[75,69,25],[75,140,25],[75,210,25]],sensor:[145,151,15],flash:[144,79]},
  noteUltra: {plate:[24,26,181,272,25],lenses:stacked,sensor:[154,175,18],flash:[154,85]},
  flipH: {lenses:[[78,81,34],[161,81,34]],flash:[229,84]},
  flipV: {lenses:pair,flash:[77,226]},
  fold: {plate:[27,27,98,263,46],lenses:stacked,flash:[153,83]}
};

const models = new Map();
const groups = {
  "flipH": [
    "galaxy z flip7 fe",
    "galaxy z flip7",
    "galaxy z flip6",
    "galaxy z flip5"
  ],
  "flipV": [
    "galaxy z flip3"
  ],
  "fold": [
    "galaxy z fold7",
    "galaxy z fold6",
    "galaxy z fold5",
    "galaxy z fold4"
  ],
  "pill3": [
    "galaxy s26+",
    "galaxy s26",
    "galaxy a57 5g",
    "galaxy a56 5g",
    "galaxy a37 5g",
    "galaxy a36 5g",
    "galaxy a26 5g",
    "galaxy a17 5g/4g"
  ],
  "ultraIsland": [
    "galaxy s26 ultra"
  ],
  "ultra": [
    "galaxy s25 ultra",
    "galaxy s23 ultra",
    "galaxy s22 ultra"
  ],
  "rings3": [
    "galaxy s25+",
    "galaxy s25 fe",
    "galaxy s25",
    "galaxy s24 fe",
    "galaxy s23+",
    "galaxy s23 fe",
    "galaxy s23",
    "galaxy a05s",
    "galaxy a04s",
    "galaxy a55",
    "galaxy a54 5g",
    "galaxy a35 5g",
    "galaxy a34 5g",
    "galaxy a25 5g",
    "galaxy a24 4g",
    "galaxy a15 4g/5g",
    "galaxy a14 4g/5g",
    "galaxy m55",
    "galaxy m54 5g",
    "galaxy m35 5g",
    "galaxy m34 5g",
    "galaxy m15 5g",
    "galaxy m14 5g"
  ],
  "edge": [
    "galaxy s25 edge"
  ],
  "shoulder": [
    "galaxy s22+",
    "galaxy s22",
    "galaxy s21 fe",
    "galaxy s21+",
    "galaxy s21"
  ],
  "s21u": [
    "galaxy s21 ultra"
  ],
  "s20u": [
    "galaxy s20 ultra"
  ],
  "s20plus": [
    "galaxy s20+"
  ],
  "rect3": [
    "galaxy s20 fe",
    "galaxy s20",
    "galaxy s10 lite",
    "galaxy note 20",
    "galaxy a03s",
    "galaxy a02s",
    "galaxy a41",
    "galaxy m52",
    "galaxy m30s / m21",
    "galaxy m23 5g",
    "galaxy m21",
    "galaxy m13 5g",
    "galaxy m02s"
  ],
  "horizontal3": [
    "galaxy s10+",
    "galaxy s10"
  ],
  "horizontal2": [
    "galaxy s10e",
    "galaxy note 9",
    "galaxy note 8"
  ],
  "mid2": [
    "galaxy s9+",
    "galaxy a6 plus (2018)",
    "galaxy j8 (2018)",
    "galaxy j7 duo",
    "galaxy j6+ (2018) (j610f)"
  ],
  "mid1": [
    "galaxy s9",
    "galaxy g955 galaxy s8 plus",
    "galaxy g950 galaxy s8",
    "galaxy g935f galaxy s7 edge",
    "galaxy g930f galaxy s7",
    "galaxy s6 edge plus",
    "galaxy g925f galaxy s6 edge",
    "galaxy s6 g920f, g9200 duos",
    "galaxy s6 active",
    "galaxy g900 galaxy s5",
    "galaxy s5 active",
    "galaxy g800h galaxy s5 mini",
    "galaxy i9500 galaxy s4",
    "galaxy i9295 galaxy s4 active",
    "galaxy i9190 / i9192 / i9195 galaxy s4 mini",
    "galaxy i9300 galaxy s3",
    "galaxy i8190 galaxy s3 mini",
    "galaxy i8200 galaxy s3 mini new",
    "galaxy s7562 galaxy trend lite",
    "galaxy i9070 galaxy s advance",
    "galaxy gt-i9082 galaxy grand",
    "galaxy samsung s7562 galaxy s duos",
    "galaxy s6102 galaxy y duos",
    "galaxy note 5",
    "galaxy n910h galaxy note 4",
    "galaxy n9000 / n9005 galaxy note 3",
    "galaxy n7500 / n7505 galaxy note 3 neo",
    "galaxy n7100 galaxy note 2",
    "galaxy n935 galaxy note fan edition",
    "galaxy n7000 galaxy note",
    "galaxy note edge n915f",
    "galaxy a9100 galaxy a9 pro (2016)",
    "galaxy a9000 galaxy a9 (2016)",
    "galaxy a530 galaxy a8 (2018)",
    "galaxy a810 galaxy a8 (2016)",
    "galaxy a730 galaxy a8+ (2018)",
    "galaxy a720 galaxy a7 (2017)",
    "galaxy a710f galaxy a7 (2016)",
    "galaxy a700h / a700f galaxy a7",
    "galaxy a6 (2018)",
    "galaxy a520 galaxy a5 (2017)",
    "galaxy a510f galaxy a5 (2016)",
    "galaxy a500h / a500f galaxy a5",
    "galaxy a320 galaxy a3 (2017)",
    "galaxy a310f galaxy a3 (2016)",
    "galaxy a300h / a300f galaxy a3",
    "galaxy j7 prime 2 (2018)",
    "galaxy g610f galaxy j7 prime (2016)",
    "galaxy g615 galaxy j7 max",
    "galaxy j701 galaxy j7 neo",
    "galaxy j7 (2018)",
    "galaxy j730 galaxy j7 (2017)",
    "galaxy j710f galaxy j7 (2016)",
    "galaxy j700h galaxy j7",
    "galaxy j600f galaxy j6 (2018)",
    "galaxy g570f galaxy j5 prime (2016)",
    "galaxy j510f galaxy j5 (2016)",
    "galaxy j500h galaxy j5",
    "galaxy j530 galaxy j5 (2017)",
    "galaxy j5 (2017)",
    "galaxy j4+ (2018)",
    "galaxy j400f galaxy j4 (2018)",
    "galaxy j330 galaxy j3 (2017)",
    "galaxy j320f galaxy j3 (2016)",
    "galaxy g532f galaxy j2 prime (2016)",
    "galaxy j260f galaxy j2 pro (2018)",
    "galaxy j2 core (2018)",
    "galaxy j200h galaxy j2 duos",
    "galaxy j2 (2016)",
    "galaxy j105h galaxy j1 mini / galaxy j1 nxt",
    "galaxy j120f galaxy j1 (2016)",
    "galaxy j110 galaxy j1 duos",
    "galaxy j1 duos sm-j100",
    "galaxy e2652 champ duos",
    "galaxy s7262 galaxy star plus",
    "galaxy g530h / g531h galaxy grand prime",
    "galaxy g360h / g361h galaxy core prime duos",
    "galaxy g355 galaxy core 2",
    "galaxy i9060 / i9082 galaxy grand neo / grand duos"
  ],
  "left1": [
    "galaxy i9023 nexus s",
    "galaxy a03 core",
    "galaxy a10 (a105f)",
    "galaxy a260f galaxy a2 core",
    "galaxy m01 core / a01 core"
  ],
  "zoom": [
    "galaxy c115 galaxy s5 zoom"
  ],
  "noteUltra": [
    "galaxy note 20 ultra"
  ],
  "square3": [
    "galaxy note 10 lite (a81)",
    "galaxy a22 5g"
  ],
  "notePlus": [
    "galaxy note 10 plus"
  ],
  "thin3": [
    "galaxy note 10",
    "galaxy a90",
    "galaxy a70 (a705f)",
    "galaxy a60 (a606f)",
    "galaxy a50 (a505f) / a50s / a30s",
    "galaxy a20s",
    "galaxy a11",
    "galaxy a8s",
    "galaxy a750 galaxy a7 (2018)",
    "galaxy m30",
    "galaxy m11"
  ],
  "pill2": [
    "galaxy a07",
    "galaxy a02",
    "galaxy a01",
    "galaxy a40 (a405f)",
    "galaxy a20 / a30",
    "galaxy a20e",
    "galaxy a10s",
    "galaxy a8 star (a9 star)",
    "galaxy a6s (2018)",
    "galaxy m20",
    "galaxy m10s",
    "galaxy m10",
    "galaxy m02",
    "galaxy m01",
    "galaxy m01s"
  ],
  "rings2": [
    "galaxy a06",
    "galaxy a05",
    "galaxy a04e",
    "galaxy a04"
  ],
  "rect2": [
    "galaxy a03"
  ],
  "rotate": [
    "galaxy a80"
  ],
  "quadL": [
    "galaxy a73 5g",
    "galaxy a72 4g / a72 5g",
    "galaxy a71",
    "galaxy a53 5g",
    "galaxy a52 4g / a52 5g",
    "galaxy a52s",
    "galaxy a51",
    "galaxy a33 5g",
    "galaxy a31",
    "galaxy a23 5g",
    "galaxy a23 4g",
    "galaxy a21s",
    "galaxy m51",
    "galaxy m31 prime",
    "galaxy m31s",
    "galaxy m31",
    "galaxy m21s"
  ],
  "quadSquare": [
    "galaxy a42 5g",
    "galaxy a22 4g",
    "galaxy a12",
    "galaxy m62",
    "galaxy m53 5g",
    "galaxy m33 5g",
    "galaxy m32",
    "galaxy m22",
    "galaxy m12 4g"
  ],
  "rings4": [
    "galaxy a32 (a326b) 5g",
    "galaxy a32 (a325f) 4g",
    "galaxy a13 4g"
  ],
  "thin4": [
    "galaxy a21",
    "galaxy a9 (2018)"
  ]
};
for (const [profile, names] of Object.entries(groups)) {
  for (const name of names) models.set(name, profiles[profile]);
}
export function samsungProfile(label) {
  return models.get(label.toLowerCase().replace(/^samsung +/, '').trim());
}
export function drawSamsung(c, profile, {block,lens,circle}) {
  if (profile.plate) block(c,...profile.plate);
  for (const [x,y,r=34] of profile.lenses) lens(c,x,y,r);
  if (profile.periscope) block(c,...profile.periscope);
  if (profile.sensor) circle(c,...profile.sensor,'#191c24');
  circle(c,...profile.flash,12,'#eadfc3');
}
