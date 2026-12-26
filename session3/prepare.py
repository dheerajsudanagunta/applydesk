"""Run with Python 3 after downloading the three example logs."""
import json
from pathlib import Path
root=Path(__file__).resolve().parent
rows=[]
for i,(name,score) in enumerate([('Data engineer',67),('Platform engineer',100),('Java developer',0)],1):
    filename=f'logs/example-{i}.json'
    path=root/filename
    if not path.exists(): raise SystemExit(f'Missing {filename}. Move the downloaded log here and check the filename.')
    raw=path.read_text(encoding='utf-8')
    if 'AIza' in raw or 'x-goog-api-key' in raw: raise SystemExit('Inspect possible key in '+filename)
    log=json.loads(raw)
    history=log['contents']
    calls=[]
    for j,item in enumerate(history):
        if item['role']!='user': continue
        data=json.loads(item['parts'][0]['text'])
        if 'result' in data:
            assert json.loads(history[j-1]['parts'][0]['text'])['tool']==data['tool'], filename
            calls.append(data['tool'])
    if sorted(calls)!=['calculate_skill_match','extract_job_skills','read_resume_skills'] or log['result']['percent']!=score or json.loads(history[-1]['parts'][0]['text'])['tool']!='finish':
        raise SystemExit('Run the unchanged example again for '+filename)
    rows.append(f'| [{name}]({filename}) | {log["model"]} | {len(history)//2} | {" → ".join(calls)} | {score}% |')
readme=root/'README.md'
intro=readme.read_text(encoding='utf-8').split('## Recorded runs')[0]
readme.write_text(intro+'## Recorded runs\n\n| Example | Model | Calls | Tools in execution order | Coverage |\n|---|---|---:|---|---:|\n'+'\n'.join(rows)+'\n',encoding='utf-8')
print('Checked three logs and updated README.md. Review all files before publishing.')
