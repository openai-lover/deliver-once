import {decodeEventLog,erc20Abi,type Hex} from 'viem'
import type {Receipt} from './reconcile.ts'

export const transferTopic='0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'
type EventLog={address:string;removed:boolean;topics:Hex[];data:Hex;logIndex:number}

// Shared by the public synthetic exercise and the operator's read-only BSC adapter.
export function credits(logs:EventLog[],token:string):Receipt['logs']{
 const selected:Receipt['logs']=[]
 for(const log of logs){
  if(log.address.toLowerCase()!==token.toLowerCase()||log.removed||log.topics[0]!==transferTopic)continue
  if(log.topics.length!==3||log.data.length!==66||!Number.isSafeInteger(log.logIndex)||log.logIndex<0)
    throw Error('Ambiguous transfer event')
  const {args}=decodeEventLog({abi:erc20Abi,eventName:'Transfer',topics:log.topics as [Hex,Hex,Hex],data:log.data})
  selected.push({index:log.logIndex,asset:token.toLowerCase(),to:args.to.toLowerCase(),value:args.value.toString()})
 }
 return selected
}
