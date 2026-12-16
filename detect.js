// This function runs in the current tab after the extension opens.
function detectPosting() {
  const descriptionSelector = '[itemprop="description"], #jobDescriptionText, .jobs-description__content, [data-automation-id="jobPostingDescription"], .job-description, #job-description';
  const visible = node => node.checkVisibility({visibilityProperty:true}) && node.getClientRects().length;
  const sections = [...document.querySelectorAll(descriptionSelector)].filter(visible);
  const postings = [];
  function collect(value) {
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value)) { value.forEach(collect); return; }
    if ([value['@type']].flat().includes('JobPosting')) postings.push(value);
    if (value['@graph']) collect(value['@graph']);
    if (value.mainEntity) collect(value.mainEntity);
  }
  for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
    try { collect(JSON.parse(script.textContent)); } catch { /* Other scripts may still contain the posting. */ }
  }
  const application = /\b(job application|apply for this (job|role|position)|submit (your )?application|apply now)\b/i.test(document.body.innerText) ||
    !!document.querySelector('input[type=file][name*=resume i],input[type=file][id*=resume i]');
  if (postings.length > 1) return {text:'',application:false};
  let text = '';
  if (sections.length === 1) text = sections[0].innerText.trim();
  if (!text && postings.length === 1 && typeof postings[0].description === 'string') {
    const template = document.createElement('template');
    template.innerHTML = postings[0].description;
    for (const node of template.content.querySelectorAll('br,p,li,div,h2,h3')) node.after('\n');
    text = template.content.textContent.trim();
  }
  if (!text && sections.length === 0) {
    const main = document.querySelector('main,article,[role="main"]');
    if (main && main.querySelectorAll('h1').length === 1 && /\b(qualifications|responsibilities|about the role)\b/i.test(main.innerText) && (application || postings.length)) text = main.innerText.trim();
  }
  return {text:text.slice(0,120000),application};
}
