const catalog = `Python|python3
SQL|structured query language
JavaScript|JS
TypeScript
Java
C++
C#
Golang|Go programming|Go language
HTML
CSS
React|React.js
Node.js|NodeJS
Linux
Git
Docker
Kubernetes|K8s
Terraform
GitHub Actions
CI/CD|CICD|continuous integration and continuous delivery|continuous integration and continuous deployment
AWS|Amazon Web Services
Azure
GCP|Google Cloud
SageMaker|Amazon SageMaker
Vertex AI
MLflow
Airflow|Apache Airflow
FastAPI
Flask
PyTorch
TensorFlow
scikit-learn|sklearn
XGBoost
pandas
NumPy
Spark|PySpark
Snowflake
Databricks
Tableau
Power BI|PowerBI
Excel
ETL
PostgreSQL|Postgres
MongoDB
Machine learning
Deep learning
MLOps
RAG|retrieval augmented generation|retrieval-augmented generation
LangChain
LLM|LLMs|large language models
NLP|natural language processing
Statistics|statistical analysis
Amazon S3|AWS S3|S3
Amazon EC2|AWS EC2|EC2
Amazon EKS|AWS EKS|EKS
Amazon ECS|AWS ECS|ECS
AWS Lambda
IAM|Identity and Access Management
Amazon Bedrock|AWS Bedrock
Azure OpenAI
BigQuery
CloudFormation
Helm
Argo CD|ArgoCD
Jenkins
Prometheus
Grafana
OpenTelemetry|OTel
DVC|Data Version Control
Dagster
Kafka|Apache Kafka
dbt
Datadog
Hugging Face|HuggingFace
Transformers|transformer models
Embeddings|embedding models
Vector databases|vector database
Pinecone
FAISS
LangGraph
MCP|Model Context Protocol
LLMOps
ONNX
CUDA
gRPC
REST APIs|REST API|RESTful APIs|RESTful API
Bash
PowerShell
MySQL
SQL Server|Microsoft SQL Server|MSSQL
Oracle Database|Oracle DB
Informatica|PowerCenter
Redis
OpenAI API
Feature engineering
Model monitoring
Model deployment
Hyperparameter tuning
Distributed training
Time series|time-series
A/B testing|A/B tests
Data analysis
Project management
Communication
Customer service`.split('\n').map(row => row.split('|'));
function normalized(text) {
  return text.normalize('NFKC').replace(/[\u00ad\u200b\ufeff]/g,'').replace(/[‐‑‒–—]/g,'-')
    .replace(/(\p{L})-\s*\n\s*(?=\p{Ll})/gu,'$1').replace(/\s+/g,' ').trim();
}
const patterns=new Map();
function contains(text, term) {
  if(!patterns.has(term)){
    const parts=normalized(term).split(/[ -]+/).map(piece=>piece.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
    const expr=parts.join('[ -]*').replaceAll('/', '\\s*/\\s*');
    patterns.set(term,new RegExp('(?:^|[^a-z0-9+#])'+expr+'(?![a-z0-9+#])','i'));
  }
  return patterns.get(term).test(normalized(text));
}
// Learn additional literal tool names from explicit skill lists in either document.
function listedSkills(text) {
  const names=[];
  let inList=false;
  for(const raw of text.split(/\n/)){
    const line=raw.trim();
    if(!line) continue;
    const label=line.match(/^(?:(?:required|preferred|technical|core|key)\s+)?(?:skills(?:\s*(?:&|and)\s*tools)?|technologies|tools|frameworks|programming languages|cloud platforms|databases|libraries|tech stack)\s*(?::\s*(.*)|$)/i);
    if(label) inList=true;
    else if(!inList) continue;
    const content=label?(label[1]||''):line;
    if(!content) continue;
    if(!label && (!/[,;|•]/.test(content) && !/^[-•]/.test(content))){inList=false;continue;}
    for(const part of content.split(/[,;|•]/)){
      const term=part.replace(/^[-\s]+/,'').trim();
      if(/^[\p{L}\d][\p{L}\d .+#/-]{1,42}$/u.test(term) && term.split(/\s+/).length<=4 && !/\b(experience|years|knowledge|required|preferred|including|with|etc|and|or)\b/i.test(term)) names.push(term);
    }
  }
  return names;
}
function skillGroups(...documents) {
  const groups=catalog.slice();
  const known=new Set(catalog.flat().map(x=>normalized(x).toLowerCase()));
  for(const text of documents) for(const skill of listedSkills(text)){
    const key=normalized(skill).toLowerCase();
    if(!known.has(key)){known.add(key);groups.push([skill]);}
  }
  return groups;
}
function detectedSkills(text){
  return skillGroups(text).filter(g=>g.some(t=>contains(text,t))).map(g=>g[0]);
}
function evidence(text,group){
  const lines=text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  const matches=part=>group.some(t=>contains(part,t));
  return lines.find(matches) || lines.slice(1).map((line,i)=>lines[i]+'\n'+line).find(matches);
}
function compare(job,resume){
  return skillGroups(job,resume).filter(g=>g.some(t=>contains(job,t))).map(group=>({
    skill:group[0],evidence:evidence(resume,group),posting:evidence(job,group)
  }));
}
const certifications=[
 ['AWS Certified Solutions Architect – Associate','AWS Certified Solutions Architect Associate','SAA-C03'],
 ['AWS Certified Solutions Architect – Professional','AWS Certified Solutions Architect Professional','SAP-C02'],
 ['Certified Kubernetes Administrator','CKA'],['Certified Kubernetes Application Developer','CKAD'],
 ['Certified Kubernetes Security Specialist','CKS'],['PMP','Project Management Professional'],
 ['Azure Administrator Associate','AZ-104'],['Azure AI Engineer Associate','AI-102'],
 ['Professional Machine Learning Engineer','Google Cloud Professional Machine Learning Engineer'],
 ['CompTIA Security+','Security+'],['Certified ScrumMaster','CSM']
];
const industries=[
 ['Healthcare','health care','healthcare'],['Banking','banking'],['Financial services','financial services'],
 ['Insurance','insurance'],['Retail','retail'],['Telecommunications','telecom'],['Automotive','automotive'],
 ['Manufacturing','manufacturing'],['E-commerce','ecommerce'],['Fintech','financial technology'],
 ['Pharmaceutical','pharmaceuticals','pharma'],['Logistics','logistics'],['Energy sector','energy industry']
];
function yearClaims(text){
  const rows=[];
  for(const line of text.split(/\n|[.;](?=\s)/)){
    const m=line.match(/\b(\d{1,2})(?:\s*[-–]\s*\d{1,2})?\s*\+?\s*(?:years?|yrs?)\b(?:\s+of)?\s*(?:relevant |professional |industry |hands-on |work )?(?:experience\b)?\s*(.*)/i);
    if(!m || /ago\b|founded|in business/i.test(line)) continue;
    const scope=m[2].replace(/^(?:working\s+)?(?:with|in|using|of|as)\s+/i,'').replace(/^[,.:;\s]+|[.,;:\s]+$/g,'').trim();
    rows.push({years:Number(m[1]),scope,line:line.trim()});
  }
  return rows;
}
function roleMatch(job,base){
  let skillText=normalized(job);
  for(const group of certifications) for(const alias of group){
    if(contains(skillText,alias)){
      const regex=patterns.get(alias);
      skillText=skillText.replace(new RegExp(regex.source,'gi'),' ');
    }
  }
  const groups=new Map(skillGroups(job,base).map(group=>[group[0],group]));
  const rows=compare(job,base).filter(r=>groups.get(r.skill).some(term=>contains(skillText,term))).map(r=>({...r,category:'Skills'}));
  for(const [category,groups] of [['Certifications',certifications],['Industry',industries]]){
    for(const group of groups){
      const posting=evidence(job,group);
      if(!posting) continue;
      const duplicate=rows.findIndex(r=>r.category==='Skills' && group.some(alias=>normalized(alias).toLowerCase()===normalized(r.skill).toLowerCase()));
      if(duplicate>=0) rows.splice(duplicate,1);
      const proofText=category==='Certifications'?base.split(/\n/).filter(line=>!(/\b(preparing|studying|planned|pursuing|expired|candidate for|in progress)\b/i.test(line))).join('\n'):base;
      rows.push({category,skill:group[0],posting,evidence:evidence(proofText,group)});
    }
  }
  const claims=yearClaims(base);
  for(const need of yearClaims(job)){
    if(rows.some(r=>r.category==='Experience' && r.skill===need.line)) continue;
    // A duration in an unrelated specialty cannot satisfy a scoped requirement.
    const match=claims.find(c=>c.years>=need.years && (!need.scope || (c.scope && contains(c.scope,need.scope))));
    rows.push({category:'Experience',skill:need.line,posting:need.line,evidence:match?.line});
  }
  const matched=rows.filter(r=>r.evidence).length;
  const percent=rows.length?Math.floor(100*matched/rows.length):null;
  return {rows,matched,percent,decision:percent===null?'Review manually':percent>=75?'Apply':'Review gaps'};
}
function tailoringPrompt(job,base,match){
  const gaps=match.rows.filter(r=>!r.evidence).map(r=>r.category+' — '+r.skill);
  return ['Tailor my base resume to the job description below. Use only facts supported by my resume. Prioritize relevant achievements and preserve employer names, roles, dates, credentials, and metrics. Ask me about missing evidence before adding a claim. Return the revised resume and a short list of substantive changes.',
    'Requirements to check:\n'+(gaps.join('\n') || 'Review the full posting for any requirements the matcher missed.'),
    'Job description:\n'+job,'Base resume:\n'+base].join('\n\n');
}
