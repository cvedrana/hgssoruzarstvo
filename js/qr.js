"use strict";
/* QR enkoder: byte mode, razina Q, verzije 1-10. Bez vanjskih biblioteka. */

/* ---------- QR enkoder: byte mode, razina korekcije Q, verzije 1-10 ----------
   Provjereno dekodiranjem 90 generiranih kodova. Bez vanjskih biblioteka. */
function qrMatrix(text, forceMask){
  const DATA_CW=[13,22,34,48,62,76,88,110,132,154];
  const ECC_PB =[13,22,18,26,18,24,18,22,20,24];
  const BLOCKS =[[[1,13]],[[1,22]],[[2,17]],[[2,24]],[[2,15],[2,16]],
                 [[4,19]],[[2,14],[4,15]],[[4,18],[2,19]],
                 [[4,16],[4,17]],[[6,19],[2,20]]];
  const ALIGN  =[[],[6,18],[6,22],[6,26],[6,30],[6,34],
                 [6,22,38],[6,24,42],[6,26,46],[6,28,50]];
  const bytes=[];
  for(const ch of text){
    let cp=ch.codePointAt(0);
    if(cp<0x80)bytes.push(cp);
    else if(cp<0x800)bytes.push(0xC0|cp>>6,0x80|cp&63);
    else if(cp<0x10000)bytes.push(0xE0|cp>>12,0x80|cp>>6&63,0x80|cp&63);
    else bytes.push(0xF0|cp>>18,0x80|cp>>12&63,0x80|cp>>6&63,0x80|cp&63);
  }
  let ver=0;
  for(let v=1;v<=10;v++){const cb=v<10?8:16;
    if(DATA_CW[v-1]*8>=4+cb+bytes.length*8){ver=v;break;}}
  if(!ver)throw new Error("QR: predugačak sadržaj");
  const size=17+4*ver, cntBits=ver<10?8:16, totalData=DATA_CW[ver-1];
  const bits=[]; const push=(v,l)=>{for(let i=l-1;i>=0;i--)bits.push((v>>i)&1);};
  push(0b0100,4); push(bytes.length,cntBits); for(const b of bytes)push(b,8);
  const cap=totalData*8;
  for(let i=0;i<4&&bits.length<cap;i++)bits.push(0);
  while(bits.length%8)bits.push(0);
  const pad=[0xEC,0x11];
  for(let i=0;bits.length<cap;i++)push(pad[i%2],8);
  const dataCw=[];
  for(let i=0;i<bits.length;i+=8){let b=0;for(let j=0;j<8;j++)b=(b<<1)|bits[i+j];dataCw.push(b);}
  const EXP=new Array(512),LOG=new Array(256);
  for(let i=0,x=1;i<255;i++){EXP[i]=x;LOG[x]=i;x<<=1;if(x&0x100)x^=0x11D;}
  for(let i=255;i<512;i++)EXP[i]=EXP[i-255];
  const mul=(a,b)=>(a===0||b===0)?0:EXP[LOG[a]+LOG[b]];
  function genPoly(n){let g=[1];
    for(let i=0;i<n;i++){const ng=new Array(g.length+1).fill(0);
      for(let j=0;j<g.length;j++){ng[j]^=mul(g[j],1);ng[j+1]^=mul(g[j],EXP[i]);}g=ng;}
    return g;}
  function eccOf(block,n){const g=genPoly(n),r=block.concat(new Array(n).fill(0));
    for(let i=0;i<block.length;i++){const c=r[i];if(!c)continue;
      for(let j=0;j<g.length;j++)r[i+j]^=mul(g[j],c);}
    return r.slice(block.length);}
  const spec=BLOCKS[ver-1],eccN=ECC_PB[ver-1],dB=[],eB=[];let p=0;
  for(const [cnt,len] of spec)for(let i=0;i<cnt;i++){
    const blk=dataCw.slice(p,p+len);p+=len;dB.push(blk);eB.push(eccOf(blk,eccN));}
  const final=[],maxD=Math.max(...dB.map(b=>b.length));
  for(let i=0;i<maxD;i++)for(const b of dB)if(i<b.length)final.push(b[i]);
  for(let i=0;i<eccN;i++)for(const b of eB)final.push(b[i]);
  const m=[],res=[];
  for(let i=0;i<size;i++){m.push(new Array(size).fill(0));res.push(new Array(size).fill(false));}
  const setF=(r,c,v)=>{if(r<0||c<0||r>=size||c>=size)return;m[r][c]=v;res[r][c]=true;};
  function finder(r,c){for(let i=-1;i<8;i++)for(let j=-1;j<8;j++){
    const on=(i>=0&&i<=6&&(j===0||j===6))||(j>=0&&j<=6&&(i===0||i===6))||(i>=2&&i<=4&&j>=2&&j<=4);
    setF(r+i,c+j,on?1:0);}}
  finder(0,0); finder(0,size-7); finder(size-7,0);
  for(let i=8;i<size-8;i++){setF(6,i,i%2===0?1:0);setF(i,6,i%2===0?1:0);}
  const ac=ALIGN[ver-1];
  for(const r of ac)for(const c of ac){
    if((r<=8&&c<=8)||(r<=8&&c>=size-9)||(r>=size-9&&c<=8))continue;
    for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)
      setF(r+i,c+j,(Math.max(Math.abs(i),Math.abs(j))!==1)?1:0);}
  setF(size-8,8,1);
  for(let i=0;i<9;i++){res[8][i]=true;res[i][8]=true;}
  for(let i=0;i<8;i++){res[8][size-1-i]=true;res[size-1-i][8]=true;}
  if(ver>=7){
    let d=ver<<12;
    for(let i=17;i>=12;i--)if((d>>i)&1)d^=0x1F25<<(i-12);
    const vinfo=(ver<<12)|d;
    for(let i=0;i<18;i++){const bit=(vinfo>>i)&1,a=Math.floor(i/3),b=i%3;
      setF(size-11+b,a,bit);setF(a,size-11+b,bit);}}
  const grid=m.map(r=>r.slice());
  let idx=0,up=true;
  for(let col=size-1;col>0;col-=2){
    if(col===6)col--;
    for(let k=0;k<size;k++){
      const row=up?size-1-k:k;
      for(let s=0;s<2;s++){
        const cc=col-s;
        if(res[row][cc])continue;
        const bI=idx>>3,bit=7-(idx&7);
        grid[row][cc]=bI<final.length?((final[bI]>>bit)&1):0;
        idx++;}}
    up=!up;}
  const MASK=[(i,j)=>(i+j)%2===0,(i,j)=>i%2===0,(i,j)=>j%3===0,(i,j)=>(i+j)%3===0,
    (i,j)=>((i>>1)+Math.floor(j/3))%2===0,(i,j)=>(i*j)%2+(i*j)%3===0,
    (i,j)=>(((i*j)%2+(i*j)%3)%2)===0,(i,j)=>(((i+j)%2+(i*j)%3)%2)===0];
  function fmtBits(mask){
    const d=(0b11<<3)|mask; let r=d;
    for(let i=0;i<10;i++)r=(r<<1)^((r>>>9)*0x537);
    return ((d<<10)|r)^0x5412;}
  function applyFormat(g,mask){
    const f=fmtBits(mask);
    for(let i=0;i<15;i++){
      const bit=(f>>(14-i))&1;
      if(i<6)g[8][i]=bit;
      else if(i===6)g[8][7]=bit;
      else if(i===7)g[8][8]=bit;
      else if(i===8)g[7][8]=bit;
      else g[14-i][8]=bit;
      if(i<7)g[size-1-i][8]=bit;
      else g[8][size-15+i]=bit;}
    g[size-8][8]=1;}
  function penalty(g){
    let s=0;
    for(let i=0;i<size;i++)for(const line of [g[i],g.map(r=>r[i])]){
      let run=1;
      for(let j=1;j<size;j++){if(line[j]===line[j-1])run++;else{if(run>=5)s+=3+(run-5);run=1;}}
      if(run>=5)s+=3+(run-5);}
    for(let i=0;i<size-1;i++)for(let j=0;j<size-1;j++)
      if(g[i][j]===g[i][j+1]&&g[i][j]===g[i+1][j]&&g[i][j]===g[i+1][j+1])s+=3;
    const P1=[1,0,1,1,1,0,1,0,0,0,0],P2=[0,0,0,0,1,0,1,1,1,0,1];
    const chk=line=>{for(let j=0;j<=size-11;j++){let a=true,b=true;
      for(let k=0;k<11;k++){if(line[j+k]!==P1[k])a=false;if(line[j+k]!==P2[k])b=false;}
      if(a)s+=40;if(b)s+=40;}};
    for(let i=0;i<size;i++){chk(g[i]);chk(g.map(r=>r[i]));}
    let dark=0;for(let i=0;i<size;i++)for(let j=0;j<size;j++)dark+=g[i][j];
    s+=Math.floor(Math.abs(dark*100/(size*size)-50)/5)*10;
    return s;}
  let best=null,bestScore=Infinity;
  const lo=forceMask==null?0:forceMask, hi=forceMask==null?8:forceMask+1;
  for(let mask=lo;mask<hi;mask++){
    const g=grid.map(r=>r.slice());
    for(let i=0;i<size;i++)for(let j=0;j<size;j++)
      if(!res[i][j]&&MASK[mask](i,j))g[i][j]^=1;
    applyFormat(g,mask);
    const sc=penalty(g);
    if(sc<bestScore){bestScore=sc;best=g;}}
  return best;
}
function qr(text, cls){
  let mm;
  try{ mm=qrMatrix(text); }catch(e){ return `<div class="qr"></div>`; }
  const n=mm.length, q=4, tot=n+2*q;
  let p="";
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(mm[y][x])p+=`M${x+q} ${y+q}h1v1h-1z`;
  return `<svg class="${cls||"qr"}" role="img" aria-label="QR kôd" viewBox="0 0 ${tot} ${tot}" xmlns="http://www.w3.org/2000/svg"
    shape-rendering="crispEdges"><rect width="${tot}" height="${tot}" fill="#fff"/>
    <path d="${p}" fill="#000"/></svg>`;
}
