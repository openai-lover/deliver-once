// Read-only. Uses the public Sigstore verifier distributed with npm 11.12.1, or sigstore@4.1.0.
// A successful provenance check cannot override hardware policy or authorize payments.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {execFileSync} from 'node:child_process'
import {createHash,X509Certificate,randomUUID,createPublicKey,verify} from 'node:crypto'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {origin,checkSignature} from './attest.ts'
const require=createRequire(import.meta.url)
const root=execFileSync('npm',['root','-g'],{encoding:'utf8'}).trim()
const resolve=name=>require.resolve(name,{paths:[process.cwd(),join(root,'npm')]})
const {createVerifier}=require(resolve('sigstore'))
const version=require(resolve('sigstore/package.json')).version
assert.equal(version,'4.1.0')
const release='40ad1e8351160ccc60bb9f1226fddcc09ade7da0'
const base='https://raw.githubusercontent.com/Hinkal-Protocol/Hinkal-API-Enclave/'+release+'/production/'
const jwks='https://www.googleapis.com/service_accounts/v1/metadata/jwk/signer@confidentialspace-sign.iam.gserviceaccount.com'
const started=performance.now()
async function read(url){
 const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(18000),cache:'no-store'})
 assert.equal(response.status,200)
 return response
}
async function provenance(){
 const data=Buffer.from(await (await read(base+'digest.txt')).arrayBuffer())
 const legacy=await (await read(base+'bundle.json')).json()
 const [digest,build]=data.toString('utf8').trim().split(/\s+/)
 assert.match(digest,/^sha256:[a-f0-9]{64}$/)
 assert.match(build,/^[a-f0-9]{40}$/)
 // Adapt the cosign legacy PEM and signed Rekor entry to Sigstore v0.1.
 // Preserve the exact artifact bytes, original signed entry and original inclusion promise.
 const cert=new X509Certificate(Buffer.from(legacy.cert,'base64'))
 const p=legacy.rekorBundle.Payload
 const entry={
  logIndex:String(p.logIndex),logId:{keyId:Buffer.from(p.logID,'hex').toString('base64')},
  kindVersion:{kind:'hashedrekord',version:'0.0.1'},integratedTime:String(p.integratedTime),
  inclusionPromise:{signedEntryTimestamp:legacy.rekorBundle.SignedEntryTimestamp},
  canonicalizedBody:p.body
 }
 const normalized={
  mediaType:'application/vnd.dev.sigstore.bundle+json;version=0.1',
  verificationMaterial:{x509CertificateChain:{certificates:[{rawBytes:cert.raw.toString('base64')}]},tlogEntries:[entry]},
  messageSignature:{messageDigest:{algorithm:'SHA2_256',digest:createHash('sha256').update(data).digest('base64')},signature:legacy.base64Signature}
 }
 const cache=mkdtempSync(join(tmpdir(),'hinkal-tuf-'))
 try{
  const verifier=await createVerifier({
   certificateIdentityURI:/^https:\/\/github\.com\/Hinkal-Protocol\/Hinkal-Protocol\/\.github\/workflows\/enclave-api-attestation\.yml@refs\/heads\/production-api-v1$/,
   certificateIssuer:'https://token.actions.githubusercontent.com',
   tufCachePath:cache,retry:0,timeout:15000
  })
  const {identity}=await verifier.verify(normalized,data)
  // A changed digest file must fail, even when reusing a real bundle.
  await assert.rejects(async()=>verifier.verify(normalized,Buffer.concat([data,Buffer.from(' ')])))
  return {release,digest,build,verifier:'sigstore@'+version,signer:identity.subjectAlternativeName,
   issuer:identity.extensions.issuer,rekorIndex:p.logIndex,signedEntryTimestamp:true,modifiedArtifactRejected:true}
 }finally{rmSync(cache,{recursive:true,force:true})}
}
async function signed(path,key){
 const nonce=randomUUID()
 const response=await read(origin+'/'+path+'?nonce='+nonce)
 const body=await response.text(),payload=JSON.parse(body)
 assert.equal(payload.nonce,nonce)
 const signature=response.headers.get('x-hinkal-response-signature')
 checkSignature(body,signature,key||payload.verificationPublicKey)
 assert.throws(()=>checkSignature(body+' ',signature,key||payload.verificationPublicKey))
 return {nonce,payload,body,signature}
}
const report={observedAt:new Date().toISOString(),service:origin,payment:'not attempted',policy:'GCP_AMD_SEV_SNP',
 scope:'Public catalog and release checks only. A supported asset in the general catalog does not establish partner routing, fees or settlement.'}
