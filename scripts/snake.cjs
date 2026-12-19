// Usage: node snake.cjs calendar.json snake.gif   (Node.js only)
// Calendar columns are Sunday–Saturday; one glowing tile per active day.
const fs = require('node:fs');
const {weeks, asOf} = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
if (!weeks?.length) throw new Error('Missing contribution calendar');
const columns = weeks.length === 1 && weeks[0].length > 7
  ? Array.from({length:53}, (_,i) => weeks[0].slice(7*i,7*i+7)) : weeks.slice(-53);
const W = 1080, H = 232, pitch = 19, X = 46, Y = 85;
const cells = [], food = [], byWeek = Array.from({length:53}, () => []);
for (let week=0; week<53; week++) for (let day=0; day<7; day++) {
  const d = columns[week]?.[day];
  if (!d || asOf && d.date > asOf) continue;
  if (!Number.isSafeInteger(d.count) || d.count<0) throw new Error('Invalid daily count');
  const index = {week, day, x:X+pitch*week, y:Y+pitch*day, level:d.level||1};
  cells.push(index);
  if (d.count>0) {food.push(index); byWeek[week].push(day)}
}
if (!cells.length) throw new Error('No valid dates');

// Plan a continuous non-intersecting path. Sweep adjacent occupied columns
// in alternating directions, with scenic detours over long empty runs.
const route = [];
let x = -16, y = 3;
function add(xx, yy) {
  while (x<xx) route.push([++x,y]);
  while (y!==yy) {y+=Math.sign(yy-y);route.push([x,y])}
}
let bend=4, detour=0;
for (let i=0; i<53; i++) {
  if (byWeek[i].length===0) {
    if (i>=bend && i<51 && !byWeek[i+1]?.length) {
      const ys = [0,5,1,6,2,5,0,4];
      let next = ys[detour++ % ys.length];
      if (Math.abs(next-y)<3) next = y<3 ? 6 : 0;
      add(i,next); bend=i+6;
    }
    continue;
  }
  let end=i;
  while (byWeek[end+1]?.length) end++;
  let from = y<3 ? 0:6;
  if (byWeek[i].length===1 && end===i) {
    // A single target needs no full-column sweep.
    const target = byWeek[i][0];
    add(i-1,target); add(i,target);
  } else {
    add(i-1,from);
    for (let j=i;j<=end;j++) { from=6-from; add(j,from) }
  }
  bend=end+5;
  i=end;
}
add(71,y);
for (const f of food) {
  f.step = route.findIndex(([a,b]) => a===f.week && b===f.day);
  if (f.step<0) throw new Error('Route missed a day');
}
food.sort((a,b)=>a.step-b.step);
const palette = [
  '000000','101830','121b36','151e3e','182043','1b2148','1d224c','202452',
  '384571','29385c','28365b','304168','24315a','354873','1d2a4a','42548a',
  '040e25','272345','5d488e','896bbc','b499ff','d7bdff','ff89ae','ffb674',
  'ffdb70','fff7c3','ffffff','e5f7ff','65f8df','42d5c2','31acae','3286aa',
  '499bd9','69cef5','6593e0','6260bb','5658ab','746bdb','8a82ed','a599ff',
  'f88379','d75768','4b497f','626eaa','b4c0eb','197085','b2fff1','6180af',
  '5e4481','92508d','fa9185','7278b4','d49e72','7164ae','92c6ff','ffcc87',
  '182849','31325b','413a6b','d6abe6','303366','1c2142','29326c','3b3e7b'
];
const img = new Uint8Array(W*H);
const {min,max,abs,round,floor,sin,PI} = Math;
function box(x,y,w,h,col) {
  const left=max(x,0),right=min(x+w,W);
  if (left>=right) return;
  for(let j=max(y,0);j<min(y+h,H);j++) img.fill(col,j*W+left,j*W+right);
}
function rect(x,y,w,h,r,col) {
  box(x,y+r,w,h-r*2,col);
  for(let j=0;j<r;j++) {
    const dx=round(r-Math.sqrt(r*r-(r-j-.5)**2));
    box(x+dx,y+j,w-2*dx,1,col);box(x+dx,y+h-j-1,w-2*dx,1,col);
  }
}
function star(x,y,r,col) {
  box(x-r,y-1,r*2+2,2,col); box(x-1,y-r,2,2*r+2,col);
  if(r>3) box(x-2,y-2,4,4,25);
}
const font = {
  A:'0e11111f111111', B:'1e11111e11111e', C:'0f10101010100f',
  E:'1f10101e10101f', I:'1f04040404041f', K:'11121418141211',
  N:'11191915131311', O:'0e11111111110e', R:'1e11111e141211',
  S:'0f10100e01011e', T:'1f040404040404', U:'1111111111110e',
  0:'0e11131519110e',1:'040c040404040e',2:'0e11010204081f',
  3:'1e01010601011e',4:'02060a121f0202',5:'1f10101e01011e',
  6:'0e10101e11110e',7:'1f010204080808',8:'0e11110e11110e',9:'0e11110f01010e',
  '/':'01010204081010',' ':'00000000000000'
};
function text(s,x,y,scale,col) {
  for(const ch of s){
    for(let row=0;row<7;row++) {
      const mask=parseInt(font[ch].slice(row*2,row*2+2),16);
      for(let i=0;i<5;i++) if(mask&(16>>i)) box(x+i*scale,y+row*scale,scale,scale,col);
    }
    x+=scale*6;
  }
}
function gem(x,y,k) {
  const col=[24,20,33,28,24][k]||24;
  rect(x-9,y-9,18,18,5,52);
  rect(x-9,y-9,18,15,5,col);
  box(x-5,y-7,8,3,25); box(x-7,y-5,3,5,25);
  box(x+4,y+2,3,3,23);
}
rect(0,0,W,H,18,8);
rect(2,2,W-4,H-4,16,1);
for(let i=0;i<7;i++) box(2,22+27*i,W-4,27,i+1);
rect(2,H-39,W-4,37,16,7);
// Small arcade controller, matching the three research icons.
rect(31,25,40,22,8,20); rect(31,31,12,20,5,20); rect(59,31,12,20,5,20);
box(36,34,12,4,16); box(40,30,4,12,16); box(55,36,5,5,28);box(61,30,5,5,24);
text('CONTRIBUTION',87,29,3,43); text('SNAKE',321,29,3,42);
text('CONTRIBUTION',87,27,3,27); text('SNAKE',321,27,3,28);
for(const [sx,sy,k,r] of [[437,39,20,4],[479,23,34,1],[535,47,15,1],[565,35,21,3],
  [736,43,37,4],[752,22,44,1],[806,34,55,3],[677,29,15,1],[629,41,47,1]]) star(sx,sy,r,k);
