// Renders the film frame by frame to an Instagram-ready MP4. Usage: node render.mjs [out.mp4] [--fps 30] [--workers 4] [--q 1]
// Every frame is a pure function of time, so workers can render separate stretches. --mux reuses the last picture and only replaces the sound.
import {spawn,execFileSync} from 'node:child_process';import {createRequire} from 'node:module';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath,pathToFileURL} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url)),arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i>0?process.argv[i+1]:d;};
const out=process.argv[2]&&!process.argv[2].startsWith('--')?path.resolve(process.argv[2]):path.join(here,'future-of-contact-lenses.mp4');
const fps=+arg('fps',30),W=+arg('workers',4),q=arg('q','1'),DUR=45,N=DUR*fps,tmp=path.join(here,'.frames'),silent=path.join(tmp,'picture.mp4');
fs.mkdirSync(tmp,{recursive:true});
const ff=a=>execFileSync('ffmpeg',['-v','error','-y',...a],{stdio:'inherit'});
if(!process.argv.includes('--mux')){
  const {chromium}=createRequire(import.meta.url)('playwright');
  const parts=[],t0=Date.now();let done=0;
  await Promise.all([...Array(W)].map(async(_,w)=>{const a=Math.round(N*w/W),b=Math.round(N*(w+1)/W),file=path.join(tmp,`part${w}.mp4`);parts[w]=file;
    const br=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await br.newPage({viewport:{width:1080,height:1920}});
    p.on('pageerror',e=>{console.error(e);process.exit(1);});
    await p.goto(pathToFileURL(path.join(here,'index.html')).href+`?offline&record&q=${q}`);await p.waitForFunction('window.READY',null,{timeout:120000});
    const enc=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-c:v','mjpeg','-framerate',String(fps),'-i','-','-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-preset','medium','-crf','15','-threads','1','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv',file],{stdio:['pipe','inherit','inherit']});
    for(let i=a;i<b;i++){await p.evaluate(t=>REEL.seek(t),i/fps);const s=await p.screenshot({type:'jpeg',quality:97});if(!enc.stdin.write(s))await new Promise(r=>enc.stdin.once('drain',r));
      if(++done%60===0)console.log(`${done}/${N} frames, ${((Date.now()-t0)/1000).toFixed(0)} s`);}
    enc.stdin.end();await new Promise((r,j)=>enc.on('close',c=>c?j(Error('encoder '+c)):r()));await br.close();}));
  fs.writeFileSync(path.join(tmp,'list.txt'),parts.map(f=>`file '${f}'`).join('\n'));ff(['-f','concat','-safe','0','-i',path.join(tmp,'list.txt'),'-c','copy',silent]);
}
const wav=path.join(here,'audio/mix.wav');
ff(['-i',silent,...(fs.existsSync(wav)?['-i',wav,'-c:a','aac','-b:a','192k','-ar','48000']:[]),'-c:v','libx264','-preset','fast','-crf','19','-maxrate','12M','-bufsize','24M','-pix_fmt','yuv420p','-t',String(DUR),'-movflags','+faststart',out]);
console.log('wrote',out);
