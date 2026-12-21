import { readFileSync } from 'node:fs'
import { parse, compare } from './core.mjs'

try {
 const args = process.argv.slice(2)
 if (args.length !== 4 || args.some(x => !x.trim())) throw Error('Usage: node check.mjs baseline.csv replay.csv valueTolerance clockWindowMs')
 const [baseline, replay, tolerance, windowMs] = args
 const load = path => parse(readFileSync(path, 'utf8'))
 const a = load(baseline), b = load(replay)
 const rows = compare(a,b,Number(tolerance),Number(windowMs))
 // Flag any sample with two potential partners, even if a greedy pass matched both.
 function ambiguous(left,right) {
  let j=0, count=0
  for (const {t} of left) {
   while (j<right.length && right[j].t<t-Number(windowMs)) j++
   if (j+1<right.length && right[j+1].t<=t+Number(windowMs)) count++
  }
  return count
 }
 const ambiguousSamples = ambiguous(a,b)+ambiguous(b,a)
 const counts = {match:0,missing:0,extra:0,drift:0}
 for (const row of rows) counts[row.status]++
 const pass = counts.match===rows.length && ambiguousSamples===0
 console.log(JSON.stringify({pass, counts, ambiguousSamples, firstDifference:rows.find(r=>r.status!=='match')??null},null,2))
 process.exitCode=pass?0:1
} catch(e) {
 console.error(e.message)
 process.exitCode=2
}
