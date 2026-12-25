// Never import into the public reader. No live address creation, fund movement or recovery.
import {attest,checkSignature,origin} from './attest.ts'
import {randomUUID} from 'node:crypto'
import {createPublicClient,http,decodeEventLog,erc20Abi,isAddress,isHash,type Address,type Hex} from 'viem'
import {bsc} from 'viem/chains'
import type {Receipt,Packet,Order} from '../src/reconcile.ts'
import type {Ledger} from './ledger.ts'
type Terms={token:Address,shop:Address,refund:Address,amount:string,decimals:number}
type Quote={quoteId:string,issuedAt:number,request:{preview:boolean,mode:string,originChainId:number,originTokenAddress:string,destinationChainId:number,destinationTokenAddress:string,recipientAddress:string,refundTo:string,amount:string},quote:{sendAmount:string,receiveAmount:string,fee:unknown,refundFee:unknown,acceptedChainIds:number[],transferAddress?:Address,expiresAt?:number},signature:string}
type Posting={chainId:number,tokenAddress:string,amount:string,payerTxHash:Hex,status:string,payoutTxHash?:Hex}
type Settlement={originChainId:number,originTokenAddress:string,status:string,payerTxHashes:Hex[],payoutChainId:number,payoutTokenAddress:string,payoutTxHash?:Hex,payoutAmount?:string,excessAmount?:string,excessRefundTxHashes?:Hex[]}
type Status={payments:Posting[],payouts:Settlement[]}
const rpc=()=>createPublicClient({chain:bsc,transport:http(process.env.BSC_RPC,{retryCount:0,timeout:13000})})
const equal=(a:string,b:string)=>a.toLowerCase()===b.toLowerCase()
function partnerKey(){
 const key=process.env.HINKAL_SECRET_KEY
 if(!key||!/^hk_sk_live_[a-fA-F0-9]{64}$/.test(key))throw Error('Expected a server-side partner Live key')
 return key
}
async function publicKey(){
 const pin=process.env.VERIFIED_RELEASE
 if(!pin||!/^sha256:[0-9a-f]{64}$/.test(pin))throw Error('Pin a release verified against the signed production bundle')
 return (await attest(pin)).verificationPublicKey
}
async function call(route:'transfer-quote'|'transfer-address/status'|'transfer-address/stuck-balances',key:string,params:Record<string,string|number|boolean>){
 const nonce=randomUUID(),post=route==='transfer-quote'
 if(post&&params.preview!==true)throw Error('Address creation disabled')
 const url=new URL('/partner/'+route,origin)
 if(!post)url.search=new URLSearchParams({...params as Record<string,string>,nonce}).toString()
 const res=await fetch(url,{method:post?'POST':'GET',headers:{'x-api-key':partnerKey(),'Content-Type':'application/json'},
   ...(post?{body:JSON.stringify({...params,nonce})}:{}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)})
 if(!res.ok)throw Error('Partner endpoint returned HTTP '+res.status)
 const raw=await res.text()
 if(raw.length>1_000_000)throw Error('Oversized response')
 checkSignature(raw,res.headers.get('x-hinkal-response-signature')??'',key)
 const out=JSON.parse(raw)
 if(out.nonce!==nonce||out.success===false)throw Error('Response binding failed')
 return out
}
async function checkTerms(t:Terms){
 if(![t.token,t.shop,t.refund].every(a=>isAddress(a)&&!/^0x0{40}$/i.test(a))||!/^[1-9][0-9]{0,77}$/.test(t.amount))throw Error('Invalid merchant terms')
 const c=rpc()
 if(await c.getChainId()!==56||await c.readContract({address:t.token,abi:erc20Abi,functionName:'decimals'})!==t.decimals)throw Error('Chain or precision mismatch')
}
export function signedQuote(q:Quote,t:Terms,verifiedKey:string,preview:boolean){
 const {quoteId,issuedAt,request,quote,signature}=q
 checkSignature(JSON.stringify({quoteId,issuedAt,request,quote}),signature,verifiedKey)
 if(!quoteId||!issuedAt||request.preview!==preview||request.mode!=='receive-exact'||request.amount!==t.amount||
 request.destinationChainId!==56||request.originChainId!==56||!equal(request.destinationTokenAddress,t.token)||
 !equal(request.originTokenAddress,t.token)||!equal(request.recipientAddress,t.shop)||!equal(request.refundTo,t.refund)||
 quote.acceptedChainIds.length!==1||quote.acceptedChainIds[0]!==56||quote.receiveAmount!==t.amount||
 !/^[1-9][0-9]*$/.test(quote.sendAmount)||BigInt(quote.sendAmount)<BigInt(t.amount)||quote.fee==null||quote.refundFee==null)throw Error('Inconsistent signed quote')
 if(preview&&(quote.transferAddress||quote.expiresAt))throw Error('Preview unexpectedly contains an address')
 if(!preview&&(!quote.transferAddress||!isAddress(quote.transferAddress)||!Number.isSafeInteger(quote.expiresAt)))throw Error('Missing authorized quote data')
}
export async function preview(t:Terms){
 partnerKey()
 const key=await publicKey()
 await checkTerms(t)
 const q:Quote=await call('transfer-quote',key,{preview:true,mode:'receive-exact',originChainId:56,destinationChainId:56,originTokenAddress:t.token,destinationTokenAddress:t.token,recipientAddress:t.shop,refundTo:t.refund,amount:t.amount})
 signedQuote(q,t,key,true)
 return {gross:q.quote.sendAmount,net:q.quote.receiveAmount,fee:q.quote.fee,refundFee:q.quote.refundFee}
}
async function credit(hash:Hex,token:Address){
 if(!isHash(hash))throw Error('Malformed payout hash')
 const c=rpc()
 if(await c.getChainId()!==56)throw Error('Expected chain 56')
 const r=await c.getTransactionReceipt({hash})
 const finalized=await c.getBlock({blockTag:'finalized'})
 const block=await c.getBlock({blockNumber:r.blockNumber})
 const receipt:Receipt={chain:56,hash:r.transactionHash,success:r.status==='success',finalized:r.blockNumber<=finalized.number&&r.blockHash===block.hash,logs:[]}
 for(const log of r.logs){
  if(!equal(log.address,token)||log.removed)continue
  if(log.topics[0]!=='0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef')continue
  const {args}=decodeEventLog({abi:erc20Abi,eventName:'Transfer',topics:log.topics,data:log.data})
  receipt.logs.push({index:log.logIndex,asset:token.toLowerCase(),to:args.to.toLowerCase(),value:args.value.toString()})
 }
 return receipt
}
// Recheck an existing authorized order. The signed quote must come from the operator's private store.
export async function reconcileExisting(ledger:Ledger,id:string,q:Quote,t:Terms){
 const key=await publicKey()
 await checkTerms(t)
 signedQuote(q,t,key,false)
 const bound:Order={env:'mainnet',chain:56,ref:q.quoteId,asset:t.token.toLowerCase(),merchant:t.shop.toLowerCase(),gross:q.quote.sendAmount,net:t.amount,expires:q.quote.expiresAt!}
 const stored=ledger.db.prepare('SELECT terms FROM orders WHERE id=?').get(id)
 if(!stored||JSON.stringify(bound)!==stored.terms)throw Error('Order binding failed')
 const data:Status=await call('transfer-address/status',key,{networkType:'evm',address:q.quote.transferAddress!})
 const results=[]
 for(const p of data.payouts){
  const payments=[]
  for(const d of data.payments.filter(n=>p.payerTxHashes.includes(n.payerTxHash))){
   if(!isHash(d.payerTxHash))throw Error('Invalid deposit reference')
   const c=rpc()
   const tx=await c.getTransactionReceipt({hash:d.payerTxHash})
   const block=await c.getBlock({blockNumber:tx.blockNumber})
   if(block.hash!==tx.blockHash||tx.status!=='success')throw Error('Deposit unavailable')
   payments.push({ref:q.quoteId,chain:d.chainId,asset:d.tokenAddress.toLowerCase(),hash:d.payerTxHash,value:d.amount,at:Number(block.timestamp),status:d.status,settles:d.payoutTxHash})
  }
  const packet:Packet={payments,payout:{env:'mainnet',ref:q.quoteId,origin:p.originChainId,originAsset:p.originTokenAddress.toLowerCase(),chain:p.payoutChainId,asset:p.payoutTokenAddress.toLowerCase(),status:p.status,hash:p.payoutTxHash,amount:p.payoutAmount,payers:p.payerTxHashes,excess:p.excessAmount,refundHashes:p.excessRefundTxHashes},
    receipt:p.payoutTxHash?await credit(p.payoutTxHash,t.token):undefined}
  results.push(ledger.ingest(id,packet,Math.floor(Date.now()/1000)).result)
 }
 return results
}
