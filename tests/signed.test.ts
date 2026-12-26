import {strict as assert} from 'node:assert'
import test from 'node:test'
import {generateKeyPairSync} from 'node:crypto'
import {Ledger} from '../server/ledger.ts'
import {credits} from '../src/credit.ts'
import {exercise,signedList} from '../src/check-chain.ts'
import sample from '../evidence/public/signed-chains.json' with {type:'json'}

test('pinned public chain list authenticates only its signed bytes',async()=>{
 assert.deepEqual(await signedList(),{chain:56,signatureValid:true,changedBodyRejected:true})
 for(const edit of [{nonce:'replaced'},{publicSpki:sample.publicSpki.slice(4)},
  {body:sample.body.replace('"chainId":56','"chainId":57')},{signature:sample.signature.slice(4)}]){
  await assert.rejects(signedList({...sample,...edit}))
 }
})
test('same binary token event ingested twice grants a single right after incomplete and short proofs',()=>{
 const {terms,missing,packet,short}=exercise()
 const ledger=new Ledger(':memory:')
 try{
  const pub=generateKeyPairSync('ed25519').publicKey.export({type:'spki',format:'pem'}).toString()
  const id=ledger.create(terms,pub)
  assert.equal(ledger.ingest(id,missing,171).result,'inconclusive')
  assert.equal(ledger.ingest(id,short,172).result,'rejected')
  assert.deepEqual(ledger.counts(id),[0,0,0])
  assert.equal(ledger.ingest(id,packet,173).result,'verified')
  ledger.ingest(id,packet,174)
  assert.deepEqual(ledger.counts(id),[1,1,0])
 }finally{ledger.db.close()}
})
test('removed or unrelated token events and malformed encodings cannot establish credit',()=>{
 const {transfer,terms}=exercise()
 assert.deepEqual(credits([{...transfer,removed:true}],terms.asset),[])
 assert.deepEqual(credits([transfer],terms.merchant),[])
 assert.throws(()=>credits([{...transfer,data:'0x'}],terms.asset))
 assert.throws(()=>credits([{...transfer,logIndex:-1}],terms.asset))
})
