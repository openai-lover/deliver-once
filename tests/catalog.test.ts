import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {erc20Entries} from '../server/catalog-data.ts'
import report from '../evidence/public/public-route.json' with {type:'json'}
import observation from '../evidence/public/catalog.json' with {type:'json'}
import initial from '../evidence/public/attestation.json' with {type:'json'}

test('The saved BSC observation binds the catalog bytes and excludes native BNB',()=>{
 const bytes=readFileSync(new URL('../evidence/public/public-route.json',import.meta.url))
 assert.equal(createHash('sha256').update(bytes).digest('hex'),observation.sourceSha256)
 assert.equal(report.observedAt,observation.sourceObservedAt)
 const contracts=erc20Entries(report)
 assert.equal(contracts.length,49)
 assert.equal(contracts.length,observation.contracts)
 assert.equal(observation.matched,observation.contracts)
 assert.deepEqual(observation.issues,[])
})
test('A verified release and signed catalog cannot override the hardware hold',()=>{
 assert.equal(report.provenance.digest,initial.imageDigest)
 assert(report.provenance.modifiedArtifactRejected&&report.attestation.googleSignature)
 assert(report.attestation.digestMatchesRelease)
 assert.equal(report.attestation.reportedHardware,initial.hardwareReported)
 assert.notEqual(report.attestation.reportedHardware,report.policy)
 assert.equal(report.attestation.hardwareMatchesPolicy,false)
 assert.equal(report.result,'hold due to hardware mismatch')
 assert.equal(report.payment,'not attempted')
 assert(!('jwt' in report.attestation))
})
test('Refuse wrong host or chain, missing signature checks, duplicate token, missing native BNB and invalid precision',()=>{
 for(const change of [
  (r:typeof report)=>r.service='https://example.test',
  (r:typeof report)=>r.catalog.chain=97,
  (r:typeof report)=>r.nonceEchoMatched=false,
  (r:typeof report)=>r.modifiedBodiesRejected=false,
  (r:typeof report)=>r.signedGetRequests.pop(),
  (r:typeof report)=>r.catalog.assets.push({...r.catalog.assets[1]}),
  (r:typeof report)=>r.catalog.assets.shift(),
  (r:typeof report)=>r.catalog.assets[1].decimals=256
 ]){
  const item=structuredClone(report)
  change(item)
  assert.throws(()=>erc20Entries(item))
 }
})
