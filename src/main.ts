import './style.css'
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
const headlines=['Two deposits. How many passes?','One payout. One pass.','Same update. No new pass.','One pass. Review the extra payment.','No receipt. No pass.']
const details=['The reader paid in two parts. When should the store unlock the report?','Two deposits funded one confirmed credit in this example.','Rechecking the same credit leaves all four totals unchanged.','A second full credit needs review. No automatic refund.','A paid-out status alone cannot confirm what the store received.']
const clock=[0,3500,8000,12500]
let step=0,playing=false,timer=0
function paint(){
 const totals=count(order,runs[step])
 document.querySelectorAll('dd').forEach((d,i)=>d.textContent=String(totals[i]))
 q('.book').classList.toggle('granted',totals[2]>0)
 q('.receipt').classList.toggle('warning',totals[3]>0||step===4)
 document.body.dataset.phase=String(step)
 q('[data-next]').hidden=step===0&&!playing
 q('.outcome h1').textContent=step===0&&playing?'Waiting for settlement.':headlines[step]
 q('.outcome p').textContent=step===0&&playing?'The store checks the payout against the order.':details[step]
 q('[data-run]').textContent=playing?'Pause':step===1||step===2?'Resume':'Replay this order'
 q('[data-fault]').textContent=step===4?'Restore receipt proof':'Remove receipt proof'
 q('[data-next]').textContent=step>=3?'First step':'Next step'
}
function pause(){clearTimeout(timer);playing=false}
function queue(){
 if(step>=3)playing=false
 paint()
 if(playing)timer=window.setTimeout(()=>{step++;queue()},clock[step+1]-clock[step])
}
q('[data-run]').onclick=()=>{
 if(playing){pause();paint();return}
 if(step>=3)step=0
 playing=true;queue()
}
q('[data-next]').onclick=()=>{pause();step=step>=3?0:step+1;paint()}
q('[data-restart]').onclick=()=>{pause();step=0;paint()}
q('[data-fault]').onclick=()=>{pause();step=step===4?1:4;paint()}
q('[data-evidence]').onclick=()=>{pause();paint();evidence.showModal()}
q('[data-close]').onclick=()=>evidence.close()
for(const btn of ['.book','.sample'])q(btn).onclick=()=>{pause();paint();report.showModal()}
q('#done').onclick=()=>report.close()
q('#evidence').innerHTML=`
<h3>Recorded · Hinkal public endpoint</h3>
<p>${measured.at.slice(0,19)} UTC. The Google signature and image digest matched. The hardware claim was <code>${measured.hardwareReported}</code>. The reference expected <code>${measured.hardwareExpected}</code>. The check stayed on hold.</p>
<h3>BNB mainnet · Recorded public metadata</h3>
<p>The signed token catalog lists USDC. Two RPC providers reported matching contract code hashes, symbols and decimals at block 141,571,194. Only the API catalogs carry the Hinkal signature.</p>
<h3>Payment evidence pending</h3>
<p>No Live key or approved payment. No quote, payout or actual customer data appears in this demonstration.</p>
<h3>Local simulation · Merchant checks</h3>
<p>Match the quote, chain, token, payout and one final transfer to the store. Count several inputs settled together once. Track excess refunds separately.</p>
<p>A signed device challenge protects first access and reopening. The provider and store can still see order information.</p>
<p>Recompute with <code>npm run verify:case</code>.</p>`
paint()

import {orderControl} from './check-chain.ts'
const inspect=document.querySelector<HTMLButtonElement>('[data-verify-now]')!
const result=q('[data-verify-result]')
const seal=document.querySelector<HTMLDialogElement>('#decision')!
q('[data-dismiss]').onclick=()=>seal.close()
inspect.onclick=async()=>{
 pause();paint()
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
