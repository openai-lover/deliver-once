// Internal evidence model. Only the server may construct live records.
export type Order={env:'fixture'|'mainnet',chain:number,ref:string,asset:string,merchant:string,net:string,gross:string,expires:number}
export type Notice={ref:string,chain:number,asset:string,hash:string,value:string,at:number,status:string,settles?:string}
export type Payout={env:string,ref:string,chain:number,asset:string,origin:number,originAsset:string,status:string,hash?:string,amount?:string,payers:string[],excess?:string,refundHashes?:string[]}
export type Receipt={chain:number,hash:string,success:boolean,finalized:boolean,logs:{asset:string,to:string,value:string,index:number}[]}
export type Packet={payments:Notice[],payout:Payout,receipt?:Receipt}
export type Verdict={result:'verified'|'rejected'|'inconclusive',reason:string,id?:string}
const reject=(reason:string):Verdict=>({result:'rejected',reason})
const hold=(reason:string):Verdict=>({result:'inconclusive',reason})
const positive=(s:string)=>/^[1-9][0-9]{0,77}$/.test(s)
export function reconcile(o:Order,{payout:p,payments,receipt:r}:Packet):Verdict{
 if(!['fixture','mainnet'].includes(o.env)||o.env!==p.env||o.chain!==56||p.chain!==56||p.origin!==56)return reject('Unsupported environment or chain')
 if(!o.ref||o.ref!==p.ref||!o.asset||!o.merchant||o.asset!==p.asset||p.originAsset!==o.asset)return reject('Wrong order or asset')
 if(!positive(o.gross)||!positive(o.net)||BigInt(o.gross)<BigInt(o.net))return reject('Invalid quote units')
 if(p.status!=='paid-out')return hold('Settlement pending or unavailable')
 if(!p.hash||!p.amount||!r||!r.finalized)return hold('Receipt incomplete')
 if(!r.success||r.hash!==p.hash||r.chain!==o.chain||p.amount!==o.net)return reject('Payment mismatch')
 if(p.refundHashes?.includes(p.hash))return reject('Excess refund is not a payout')
 if(!p.payers.length||new Set(p.payers).size!==p.payers.length)return hold('Ambiguous inputs')
 let total=0n
 for(const h of p.payers){
   const rows=payments.filter(x=>x.hash===h)
   if(rows.length!==1)return hold('Deposit records incomplete')
   const d=rows[0]
   if(d.ref!==o.ref||d.asset!==o.asset||d.chain!==56||!positive(d.value))return reject('Deposit mismatch')
   if(d.status!=='paid-out'||d.settles!==p.hash||!Number.isSafeInteger(d.at)||d.at>=o.expires)return hold('Check status and quote window')
   total+=BigInt(d.value)
 }
 if(!/^(0|[1-9][0-9]{0,77})$/.test(p.excess??'0')||total!==BigInt(o.gross)+BigInt(p.excess??'0'))return hold('Amount reconciliation incomplete')
 const credits=r.logs.filter(l=>l.asset===o.asset&&l.to===o.merchant)
 if(credits.length!==1)return hold('No unique merchant credit')
 const credit=credits[0]
 if(credit.value!==o.net||!Number.isSafeInteger(credit.index)||credit.index<0)return reject('Wrong net receipt')
 return {result:'verified',reason:'Matched one final credit',id:[o.env,o.chain,p.hash,credit.index].join('/')}
}
export function count(o:Order,packets:Packet[]){
 const deposits=new Set<string>(),payouts=new Set<string>(),used=new Set<string>()
 for(const packet of packets){
   for(const n of packet.payments)if(n.ref===o.ref&&n.chain===o.chain&&n.asset===o.asset)deposits.add(n.hash)
   const d=reconcile(o,packet)
   if(!d.id||payouts.has(d.id)||packet.payout.payers.some(hash=>used.has(hash)))continue
   payouts.add(d.id)
   for(const hash of packet.payout.payers)used.add(hash)
 }
 return [deposits.size,payouts.size,Math.min(payouts.size,1),Math.max(0,payouts.size-1)]
}

// Used both by the browser exercise and by the SQLite receipt transaction.
export function attribution(owner:unknown,id:string){
 if(!id)throw Error('Missing order identity')
 if(owner===undefined)return 'new'
 if(owner===id)return 'repeat'
 throw Error('Credit already attributed')
}