try{
 report.provenance=await provenance()
 const {nonce,payload:a}=await signed('attestation')
 const parts=a.jwt.split('.')
 assert.equal(parts.length,3)
 const decode=b=>JSON.parse(Buffer.from(b,'base64url').toString())
 const head=decode(parts[0]),jwt=decode(parts[1])
 assert.equal(head.alg,'RS256')
 const keys=(await (await read(jwks)).json()).keys.filter(k=>k.kid===head.kid&&k.kty==='RSA')
 assert.equal(keys.length,1)
 assert(verify('RSA-SHA256',Buffer.from(parts[0]+'.'+parts[1]),createPublicKey({key:keys[0],format:'jwk'}),Buffer.from(parts[2],'base64url')))
 const key=a.verificationPublicKey,now=Date.now()/1000
 assert.equal(createPublicKey(key).asymmetricKeyDetails?.namedCurve,'prime256v1')
 assert.equal(jwt.iss,'https://confidentialcomputing.googleapis.com')
 assert.equal(jwt.aud,key)
 assert.equal(jwt.eat_nonce,nonce)
 assert(jwt.iat<=now+30&&jwt.iat>now-180&&jwt.exp>now)
 assert.equal(jwt.secboot,true)
 assert.equal(jwt.dbgstat,'disabled-since-boot')
 assert.equal(jwt.submods.container.image_digest,a.imageDigest)
 assert.equal(report.provenance.digest,a.imageDigest)
 report.attestation={googleSignature:true,digestMatchesRelease:true,nonce:true,issuer:true,boot:true,debugDisabled:true,time:true,attestedP256:true,
  reportedHardware:jwt.hwmodel,hardwareMatchesPolicy:jwt.hwmodel===report.policy}
 const chains=await signed('supported-chains',key)
 const c=chains.payload
 const {payload:t}=await signed('supported-tokens',key)
 assert(c.success&&t.success)
 const bnb=c.chains.filter(k=>k.chainId===56)
 assert.equal(bnb.length,1)
 const tokens=t.tokens['56']
 assert(Array.isArray(tokens)&&tokens.length>0)
 const catalog=tokens.map(t=>{
  assert.equal(t.chainId,56)
  assert.match(t.erc20TokenAddress,/^0x[a-f0-9]{40}$/i)
  assert(Number.isSafeInteger(t.decimals)&&t.decimals>=0&&t.decimals<256)
  return {symbol:t.symbol,contract:t.erc20TokenAddress,decimals:t.decimals}
 })
 report.catalog={chain:56,name:bnb[0].name,assets:catalog}
 report.signedGetRequests=['/attestation','/supported-chains','/supported-tokens']
 report.nonceEchoMatched=true
 report.modifiedBodiesRejected=true
 report.result=report.attestation.hardwareMatchesPolicy?'public checks passed':'hold due to hardware mismatch'
 // Retain only public chain metadata. Never export the attestation token or a credential.
 if(process.argv.includes('--record-public-signature')){
  assert(!/authorization|jwt|password|secret|bearer|private.key|hk_sk/i.test(chains.body))
  const sample={at:report.observedAt,source:origin+'/supported-chains',nonce:chains.nonce,
   body:chains.body,signature:chains.signature,publicSpki:createPublicKey(key).export({type:'spki',format:'der'}).toString('base64'),
   imageDigest:a.imageDigest,reportedHardware:jwt.hwmodel,hardwarePolicy:report.policy}
  writeFileSync('evidence/public/signed-chains.json',JSON.stringify(sample,null,2)+'\n')
 }
 if(!report.attestation.hardwareMatchesPolicy)process.exitCode=1
}catch(e){
 report.result='inconclusive'
 report.stage=report.attestation?'signed catalog':report.provenance?'instance checks':'release verification'
 process.exitCode=1
}
report.ms=performance.now()-started
console.log(JSON.stringify(report,null,2))
