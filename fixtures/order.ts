import type {Order,Packet} from '../src/reconcile.ts'
// A ledger exercise in invented units. No credentials, on-chain IDs or gateway payloads.
export const order:Order={env:'fixture',chain:56,ref:'specimen',asset:'sample-unit',merchant:'shop',gross:'1050',net:'1000',expires:200}
export function event(id:string,amounts:string[]):Packet{
 const payments=amounts.map((value,i)=>({ref:order.ref,chain:56,asset:order.asset,hash:id+'-part-'+i,value,at:170,status:'paid-out',settles:id}))
 return {payments,payout:{env:'fixture',ref:order.ref,chain:56,origin:56,asset:order.asset,originAsset:order.asset,status:'paid-out',hash:id,amount:order.net,payers:payments.map(n=>n.hash)},
 receipt:{chain:56,hash:id,success:true,finalized:true,logs:[{asset:order.asset,to:order.merchant,value:order.net,index:2}]}}
}
export const split=event('split',['400','650']),another=event('separate',['1050'])
export const missing={...split,receipt:undefined}
export const runs=[[],[split],[split,split],[split,split,another],[missing]]
