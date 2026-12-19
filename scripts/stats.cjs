// Render the public profile statistics. Usage: node stats.cjs input.json stats.png
const fs = require('node:fs');
const sharp = require('sharp');
const { weeks, asOf, languages, originalRepos } = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));

const daily = new Map();
for (const day of weeks.flat()) {
  if (!day || day.date > asOf) continue;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day.date) || !Number.isFinite(Date.parse(day.date)) ||
      !Number.isSafeInteger(day.count) || day.count < 0) throw Error('Invalid calendar day');
  daily.set(day.date, day.count);
}
const dates = [...daily.keys()].sort();
if (!dates.length) throw Error('Empty contribution calendar');
let total = 0, active = 0, best = 0, streak = 0, previous = null;
for (const d of dates) {
  const n = daily.get(d);
  total += n;
  if (n === 0) continue;
  active++;
  const date = Date.parse(d);
  streak = date - previous === 86400000 ? streak + 1 : 1;
  best = Math.max(streak, best);
  previous = date;
}

// The repo language endpoint reports bytes. Always keep the original denominator.
const pairs = Object.entries(languages)
  .filter(([,n]) => Number.isFinite(n) && n > 0)
  .sort(([ka, a], [kb, b]) => b - a || ka.localeCompare(kb));
const sum = xs => xs.reduce((s,[,n]) => s+n, 0);
const bytes = sum(pairs);
const rows = pairs.length <= 4 ? pairs : [...pairs.slice(0,3), ['Other', sum(pairs.slice(3))]];
const palette = ['#63efd9', '#ffbe69', '#b499ff', '#ff86af'];
const white = '#f5f5ff', muted = '#b5bee0', mint = palette[0], amber = palette[1];
const xml = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const pct = n => n === bytes ? '100%' : 100*n/bytes < .1 ? '<0.1%' :
  100*n/bytes > 99.9 ? '>99.9%' : (100*n/bytes).toFixed(1)+'%';
const fit = (s, limit) => s.length <= limit ? s : s.slice(0,limit-1)+'…';
let out = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="238" viewBox="0 0 1080 238">
<defs>
  <linearGradient id="night" x2=".86" y2="1">
    <stop stop-color="#101830"/><stop offset=".68" stop-color="#161f40"/><stop offset="1" stop-color="#242451"/>
  </linearGradient>
  <clipPath id="bar"><rect x="580" y="85" width="470" height="24" rx="6"/></clipPath>
  <clipPath id="city"><rect x="1" y="1" width="528" height="236" rx="18"/></clipPath>
