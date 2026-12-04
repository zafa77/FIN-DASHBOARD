/* ZAFA entry routing: a fresh visit to the site root opens the Dragon Dynasty landing.
 * The dashboard stays reachable: any #route, ?terminal, or navigation from another ZAFA page keeps it.
 * Only index.html at the root is affected; private.html and every other page are untouched. */
(function(w){
 'use strict';
 function shouldRoute(loc,referrer){
  var p=loc.pathname||'';
  if(!/\/(index\.html)?$/.test(p))return false;
  if(loc.hash&&loc.hash!=='#')return false;
  if(/[?&]terminal\b/.test(loc.search||''))return false;
  try{if(referrer&&new URL(referrer).origin===loc.origin)return false}catch(e){}
  return true;
 }
 if(typeof module!=='undefined')module.exports={shouldRoute:shouldRoute};
 if(w&&w.location&&shouldRoute(w.location,w.document&&w.document.referrer))w.location.replace(w.location.pathname.replace(/index\.html$/,'')+'dynasty.html');
})(typeof window!=='undefined'?window:null);