for(let i=0;i<36;i++) box(438+(i*103)%385,14+(i*239)%42,2,2,8);
const digits=max(2,String(food.length).length), right=1048-(digits*2+3)*18;
gem(right-25,38,4);
text(' / '+String(food.length).padStart(digits,'0'),right+digits*18,27,3,44);
for (const day of cells) {
  rect(day.x-7,day.y-7,15,15,3,14);
  rect(day.x-7,day.y-7,15,13,3,9);
}
const base=img.slice();
function at(t) {
  const i=floor(t), f=t-i;
  const [x,y]=route[max(0,i)], [a,b]=route[min(route.length-1,max(0,i+1))];
  return [round(X+pitch*(x+(a-x)*f)), round(Y+pitch*(y+(b-y)*f))];
}
function snake(step,n,clock) {
  const len=8+min(6,n);
  const color=[28,28,29,29,30,33,33,32,34,38,37,20,20,21,21];
  // Sub-cell sampling keeps the body continuous around corners.
  const segments=[];
  for(let j=len*4; j>=0; j--) {
    const [x,y]=at(step-j/4), k=round(j/4), r=round(min(10,4+(len-j/4)*2));
    segments.push({x,y,k,r,j});
    rect(x-r-2,y-r-1,2*r+5,2*r+5,r+1,16);
  }
  for(const {x,y,k,r} of segments) {
    rect(x-r,y-r,2*r+1,2*r+1,r, k<4 ? 45:k<8 ? 31:35);
  }
  for(const {x,y,k,r} of segments) {
    rect(x-r,y-r,2*r+1,2*r-2,r-1,color[k]);
  }
  for(const {x,y,k,r,j} of segments) {
    if(j%4===0 && r>=6) rect(x-4,y-5,6,4,2,k<4?46:k<8?54:21);
  }
  const [x,y]=at(step), [ax,ay]=at(step-.45);
  const up=y<ay, down=y>ay, look=up?-2:down?2:0;
  const blink=clock%67===65 || clock%67===66;
  if(clock%24<8 && !up && !down) {
    const d=clock%24<6?10:5;
    box(x+15,y+3,d,3,22);box(x+15+d,y+1,4,2,22);box(x+15+d,y+6,4,2,22);
  }
  rect(x-17,y-16,36,34,12,16);
  rect(x-14,y-14,31,29,11,30);
  rect(x-14,y-14,31,26,11,28);
  rect(x-8,y+4,23,9,4,46);
  box(x-8,y-12,10,3,46);
  for (const dx of [-6,7]) {
    if (blink) { box(x+dx,y,6,2,16); continue }
    rect(x+dx,y-7+look,6,10,3,16);
    box(x+dx+2,y-6+look,3,3,26);
  }
  box(x-10,y+3,6,3,22);box(x+11,y+3,5,3,22);
  box(x+1,y+5,6,2,16);box(x,y+3,2,2,16);box(x+6,y+3,2,2,16);
}
function draw(step,clock) {
  img.set(base);
  let eaten=0;
  for(const f of food) {
    if(step>=f.step) {eaten++; continue}
    const phase=clock*.11+f.week*.7+f.day;
    gem(f.x,f.y,f.level);
    if(sin(phase)>.55) star(f.x+6,f.y-7,3,26);
  }
  text(String(eaten).padStart(digits,'0'),right,27,3,24);
  snake(step,eaten,clock);
  for(const f of food) {
    const age=step-f.step;
    if(age<0 || age>2.6) continue;
    const r=12+age*10;
    for(let i=0;i<6;i++) {
      const a=2*PI/6*i+age*.21;
      const x=f.x+round(r*Math.cos(a)), y=f.y+round(r*sin(a)*.78);
      star(x,y,max(1,round(5-age*1.6)),[25,24,22,28,24,21][i]);
    }
  }
  // Clip the moving sprite to the panel; corners stay transparent.
  for(let j=58;j<226;j++) {
    img.set(base.subarray(j*W,j*W+12),j*W);
    img.set(base.subarray((j+1)*W-12,(j+1)*W),(j+1)*W-12);
  }
}

