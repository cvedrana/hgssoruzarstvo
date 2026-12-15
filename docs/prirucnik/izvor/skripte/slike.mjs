import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: 800, height: 600 } });
const D = new URL('./slike/', import.meta.url).pathname;
const slika = async (ime, svg) => { await p.setContent(`<body style="margin:0">${svg}</body>`); await p.screenshot({ path: D + ime, type: 'jpeg', quality: 85 }); };
// oprema na polici: kolut užeta i kaciga (crtež)
await slika('oprema.jpg', `<svg width="800" height="600" xmlns="http://www.w3.org/2000/svg"><rect width="800" height="600" fill="#c9c2b3"/>
 <rect y="420" width="800" height="30" fill="#7a5c3c"/><rect y="450" width="800" height="150" fill="#a8a092"/>
 ${[0,1,2,3,4,5].map(i=>`<ellipse cx="260" cy="330" rx="${150-i*16}" ry="${88-i*9}" fill="none" stroke="#1f5fa8" stroke-width="13"/>`).join('')}
 <path d="M500 410 Q500 250 620 250 Q740 250 740 410 Z" fill="#e94b2b"/><rect x="490" y="400" width="260" height="20" rx="8" fill="#333"/>
 <text x="400" y="560" font-family="Arial" font-size="30" text-anchor="middle" fill="#333">ilustracija, nije prava fotografija</text></svg>`);
await slika('proizvod.jpg', `<svg width="800" height="600" xmlns="http://www.w3.org/2000/svg"><rect width="800" height="600" fill="#f2f2ee"/>
 <rect x="230" y="210" width="340" height="190" rx="40" fill="#2b2b2b"/><circle cx="400" cy="305" r="70" fill="#ddd"/><circle cx="400" cy="305" r="45" fill="#fff6c8"/>
 <path d="M140 300 Q140 120 400 120 Q660 120 660 300" fill="none" stroke="#e0a100" stroke-width="26"/>
 <text x="400" y="520" font-family="Arial" font-size="30" text-anchor="middle" fill="#555">ilustracija proizvoda</text></svg>`);
await slika('racun.jpg', `<svg width="800" height="600" xmlns="http://www.w3.org/2000/svg"><rect width="800" height="600" fill="#6b6f73"/>
 <rect x="250" y="40" width="300" height="520" fill="#fbfbf7"/>
 <text x="400" y="100" font-family="Courier New" font-size="26" text-anchor="middle">BENZINSKA POSTAJA</text>
 ${['Eurodizel  32,5 L','','UKUPNO      48,10 EUR','','gotovina','(primjer računa)'].map((t,i)=>`<text x="275" y="${180+i*44}" font-family="Courier New" font-size="24">${t}</text>`).join('')}</svg>`);
await b.close();
