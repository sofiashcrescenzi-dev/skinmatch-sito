// IL CODICE DI AMAZON ARRIVA CON LA PERSONA (2/1/2027, il PO: i clic che Amazon ci conta sono quasi tutti di robot).
//
// ⚠️ PERCHE. I robot leggono la pagina e aprono i link che trovano. Le regole di Amazon vietano di nascondere da dove parte e dove
// porta il link, quindi niente rinvii nostri: nella pagina il link di Amazon è scritto SENZA codice, e questo script lo completa
// appena una persona ci arriva sopra, col dito, col mouse o con la tastiera. Chi tocca apre sempre il link intero.
// ⚠️ MAI SCRIVERE «tag=» IN UN LINK DI AMAZON, nemmeno nei dati: lo script lo aggiunge a tutti, anche a quelli nati dopo (il prezzo
// di Amazon arriva quando la pagina è già aperta). Un link che il codice ce l'ha già resta com'è.
// ⚠️ IN CIMA AL BODY, scritto nella pagina: deve funzionare prima di React, se no il primo tocco veloce perderebbe la commissione.
const TAG = 'skinmatchit-21';

const SCRIPT = `(function(){
function f(e){
if(e.isTrusted===false||navigator.webdriver)return;
var a=e.target&&e.target.closest&&e.target.closest('a[href]');
if(!a||a.href.indexOf('https://www.amazon.it/')!==0||/[?&]tag=/.test(a.href))return;
var p=a.href.split('#');
a.href=p[0]+(p[0].indexOf('?')<0?'?':'&')+'tag=${TAG}'+(p[1]?'#'+p[1]:'');
}
['pointerover','pointerdown','touchstart','mousedown','focusin','keydown','contextmenu','click','auxclick'].forEach(function(t){
document.addEventListener(t,f,{capture:true,passive:true});
});
})();`;

export default function CodiceAmazon() {
  return <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />;
}