</defs>`;
function box(x,y,w,h,color,rx=0) {
  out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}" rx="${rx}"/>`;
}
function text(x,y,s,size,color=white,weight=400,align='start',mono=false) {
  const font = mono ? 'DejaVu Sans Mono, Consolas, monospace' : 'DejaVu Sans, Arial, sans-serif';
  out += `<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" font-weight="${weight}" text-anchor="${align}" fill="${color}">${xml(s)}</text>`;
}
function sprite(x,y,scale,color,pattern) {
  pattern.forEach((row,j) => [...row].forEach((pixel,i) => {
    if (pixel !== '.') box(x+i*scale, y+j*scale, scale, scale, color);
  }));
}
function star(x,y,c,r=3) {
  box(x-r,y,3*r,r,c); box(x,y-r,r,3*r,c);
}
for (const x of [1,551]) {
  out += `<rect x="${x}" y="1" width="528" height="236" rx="18" stroke="#384571" stroke-width="2" fill="url(#night)"/>`;
  for (const [dx,y] of [[20,70],[289,14],[493,68],[444,17],[352,57],[502,178],[120,179],[236,76],[469,216]]) {
    box(x+dx,y,2,2,'#526298');
  }
}
// A small skyline echoes the city in the profile header.
out += '<g clip-path="url(#city)">';
for (let i=0;i<12;i++) {
  const x = 316+19*i, h = [10,16,12,22,12,30,22,34,54,25,48,33][i];
  box(x,238-h,18,h,'#383a74');
  box(x+3,234-h,12,4,'#383a74');
  if (h>40) {
    box(x+9,222-h,2,12,'#766aaa');
    box(x+8,220-h,4,4,'#fa879e');
  }
  for (let j=0;j<3;j++) for (let k=0;k*7<h-6;k++) {
    if ((i+2*j+3*k)%5<2) box(x+3+j*5,242-h+k*7,3,3,
      (i+j+k)%7===3 ? '#ffc178' : '#7774bf');
  }
}
out += '</g>';
star(426,183,amber); star(377,197,'#9da5ed',2);
star(491,43,'#af95ff',4); star(452,32,amber); star(468,53,'#7de1ee',2);
sprite(31,30,3,mint,['.......##','.......##','.......##','....##.##','....##.##','.##.##.##','.##.##.##','.##.##.##','.##.##.##']);
text(76,53,'Contributions',27,white,700);
// Match the pixel lettering of the banner, even when the runner has no custom fonts.
const numbers = [
  '01110/11011/11011/11011/11011/11011/01110',
  '00110/01110/00110/00110/00110/00110/01111',
  '11110/00011/00011/01110/11000/11000/11111',
  '11110/00011/00011/01110/00011/00011/11110',
  '11011/11011/11011/11111/00011/00011/00011',
  '11111/11000/11000/11110/00011/00011/11110',
  '01110/11000/11000/11110/11011/11011/01110',
  '11111/00011/00011/00110/01100/01100/01100',
  '01110/11011/11011/01110/11011/11011/01110',
  '01110/11011/11011/01111/00011/00011/01110'
];
function metric(center,n,label,tint) {
  const digits = String(n);
  const w = Math.min(6,Math.floor(144/(digits.length*6-1)));
  if (w<4) {
    text(center,126,digits,Math.min(36,202/digits.length),tint,700,'middle');
  } else {
    let x = Math.round(center-w*(digits.length*6-1)/2);
    for (const digit of digits) {
      const pattern = numbers[digit].replaceAll('0','.').split('/');
      sprite(x,Math.round(110-w*3.5),w,'#3e457f',pattern);
      sprite(x,Math.round(107-w*3.5),w,tint,pattern);
      x += 6*w;
    }
  }
  text(center,163,label,label.length>12?18:19,white,400,'middle');
}
box(175,91,2,68,'#354267'); box(350,91,2,68,'#354267');
metric(92,total,'Total',mint);
metric(263,active,'Active days',amber);
metric(439,best,'Longest streak','#c6aeff');
text(31,212,dates[0]+'  –  '+dates.at(-1),18,muted,400,'start',true);
sprite(579,30,3,amber,['...#....#...','..#......#..','.##......##.','##........##','#..........#','##........##','.##......##.','..#......#..','...#....#...']);
sprite(593,30,3,amber,['..#','..#','..#','.#.','.#.','.#.','#..','#..','#..']);
text(628,53,'Languages',27,white,700);
text(1050,51,originalRepos+' non-fork repo'+(originalRepos===1?'':'s'),18,muted,400,'end');
box(580,85,470,24,'#37436c',6);
if (bytes>0) {
  out += '<g clip-path="url(#bar)">';
  let cursor=580;
  const dividers=[];
  rows.forEach(([,n],i) => {
    const width = 470*n/bytes;
    box(cursor,85,width,24,palette[i]); cursor+=width;
    if (i<rows.length-1 && width>4) dividers.push(cursor);
  });
  for (const x of dividers) box(x-1,85,2,24,'#15203a');
  out += '</g>';
  rows.forEach(([name,n],i) => {
    const x=580+(i%2)*248,y=154+Math.floor(i/2)*45;
    box(x,y-14,14,14,palette[i],3);
    const label=fit(name,12);
    text(x+25,y,label,label.length>10?16:19,white,500);
    text(x+222,y,pct(n),19,muted,400,'end',true);
  });
} else {
  text(580,170,'No public language data',21,muted);
}
out += '</svg>';
async function render() {
  await sharp(Buffer.from(out)).png().toFile(process.argv[3]);
  if (!process.argv[4]) return;
  // Use the same vector art on narrow screens, stacked at a legible scale.
  const mobile = out.replace('width="1080" height="238" viewBox="0 0 1080 238"',
     'width="530" height="494" viewBox="0 0 530 494"')
    .replace('</defs>', '<clipPath id="top"><rect width="530" height="238"/></clipPath>'+
      '<clipPath id="bottom"><rect x="550" width="530" height="238"/></clipPath></defs><g id="panels">')
    .replace('</svg>', '</g><g transform="translate(-550,256)" clip-path="url(#bottom)"><use xlink:href="#panels"/></g></svg>')
    .replace('<svg xmlns=', '<svg xmlns:xlink="http://www.w3.org/1999/xlink" xmlns=');
  await sharp(Buffer.from(mobile)).png().toFile(process.argv[4]);
}
render().catch(e => { console.error(e); process.exitCode=1; });
