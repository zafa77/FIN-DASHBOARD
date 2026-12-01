'use strict';
const fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const transform=function(html,hash){
 html=html.replace(/\r\n?/g,"\n").replace(/<script\b[^>]*\bsrc=["']https?:\/\/[^>]*>[\s\S]*?<\/script>/gi,'<p class="small-note" style="padding:12px">Widget extern disponibil pe <a href="./index.html" target="_blank" rel="noopener noreferrer">terminalul public</a>.</p>').replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi,'<p>Calendarul extern este disponibil pe terminalul public.</p>');
 const start=html.indexOf('<details class="zq-setup" id="cfd-private-setup">'),end=html.indexOf('</details>',start)+10;
 if(start<0||end<10)throw Error("Missing private setup");
 html=html.slice(0,start)+`<details class="zq-setup" id="cfd-private-setup" open><summary>Conectează Capital.com · acces privat</summary><p id="cfd-feed-status" role="status">Introdu tokenul de acces Cloudflare.</p><form id="cfd-auth" class="zq-tools" autocomplete="off"><label for="cfd-gateway-token">ACCESS_TOKEN</label><input id="cfd-gateway-token" type="password" placeholder="Token Cloudflare, fără Bearer" autocomplete="off" spellcheck="false" required><button id="cfd-connect" type="submit">Conectează</button><button id="cfd-disconnect" type="button">Deconectează</button></form><p>Tokenul rămâne numai în memoria acestei pagini. Se șterge la închiderea sau reîncărcarea ei. Nu introduce parola sau cheia API Capital.com. Actualizare la 60 secunde; exclusiv uz personal.</p><a href="./index.html" target="_blank" rel="noopener noreferrer">Deschide terminalul public (TradingView, calendar)</a></details>`+html.slice(end);
 html=html.replace('<title>ZAFA MARKET REBORN</title>','<title>ZAFA MARKET REBORN · Privat</title>');
 const hashes=[...html.matchAll(/<script>([\s\S]*?)<\/script>/gi)].map(m=>"'sha256-"+hash(m[1])+"'");
 const csp=["default-src 'self'","script-src 'self' "+hashes.join(" "),"style-src 'self' 'unsafe-inline'","connect-src 'self' https://zafa-cfd-gateway.andreizamfirescu2502.workers.dev https://cdn.jsdelivr.net https://earthquake.usgs.gov https://api.twelvedata.com","img-src 'self' data:","font-src 'self' data:","frame-src 'none'","object-src 'none'","base-uri 'none'","form-action 'none'"].join("; ");
 return html.replace('<head>','<head>\n<meta name="zafa-private-mode" content="cloudflare">\n<meta name="referrer" content="no-referrer">\n<meta http-equiv="Content-Security-Policy" content="'+csp+'">');
};
const html=transform(fs.readFileSync(path.join(root,'index.html'),'utf8'),s=>crypto.createHash('sha256').update(s,'utf8').digest('base64'));
const file=path.join(root,'private.html');
if(process.argv.includes('--check')){if(!fs.existsSync(file)||fs.readFileSync(file,'utf8')!==html){console.error('Private dashboard out of sync: node scripts/build_private_dashboard.cjs');process.exit(1)}console.log('Private HTML and CSP verified')}else fs.writeFileSync(file,html);
