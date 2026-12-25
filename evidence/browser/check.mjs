import {chromium} from 'playwright-core'
import {readFileSync,readdirSync,existsSync,mkdirSync,writeFileSync,statSync} from 'node:fs'
import {resolve,join,extname} from 'node:path'
import {createHash} from 'node:crypto'
import {createServer} from 'node:http'
import {setTimeout as delay} from 'node:timers/promises'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../../',import.meta.url))
const axe=fileURLToPath(new URL('./node_modules/axe-core/axe.min.js',import.meta.url))
const projects=['deliver-once']
const choices=projects
const viewports=[[1440,900],[1280,720],[390,844],[360,800]]
const markers={
 'deliver-once':['Same update. No new pass.','One pass. Review the extra payment.','No receipt. No pass.']
}
const reversal={'deliver-once':21}
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.wasm':'application/wasm','.woff2':'font/woff2','.txt':'text/plain','.webp':'image/webp','.jpg':'image/jpeg'}
const sorted=x=>[...x].sort((a,b)=>a-b)
const digest=x=>createHash('sha256').update(x).digest('hex')
const saveJson=(file,value)=>writeFileSync(file,JSON.stringify(value,null,2)+'\n')
async function run(browser,slug){
 if(!projects.includes(slug))throw Error('Unexpected project')
 const cwd=root,dir=join(cwd,'dist'),dest=join(cwd,'evidence/browser/recheck')
 if(!existsSync(join(dir,'index.html')))throw Error('No dist/index.html')
 const cfg=existsSync(join(cwd,'vercel.json'))?JSON.parse(readFileSync(join(cwd,'vercel.json'),'utf8')):{}
 const headers=(cfg.headers||[]).filter(r=>r.source==='/(.*)').flatMap(r=>r.headers)
 const input=readdirSync(dir,{recursive:true}).filter(f=>statSync(join(dir,f)).isFile()).sort().map(f=>[f,digest(readFileSync(join(dir,f)))])
 const report={slug,start:new Date().toISOString(),browser:'Google Chrome '+browser.version(),runtime:process.version,platform:process.platform+'-'+process.arch,source:'Isolated loopback server, production dist, browser profile without authentication. Key actions and SDK calls not requested.',headers:headers.map(x=>x.key),indexHash:digest(readFileSync(join(dir,'index.html'))),filesHash:digest(JSON.stringify(input)),capture:'Full-page screenshots at each CSS viewport. A paused browser clock advances only the replay timeline during captures. Performance samples use a separate page with a real clock.',reversalSeconds:reversal[slug]||21,views:[],errors:[],blockedExternal:0,httpErrors:[],warnings:[]}
 const server=createServer((req,res)=>{
  const rel=new URL(req.url,'http://localhost').pathname
  if(rel==='/favicon.ico'){res.writeHead(204);return res.end()}
  const full=resolve(dir,'.'+(rel==='/'?'/index.html':rel))
  if(!full.startsWith(dir+'/')||!existsSync(full)||!statSync(full).isFile()){res.writeHead(404);return res.end()}
  for(const h of headers)res.setHeader(h.key,h.value)
  res.setHeader('Content-Type',mime[extname(full)]||'application/octet-stream')
  res.setHeader('Cache-Control','no-store')
  res.end(readFileSync(full))
 })
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const url='http://127.0.0.1:'+server.address().port
 const contexts=[]
 async function make(width,height,opts={}){
  const ctx=await browser.newContext({viewport:{width,height},locale:'en-US',timezoneId:'UTC',serviceWorkers:'block',...opts})
  contexts.push(ctx)
  await ctx.route('**/*',r=>{
   if(r.request().url().startsWith(url+'/'))return r.continue()
   report.blockedExternal++
   return r.abort()
  })
  const page=await ctx.newPage()
  page.setDefaultTimeout(4500)
  page.on('pageerror',err=>report.errors.push({width,kind:err.name}))
  page.on('console',msg=>{if(['warning','error'].includes(msg.type())){
   const label=msg.text().slice(0,100).replace(/https?:[^ ]+/g,'(url)').replace(/[A-Za-z0-9=_-]{30,}/g,'(redacted)')
   const dest=msg.type()==='warning'?report.warnings:report.errors
   if(dest.length<30)dest.push({width,label})
  }})
  page.on('response',r=>{if(r.status()>=400)report.httpErrors.push(r.status())})
  return page
 }
 async function init(page){
  await page.goto(url,{waitUntil:'load'})
  await page.locator('[data-run]').first().waitFor()
  await page.evaluate(()=>document.fonts.ready)
  await delay(120)
 }
 async function overflow(page){
  return await page.evaluate(()=>{
   const root=document.documentElement
   const elements=[...document.querySelectorAll('button,code,strong,h1,h2,h3,dialog,a,main,table,pre,article,td,dd,dt')].filter(e=>e.getBoundingClientRect().width>1)
   const clipped=elements.filter(e=>e.scrollWidth>e.clientWidth+3&&e.clientWidth>0&&!['visible','auto','scroll'].includes(getComputedStyle(e).overflowX)).map(e=>e.localName+(e.id?'#'+e.id:''))
   const smallTargets=elements.filter(e=>e.matches('button,a')&&(e.getBoundingClientRect().width<24||e.getBoundingClientRect().height<24)).length
   return {docWidth:root.scrollWidth,docHeight:root.scrollHeight,overflowPx:Math.max(0,root.scrollWidth-innerWidth),clipped,smallTargets}
  })
 }
 try{
  mkdirSync(dest,{recursive:true})
  const perf=await make(1280,720)
  await init(perf)
  await perf.evaluate(()=>{
   window.samples=[]
   window.addEventListener('click',evt=>{
    const target=evt.target.closest('[data-run]')
    if(!target||!evt.isTrusted)return
    const before=document.body.innerText
    const start=performance.now()
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
     const changed=before!==document.body.innerText
     window.samples.push({ms:+(performance.now()-start).toFixed(2),changed})
    }))
   },true)
  })
  const click=(page,which)=>page.locator('[data-'+which+']').first().click()
  for(let i=0;i<30;i++){
   if(i)await click(perf,'restart')
   await click(perf,'run')
   await perf.waitForFunction(n=>window.samples.length>=n,i+1,{timeout:3500})
  }
  const samples=await perf.evaluate(()=>window.samples)
  const times=sorted(samples.filter(r=>r.changed).map(r=>r.ms))
  const n=times.length
  report.feedback={scope:'Local input feedback only, separate from SDK latency. Trusted click capture to second animation frame with changed visible page text, repeat via Restart. First sample is first interaction after load.',attempted:samples.length,success:n,failed:samples.length-n,first:samples[0],medianMs:n?+(n%2?times[(n-1)/2]:(times[n/2]+times[n/2-1])/2).toFixed(2):null,p95Ms:n?times[Math.ceil(.95*n)-1]:null,samples}
  await perf.context().close()
  for(const [width,height] of viewports){
   const page=await make(width,height)
   const view={width,height,states:[]}
   report.views.push(view)
   const now=Date.now()
   await page.clock.install({time:new Date(now)})
   await page.clock.pauseAt(new Date(now+1000))
   await init(page)
   await page.clock.runFor(230)
   let initialText='',previousText=''
   async function capture(state,marker){
    await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}))
    const file=width+'x'+height+'-'+state+'.png'
    await page.screenshot({path:join(dest,file),animations:'disabled',fullPage:true})
    const body=(await page.locator('body').innerText()).replace(/\s+/g,' ').trim()
    if(state==='initial')initialText=body
    const expected=markers[slug]?.[marker]
    const result={state,file,...await overflow(page),changedFromPrior:previousText?previousText!==body:null,matchesExpected:expected?body.toLowerCase().includes(expected.toLowerCase()):null}
    view.states.push(result)
    previousText=body
   }
   await capture('initial')
   await click(page,'run')
   await page.clock.runFor(report.reversalSeconds*1000)
   await capture('reversal',0)
   await page.clock.runFor((47-report.reversalSeconds)*1000)
   await capture('final',1)
   await click(page,'fault')
   await page.clock.runFor(500)
   await capture('fault',2)
   await click(page,'evidence')
   await page.clock.runFor(500)
   view.evidenceVisible=await page.locator('[data-close]').first().isVisible()
   await capture('evidence')
   await click(page,'close')
   await click(page,'restart')
   await page.clock.runFor(500)
   view.restartRestoresText=initialText===(await page.locator('body').innerText()).replace(/\s+/g,' ').trim()
   await page.context().close()
  }
  const keyboard=await make(640,360,{deviceScaleFactor:2,reducedMotion:'reduce'})
  await init(keyboard)
  let presses=0
  for(;presses<24;presses++){
   if(await keyboard.evaluate(()=>document.activeElement?.matches('[data-run]')))break
   await keyboard.keyboard.press('Tab')
  }
  const isRun=await keyboard.evaluate(()=>document.activeElement?.matches('[data-run]'))
  const prior=await keyboard.locator('body').innerText()
  if(isRun)await keyboard.keyboard.press('Enter')
  await delay(200)
  report.keyboard={tabCount:presses,runFocused:isRun,enterChangedText:isRun&&prior!==await keyboard.locator('body').innerText(),reducedMotion:await keyboard.evaluate(()=>matchMedia('(prefers-reduced-motion:reduce)').matches),activeAnimations:await keyboard.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running').length)}
  report.zoom={scope:'200% layout equivalent at 1280×720 by halving the CSS viewport and doubling DPR. Browser UI zoom not toggled.',...await overflow(keyboard)}
  await keyboard.screenshot({path:join(dest,'reflow-200.png'),fullPage:true,animations:'disabled'})
  await keyboard.reload()
  await keyboard.locator('[data-run]').first().waitFor()
  report.hardReload=await keyboard.locator('[data-run]').first().isVisible()
  await keyboard.context().close()
  const ax=await make(1280,720)
  await ax.addInitScript({path:axe})
  await init(ax)
  const scan=()=>ax.evaluate(async()=>{
   const result=await window.axe.run(document,{runOnly:{type:'rule',values:['color-contrast','button-name','document-title','html-has-lang','aria-dialog-name','duplicate-id-aria','image-alt','label','link-name','region','target-size','viewport-large'] .filter(name=>window.axe.getRules().some(q=>q.ruleId===name))}})
   const compact=v=>({rule:v.id,impact:v.impact,nodes:v.nodes.slice(0,10).map(n=>n.target.join(' ')),total:v.nodes.length})
   return {passRules:result.passes.map(v=>v.id),violations:result.violations.map(compact),incomplete:result.incomplete.map(compact)}
  })
  report.axe={version:await ax.evaluate(()=>window.axe.version),initial:await scan()}
  await click(ax,'fault')
  report.axe.fault=await scan()
  await click(ax,'evidence')
  report.axe.evidence=await scan()
  await ax.context().close()
  report.end=new Date().toISOString()
  saveJson(join(dest,'report.json'),report)
  const problems=report.views.flatMap(v=>v.states.filter(s=>s.overflowPx||s.clipped.length||s.matchesExpected===false||s.changedFromPrior===false).map(s=>[v.width,s.state,s.overflowPx,s.clipped,s.matchesExpected,s.changedFromPrior]))
  const summary={slug,samples:n,median:report.feedback.medianMs,p95:report.feedback.p95Ms,errors:report.errors.length,httpErrors:report.httpErrors,blocked:report.blockedExternal,keyboard:report.keyboard,zoomOverflow:report.zoom.overflowPx,problems,accessibility:[...new Set(Object.values(report.axe).flatMap(x=>x?.violations?.map(z=>z.rule)||[]))],restart:report.views.every(v=>v.restartRestoresText)}
  console.log(JSON.stringify(summary))
  saveJson(join(dest,'summary.json'),summary)
 }catch(e){
  console.log(slug,'check stopped',e.message.slice(0,420))
  saveJson(join(dest,'partial.json'),report)
  process.exitCode=1
 }finally{
  await Promise.all(contexts.map(c=>c.close().catch(()=>{})))
  server.close()
 }
}
const browser=await chromium.launch({channel:'chrome'})
try{
 for(const slug of choices)try{await run(browser,slug)}catch(e){console.log(slug,e.message);process.exitCode=1}
}finally{await browser.close()}
