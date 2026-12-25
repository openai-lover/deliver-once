import {DatabaseSync} from 'node:sqlite'
import {createPublicKey,randomUUID,verify} from 'node:crypto'
import {reconcile,type Order,type Packet} from '../src/reconcile.ts'
type Intent='collect'|'open'|'status'
const domain='Deliver Once / report access / v1'
export class Ledger {
 db:DatabaseSync
 constructor(path:string){
 this.db=new DatabaseSync(path)
 this.db.exec(`PRAGMA busy_timeout=5000;PRAGMA journal_mode=WAL;PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY,quote TEXT UNIQUE,terms TEXT,device TEXT,backup TEXT);
 CREATE TABLE IF NOT EXISTS receipts(id TEXT PRIMARY KEY,orderId TEXT REFERENCES orders(id));
 CREATE TABLE IF NOT EXISTS inputs(deposit TEXT PRIMARY KEY,receipt TEXT REFERENCES receipts(id));
 CREATE TABLE IF NOT EXISTS rights(orderId TEXT PRIMARY KEY REFERENCES orders(id),pass TEXT UNIQUE);
 CREATE TABLE IF NOT EXISTS reviews(id TEXT PRIMARY KEY REFERENCES receipts(id),orderId TEXT);
 CREATE TABLE IF NOT EXISTS audit(seq INTEGER PRIMARY KEY,orderId TEXT,status TEXT,stamp INTEGER,reason TEXT);
 CREATE TABLE IF NOT EXISTS challenges(id TEXT PRIMARY KEY,orderId TEXT,action TEXT,expires INTEGER);`)
 }
 create(terms:Order,device:string,backup?:string){
  for(const key of [device,backup].filter(Boolean))if(createPublicKey(key!).asymmetricKeyType!=='ed25519')throw Error('Use an order-specific Ed25519 key')
  if(!device||device===backup)throw Error('Missing or duplicate device key')
  const id=randomUUID()
  this.db.prepare('INSERT INTO orders VALUES (?,?,?,?,?)').run(id,terms.env+'/'+terms.ref,JSON.stringify(terms),device,backup??null)
  return id
 }
 private atomic<T>(fn:()=>T):T{
  this.db.exec('BEGIN IMMEDIATE')
  try{const value=fn();this.db.exec('COMMIT');return value}catch(e){this.db.exec('ROLLBACK');throw e}
 }
 ingest(id:string,packet:Packet,now:number){
 return this.atomic(()=>{
  const row=this.db.prepare('SELECT terms FROM orders WHERE id=?').get(id)
  if(!row)throw Error('Unknown order')
  const order:Order=JSON.parse(String(row.terms)),d=reconcile(order,packet)
  this.db.prepare('INSERT INTO audit(orderId,status,stamp,reason) VALUES (?,?,?,?)').run(id,d.result,now,d.reason)
  if(!d.id)return d
  const prev=this.db.prepare('SELECT orderId FROM receipts WHERE id=?').get(d.id)
  if(prev){if(prev.orderId!==id)throw Error('Credit already attributed');return d}
  this.db.prepare('INSERT INTO receipts VALUES (?,?)').run(d.id,id)
  for(const h of packet.payout.payers)this.db.prepare('INSERT INTO inputs VALUES (?,?)').run(order.env+'/56/'+h,d.id)
  const first=this.db.prepare('INSERT OR IGNORE INTO rights VALUES (?,?)').run(id,randomUUID())
  if(!first.changes)this.db.prepare('INSERT INTO reviews VALUES (?,?)').run(d.id,id)
  return d
 })
 }
 challenge(id:string,action:Intent,now:number){
   const token=randomUUID()
   if(!['collect','open','status'].includes(action)||!this.db.prepare('SELECT 1 FROM orders WHERE id=?').get(id))throw Error('Unavailable')
   this.db.prepare('INSERT INTO challenges VALUES (?,?,?,?)').run(token,id,action,now+60)
   return JSON.stringify([domain,id,action,now+60,token])
 }
 authorize(id:string,action:Intent,message:string,signature:Buffer,now:number){
 return this.atomic(()=>{
   const [service,order,intent,exp,token]=JSON.parse(message)
   const row=this.db.prepare('SELECT device,backup FROM orders WHERE id=?').get(id)
   if(!row||service!==domain||order!==id||intent!==action||exp<=now||![row.device,row.backup].some(k=>k&&verify(null,Buffer.from(message),String(k),signature)))throw Error('Device proof required')
   if(!this.db.prepare('DELETE FROM challenges WHERE id=? AND orderId=? AND action=? AND expires=? AND expires>?').run(token,id,action,exp,now).changes)throw Error('Stale or replayed challenge')
   const right=this.db.prepare('SELECT pass FROM rights WHERE orderId=?').get(id)
   if(action==='status')return {available:Boolean(right)}
   if(!right)return {available:false}
   return {available:true,pass:right.pass}
 })
 }
 counts(id:string){return ['receipts','rights','reviews'].map(t=>Number(this.db.prepare('SELECT COUNT(*) AS n FROM '+t+' WHERE orderId=?').get(id)?.n))}
}
