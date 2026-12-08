"use strict";
/* Izgled: tamni je osnovni, svijetli je za jako sunce, a "Kao mobitel" prati postavku uređaja.
   Učitava se u <head>, prije crtanja, da stranica ne bljesne u krivoj boji. Izbor se pamti na uređaju. */
const IZGLEDI = {tamni: "Tamni", svijetli: "Svijetli, za sunce", sustav: "Kao mobitel"};
function izgled(){ try{ return IZGLEDI[localStorage.getItem("oruzarna_izgled")] ? localStorage.getItem("oruzarna_izgled") : "tamni"; }catch(e){ return "tamni"; } }
function primijeniIzgled(){
  const i = izgled(), svijetli = i === "svijetli" || (i === "sustav" && matchMedia("(prefers-color-scheme: light)").matches);
  document.documentElement.dataset.tema = svijetli ? "svijetla" : "tamna";
  const m = document.querySelector('meta[name="theme-color"]');
  if(m) m.content = svijetli ? "#F2F4EF" : "#101713";
}
function postaviIzgled(i){ try{ localStorage.setItem("oruzarna_izgled", i); }catch(e){} primijeniIzgled(); }
primijeniIzgled();
matchMedia("(prefers-color-scheme: light)").addEventListener("change", primijeniIzgled);
