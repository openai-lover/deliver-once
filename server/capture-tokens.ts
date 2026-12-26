// Public list only. Bind to the already recorded P-256 public key.
import {strict as assert} from 'node:assert'
import {writeFileSync} from 'node:fs'
import {createPublicKey} from 'node:crypto'
import {createPublicClient,http,erc20Abi,keccak256} from 'viem'
import {bsc} from 'viem/chains'
import chains from '../evidence/public/signed-chains.json' with {type:'json'}
import {checkSignature,origin} from './attest.ts'
const nonce=crypto.randomUUID()
const source=origin+'/supported-tokens'
const response=await fetch(source+'?nonce='+nonce,{redirect:'error',credentials:'omit',signal:AbortSignal.timeout(18000)})
assert(response.ok)
const body=await response.text(), signature=response.headers.get('x-hinkal-response-signature')
assert(signature&&!/authorization|jwt|password|secret|bearer|private.key|hk_sk/i.test(body))
const key=createPublicKey({key:Buffer.from(chains.publicSpki,'base64'),type:'spki',format:'der'}).export({type:'spki',format:'pem'}).toString()
checkSignature(body,signature,key)
assert.throws(()=>checkSignature(body+' ',signature,key))
const list=JSON.parse(body)
assert(list.nonce===nonce&&list.success)
const [usdc,...others]=list.tokens['56'].filter((t:{symbol:string})=>t.symbol==='USDC')
assert(usdc&&others.length===0&&usdc.chainId===56)
const address=usdc.erc20TokenAddress.toLowerCase() as `0x${string}`
assert.equal(address,'0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d')
const urls=['https://bsc-rpc.publicnode.com','https://bsc-dataseed.bnbchain.org']
const nodes=urls.map(url=>createPublicClient({chain:bsc,cacheTime:0,transport:http(url,{timeout:12000,retryCount:0,fetchOptions:{credentials:'omit',redirect:'error'}})}))
const finalized=await Promise.all(nodes.map(n=>n.getBlock({blockTag:'finalized'})))
const blockNumber=finalized.reduce((h,b)=>b.number<h?b.number:h,finalized[0].number)
const reads=await Promise.all(nodes.map(async(n,i)=>{
 const options={address,abi:erc20Abi,blockNumber} as const
 const [chain,block,code,symbol,decimals]=await Promise.all([n.getChainId(),n.getBlock({blockNumber}),n.getCode({address,blockNumber}),n.readContract({...options,functionName:'symbol'}),n.readContract({...options,functionName:'decimals'})])
 assert(chain===56&&code&&code!=='0x'&&symbol===usdc.symbol&&decimals===usdc.decimals)
 assert.equal(block.hash,(await n.getBlock({blockNumber})).hash)
 return {source:urls[i],chain,number:Number(blockNumber),hash:block.hash,address,codeHash:keccak256(code),symbol,decimals}
}))
assert.deepEqual({...reads[0],source:''},{...reads[1],source:''})
console.log('Signed token list checked',reads[0])
if(process.argv.includes('--record'))writeFileSync('evidence/public/signed-tokens.json',JSON.stringify({at:new Date().toISOString(),source,nonce,body,signature,reads},null,2)+'\n')
