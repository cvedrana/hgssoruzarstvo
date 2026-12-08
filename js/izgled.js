"use strict";
/* Izgled: tamni je osnovni, svijetli je za jako sunce, a "Kao mobitel" prati postavku uređaja.
   Učitava se u <head>, prije crtanja, da stranica ne bljesne u krivoj boji. Izbor se pamti na uređaju. */
const IZGLEDI = {tamni: "Tamni", svijetli: "Svijetli, za sunce", sustav: "Kao mobitel"};
function izgled(){ try{ return IZGLEDI[localStorage.getItem("oruzarna_izgled")] ? localStorage.getItem("oruzarna_izgled") : "tamni"; }catch(e){ return "tamni"; } }
function primijeniIzgled(){
  const i = izgled(), svijetli = i === "svijetli" || (i === "sustav" && matchMedia("(prefers-color-scheme: light)").matches);
  document.documentElement.dataset.tema = svijetli ? "svijetla" : "tamna";
  const m = document.querySelector('meta[name="theme-color"]');
  if(m) m.content = svijetli ? "#E3E9E0" : "#0A0F0C";   // boja neba iza zaglavlja
}
function postaviIzgled(i){ try{ localStorage.setItem("oruzarna_izgled", i); }catch(e){} primijeniIzgled(); }
/* Gumb u izborniku: mijenja izgled i oznaku na gumbima, bez ponovnog crtanja izbornika. */
function odaberiIzgled(b, i){
  postaviIzgled(i);
  b.parentNode.querySelectorAll("button").forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", String(x === b)); });
}
primijeniIzgled();
const IZGLED_MQ = matchMedia("(prefers-color-scheme: light)");
if(IZGLED_MQ.addEventListener) IZGLED_MQ.addEventListener("change", primijeniIzgled);
else if(IZGLED_MQ.addListener) IZGLED_MQ.addListener(primijeniIzgled);   // Safari stariji od 14
