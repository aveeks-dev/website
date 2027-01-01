import { readFileSync } from 'node:fs'
import { parse, inspect } from './core.mjs'

try {
 const args = process.argv.slice(2)
 if (args.length !== 4 || args.some(x => !x.trim())) throw Error('Usage: node check.mjs baseline.csv replay.csv valueTolerance clockWindowMs')
 const [baseline, replay, tolerance, windowMs] = args
 const load = path => parse(readFileSync(path, 'utf8'))
 const a = load(baseline), b = load(replay)
 const {report}=inspect(a,b,Number(tolerance),Number(windowMs))
 console.log(JSON.stringify(report,null,2))
 process.exitCode=report.pass?0:1
} catch(e) {
 console.error(e.message)
 process.exitCode=2
}
