(()=>{
  if(globalThis.applyDeskWatching) return;
  globalThis.applyDeskWatching=true;
  let timer,last=null;
  function update(force=false){
    const text=detectPosting().text;
    if(force || text!==last){last=text;chrome.runtime.sendMessage({type:'role-score',text}).catch(()=>{});}
  }
  const observer=new MutationObserver(()=>{
    if(timer) return;
    timer=setTimeout(()=>{timer=null;update();},850);
  });
  observer.observe(document.documentElement,{subtree:true,childList:true,characterData:true});
  chrome.storage.onChanged.addListener(changes=>{if(changes.baseResume)update(true);});
  update(true);
})();
