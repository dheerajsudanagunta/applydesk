importScripts('matching.js');
chrome.runtime.onMessage.addListener((msg,sender,respond)=>{
  if(msg.type!=='role-score' || sender.tab?.id==null || typeof msg.text!=='string') return;
  (async()=>{
    const {baseResume}=await chrome.storage.local.get('baseResume');
    const result=baseResume?.text && msg.text?roleMatch(msg.text.slice(0,120000),baseResume.text):null;
    const tabId=sender.tab.id;
    await chrome.action.setBadgeText({tabId,text:result?.percent!=null?result.percent+'%':''});
    await chrome.action.setBadgeBackgroundColor({tabId,color:result?.decision==='Apply'?'#16574d':'#8a5116'});
    await chrome.action.setTitle({tabId,title:result?'Apply Desk · '+result.decision:'Apply Desk'});
  })().then(()=>respond(true),()=>respond(false));
  return true;
});
