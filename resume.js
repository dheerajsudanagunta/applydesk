async function docxText(buffer) {
  const view = new DataView(buffer);
  let end = buffer.byteLength - 22;
  while (end >= Math.max(0,buffer.byteLength - 65557) && view.getUint32(end,true) !== 0x06054b50) end--;
  if (end < 0 || view.getUint32(end,true) !== 0x06054b50) throw Error('Invalid Word document.');
  const parts=[];
  let offset = view.getUint32(end+16,true);
  const decode = new TextDecoder();
  for (let i=0; i<view.getUint16(end+10,true); i++) {
    if (view.getUint32(offset,true) !== 0x02014b50) break;
    const length = view.getUint16(offset+28,true);
    const name = decode.decode(new Uint8Array(buffer,offset+46,length));
    if (/^word\/(document|header\d+|footer\d+)\.xml$/.test(name)) {
      const local = view.getUint32(offset+42,true);
      const start = local+30+view.getUint16(local+26,true)+view.getUint16(local+28,true);
      if (view.getUint32(offset+24,true)>8000000) throw Error('Word document text is too large.');
      let blob = new Blob([buffer.slice(start,start+view.getUint32(offset+20,true))]);
      const method = view.getUint16(offset+10,true);
      if (method === 8) blob = await new Response(blob.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
      else if (method !== 0) throw Error('Unsupported Word compression.');
      const parser=sax.parser(true,{xmlns:true});
      const chunks=[];
      let capture=false;
      parser.onopentag=node=>{
        if(!/wordprocessingml/.test(node.uri)) return;
        if(node.local==='t') capture=true;
        if(['tab','br','cr','p'].includes(node.local)) chunks.push(node.local==='tab'?'\t':'\n');
      };
      parser.ontext=value=>{if(capture) chunks.push(value);};
      parser.onclosetag=()=>{capture=false;};
      parser.write(await blob.text()).close();
      parts.push({name,text:chunks.join('').trim()});
    }
    offset += 46+length+view.getUint16(offset+30,true)+view.getUint16(offset+32,true);
  }
  if(!parts.some(p=>p.name==='word/document.xml')) throw Error('Word document text was unavailable.');
  const order=p=>p.name.includes('/header')?0:p.name.includes('/footer')?2:1;
  return [...new Set(parts.sort((a,b)=>order(a)-order(b)).map(p=>p.text))].join('\n');
}
function pdfPageText(items) {
  let text='', previous=null;
  for(const item of items) {
    if(typeof item.str!=='string') continue;
    if(previous && !previous.hasEOL && previous.str && item.str) {
      const height=Math.max(1,Math.abs(item.height || item.transform[3]));
      const gap=item.transform[4]-(previous.transform[4]+previous.width);
      if(Math.abs(item.transform[5]-previous.transform[5])>height*0.55 || gap < -height || gap>height*2) text+='\n';
      else if(gap>height*0.10 && !/\s$/.test(text) && !/^\s/.test(item.str)) text+=' ';
    }
    text+=item.str;
    if(item.hasEOL) text+='\n';
    if(item.str || item.hasEOL) previous=item;
  }
  return text;
}
async function readResume(file) {
  if (file.size > 4*1024*1024) throw Error('Choose a file smaller than 4 MB.');
  const ext = file.name.split('.').pop().toLowerCase();
  const buffer = await file.arrayBuffer();
  let text;
  if (ext==='txt') text = new TextDecoder().decode(buffer);
  else if (ext==='doc') text = word97Text(buffer);
  else if (ext==='docx') text = await docxText(buffer);
  else if (ext==='pdf') {
    const pdf = await import('./vendor/pdf.min.mjs');
    pdf.GlobalWorkerOptions.workerSrc = chrome.runtime.getURL('vendor/pdf.worker.min.mjs');
    const doc = await pdf.getDocument({data:new Uint8Array(buffer.slice(0)),isEvalSupported:false,useSystemFonts:true,useWorkerFetch:true,cMapUrl:chrome.runtime.getURL('vendor/cmaps/'),cMapPacked:true,standardFontDataUrl:chrome.runtime.getURL('vendor/standard_fonts/')}).promise;
    try {
      const lines=[];
      for (let i=1;i<=doc.numPages;i++) {
        const content=await (await doc.getPage(i)).getTextContent();
        lines.push(pdfPageText(content.items));
      }
      text=lines.join('\n');
    } finally { await doc.destroy(); }
  } else throw Error('Choose a PDF, DOC, DOCX, or TXT resume.');
  if (!text.trim()) throw Error('No readable text found. Choose a text-based resume.');
  const url=await new Promise((resolve,reject)=>{
    const r=new FileReader(); r.onload=()=>resolve(r.result); r.onerror=reject; r.readAsDataURL(file);
  });
  return {text:text.trim(),file:{name:file.name,type:file.type,data:url.split(',')[1],modified:file.lastModified}};
}
function resumeValues(text) {
  const lines=text.split(/\n/).map(line=>line.trim()).filter(Boolean);
  const values={};
  const labels={name:'full','first name':'first','last name':'last',city:'city',location:'location',state:'state',country:'country','postal code':'postal',address:'address',portfolio:'portfolio','current employer':'company','current company':'company','current title':'title','job title':'title',university:'school',school:'school',degree:'degree',major:'major','field of study':'major'};
  for (const line of lines) {
    const match=line.match(/^([^:]{2,23}):\s*(.{1,160})$/);
    const key=match && labels[match[1].toLowerCase()];
    if(key && !values[key]) values[key]=match[2].trim();
  }
  const header=lines.slice(0,7).join('\n');
  values.email=header.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i)?.[0];
  values.phone=header.match(/(?:\+\d{1,3}[ .-]?)?\(?\d{3}\)?[ .-]?\d{3}[ .-]?\d{4}\b/)?.[0];
  for (const [key,pattern] of [['linkedin',/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[\w%-]+/i],['github',/(?:https?:\/\/)?(?:www\.)?github\.com\/[\w-]+/i]]) {
    const url=header.match(pattern)?.[0]; if(url) values[key]=url.startsWith('http')?url:'https://'+url;
  }
  const firstLine=lines[0]?.split(/\s+[|•]\s+/)[0].trim();
  if (!values.full && firstLine && /^[\p{L}][\p{L}.’'-]*(?: +[\p{L}][\p{L}.’'-]*){1,4}$/u.test(firstLine) && !/resume|engineer|developer|scientist|analyst|curriculum|experience|university|manager/i.test(firstLine)) values.full=firstLine;
  if(values.full) {
    const parts=values.full.split(/\s+/);
    if(parts.length>=2){values.first ||= parts.slice(0,-1).join(' '); values.last ||= parts.at(-1);}
  }
  const schools=lines.filter(line=>/\b(university|college|institute of technology)\b/i.test(line));
  if(schools.length===1) values.school ||= schools[0].split(/\s+[|–—]\s+|\s*\|\s*/)[0];
  const degrees=lines.map(line=>line.match(/\b(master(?:'s|’s)? (?:of|in) [^|;,]+|bachelor(?:'s|’s)? (?:of|in) [^|;,]+)/i)?.[0]).filter(Boolean);
  if(degrees.length===1) values.degree ||= degrees[0].trim();
  return Object.fromEntries(Object.entries(values).filter(([,v])=>v));
}
// Keep each employer paired with its own role. Ambiguous rows stay for review.
function workHistory(text) {
  const records=[];
  let current={}, inWork=false;
  const commit=()=>{if(current.company && current.title) records.push(current);current={};};
  for (const raw of text.split(/\n/)) {
    const line=raw.trim();
    if (/^(?:professional |work |employment |relevant )?(?:experience|history)\s*:?$/i.test(line)) {commit();inWork=true;continue;}
    if (/^(?:education|certifications|skills|projects|publications|technical skills)\s*:?$/i.test(line)) {commit();inWork=false;continue;}
    if(!inWork || !line || /^[•*-]\s/.test(line)) continue;
    const labeled=line.match(/^(employer|company|job title|role|title|start date|end date)\s*:\s*(.+)$/i);
    if(labeled) {
      const key=({employer:'company',company:'company','job title':'title',role:'title',title:'title','start date':'startDate','end date':'endDate'})[labeled[1].toLowerCase()];
      if(current[key]) commit();
      current[key]=labeled[2];continue;
    }
    const parts=line.split(/\s+at\s+|\s*[|]\s*|\s+[—–]\s+/i);
    const role=/\b(engineer|scientist|analyst|manager|developer|intern|assistant|director|lead|consultant|architect|designer|coordinator|specialist)\b/i;
    if(parts.length>=2 && parts[0].length<90 && parts[1].length<100 && !parts.slice(0,2).some(s=>/\b(?:19|20)\d\d\b/.test(s)) && role.test(parts[0])!==role.test(parts[1])){
      commit();
      current=role.test(parts[0])?{title:parts[0],company:parts[1]}:{title:parts[1],company:parts[0]};
    }
  }
  commit();return records;
}
