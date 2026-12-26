from pathlib import Path
import json,re
root=Path(__file__).resolve().parent.parent
def read(p): return (root/p).read_text(encoding='utf-8-sig')
page=read('desk.html')
main=read('backend/main.py')
manifest=json.loads(read('manifest.json'))
if 'session3/open.js' not in page:
    if '</h1>' not in page or 'id="agent"' in page: raise SystemExit('Unexpected popup. No changes made.')
    page=page.replace('</h1>','</h1><button class="primary" id="agent">Open Session 3 agent</button><script defer src="session3/open.js"></script>',1)
if 'http://127.0.0.1:8000/*' not in manifest.setdefault('host_permissions',[]):
    manifest['host_permissions'].append('http://127.0.0.1:8000/*')
manifest['optional_host_permissions']=[p for p in manifest.get('optional_host_permissions',[]) if p!='http://127.0.0.1:8000/*']
if 'from session3_api import attach_agent' not in main:
    main+='\nfrom session3_api import attach_agent\nattach_agent(app)\n'
readme=read('README.md')
if 'session3/README.md' not in readme:readme+='\n## Session 3\n\n[Agent setup, tools and live run logs](session3/README.md)\n'
for name,value in [('desk.html',page),('manifest.json',json.dumps(manifest,indent=2)),('backend/main.py',main),('README.md',readme)]:
    if read(name)!=value:(root/name).write_text(value,encoding='utf-8')
print('Installed. Reload Apply Desk and restart Uvicorn. Configured origins:',re.findall(r'chrome-extension://[a-p]{32}',main))
