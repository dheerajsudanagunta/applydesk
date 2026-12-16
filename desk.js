const el = id => document.getElementById(id);
const fields = {first:"First name",last:"Last name",email:"Email",phone:"Phone",city:"City",linkedin:"LinkedIn URL",github:"GitHub URL",portfolio:"Portfolio URL",address:"Street address",state:"State / province",country:"Country",postal:"Postal code"};
function tab(name) {
  for(const id of ['role','tailor','apply','profile']){
    el(id).hidden=id!==name;
    el(id+'Tab').setAttribute('aria-pressed',String(id===name));
  }
  el('status').textContent='';
}
let target;
async function onPage(func,args=[]) {
  const [response] = await chrome.scripting.executeScript({target:{tabId:target.id},func,args});
  return response.result;
}
async function init() {
  [target] = await chrome.tabs.query({active:true,currentWindow:true});
  let {contact={},resume='',autoFill=false,resumeAsset=null} = await chrome.storage.local.get(['contact','resume','autoFill','resumeAsset']);
  let {baseResume}=await chrome.storage.local.get('baseResume');
  if(!baseResume && resume){
    baseResume={text:resume,name:resumeAsset?.name || 'Previously saved resume'};
    await chrome.storage.local.set({baseResume});
  }
  const showBase=()=>{el('baseName').textContent=baseResume?'Matching with '+baseResume.name:'Choose a base resume to score this role.';};
  showBase();
  let savedText=resume, savedAsset=resumeAsset, lastScan=null, blocked=false;
  let activeLabel=resumeAsset?.name || 'Saved resume text';
  const answerPrefix='screeningAnswer:';
  const answers={};
  for(const [key,value] of Object.entries(await chrome.storage.local.get(null))) {
    if(key.startsWith(answerPrefix)) answers[key.slice(answerPrefix.length)]=value;
  }
  function activeValues() {
    const parsed=resumeValues(resume);
    const personal=Object.fromEntries(Object.entries(contact).filter(([,value])=>value?.trim()));
    const result={...parsed,...personal,answers};
    result.full=[result.first,result.last].filter(Boolean).join(' ') || parsed.full;
    result.resumeText=resume;
    result.work=workHistory(resume);
    if(result.work.length===1){
      result.company ||= result.work[0].company; result.title ||= result.work[0].title;
    }
    result.skills=detectedSkills(resume).join(', ');
    return result;
  }
  function setBusy(busy) {
    for (const id of ['resumeFile','scan','profileTab','applyTab']) el(id).disabled=busy;
    el('fill').disabled=busy || blocked || !lastScan;
    el('editor').querySelector('button').disabled=busy;
    el('questions').querySelectorAll('button').forEach(button=>button.disabled=busy);
  }
  function showSource() {
    el('resumeRead').hidden=blocked || !resume;
    el('skillRead').textContent=blocked?'':detectedSkills(resume).join(', ') || 'No skills recognized.';
    el('textRead').textContent=blocked?'':resume;
    el('activeResume').textContent=blocked?'Choose a readable resume to continue.':resume?'Using '+activeLabel:'Choose a resume, or save contact details in My profile.';
  }
  function showReport(scan) {
    lastScan=scan;
    const report=el('report'); report.replaceChildren();
    const needs=scan.report.filter(row=>!['Matches','Filled','Ready to fill','Already attached'].includes(row.state) && !row.state.startsWith('Attached ')).length;
    el('auditTitle').textContent=scan.report.length+' fields scanned · '+needs+' to review';
    const questions=el('questions');questions.replaceChildren();
    for(const {label,state,required,questionId,saved} of scan.report) {
      if(questionId){
        const row=document.createElement('article');
        const title=document.createElement('strong');title.textContent=label;
        const info=document.createElement('small');
        const scope=questionId.startsWith('global:')?'Equivalent questions across applications':'This question on this application page';
        info.textContent=state+' · '+scope+(saved?' · Saved: '+saved:'');
        row.append(title,info);
        for(const answer of ['yes','no','forget']){
          if(answer==='forget' && !saved) continue;
          const button=document.createElement('button');
          button.textContent=answer==='forget'?'Forget':'Save '+answer;
          button.onclick=()=>run(async()=>{
            if(answer==='forget'){
              await chrome.storage.local.remove(answerPrefix+questionId);delete answers[questionId];
            } else {
              const record={answer};await chrome.storage.local.set({[answerPrefix+questionId]:record});answers[questionId]=record;
            }
            showReport(await onPage(applicationFields,[answer==='forget'?'preview':'answer',{...activeValues(),targetQuestion:questionId}]));
          });
          row.append(button);
        }
        questions.append(row);
      }
      const entry=document.createElement('small');
      entry.textContent=label+(required?' (required)':'')+' — '+state; report.append(entry);
    }
    if(scan.inaccessible) {
      const note=document.createElement('p');note.textContent='An embedded frame could not be scanned. Open the employer’s application directly.';report.append(note);
    }
  }
  async function scanForm() {
    const scan=await onPage(applicationFields,['scan',activeValues()]);
    showReport(scan);
    if(scan.attachmentError) throw Error(scan.attachmentError);
    if(scan.selected) {
      const f=scan.selected;
      const bytes=Uint8Array.from(atob(f.data),c=>c.charCodeAt(0));
      const parsed=await readResume(new File([bytes],f.name,{type:f.type,lastModified:f.modified}));
      resume=parsed.text;resumeAsset=parsed.file;activeLabel=f.name+' (attached to this application)';
    } else {
      resume=savedText;resumeAsset=savedAsset;activeLabel=savedAsset?.name || 'Saved resume text';
    }
    blocked=false;showSource();
  }
  async function fill() {
    if(blocked) return;
    const scan=await onPage(applicationFields,['fill',activeValues(),resumeAsset]);
    showReport(scan); el('audit').open=true;
    el('status').textContent='Review the scanned fields before submitting.';
  }
  async function run(task) {
    setBusy(true);
    try { await task(); }
    catch(error) {blocked=true;showSource();el('status').textContent=error.message || 'Could not read the application or resume.';}
    finally { setBusy(false); }
  }
  el('autoFill').checked = autoFill;
  for (const [id,title] of Object.entries(fields)) {
    const label = document.createElement('label'), input = document.createElement('input');
    input.id = id; label.htmlFor = id; label.textContent = title; input.value = contact[id] || '';
    el('fields').append(label,input);
  }
  el('resume').value = resume;
  for(const id of ['role','tailor','apply','profile']) el(id+'Tab').onclick=()=>tab(id);
  el('copyPrompt').onclick=async()=>{
    try {await navigator.clipboard.writeText(el('prompt').value); el('status').textContent='Prompt copied.';}
    catch {el('prompt').select();el('status').textContent='Copy the selected prompt.';}
  };
  el('baseFile').onchange=async()=>{
    const file=el('baseFile').files[0];if(!file) return;
    el('baseFile').disabled=true;
    try {
      const parsed=await readResume(file);
      const next={name:file.name,text:parsed.text};
      await chrome.storage.local.set({baseResume:next});
      baseResume=next;showBase();reviewRole();
    } catch(error){el('status').textContent=error.message;}
    finally {el('baseFile').value='';el('baseFile').disabled=false;}
  };
  if(/^https?:/.test(target.url||'')){
    const url=new URL(target.url);
    const origin=url.protocol+'//'+url.hostname+'/*';
    const id='role-'+Array.from(new TextEncoder().encode(origin),v=>v.toString(16).padStart(2,'0')).join('');
    const button=el('enableBadge');
    button.hidden=(await chrome.scripting.getRegisteredContentScripts({ids:[id]})).length>0 && await chrome.permissions.contains({origins:[origin]});
    button.onclick=async()=>{
      try{
        if(!await chrome.permissions.request({origins:[origin]}))return;
        const js=['detect.js','watch.js'];
        if(!(await chrome.scripting.getRegisteredContentScripts({ids:[id]})).length)
          await chrome.scripting.registerContentScripts([{id,matches:[origin],js}]);
        await chrome.scripting.executeScript({target:{tabId:target.id},files:js});
        button.hidden=true;el('status').textContent='Toolbar match enabled for this site.';
      } catch(error){el('status').textContent=error.message;}
    };
  }
  el('editor').onsubmit = async event => {
    event.preventDefault();
    const next = Object.fromEntries(Object.keys(fields).map(k => [k,el(k).value.trim()]));
    try {
      const edited=el('resume').value.trim();
      if(edited!==savedText) savedAsset=null;
      await chrome.storage.local.set({contact:next,resume:edited,resumeAsset:savedAsset,autoFill:el('autoFill').checked});
      savedText=edited;
      autoFill = el('autoFill').checked; contact = next; resume = el('resume').value.trim(); tab('apply');
      el('results').replaceChildren(); el('status').textContent = 'Profile saved.'; await refreshPage();
    } catch { el('status').textContent = 'Could not save this profile.'; }
  };
  el('fill').onclick=()=>run(fill);
  el('scan').onclick=()=>run(refresh);
  el('resumeFile').onchange=()=>run(async()=>{
    const file=el('resumeFile').files[0];
    if(!file) return;
    el('resumeFile').value='';
    blocked=true;
    const scan=await onPage(applicationFields,['scan',{}]);
    showReport(scan);
    const parsed=await readResume(file);
    await chrome.storage.local.set({resume:parsed.text,resumeAsset:parsed.file});
    resume=savedText=parsed.text;resumeAsset=savedAsset=parsed.file;
    el('resume').value=savedText;activeLabel=file.name;blocked=false;showSource();
    if(el('job').value.trim()) reviewRole();
    await fill();
  });
  el('import').onclick = async () => {
    try {const selection = await onPage(() => window.getSelection().toString().trim());
      if (selection) {el('job').value = selection; el('results').replaceChildren(); reviewRole();}
      el('status').textContent = selection ? 'Selection imported.' : 'Highlight the job description on the page or paste it here.';
    } catch {el('status').textContent='Paste the job description here.';}
  };
  function appendText(parent,tag,text){
    const item=document.createElement(tag);item.textContent=text;parent.append(item);return item;
  }
  function reviewRole(){
    const out=el('results'),job=el('job').value.trim();
    out.replaceChildren();el('prompt').value='';el('copyPrompt').disabled=true;
    if(!baseResume?.text || !job){
      el('prompt').placeholder='Choose a base resume and a job description in Role match.';
      return;
    }
    const match=roleMatch(job,baseResume.text);
    appendText(out,'h2',match.percent===null?'Review manually':match.percent+'% · '+match.decision);
    appendText(out,'p',match.rows.length?match.matched+' of '+match.rows.length+' recognized items have resume evidence. Apply threshold: 75%. Each item counts equally.':'No scorable requirements recognized.');
    const advice={Skills:'Add a project or bullet if you used this skill.',Experience:'Check the requested duration and specialty against your work history.',Certifications:'List the exact credential if you hold it.',Industry:'Add a relevant client or industry example if accurate.'};
    for(const [category,next] of Object.entries(advice)){
      const rows=match.rows.filter(r=>r.category===category);
      const section=document.createElement('details');out.append(section);
      appendText(section,'summary',category+' · '+(rows.length?rows.filter(r=>r.evidence).length+'/'+rows.length:'No recognized requirement'));
      for(const row of rows){
        const entry=document.createElement('article');section.append(entry);
        appendText(entry,'strong',row.skill);
        appendText(entry,'small','Posting: '+row.posting);
        appendText(entry,'small',row.evidence?'Resume: '+row.evidence:'Needs review. '+next);
      }
      if(rows.some(r=>!r.evidence) && match.decision==='Review gaps')section.open=true;
    }
    el('prompt').value=tailoringPrompt(job,baseResume.text,match);el('copyPrompt').disabled=false;
  }
  el('job').oninput=reviewRole;el('compare').onclick=reviewRole;
  async function refresh() {
    lastScan=null;
    const page=await onPage(detectPosting);
    if(page.text) el('job').value=page.text;
    el('source').open=!el('job').value.trim();
    el('detection').textContent=page.text?'Job description detected.':'Paste a job description to compare skills.';
    reviewRole();
    await scanForm();
    if(autoFill && page.application && (resume || Object.values(contact).some(Boolean) || Object.keys(answers).length)) await fill();
    else showReport(await onPage(applicationFields,['preview',activeValues()]));
  }
  async function refreshPage(){await run(refresh);}
  reviewRole();
  await refreshPage();
}
init().catch(() => {el('status').textContent='Could not open the application. Reopen Apply Desk on the employer’s page.';});
