import {Ledger} from './ledger.ts'
import {order,another,split} from '../fixtures/order.ts'
import {generateKeyPairSync} from 'node:crypto'
const db=new Ledger(':memory:')
const key=generateKeyPairSync('ed25519',{publicKeyEncoding:{format:'pem',type:'spki'}})
const id=db.create(order,key.publicKey)
const values=[]
for(let i=0;i<=30;i++){
 const start=performance.now()
 for(let j=0;j<100;j++) db.ingest(id,split,180)
 values.push(performance.now()-start)
 if(db.counts(id).join()!=='1,1,0')throw Error('Wrong receipt totals')
}
db.ingest(id,another,181)
if(db.counts(id).join()!=='2,1,1')throw Error('Missed payout')
db.db.close()
const cold=values.shift(), sorted=values.toSorted((a,b)=>a-b)
console.log(JSON.stringify({at:new Date().toISOString(),node:process.version,scope:'Milliseconds per 100 SQLite ingests in memory. First batch includes initial settlement. All inputs synthetic.',cold,attempts:values.length,failures:0,median:(sorted[14]+sorted[15])/2,p95:sorted[28],values},null,2))
