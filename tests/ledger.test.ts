import test from 'node:test'
import assert from 'node:assert/strict'
import {generateKeyPairSync,sign} from 'node:crypto'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Worker} from 'node:worker_threads'
import {Ledger} from '../server/ledger.ts'
import {reconcile,count} from '../src/reconcile.ts'
import {order,split,another,missing,event} from '../fixtures/order.ts'
import {checkSignature} from '../server/attest.ts'
const pair=()=>generateKeyPairSync('ed25519',{publicKeyEncoding:{type:'spki',format:'pem'}})
const a=pair(),b=pair(),other=pair()
test('Split, duplicated poll, separate payout and reverse observation order',()=>{
 assert.deepEqual(count(order,[split,split]),[2,1,1,0])
 assert.deepEqual(count(order,[another,split,another]),[3,2,1,1])
 assert.deepEqual(count(order,[missing]),[2,0,0,0])
})
for(const status of ['waiting','processing','refunded','stuck','delivering'])test('No grant for '+status,()=>{
 const p=structuredClone(split)
 p.payout.status=status
 assert.equal(reconcile(order,p).result,'inconclusive')
})
test('Wrong chain, asset, account, ID, value, ambiguous output and late deposits',()=>{
 for(const mutation of [(p:typeof split)=>p.payout.chain=1,(p:typeof split)=>p.payout.ref='another',(p:typeof split)=>p.payout.asset='other',
 (p:typeof split)=>p.receipt!.logs[0].to='other',(p:typeof split)=>p.receipt!.logs[0].value='1',(p:typeof split)=>p.receipt!.logs.push(p.receipt!.logs[0]),
 (p:typeof split)=>p.payments[0].at=order.expires,(p:typeof split)=>p.payments[0].value='1.50',(p:typeof split)=>p.receipt!.finalized=false,
 (p:typeof split)=>p.receipt!.success=false,(p:typeof split)=>p.payout.hash=undefined]){
  const p=structuredClone(split);mutation(p);assert.notEqual(reconcile(order,p).result,'verified')
 }
})
test('Excess and its refund do not add payouts',()=>{
 const p=event('excess',['1200'])
 p.payout.excess='150';p.payout.refundHashes=['return']
 assert.deepEqual(count(order,[p]),[1,1,1,0])
 p.payout.refundHashes=['excess']
 assert.equal(reconcile(order,p).result,'rejected')
})
test('Twenty worker connections, persistence and eventual confirmation',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'ledger-check-')),path=join(dir,'ledger.db')
 let l=new Ledger(path)
 const id=l.create(order,a.publicKey)
 l.ingest(id,missing,174)
 assert.deepEqual(l.counts(id),[0,0,0])
 l.db.close()
 await Promise.all(Array.from({length:20},()=>new Promise((resolve,reject)=>{
  const w=new Worker(new URL('./concurrent.ts',import.meta.url),{workerData:{id,path}})
  w.once('message',resolve);w.once('error',reject)
 })))
 l=new Ledger(path)
 assert.deepEqual(l.counts(id),[1,1,0])
 l.ingest(id,another,220)
 l.ingest(id,split,221)
 assert.deepEqual(l.counts(id),[2,1,1])
 assert.throws(()=>l.create(order,other.publicKey))
 const id2=l.create({...order,ref:'other'},other.publicKey)
 const p=structuredClone(split);p.payout.ref='other';p.payments.forEach(n=>n.ref='other')
 assert.throws(()=>l.ingest(id2,p,222))
 assert.deepEqual(l.counts(id2),[0,0,0])
 l.db.close()
 rmSync(dir,{force:true,recursive:true})
})
test('First receipt, status and recovery require a fresh order-bound device signature',()=>{
 const l=new Ledger(':memory:')
 const id=l.create(order,a.publicKey,b.publicKey)
 l.ingest(id,split,175)
 const m=l.challenge(id,'collect',176)
 const s=sign(null,Buffer.from(m),a.privateKey)
 assert.throws(()=>l.authorize(id,'status',m,s,177))
 assert.throws(()=>l.authorize(id,'collect',m,sign(null,Buffer.from(m),other.privateKey),177))
 const pass=l.authorize(id,'collect',m,s,177)
 assert.equal(pass.available,true)
 assert.throws(()=>l.authorize(id,'collect',m,s,177))
 const backup=l.challenge(id,'open',180)
 const backupSig=sign(null,Buffer.from(backup),b.privateKey)
 assert.deepEqual(l.authorize(id,'open',backup,backupSig,181),pass)
 const late=l.challenge(id,'status',190)
 assert.throws(()=>l.authorize(id,'status',late,sign(null,Buffer.from(late),a.privateKey),250))
 l.db.close()
})
test('Independent ECDSA fixture uses the published response encoding',()=>{
 const k=generateKeyPairSync('ec',{namedCurve:'prime256v1'})
 const pem=k.publicKey.export({type:'spki',format:'pem'}).toString()
 const sig=sign('sha256',Buffer.from('example'),{key:k.privateKey,dsaEncoding:'ieee-p1363'}).toString('base64')
 checkSignature('example',sig,pem)
 assert.throws(()=>checkSignature('tampered',sig,pem))
})
