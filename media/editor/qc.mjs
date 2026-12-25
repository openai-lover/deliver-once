import { readFileSync, writeFileSync, mkdirSync, openSync, closeSync, readSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync, execFileSync } from 'node:child_process'
import { ffmpeg, inspect, readConfig, stamp, split } from './shared.mjs'

export function qc(cwd,plan) {
  const name=join(cwd,'pitch.mp4'), data=inspect(name)
  const video=data.streams.find(s=>s.codec_type==='video'), audio=data.streams.find(s=>s.codec_type==='audio')
  const target = Math.round(plan.duration*30), duration=Number(data.format.duration)
  const header=Buffer.alloc(2048), fd=openSync(name,'r')
  readSync(fd,header);closeSync(fd)
  const decode=spawnSync(ffmpeg,['-nostdin','-hide_banner','-nostats','-v','info','-xerror','-i',name,'-vf','blackdetect=d=0.10:pic_th=0.86:pix_th=0.06',...(audio?['-af','silencedetect=n=-52dB:d=1.0,volumedetect']:[]),'-f','null','-'],{encoding:'utf8'})
  const lines=decode.stderr.split('\n')
  if(decode.status!==0) throw Error(decode.stderr)
  const black=lines.filter(line=>line.includes('black_start:')).map(l=>l.split('] ').pop())
  const silent=lines.filter(line=>line.includes('silence_')).map(l=>l.split('] ').pop())
  const peak=lines.find(line=>line.includes('max_volume:'))?.split('max_volume: ').pop()
  const srt=readFileSync(join(cwd,'captions.en.srt'),'utf8').trim().split(/\n\n/)
  const srtOK=srt.length===plan.captions.length && plan.captions.every(([a,b,text],i)=>srt[i]===String(i+1)+'\n'+stamp(a)+' --> '+stamp(b)+'\n'+split(text).join('\n'))
  const checks={fullDecode:decode.status===0,expectedDuration:Math.abs(duration-plan.duration)<0.05,expectedFrames:Number(video.nb_frames)===target,hd:video.width===1920 && video.height===1080,h264:video.codec_name==='h264',chrominance:video.pix_fmt==='yuv420p',fps:video.avg_frame_rate==='30/1',fastStart:header.includes('moov') && (!header.includes('mdat')||header.indexOf('moov')<header.indexOf('mdat')),srtMatchesTimeline:srtOK,noBlackIntervals:!black.length,audioLevel:!audio||(Number.parseFloat(peak)>-52 && Number.parseFloat(peak)<0.1)}
  const frames=plan.checks||[1,plan.duration/2,plan.duration-.2]
  const files=[]
  mkdirSync(join(cwd,'review'),{recursive:true})
  for (const t of frames) {
    const file='review/'+String(t).padStart(3,'0')+'s.jpg'
    execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-y','-ss',String(t),'-i',name,'-frames:v','1','-q:v','2',file],{cwd})
    files.push(file)
  }
  const report={checks,duration,frameCount:Number(video.nb_frames),frameRate:video.avg_frame_rate,sizeBytes:Number(data.format.size),video:video.codec_name,pixelFormat:video.pix_fmt,resolution:[video.width,video.height],audio:audio?{codec:audio.codec_name,duration:audio.duration,peak,silentIntervals:silent}:'Silent captioned edition',blackIntervals:black,cues:srt.length,reviewFrames:files,scope:'Full stream decode, timestamp and format checks. Inspect review frames for content and caption alignment.'}
  writeFileSync(join(cwd,'qc.json'),JSON.stringify(report,null,2)+'\n')
  console.log(JSON.stringify(report))
  if(!Object.values(checks).every(Boolean)) throw Error('Media checks failed. Inspect qc.json')
  return report
}
if(resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const plan=readConfig(process.argv[2]); qc(dirname(resolve(process.argv[2])),plan)
}