// GIF89a with shared palette and transparent deltas. Only the current
// and previous canvas are kept in memory, even for a full calendar.
const file=fs.openSync(process.argv[3],'w');
const write=bytes=>fs.writeSync(file,Buffer.from(bytes));
const word=n=>[n&255,n>>>8];
write('GIF89a');
write([...word(W),...word(H),0xf5,0,0]);
write(Buffer.from(palette.join(''),'hex'));
write([33,255,11]);write('NETSCAPE2.0');write([3,1,0,0,0]);
function encode(pixels) {
  const data=[];
  let width=7,dict=new Map(),next=66,acc=0,bits=0;
  function put(n) {
    acc|=n<<bits; bits+=width;
    while(bits>=8){data.push(acc&255);acc>>>=8;bits-=8}
  }
  put(64);
  let prefix=pixels[0];
  for(let i=1;i<pixels.length;i++) {
    const p=pixels[i],key=prefix*64+p,match=dict.get(key);
    if(match!==undefined){prefix=match;continue}
    put(prefix);
    if(next===4096){put(64);width=7;next=66;dict.clear()}
    else {if(next===1<<width)width++;dict.set(key,next++)}
    prefix=p;
  }
  put(prefix);
  if(next===1<<width && width<12) width++;
  put(65);
  if(bits) data.push(acc&255);
  const b=Buffer.alloc(data.length+Math.ceil(data.length/255)+1);
  let p=0;
  for(let i=0;i<data.length;i+=255) {
    const size=min(255,data.length-i);
    b[p++]=size;for(let j=0;j<size;j++) b[p++]=data[i+j];
  }
  write(b);
}
let previous;
function frame(delay) {
  let x=0,y=0,w=W,h=H;
  if(previous) {
    let right=-1,bottom=-1;
    x=W; y=H;
    for(let i=0;i<img.length;i++) if(img[i]!==previous[i]) {
      const u=i%W,v=floor(i/W);
      x=min(x,u); y=min(y,v); right=max(right,u); bottom=max(bottom,v);
    }
    if(right<0) return;
    w=right-x+1; h=bottom-y+1;
  }
  const delta=new Uint8Array(w*h);
  for(let v=0;v<h;v++) for(let u=0;u<w;u++){
    const k=(y+v)*W+x+u;
    if(!previous||img[k]!==previous[k])delta[v*w+u]=img[k];
  }
  write([33,249,4,5,...word(delay),0,0,44,...word(x),...word(y),...word(w),...word(h),0,6]);
  encode(delta);previous=img.slice();
}
// Start on a fully visible snake whenever the first active day allows it.
const start=11, end=route.length-1, span=end-start;
const rate=span<130?4:span<220?2:1;
const offset=min(15,food.length?max(4,food[0].step-start-2):15);
for(let t=0;t<span*rate;t++) {
  const phase=(t+offset*rate)%(span*rate);
  const step=start+phase/rate;
  draw(step,phase); frame(rate===4?4:5);
}
write([59]);fs.closeSync(file);
console.log('Snake:',cells.length,'calendar days,',food.length,'active days,',fs.statSync(process.argv[3]).size,'bytes');
