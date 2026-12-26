import {run} from './loop.mjs'

const el=id=>document.getElementById(id)
const examples=[
 ['Requires Python, SQL and Docker.','Built pipelines with Python and SQL.','Compare my skills and suggest one next step.'],
 ['Requires Kubernetes and AWS.','Deployed services on K8s and Amazon Web Services.','Check my platform skills, including aliases.'],
 ['Requires Java.','Built extensions with JavaScript.','Does my resume mention Java for this job?']
]

const id=location.hash.slice(1)
const posting=id?(await chrome.storage.session.get(id))[id]:''
if(id) await chrome.storage.session.remove(id)
const {baseResume}=await chrome.storage.local.get('baseResume')
examples.push([posting||'',baseResume?.text||'',examples[0][2]])
let log
function reset(){
  el('save').disabled=true
  el('trace').replaceChildren()
  el('result').textContent=''
  el('status').textContent='Ready to run. Use fictional examples for public logs.'
  log=null
}
el('sample').onchange=()=>{
  const values=examples[el('sample').selectedIndex]
  ;['job','resume','task'].forEach((key,i)=>el(key).value=values[i])
  reset()
}
el('sample').onchange()
el('inputs').oninput=reset
function show(turn,label,data){
  el('status').textContent='LLM call '+turn+' · '+label
  if(label==='Calling provider')return
  const item=document.createElement('details'),title=document.createElement('summary'),body=document.createElement('pre')
  title.textContent=el('status').textContent
  body.textContent=JSON.stringify(data,null,2)
  item.open=true
  item.append(title,body)
  el('trace').append(item)
}
el('run').onclick=async()=>{
  reset()
  const config=Object.fromEntries(['job','resume','task','model'].map(k=>[k,el(k).value.trim()]))
  for(const [k,v] of Object.entries(config)) if(!v){el('status').textContent='Please enter '+k+'.';return}
  el('inputs').disabled=true
  try{
    log=await run(config,show)
    const r=log.result
    el('result').textContent=r.percent+'% skill coverage · '+r.matched.length+' of '+r.total+'\nMatched: '+(r.matched.join(', ')||'None')+'\nMissing: '+(r.missing.join(', ')||'None')+'\n\n'+r.answer
    el('save').disabled=false
  }catch(e){el('status').textContent=e.message==='Failed to fetch'?'Check Uvicorn on port 8000 and the extension ID in backend/main.py.':e.message}
  finally{el('inputs').disabled=false}
}
el('save').onclick=()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(log,null,2)],{type:'application/json'}))
  a.download='example-'+(el('sample').selectedIndex+1)+'.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
