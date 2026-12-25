// Server-only. Public freshness check, separate from partner payment access.
import {createPublicKey, randomUUID, verify} from 'node:crypto'
export const origin='https://api.hinkal.io'
const jwks='https://www.googleapis.com/service_accounts/v1/metadata/jwk/signer@confidentialspace-sign.iam.gserviceaccount.com'
const digestURL='https://raw.githubusercontent.com/Hinkal-Protocol/Hinkal-API-Enclave/main/production/digest.txt'
async function read(url:string) {
  const res=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(18000),cache:'no-store'})
  if(!res.ok) throw Error(new URL(url).hostname+' returned HTTP '+res.status)
  return res
}
export async function attest(pinned?:string) {
  const nonce=randomUUID()
  const [a,b,c]=await Promise.all([read(origin+'/attestation?nonce='+nonce),read(jwks),read(digestURL)])
  const {jwt,imageDigest,verificationPublicKey,nonce:echo}=await a.json()
  const [h,p,s,extra]=String(jwt).split('.')
  const header=JSON.parse(Buffer.from(h,'base64url').toString())
  const payload=JSON.parse(Buffer.from(p,'base64url').toString())
  const jwk=(await b.json()).keys.find((k:{kid:string})=>k.kid===header.kid)
  if(extra!==undefined||header.alg!=='RS256'||jwk?.kty!=='RSA'||!verify('RSA-SHA256',Buffer.from(h+'.'+p),createPublicKey({key:jwk,format:'jwk'}),Buffer.from(s,'base64url'))) throw Error('Confidential Space signature rejected')
  const now=Date.now()/1000
  const checks={
    nonce:echo===nonce&&(payload.eat_nonce===nonce||payload.eat_nonce?.[0]===nonce),
    issuer:payload.iss==='https://confidentialcomputing.googleapis.com',
    audience:payload.aud===verificationPublicKey,
    key:createPublicKey(verificationPublicKey).asymmetricKeyDetails?.namedCurve==='prime256v1',
    fresh:payload.exp>now&&payload.iat<=now+30&&payload.iat>now-180,
    hardware:payload.hwmodel==='GCP_AMD_SEV_SNP',boot:payload.secboot===true,debug:payload.dbgstat==='disabled-since-boot',
    digest:/^sha256:[a-f0-9]{64}$/.test(imageDigest)&&payload.submods?.container?.image_digest===imageDigest&&
      (await c.text()).split(/\s/)[0]===imageDigest&&(!pinned||pinned===imageDigest)}
  const failed=Object.entries(checks).filter(([,v])=>!v).map(([k])=>k)
  if(failed.length) throw Object.assign(Error('Attestation checks failed: '+failed.join(', ')),{diagnostic:{checks, imageDigest, hardwareReported:payload.hwmodel, hardwareExpected:'GCP_AMD_SEV_SNP'}})
  return {verificationPublicKey,imageDigest,checks}
}
export function checkSignature(raw:string,signature:string,key:string){
  if(typeof signature!=='string'||!verify('sha256',Buffer.from(raw),{key,dsaEncoding:'ieee-p1363'},Buffer.from(signature,'base64')))throw Error('Hinkal signature rejected')
}
