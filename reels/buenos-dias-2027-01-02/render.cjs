// Usage: NODE_PATH="$(npm root -g)" node render.cjs            full 22 s film -> historia-buenos-dias.mp4
//        NODE_PATH="$(npm root -g)" node render.cjs still dir t1 t2 ...
const{chromium}=require('playwright'),{spawn,execFileSync}=require('child_process'),path=require('path'),fs=require('fs');
const FPS=30,N=22*FPS,W=4,H=__dirname,T=path.join(H,'.frames');
const open=async()=>{const b=await chromium.launch({args:['--allow-file-access-from-files','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await b.newPage({viewport:{width:1080,height:1920}});p.on('pageerror',e=>{console.error(e);process.exit(1)});await p.goto('file://'+path.join(H,'index.html'));await p.waitForFunction('window.READY',null,{timeout:60000});return[b,p];};
(async()=>{if(process.argv[2]==='still'){const[b,p]=await open();for(const t of process.argv.slice(4)){await p.evaluate(t=>seek(t),+t);await p.screenshot({path:`${process.argv[3]}/s${t}.jpg`,type:'jpeg',quality:92});}return b.close();}
fs.mkdirSync(T,{recursive:true});const parts=[];let n=0;await Promise.all([...Array(W)].map(async(_,w)=>{const[b,p]=await open(),f=path.join(T,`p${w}.mp4`);parts[w]=f;
const e=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-c:v','mjpeg','-framerate',''+FPS,'-i','-','-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-preset','medium','-crf','17','-threads','1','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv',f],{stdio:['pipe','inherit','inherit']});
for(let i=Math.round(N*w/W);i<Math.round(N*(w+1)/W);i++){await p.evaluate(t=>seek(t),i/FPS);const s=await p.screenshot({type:'jpeg',quality:96});if(!e.stdin.write(s))await new Promise(r=>e.stdin.once('drain',r));if(++n%60===0)console.log(n+'/'+N);}
e.stdin.end();await new Promise(r=>e.on('close',r));await b.close();}));
fs.writeFileSync(path.join(T,'l.txt'),parts.map(f=>`file '${f}'`).join('\n'));
execFileSync('ffmpeg',['-v','error','-y','-f','concat','-safe','0','-i',path.join(T,'l.txt'),'-i',path.join(H,'musica.wav'),'-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','192k','-ar','48000','-t','22','-movflags','+faststart',path.join(H,'historia-buenos-dias.mp4')],{stdio:'inherit'});console.log('done');})();
