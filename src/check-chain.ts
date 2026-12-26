import {encodeAbiParameters,encodeEventTopics,erc20Abi} from 'viem'
import {credits} from './credit.ts'
import {count,reconcile,attribution} from './reconcile.ts'
import {order,split} from '../fixtures/order.ts'
import tokens from '../evidence/public/signed-tokens.json' with {type:'json'}
import sample from '../evidence/public/signed-chains.json' with {type:'json'}

// Public key of this capture only. A matching signature does not lift the hardware hold.
const fingerprint='8b1850b3ddf3dc77b30f24009fccd84ec237198beaaaa288ca419b7f9ca2ab6d'
const decode=(s:string)=>Uint8Array.from(atob(s),x=>x.charCodeAt(0))

async function authenticated(s:Pick<typeof sample,'publicSpki'|'body'|'signature'|'source'|'nonce'>,endpoint:string){
 const spki=decode(s.publicSpki)
 const sha=await crypto.subtle.digest('SHA-256',spki)
 const digest=Array.from(new Uint8Array(sha),v=>v.toString(16).padStart(2,'0')).join('')
 if(digest!==fingerprint||s.source!=='https://api.hinkal.io/'+endpoint)throw Error('Unexpected capture key or endpoint')
 const key=await crypto.subtle.importKey('spki',spki,{name:'ECDSA',namedCurve:'P-256'},false,['verify'])
 const verify=(text:string)=>crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,decode(s.signature),new TextEncoder().encode(text))
 if(!await verify(s.body)||await verify(s.body+' '))throw Error('Signed catalog rejected')
 const doc=JSON.parse(s.body)
 if(!doc.success||doc.nonce!==s.nonce||!s.nonce)throw Error('Catalog nonce mismatch')
 return doc
}
export async function signedList(s=sample){
 const doc=await authenticated(s,'supported-chains')
 if(!Array.isArray(doc.chains))throw Error('Catalog binding failed')
 const matches=doc.chains.filter((x:{chainId:number})=>x.chainId===56)
 if(matches.length!==1||matches[0].name!=='BNB Chain')throw Error('BNB Chain missing')
 return {chain:56,signatureValid:true,changedBodyRejected:true}
}

// Invented transfer log. These test addresses never appear in a public request.
const token='0x0000000000000000000000000000000000000001'
const merchant='0x0000000000000000000000000000000000000002'
const sender='0x0000000000000000000000000000000000000003'
export function exercise(tokenAddress=token){
 const token=tokenAddress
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

type Token={symbol:string,chainId:number,erc20TokenAddress:string,decimals:number}
const sources=['https://bsc-rpc.publicnode.com','https://bsc-dataseed.bnbchain.org']
const usdc='0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d'
export async function signedAsset(s=tokens){
 const [chain,catalog]=await Promise.all([signedList(),authenticated({...s,publicSpki:sample.publicSpki},'supported-tokens')])
 const matches=catalog.tokens[chain.chain].filter((t:Token)=>t.symbol==='USDC')
 if(matches.length!==1||matches[0].chainId!==chain.chain||matches[0].decimals!==18||
    matches[0].erc20TokenAddress.toLowerCase()!==usdc)throw Error('Unsupported token')
 const [first]=s.reads
 if(s.reads.length!==2||!Number.isSafeInteger(first.number)||first.number<1||
    ![first.hash,first.codeHash].every(x=>/^0x[0-9a-f]{64}$/.test(x)&&BigInt(x)>0n))throw Error('Invalid observation')
 for(const [i,r] of s.reads.entries()){
  if(r.source!==sources[i]||r.chain!==chain.chain||r.number!==first.number||r.hash!==first.hash||
     r.codeHash!==first.codeHash||r.address!==usdc||r.symbol!==matches[0].symbol||r.decimals!==matches[0].decimals)
     throw Error('Signed catalog and public observations disagree')
 }
 // Only the two API bodies are signed. RPC responses are captured observations.
 return {asset:usdc,symbol:first.symbol,decimals:first.decimals,block:first.number,chain:chain.chain}
}

export async function orderControl(){
 const meta=await signedAsset()
 const run=exercise(meta.asset)
 const second={...run.terms,ref:'second-specimen'}
 const duplicate=structuredClone(run.packet)
 duplicate.payout.ref=second.ref
 for(const payment of duplicate.payments)payment.ref=second.ref
 const first=reconcile(run.terms,run.packet),next=reconcile(second,duplicate)
 if(!first.id||first.id!==next.id)throw Error('Expected one underlying transfer')
 const claims=new Map<string,string>()
 function assign(id:string,ref:string){
  if(attribution(claims.get(id),ref)==='new')claims.set(id,ref)
 }
 assign(first.id,run.terms.ref)
 assign(first.id,run.terms.ref)
 let reusedBlocked=false
 try{assign(next.id!,second.ref)}catch(e){
  if(e instanceof Error&&e.message==='Credit already attributed')reusedBlocked=true
  else throw e
 }
 if(!reusedBlocked||claims.size!==1||claims.get(first.id)!==run.terms.ref)throw Error('Unexpected attribution')
 return {meta,run,duplicate,second,passes:claims.size,reusedBlocked}
}
