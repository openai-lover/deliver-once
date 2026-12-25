// Public ERC-20 precision reconciliation. The general Hinkal catalog grants no partner access.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {createPublicClient,http,erc20Abi} from 'viem'
import {bsc} from 'viem/chains'
import {erc20Entries} from './catalog-data.ts'
const raw=readFileSync(new URL('../evidence/public/public-route.json',import.meta.url))
const source=JSON.parse(raw.toString())
const started=performance.now()
async function inspect(){
 const tokens=erc20Entries(source)
 const client=createPublicClient({chain:bsc,transport:http('https://bsc-rpc.publicnode.com',{retryCount:0,timeout:17000})})
 assert.equal(await client.getChainId(),56)
 const block=await client.getBlock({blockTag:'finalized'})
 const calls=tokens.map(t=>({address:t.address,abi:erc20Abi,functionName:'decimals'} as const))
 const reads=await client.multicall({allowFailure:true,batchSize:0,blockNumber:block.number,contracts:calls})
 const checks=tokens.map((t,i)=>({symbol:t.symbol,address:t.address,expected:t.decimals,actual:reads[i].result??null,matched:reads[i].status==='success'&&reads[i].result===t.decimals}))
 assert.equal(block.hash,(await client.getBlock({blockNumber:block.number})).hash)
 const issues=checks.filter(t=>!t.matched)
 return {chain:56,observedAt:new Date().toISOString(),finalizedHeight:Number(block.number),finalizedHash:block.hash,
  sourceSha256:createHash('sha256').update(raw).digest('hex'),sourceObservedAt:source.observedAt,
  contracts:tokens.length,matched:checks.length-issues.length,issues,ms:performance.now()-started,
  scope:'Hinkal catalog contracts on BSC checked with decimals() at a finalized height. Native BNB excluded. No partner support or settlement inferred.',
  reproduce:'node server/catalog.ts'}
}
try{
 const out=await inspect()
 console.log(JSON.stringify(out,null,2))
 if(out.issues.length)process.exitCode=1
}catch{console.error('Catalog or RPC check unavailable');process.exitCode=1}
