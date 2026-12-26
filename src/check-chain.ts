import {encodeAbiParameters,encodeEventTopics,erc20Abi} from 'viem'
import {credits} from './credit.ts'
import {count,reconcile} from './reconcile.ts'
import {order,split} from '../fixtures/order.ts'
import sample from '../evidence/public/signed-chains.json' with {type:'json'}

// Public key of this capture only. A matching signature does not lift the hardware hold.
const fingerprint='8b1850b3ddf3dc77b30f24009fccd84ec237198beaaaa288ca419b7f9ca2ab6d'
const decode=(s:string)=>Uint8Array.from(atob(s),x=>x.charCodeAt(0))

export async function signedList(s=sample){
 const spki=decode(s.publicSpki)
 const sha=await crypto.subtle.digest('SHA-256',spki)
 const digest=Array.from(new Uint8Array(sha),v=>v.toString(16).padStart(2,'0')).join('')
 if(digest!==fingerprint||s.source!=='https://api.hinkal.io/supported-chains')throw Error('Unexpected capture key or endpoint')
 const key=await crypto.subtle.importKey('spki',spki,{name:'ECDSA',namedCurve:'P-256'},false,['verify'])
 const verify=(text:string)=>crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,decode(s.signature),new TextEncoder().encode(text))
 if(!await verify(s.body)||await verify(s.body+' '))throw Error('Signed catalog rejected')
 const doc=JSON.parse(s.body)
 if(!doc.success||doc.nonce!==s.nonce||!s.nonce||!Array.isArray(doc.chains))throw Error('Catalog binding failed')
 const matches=doc.chains.filter((x:{chainId:number})=>x.chainId===56)
 if(matches.length!==1||matches[0].name!=='BNB Chain')throw Error('BNB Chain missing')
 return {chain:56,signatureValid:true,changedBodyRejected:true}
}

// Invented transfer log. These test addresses never appear in a public request.
const token='0x0000000000000000000000000000000000000001'
const merchant='0x0000000000000000000000000000000000000002'
const sender='0x0000000000000000000000000000000000000003'
export function exercise(){
 const terms={...order,asset:token,merchant}
 const packet=structuredClone(split)
 packet.payout.asset=packet.payout.originAsset=token
 for(const row of packet.payments)row.asset=token
 const topics=encodeEventTopics({abi:erc20Abi,eventName:'Transfer',args:{from:sender,to:merchant}}).map(t=>{
  if(typeof t!=='string')throw Error('Ambiguous indexed field')
  return t
 })
 const transfer={address:token,removed:false,topics,data:encodeAbiParameters([{type:'uint256'}],[BigInt(terms.net)]),logIndex:2}
 packet.receipt!.logs=credits([transfer],token)
 const missing={...packet,receipt:undefined}
 const short=structuredClone(packet)
 short.receipt!.logs=credits([{...transfer,data:encodeAbiParameters([{type:'uint256'}],[BigInt(terms.net)-1n])}],token)
 const [deposits,payouts,passes,reviews]=count(terms,[packet,packet])
 const blocked=count(terms,[missing,short])[2]
 if(deposits!==2||payouts!==1||passes!==1||reviews!==0||blocked!==0||
    reconcile(terms,short).result!=='rejected'||reconcile(terms,missing).result!=='inconclusive')
    throw Error('Unexpected credit classification')
 return {terms,packet,short,missing,deposits,payouts,passes,blocked,transfer}
}
