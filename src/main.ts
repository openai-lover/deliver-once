import './style.css'
import './materials.css'
import {runs,order} from '../fixtures/order.ts'
import {count} from './reconcile.ts'
import measured from '../evidence/public/attestation.json'
const q=(s:string)=>document.querySelector<HTMLElement>(s)!
const evidence=document.querySelector<HTMLDialogElement>('.evidence')!
const report=document.querySelector<HTMLDialogElement>('.report')!
for(let row=0;row<25;row++){
 const path=document.createElementNS('http://www.w3.org/2000/svg','path')
 const y=row*3.9+8
 path.setAttribute('d','M-2 '+y+' C45 '+(y-55+row*2)+' 100 '+(y+31-row*3)+' 165 '+(y-13))
 q('.cover svg').append(path)
}
const headlines=['Two deposits. One order.','One payout. One pass.','Same notice. Same pass.','Paid twice.','No receipt. No pass.']
const details=[
 'Hinkal lets the shop confirm payment without a direct transfer between the two wallets.',
 'The shop matched two deposits to one payout and gave the reader one pass.',
 'The shop got the same notice again. It counted the payout only once.',
 'A third deposit paid for the book again. The shop flags the extra payment and keeps one pass.',
 'The payout notice says “paid”, but the shop has no receipt. The book stays locked.'
]
const nextNames=['','Repeat notice','Add a payment']
const delays=[0,6200,5600]
let step=0,playing=false,timer=0,remaining=0,deadline=0
function paint(){
 const totals=count(order,runs[step])
 document.querySelectorAll('dd').forEach((d,i)=>d.textContent=String(totals[i]))
 q('.book').classList.toggle('granted',totals[2]>0)
 q('.ticket').setAttribute('aria-hidden',String(totals[2]===0))
 q('.receipt').classList.toggle('warning',totals[3]>0||step===4)
 document.body.dataset.phase=String(step)
 q('.outcome h1').textContent=headlines[step]
 q('.outcome p').textContent=details[step]
 const next=q('[data-next]'),start=q('[data-run]')
 start.textContent=playing?'Pause':step===0?'Replay this order':step>=3?'Replay':'Resume'
 next.textContent=nextNames[step]||'Next step'
 next.hidden=step===0||step>=3
 next.toggleAttribute('disabled',next.hidden)
 q('[data-restart]').hidden=step===0
 q('[data-fault]').textContent=step===4?'Restore receipt proof':'Remove receipt proof'
 q('[data-fault]').setAttribute('aria-pressed',String(step===4))
 q('.book').setAttribute('aria-label',(next.hidden?start.textContent:next.textContent)+' for Reading the tide')
}
function pause(){
 if(!playing)return
 clearTimeout(timer)
 remaining=Math.max(1,deadline-performance.now())
 playing=false
 paint()
}
function advance(index:number,play:boolean,resume=false){
 clearTimeout(timer)
 step=index
 playing=play&&step>0&&step<3
 if(!resume)remaining=delays[step]??0
 if(playing){
  deadline=performance.now()+remaining
  timer=window.setTimeout(()=>advance(step+1,true),remaining)
 }
 paint()
}
q('[data-run]').onclick=()=>playing?pause():step===0||step>=3?advance(1,true):advance(step,true,true)
q('[data-next]').onclick=()=>advance(step+1,false)
q('[data-restart]').onclick=()=>advance(0,false)
q('[data-fault]').onclick=()=>advance(step===4?1:4,false)
q('[data-repeat-notice]').onclick=()=>advance(2,false)
q('[data-evidence]').onclick=()=>{
 pause()
 evidence.querySelectorAll('details').forEach(d=>d.open=false)
 evidence.showModal()
 evidence.scrollTop=0
}
q('[data-close]').onclick=()=>evidence.close()
q('.book').onclick=()=>q(q('[data-next]').hidden?'[data-run]':'[data-next]').click()
q('.sample').onclick=()=>{pause();report.showModal()}
q('#done').onclick=()=>report.close()
q('#evidence').innerHTML=`
<p><b>Simulated order. No mainnet payment.</b> We did not obtain a live quote or receive a payout. All order data is invented.</p>
<h3>What the shop checks</h3>
<p>Hinkal supplies payout records in this design. The shop matches each to a final credit before granting access. A repeat notice grants nothing. A separate payment needs review, with no automatic refund.</p>
<details><summary>Hinkal hardware check on hold</summary>
<p>${measured.at.slice(0,19)} UTC. The Google signature and image digest matched. The hardware claim was <code>${measured.hardwareReported}</code>. The reference expected <code>${measured.hardwareExpected}</code>.</p></details>
<details><summary>BNB mainnet metadata</summary>
<p>The signed token catalog lists USDC. Two RPC providers reported matching contract code hashes, symbols and decimals at block 141,571,194. Only the API catalogs carry the Hinkal signature.</p></details>
<details><summary>Access and privacy limits</summary>
<p>The local test checks a signed device challenge before first access and reopening. The provider and store can see order information. Observers may still infer links from timing or amounts.</p>
<p>Recompute with <code>npm run verify:case</code>.</p></details>`
paint()

import {orderControl} from './check-chain.ts'
const inspect=document.querySelector<HTMLButtonElement>('[data-verify-now]')!
const result=q('[data-verify-result]')
const seal=document.querySelector<HTMLDialogElement>('#decision')!
q('[data-dismiss]').onclick=()=>seal.close()
inspect.onclick=async()=>{
 pause()
 seal.showModal()
 inspect.disabled=true
 result.textContent='Checking signatures…'
 result.removeAttribute('data-error')
 result.dataset.state='checking'
 try{
  const {meta,passes}=await orderControl()
  result.textContent='BNB '+meta.symbol+' · '+meta.decimals+' decimals match both nodes · '+passes+' sample pass · Second order blocked.'
  result.dataset.state='measured'
 }catch{
  result.setAttribute('data-error','')
  result.dataset.state='inconclusive'
  result.textContent='Check incomplete. Payment remains on hold.'
 }finally{inspect.disabled=false}
}


const tools=document.querySelector('details')!
tools.ontoggle=()=>{if(tools.open)pause()}
function closeTools(){
 tools.open=false
 tools.querySelector('summary')!.focus({preventScroll:true})
}
tools.addEventListener('click',event=>{
 if(event.target instanceof Element&&event.target.closest('button'))closeTools()
})
document.addEventListener('click',event=>{
 if(tools.open&&event.target instanceof Node&&!tools.contains(event.target))tools.open=false
})
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&tools.open)closeTools()
})
