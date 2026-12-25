import { accessSync, constants, chmodSync, existsSync, readFileSync } from 'node:fs'
import { dirname, resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
const home = dirname(fileURLToPath(import.meta.url))
function command(name) {
  if (process.env[name.toUpperCase()]) return resolve(process.env[name.toUpperCase()])
  const bundled = join(home,'node_modules','@' + name + '-installer','darwin-arm64',name)
  if (!existsSync(bundled)) return name
  try {accessSync(bundled,constants.X_OK)} catch {chmodSync(bundled,0o755)}
  return bundled
}
export const ffmpeg=command('ffmpeg'), ffprobe=command('ffprobe')
export const inspect=file=>JSON.parse(execFileSync(ffprobe,['-v','error','-show_format','-show_streams','-of','json',file], {encoding:'utf8'}))
export const readConfig=file=>JSON.parse(readFileSync(file,'utf8'))
export const stamp=(seconds,decimals=3)=>{
  const base=10**decimals, t=Math.round(seconds*base)
  const parts=[Math.floor(t/base/3600),Math.floor(t/base/60)%60,Math.floor(t/base)%60]
  return parts.map(v=>String(v).padStart(2,'0')).join(':')+(decimals===2?'.':',')+String(t%base).padStart(decimals,'0')
}
export function split(text) {
  const words=text.trim().replace(/\s+/g,' ').split(' '), compact = words.join(' ')
  if (compact.length<=42) return [compact]
  let best = [compact], score = Infinity
  for(let i=1;i<words.length;i++){
    const a=words.slice(0,i).join(' '), b=words.slice(i).join(' ')
    const p=Math.max(a.length,b.length)-0.8*Number(/[.,!?]$/.test(a))
    if(p<score){score=p;best=[a,b]}
  }
  if(best.some(line=>line.length>48)) throw Error('Split this caption into two cues: '+compact)
  return best
}
