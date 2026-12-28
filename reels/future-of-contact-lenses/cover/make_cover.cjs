// Writes reel-cover.png and reel-cover.jpg (1080x1920). Usage: NODE_PATH="$(npm root -g)" node cover/make_cover.cjs
const {chromium}=require('playwright'),path=require('path'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:1080,height:1920}});
await p.goto(pathToFileURL(path.join(__dirname,'cover.html')).href);await p.evaluate(()=>document.fonts.ready);
await p.screenshot({path:path.join(__dirname,'reel-cover.png')});await p.screenshot({path:path.join(__dirname,'reel-cover.jpg'),type:'jpeg',quality:95});await b.close();})();
