import {order,split,missing,runs} from '../fixtures/order.ts'
import {count,reconcile} from '../src/reconcile.ts'
import assert from 'node:assert/strict'
const observations=runs.map(packets=>count(order,packets))
assert.deepEqual(observations,[[0,0,0,0],[2,1,1,0],[2,1,1,0],[3,2,1,1],[2,0,0,0]])
for(const [name,o,p] of [['synthetic',order,split],['wrong order',{...order,ref:'other'},split],['missing receipt',order,missing],['wrong chain',{...order,chain:97},split],['wrong ID',order,{...split,payout:{...split.payout,hash:'other'}}]] as const){
 const r=reconcile(o,p)
 assert.equal(r.result,name==='synthetic'?'verified':name==='missing receipt'?'inconclusive':'rejected')
 console.log(name,r.result,r.reason)
}
console.log({observations,mainnet:'inconclusive'})
import {orderControl} from '../src/check-chain.ts'
const {passes,reusedBlocked,meta}=await orderControl()
assert.equal(passes,1)
assert.ok(reusedBlocked)
console.log({recordedPublicMetadata:meta,syntheticOrders:2,passes,reusedBlocked,livePayment:'on hold'})
