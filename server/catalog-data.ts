import assert from 'node:assert/strict'
import {getAddress,zeroAddress} from 'viem'

type Catalog={
 service:string
 nonceEchoMatched:boolean
 modifiedBodiesRejected:boolean
 signedGetRequests:string[]
 catalog:{chain:number,assets:{symbol:string,contract:string,decimals:number}[]}
}

// Validate a saved public record. To authenticate a new response, run public-route.mjs.
export function erc20Entries(source:Catalog){
 assert.equal(source.service,'https://api.hinkal.io')
 assert.equal(source.catalog.chain,56)
 assert(source.nonceEchoMatched===true&&source.modifiedBodiesRejected===true)
 for(const path of ['/attestation','/supported-chains','/supported-tokens'])assert(source.signedGetRequests.includes(path))
 const data=source.catalog.assets
 assert(Array.isArray(data)&&data.length>1)
 const tokens=data.map(a=>{
  assert(Number.isSafeInteger(a.decimals)&&a.decimals>=0&&a.decimals<=255)
  assert.match(a.symbol,/^[A-Za-z0-9._-]{1,48}$/)
  return {...a,address:getAddress(a.contract)}
 })
 assert.equal(new Set(tokens.map(t=>t.address)).size,tokens.length)
 const native=tokens.find(t=>t.address===zeroAddress)
 assert(native?.symbol==='BNB'&&native.decimals===18)
 return tokens.filter(t=>t.address!==zeroAddress)
}
