import assert from 'node:assert/strict'
import vm from 'node:vm'
import fs from 'node:fs'
import {run,extract_job_skills,read_resume_skills,calculate_skill_match} from './loop.mjs'
vm.runInThisContext(fs.readFileSync('../matching.js','utf8'))
assert.throws(()=>extract_job_skills(''),/Paste/)
assert.throws(()=>read_resume_skills(''),/Select/)
assert.throws(()=>calculate_skill_match(),/both/)
for(const [job,resume,expected] of [
 ['Requires Python, SQL and Docker.','Built pipelines with Python and SQL.',67],
 ['Requires Kubernetes and AWS.','Deployed services on K8s and Amazon Web Services.',100],
 ['Requires Java.','Built extensions with JavaScript.',0]
]){
 let history=[]
 globalThis.fetch=async(url,options)=>{
   const {contents}=JSON.parse(options.body)
   assert.deepEqual(contents.slice(0,-1),history)
   const {available}=JSON.parse(contents.at(-1).parts[0].text)
   const tool=available.at(expected===100?0:-1)
   const text=JSON.stringify({tool,args:{},answer:tool==='finish'?'Test only':undefined})
   const content={role:'model',parts:[{text}]}
   history=[...contents,content]
   return Response.json({reply:text})
 }
 const log=await run({job,resume,model:'mock',key:'dummy-secret',task:'Compare'},()=>{})
 console.log(log.result)
 assert.equal(log.result.percent,expected)
 assert.deepEqual(log.contents,history)
 assert.equal(history.length,8)
 assert(!JSON.stringify(log).includes('dummy-secret'))
}
