import {workerData,parentPort} from 'node:worker_threads'
import {Ledger} from '../server/ledger.ts'
import {split} from '../fixtures/order.ts'
const db=new Ledger(workerData.path)
db.ingest(workerData.id,split,180)
db.db.close()
parentPort!.postMessage('ok')
