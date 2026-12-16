// All page reads and writes run in Chrome's isolated extension world.
async function applicationFields(mode, values={}, attachment=null) {
  const aliases={
    first:'first name|given name|firstname',last:'last name|surname|family name|lastname',full:'name|full name|your name|legal name',
    email:'email|email address|e mail|personal email', phone:'phone|telephone|mobile|phone number|mobile number|telephone number',
    address:'address|street address|address line 1',city:'city|current city',location:'location|current location',state:'state|province|state province',country:'country|country of residence',postal:'zip|zip code|postal code',
    github:'github|github url|github profile',linkedin:'linkedin|linkedin profile|linkedin url|linkedin profile url',portfolio:'website|personal website|portfolio|portfolio url',
    company:'company|employer|current employer|current company|company name',title:'current title|current job title|job title|position title',
    startDate:'employment start date|work start date',endDate:'employment end date|work end date',school:'university|school|school name|institution|school university',degree:'degree|degree type',major:'major|field of study|discipline',
    skills:'skills|technical skills',resumeText:'resume text|plain text resume|paste your resume',resumeFile:'resume|upload resume|attach resume|resume cv|cv|curriculum vitae|upload your resume'
  };
  const autocomplete={'given-name':'first','family-name':'last',name:'full',email:'email',tel:'phone','street-address':'address','address-line1':'address','address-level2':'city','address-level1':'state','postal-code':'postal','country-name':'country'};
  const clean=s=>(s||'').replace(/([a-z])([A-Z])/g,'$1 $2').toLowerCase().replace(/\brésumé\b/g,'resume').replace(/\b(required|optional)\b/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  const controls=[],report=[];
  let inaccessible=0;
  function collect(root) {
    for(const node of root.querySelectorAll('*')) {
      if(node.shadowRoot) collect(node.shadowRoot);
      if(node.tagName==='IFRAME') {
        if(!node.checkVisibility()) continue;
        if(node.contentDocument) collect(node.contentDocument); else inaccessible++;
      }
      if(!node.matches('input,select,textarea,[role=combobox],[role=radio]') || node.matches(':disabled') || node.readOnly || node.closest('[inert],[aria-hidden=true]')) continue;
      const type=node.getAttribute('role')==='radio' && node.tagName!=='INPUT'?'aria-radio':node.type || '';
      if(['submit','button','reset','hidden','image','password'].includes(type)) continue;
      const labels=[node.getAttribute('aria-label'), ...Array.from(node.labels||[],l=>l.textContent),
        (node.getAttribute('aria-labelledby')||'').split(/\s+/).map(id=>root.getElementById?.(id)?.textContent).filter(Boolean).join(' ')].filter(Boolean);
      const label=labels[0] || node.placeholder || node.name || node.id || 'Unlabeled field';
      const hints=(labels.length?labels:[node.placeholder,node.name,node.id,node.dataset?.automationId]).map(clean);
      let key=Object.keys(aliases).find(k=>hints.some(h=>aliases[k].split('|').includes(h)));
      if(!key && !labels.length) key=autocomplete[(node.autocomplete||'').split(' ').pop()];
      if(type==='file' && hints.some(h=>/\b(resume|cv)\b/.test(h) && !/cover letter/.test(h))) key='resumeFile';
      if(type==='file' && key!=='resumeFile') key=null;
      if(type==='search' && !labels.length) key=null;
      if(type!=='file' && key==='resumeFile') key=node.tagName==='TEXTAREA'?'resumeText':null;
      const shown=node.checkVisibility({visibilityProperty:true,opacityProperty:true}) && node.getClientRects().length;
      if(!shown && !(['file','radio'].includes(type) && Array.from(node.labels||[]).some(l=>l.getClientRects().length))) continue;
      controls.push({node,type,label:label.trim().slice(0,150),key});
    }
  }
  collect(document);
  const previous=globalThis.__applyDeskValues ||= new WeakMap();
  // Reuse only explicitly equivalent questions across applications.
  function questionKey(question, node) {
    const q=question.normalize('NFKC').toLowerCase().replace(/\bu\.s\.a?\.?/g,'us').replace(/[?*\s]+$/g,'').replace(/\s+/g,' ').trim();
    if (/^(?:are you (?:legally )?(?:authorized|authorised|eligible) to work|do you (?:currently )?have (?:the )?(?:legal )?(?:right|authorization) to work) in (?:the )?(?:us|usa|united states(?: of america)?)$/.test(q)) return 'global:us-work';
    if (/^will you(?:,? (?:now or in the future|now or at any time in the future),?)? require (?:visa |employment visa )?sponsorship (?:now or in the future|now or at any time in the future)$/.test(q)) return 'global:sponsor-now-future';
    if (/^(?:will you (?:now or in the future|now or at any time in the future)|do you now or will you in the future)[, ]+require (?:employment )?(?:visa sponsorship|sponsorship for (?:an )?employment visa(?: status)?)$/.test(q)) return 'global:sponsor-now-future';
    if (/^(?:are you (?:willing|open) to relocate|would you (?:be willing to |consider )relocat(?:e|ing))$/.test(q)) return 'global:relocate';
    const url=new URL(node.ownerDocument.URL);
    return 'page:'+JSON.stringify([url.origin,url.pathname,url.search,q]);
  }
  const word=node=>(node.textContent||'').trim().toLowerCase();
  function accessible(node) {
    if(!node) return '';
    const root=node.getRootNode();
    return (node.getAttribute('aria-labelledby')||'').split(/\s+/).map(id=>root.getElementById?.(id)?.textContent).filter(Boolean).join(' ').trim() || node.getAttribute('aria-label') || '';
  }
  const binaryNodes=new Set(), binaryGroups=[];
  const radios=controls.filter(c=>c.type==='radio');
  for(const c of controls) {
    if(binaryNodes.has(c.node)) continue;
    let options, question, selectedValue, apply;
    const n=c.node;
    if(c.type==='aria-radio'){
      const group=n.closest('[role=radiogroup]');
      if(!group) continue;
      options=[...group.querySelectorAll('[role=radio]')].filter(o=>o.closest('[role=radiogroup]')===group);
      const caption=o=>(accessible(o)||o.textContent).trim().toLowerCase();
      if(options.length!==2 || options.some(o=>o.getAttribute('aria-disabled')==='true') || !['yes','no'].every(w=>options.some(o=>caption(o)===w))) continue;
      question=accessible(group);
      const checked=options.find(o=>o.getAttribute('aria-checked')==='true');
      selectedValue=checked && caption(checked);
      apply=answer=>{const o=options.find(o=>caption(o)===answer);o.click();return o.getAttribute('aria-checked')==='true';};
    } else if(n.tagName==='SELECT' && !n.multiple) {
      const choices=[...n.options].filter(o=>!o.disabled && (o.value || ['yes','no'].includes(word(o))));
      const labels=choices.map(word);
      if(labels.length!==2 || !labels.includes('yes') || !labels.includes('no')) continue;
      question=accessible(n) || n.labels?.[0]?.textContent || '';
      // A wrapping label can also contain all option text.
      if(n.labels?.[0]?.contains(n) && !accessible(n)) {
        const copy=n.labels[0].cloneNode(true);copy.querySelectorAll('select').forEach(s=>s.remove());question=copy.textContent;
      }
      options=[n];
      selectedValue=choices.find(o=>o.selected) && word(choices.find(o=>o.selected));
      apply=answer=>{
        const choice=choices.find(o=>word(o)===answer);
        const view=n.ownerDocument.defaultView;
        Object.getOwnPropertyDescriptor(view.HTMLSelectElement.prototype,'value').set.call(n,choice.value);
        for(const name of ['input','change']) n.dispatchEvent(new view.Event(name,{bubbles:true,composed:true}));
        return choice.selected;
      };
    } else if(c.type==='radio'){
      const container=n.closest('[role=radiogroup],fieldset');
      const group=radios.filter(r=>r.node.getRootNode()===n.getRootNode() && r.node.form===n.form && r.node.name===n.name && r.node.closest('[role=radiogroup],fieldset')===container);
      if(group.length!==2 || (!container && !n.name)) continue;
      const optionName=r=>(r.node.getAttribute('aria-label') || r.node.labels?.[0]?.textContent || r.node.value).trim().toLowerCase();
      if(!['yes','no'].every(w=>group.some(r=>optionName(r)===w))) continue;
      question=accessible(container) || container?.querySelector(':scope > legend')?.textContent;
      if(!question) {
        const holder=n.closest('.field,.form-group,[data-automation-id^="formField"]');
        if(holder && group.every(r=>holder.contains(r.node))) question=holder.querySelector('legend,label:not([for]),.field-label')?.textContent;
      }
      options=group.map(r=>r.node);
      selectedValue=group.find(r=>r.node.checked) && optionName(group.find(r=>r.node.checked));
      apply=answer=>{const choice=group.find(r=>optionName(r)===answer).node;choice.click();return choice.checked;};
    } else continue;
    question=question?.trim();
    if(!question || question.length<6 || question.length>600) continue;
    options.forEach(o=>binaryNodes.add(o));
    binaryGroups.push({question,id:questionKey(question,n),selectedValue,apply,required:options.some(o=>o.required),node:n});
  }
  for(const group of binaryGroups) {
    const {id,question,node,selectedValue}=group;
    const answer=values.answers?.[id]?.answer;
    let state='Choose Yes or No';
    if(selectedValue) state='Already answered: '+selectedValue;
    if(answer==='yes' || answer==='no'){
      if(selectedValue===answer) state='Matches';
      else if(selectedValue && previous.get(node)!==selectedValue) state='Existing answer differs — review';
      else if(mode==='fill' || (mode==='answer' && id===values.targetQuestion)){
        if(group.apply(answer)) {state='Filled';previous.set(node,answer);} else state='Review';
      } else state='Ready to fill';
    }
    report.push({label:question,state,required:group.required,questionId:id,saved:answer});
  }
  const counts={};
  for(const c of controls) counts[c.key]=(counts[c.key]||0)+1;
  const positions={};
  let selected=null, attachmentError='';
  for(const {node,type,label,key} of controls) {
    if(binaryNodes.has(node)) continue;
    const index=positions[key]||0;
    positions[key]=index+1;
    const repeatedWork=['company','title','startDate','endDate'].includes(key) && counts[key]>1;
    const paired=repeatedWork && values.work?.length===counts[key] && counts.company===counts.title && counts.company===counts[key];
    const value=paired?values.work[index]?.[key]:values[key];
    let state='Needs your input';
    const view=node.ownerDocument.defaultView;
    if(type==='file' && key==='resumeFile') {
      const file=node.files?.[0];
      state=file?'Already attached':'Needs resume';
      if(mode==='scan' && file && counts[key]===1){
        if(file.size>4*1024*1024) attachmentError='The attached resume exceeds 4 MB.';
        else {
          const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=reject;r.readAsDataURL(file);});
          selected={name:file.name,type:file.type,data,modified:file.lastModified};
        }
      }
      if(mode==='scan' && counts[key]>1 && file) attachmentError='Multiple resume uploads found. Choose the version to use.';
      if(mode==='fill' && attachment && counts[key]===1) {
        try {
          const bytes=Uint8Array.from(atob(attachment.data),c=>c.charCodeAt(0));
          const f=new view.File([bytes],attachment.name,{type:attachment.type,lastModified:attachment.modified});
          const accepts=(node.accept||'').toLowerCase().split(',').map(s=>s.trim()).filter(Boolean);
          if(!accepts.length || accepts.some(a=>a.startsWith('.')?f.name.toLowerCase().endsWith(a):a===f.type||a==='*/*')){
            const dt=new view.DataTransfer(); dt.items.add(f); node.files=dt.files;
            for(const name of ['input','change']) node.dispatchEvent(new view.Event(name,{bubbles:true}));
            state='Attached '+f.name;
          } else state='File format needs review';
        } catch {state='Attach manually';}
      }
    } else if(key && value && !['checkbox','radio'].includes(type) && (node.tagName==='SELECT' || node.getAttribute('role')!=='combobox') && !node.hasAttribute('aria-autocomplete') && ['INPUT','SELECT','TEXTAREA'].includes(node.tagName)) {

      if(!paired && counts[key]>1 && ['title','company','school','degree','major'].includes(key)) state='Review repeated entries';
      else {
        let target=value;
        if(node.tagName==='SELECT') target=[...node.options].find(o=>!o.disabled && o.value && [o.value,o.textContent].some(v=>clean(v)===clean(value)))?.value;
        if(!target) state='Choose an option';
        else if(node.value===target) state='Matches';
        else if(node.value && previous.get(node)!==node.value) state='Existing answer differs — review';
        else if(mode==='fill'){
          const proto=node.tagName==='SELECT'?view.HTMLSelectElement.prototype:node.tagName==='TEXTAREA'?view.HTMLTextAreaElement.prototype:view.HTMLInputElement.prototype;
          Object.getOwnPropertyDescriptor(proto,'value').set.call(node,target);
          for(const name of ['input','change']) node.dispatchEvent(new view.Event(name,{bubbles:true,composed:true}));
          state=node.value===target?'Filled':'Review';
          if(state==='Filled') previous.set(node,target);
        } else state='Ready to fill';
      }
    } else if(node.value && !['radio','checkbox','file'].includes(type)) state='Review existing answer';
    report.push({label,state,required:node.required||node.getAttribute('aria-required')==='true'});
  }
  return {report,selected,attachmentError,inaccessible};
}
