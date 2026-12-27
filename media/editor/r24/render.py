"""Compose a 30fps recorded product demo with an English voiceover, a signed-off
cue sheet and a high-contrast open caption track. Inputs remain independent."""
from pathlib import Path as P
import sys,subprocess as sp,os,shutil,json,hashlib,math,struct,wave,datetime,textwrap
from PIL import ImageFont
import numpy as np
w=P(os.environ.get('FILM_WORK','work/r24'))
ff=os.environ.get('FFMPEG','work/media-tools/node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg')
probe=os.environ.get('FFPROBE','work/media-tools/node_modules/@ffprobe-installer/darwin-arm64/ffprobe')
fontbase=os.environ.get('FONTDIR','/System/Library/Fonts/Supplemental')
def read(path):return json.loads(path.read_text())
def write(p,d):p.write_text(json.dumps(d,indent=2,ensure_ascii=False)+'\n')
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def tc(a):return '%d:%02d:%02d.%02d'%(a//3600,a//60%60,a%60,round(a*100)%100)
def st(a):return '0'+tc(a).replace('.',',')+'0'
def stamp(a):return '%02d:%02d'%(a//60,a%60)
def run(*cmd):sp.run([ff,'-nostdin','-v','error','-y',*map(str,cmd)],check=True)
def inspect(f):return json.loads(sp.check_output([probe,'-v','error','-show_streams','-show_format','-of','json',str(f)]))
def hue(hex):return '&H'+''.join([hex[j:j+2] for j in [4,2,0]])+'&'
def font(size,bold=True):return ImageFont.truetype(fontbase+('/Arial Bold.ttf' if bold else '/Arial.ttf'),size)
def fit(t,size,width,lines=4):
 while size>=18:
  f=font(size);out=['']
  for word in t.split():
   tnew=(out[-1]+' '+word).strip()
   if f.getlength(tnew)>width and out[-1]:out.append(word)
   else:out[-1]=tnew
  if len(out)<=lines and all(f.getlength(l)<=width for l in out):return size,'\n'.join(out)
  size-=1
 raise ValueError(t)
def make(i,preview=False):
 cap=w/'capture'/f'{i}.mp4';log=read(cap.with_suffix('.json'))
 d=read(w/'editor'/f'{i}.json');wr=read(w/'editor'/'wrapped'/f'{i}.json');ch=d['chapters']
 duration=len(ch)*9
 assert len(ch)==len(wr) and duration==log['seconds']==(180 if i==2 else 135)
 assert log['ok'] and not log['errors'] and log['frameCount']==duration*30
 name=d['title'];app=d['app'];slug=log['n']
 assert app==log['origin']+'/'
 base=w/'work'/str(i);base.mkdir(parents=True,exist_ok=True)
 out=w/'films'/str(i);out.mkdir(parents=True,exist_ok=True)
 dark,hi=[('0B2927','87E8BD'),('0B1B42','92C1FF'),('073129','F8D489'),('071C49','8EBEFF'),('290F1D','FFD190'),('0D0C25','9AF4E1'),('0C2253','98C4FF'),('19133E','BCA7FF'),('082D2F','F3C179')][i-1]
 white='FFFFFF';muted='CAD4E2'
 lines=['''[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 2
ScaledBorderAndShadow: yes
[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Clean,Arial,32,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,7,0,0,0,1
[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text''']
 def ev(a,b,style,t,l=3):
  lines.append(f'Dialogue: {l},{tc(a)},{tc(b)},Clean,,0,0,0,,{{'+style+'}'+t.replace('\n',r'\N'))
 def words(a,b,x,y,t,size,color=white,align=7,bold=True,shift=0,fade=True,spacing=0):
  an=rf'\an{align}\fs{size}\b{int(bold)}\1c{hue(color)}\fsp{spacing}'
  an+=rf'\move({x},{y+shift},{x},{y},0,340)' if shift else rf'\pos({x},{y})'
  if fade:an+=r'\fad(175,110)'
  ev(a,b,an,t)
 def rect(a,b,x,y,width,height,color,opacity='00',ext=''):
  ev(a,b,rf'\an7\pos({x},{y})\p1\1c{hue(color)}\1a&H{opacity}&'+ext,f'm 0 0 l {width} 0 {width} {height} 0 {height}',1)
 # A continuous 16:9 screen recording sits above the spoken text.
 end=duration-8.7
 words(0,end,1574,48,d['sponsor'],31,hi,bold=True,fade=False)
 sz,t=fit(name,36,290,3)
 words(0,end,1574,98,t,sz+2,fade=False)
 rect(0,end,1574,247,306,2,muted,'BA')
 rect(0,duration,0,864,1920,216,'0C111C')
 rect(0,duration,0,1072,1920,8,hi,'C8')
 rect(0,duration,0,1072,1920,8,hi,ext=rf'\fscx0\t(0,{duration*1000},\fscx100)')
 cues=[];textbody=[];srt=[]
 for j,(scene,caption) in enumerate(zip(ch,wr)):
  a=j*9;b=a+9
  assert max(map(len,caption.splitlines()))<=42 and len(caption.splitlines())<=2
  assert ' '.join(caption.split())==' '.join(scene['caption'].split())
  if j<len(ch)-1:
   words(a,b,1574,292,f'{j+1:02}  /  {len(ch):02}',26,hi,spacing=1.4)
   size,heading=fit(scene['heading'],49,290,4)
   words(a,b,1572,357,heading,size+2,shift=11)
   n,kind=fit(scene['kind'],29,298,3)
   words(a,b,1574,716,kind,n+2,muted,bold=False)
   for h in range(len(ch)):
    bw=305//len(ch)
    rect(a,b,1575+h*bw,808,bw-4,6,hi,'00' if h<=j else 'BB')
  else:
   rect(end,duration,0,0,1920,864,dark,ext=r'\fad(280,0)')
   words(end+.25,duration,960,209,d['sponsor'],36,hi,8,shift=8)
   words(end+.28,duration,960,296,name,93,white,8,shift=13)
   words(end+.42,duration,960,475,app,49,hi,8,False,shift=10)
   words(end+.55,duration,960,621,'Try  “'+d['action']+'”',41,white,8)
  words(a+.18,b-.16,960,966,caption,53,white,5,False,shift=5)
  srt.append(f'{j+1}\n{st(a+.18)} --> {st(b-.16)}\n'+caption+'\n')
  cues.append(dict(start=a,end=b,heading=scene['heading'],evidence=scene['kind'],caption=scene['caption']))
  textbody.append(f"**{stamp(a)} · {scene['heading']}**  \n{scene['caption']}  \n_{scene['kind']}_")
 ass=base/'annotations.ass';ass.write_text('\n'.join(lines)+'\n')
 filt='scale=1536:864:flags=lanczos,pad=1920:1080:0:0:0x'+dark+',setsar=1,ass='+str(ass)
 if preview:
  for sec in [2,24,71,duration-6]:
   run('-ss',sec,'-i',cap,'-vf',f'setpts=PTS+{sec}/TB,'+filt+',scale=960:-2','-frames:v',1,base/f'{sec}.jpg')
  return
 parts=[];vols=[]
 for k in range(len(ch)//5):
  wavepath=next((w/'sound'/f'{i}-{k}').glob('*.wav'))
  assert wavepath.stat().st_size>0
  with wave.open(str(wavepath),'rb') as wh:
   sr=wh.getframerate()
   assert wh.getsampwidth()==2 and wh.getnframes()==45*sr
   x=np.frombuffer(wh.readframes(wh.getnframes()),dtype='<i2').astype('f').reshape(-1,wh.getnchannels()).mean(axis=1)/32768
  for j in range(5):
   start=9*j*sr;z=x[start:start+9*sr].copy()
   if i==3 and k==2 and j==3:z[round(2.75*sr):round(3.75*sr)]=0
   rms=np.sqrt(np.mean(z.reshape(900,-1)**2,axis=1));nz=np.flatnonzero(rms>.009)
   if len(nz)<35:raise ValueError(('silent',i,k,j))
   lev=float(20*np.log10(np.sqrt(np.mean(rms[nz]**2))))
   t=np.linspace(0,1,int(sr*.01));z[:len(t)]*=t;z[-len(t):]*=t[::-1]
   gain=np.clip(-18-lev,-6,9)
   parts.append(z*10**(gain/20))
   vols.append([k*5+j,round(lev,1),int(nz[0]),int(nz[-1]),round(gain,1)])
 sound=base/'narration.wav'
 with wave.open(str(sound),'wb') as f:
  f.setparams((1,2,sr,0,'NONE','NONE'));f.writeframes((np.clip(np.concatenate(parts),-.99,.99)*32767).astype('<i2').tobytes())
 write(base/'voice-levels.json',vols)
 print(i,'audio',[(v[0],v[2],v[3]) for v in vols if v[2]<8 or v[3]>886],flush=True)
 film=out/'pitch.mp4'
 run('-i',cap,'-i',sound,'-filter_threads',3,'-vf',filt,'-af','highpass=f=65,alimiter=limit=0.85:level=0:attack=4:release=60','-t',duration,'-r',30,'-c:v','libx264','-threads',5,'-preset','veryfast','-crf',16,'-pix_fmt','yuv420p','-c:a','aac','-ar',48000,'-b:a','160k','-movflags','+faststart','-metadata','title='+name+' | '+d['sponsor']+' demo','-metadata:s:a:0','language=eng',film)
 run('-ss',1,'-i',film,'-frames:v',1,out/'thumbnail.png')
 (out/'captions.en.srt').write_text('\n'.join(srt))
 (out/'script.en.md').write_text('# '+name+'\n\n'+('\n\n'.join(textbody))+'\n\n[Try the app]('+app+')\n')
 write(out/'timeline.json',dict(title=name,sponsor=d['sponsor'],duration=duration,fps=30,url=app,chapters=cues,action=d['action']))
 write(out/'capture.json',{'timingNotes':log.get('warnings',[])}|{key:log[key] for key in ['origin','seconds','width','height','fps','frameCount','start','ok','errors']}|{'sourceSHA256':sha(cap),'actions':[{k:x[k] for k in ['at','action','x','y'] if k in x} for x in log['actions'] if 'action' in x]})
 m=inspect(film);v,a=m['streams']
 bits=film.read_bytes()
 checks={'duration':abs(float(m['format']['duration'])-duration)<.01,'codec':v['codec_name']=='h264' and a['codec_name']=='aac','frames':int(v['nb_frames'])==duration*30 and v['r_frame_rate']=='30/1','resolution':(v['width'],v['height'],v['pix_fmt'])==(1920,1080,'yuv420p'),'fastStart':0<bits.find(b'moov')<bits.find(b'mdat'),'openCaptions':len(cues)==duration//9,'sourceRecorded':bool(log['ok'])}
 run('-xerror','-threads',3,'-i',film,'-map','0:v','-map','0:a','-f','null','-')
 checks['decoded']=True
 write(out/'qc.json',dict(seconds=duration,sha256=sha(film),bytes=len(bits),checks=checks))
 assert all(checks.values()),(checks,m['format']['duration'])
 scope=read(w/'hq'/f'{i}.json')['scope']
 (out/'README.md').write_text(f"""# {name} · English product demo

[Watch the {stamp(duration)} film]({app}pitch.mp4) · [Open the app]({app}) · [Transcript](script.en.md) · [Subtitles](captions.en.srt)

{scope}

The first 45 seconds show one continuous browser recording. The remaining scenes follow the checks and controls on the live site. The status label describes the source of each result. The last scene gives the site address and starting action. All spoken narration is synthetic English from OpenAI Sound. No background music is used.

The recording log is in [capture.json](capture.json). See [timeline.json](timeline.json) for the chapter boundaries and [qc.json](qc.json) for the export checks. The original raw capture and private speech files stay with the editor. For a new cut, supply the matching capture, script and narration inputs to the [render script](editor/r24/render.py) and run `python3 media/editor/r24/render.py {i}` with FILM_WORK, FFMPEG, FFPROBE and FONTDIR set for the editing environment. Earlier editing sources document earlier editions.
""")
 shutil.copyfile(__file__,out/'render.py')
 print(i,name,len(bits),'verified',flush=True)
if __name__=='__main__':
 for arg in sys.argv[1:]:make(int(arg.strip('p')),arg.startswith('p'))
