el('agent').onclick=async()=>{
  const id=crypto.randomUUID()
  await chrome.storage.session.set({[id]:el('job').value.slice(0,30000)})
  await chrome.tabs.create({url:chrome.runtime.getURL('session3/agent.html#'+id)})
}
