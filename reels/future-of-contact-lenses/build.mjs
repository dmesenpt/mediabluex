// Inlines three.js, fonts, audio and sources into one self-contained index.html
import{build}from'esbuild';import fs from'node:fs';
const src=f=>fs.readFileSync('src/'+f,'utf8'),b64=f=>fs.readFileSync(f).toString('base64');
const names=[...new Set([...(src('reel.js')+src('plates.js')).matchAll(/THREE\.([A-Za-z]\w*)/g)].map(m=>m[1]))];
fs.writeFileSync('.three-entry.js',`export{${names.join(',')}}from'three';`);
const out=await build({entryPoints:['.three-entry.js'],bundle:true,minify:true,format:'iife',globalName:'THREE',write:false,legalComments:'inline'});fs.rmSync('.three-entry.js');
const font=(fam,pkg)=>`@font-face{font-family:"${fam}";font-weight:100 900;font-display:block;src:url(data:font/woff2;base64,${b64(`node_modules/@fontsource-variable/${pkg}/files/${pkg}-latin-wght-normal.woff2`)}) format("woff2")}`;
const put=(h,k,v)=>h.split(k).join(v);let h=src('index.template.html');
h=put(h,'/*FONTS*/',font('Playfair Display','playfair-display')+font('Montserrat','montserrat'));
h=put(h,'/*THREE*/',out.outputFiles[0].text.replace(/<\/script/g,'<\\/script'));
h=put(h,'/*SHADERS*/',src('shaders.js'));h=put(h,'/*PLATES*/',src('plates.js'));h=put(h,'/*REEL*/',src('reel.js'));
h=put(h,'/*AUDIO*/',fs.existsSync('audio/mix.mp3')?'data:audio/mpeg;base64,'+b64('audio/mix.mp3'):'');
h=put(h,'/*MARK*/','data:image/webp;base64,'+b64('brand/logo-mark.webp'));h=put(h,'/*LOGO*/','data:image/webp;base64,'+b64('brand/logo-full.webp'));
fs.writeFileSync('index.html',h);console.log('index.html',(h.length/1e6).toFixed(2)+' MB');
