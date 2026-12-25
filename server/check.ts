import {attest} from './attest.ts'
const start=performance.now()
const base={at:new Date().toISOString(),service:'api.hinkal.io/attestation',livePartnerKeyAvailable:Boolean(process.env.HINKAL_SECRET_KEY),payment:'not attempted',scope:'Public endpoint only. Release bundle provenance and partner access remain unverified.'}
try {
 const {imageDigest,checks}=await attest()
 console.log(JSON.stringify({...base,checks,imageDigest,ms:performance.now()-start},null,2))
} catch(e){console.log(JSON.stringify({...base,...(e as {diagnostic?:object}).diagnostic,error:(e as Error).message,ms:performance.now()-start},null,2));process.exitCode=1}
