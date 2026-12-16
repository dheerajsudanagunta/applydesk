// Word 97–2003 keeps text pieces in WordDocument, indexed by the CLX in a table stream.
function word97Text(buffer) {
  const bytes=new Uint8Array(buffer), head=new DataView(buffer);
  const invalid=()=>{throw Error('Unable to read this .doc. Save it as .docx and select it again.');};
  if(bytes.length<512 || head.getUint32(0)!==0xd0cf11e0 || head.getUint32(4)!==0xa1b11ae1) invalid();
  const size=2**head.getUint16(30,true);
  if(![512,4096].includes(size) || head.getUint16(32,true)!==6) invalid();
  const view=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);
  function sector(id){
    const start=(id+1)*size;
    if(start<size || start+size>bytes.length) invalid();
    return bytes.subarray(start,start+size);
  }
  const END=0xfffffffe;
  // The extension's 4 MB input limit fits in the header's 109 FAT entries.
  const fat=[];
  const count=head.getUint32(44,true);
  if(count>109) invalid();
  for(let i=0;i<count;i++){
    const block=view(sector(head.getUint32(76+i*4,true)));
    for(let j=0;j<size;j+=4) fat.push(block.getUint32(j,true));
  }
  function chain(start,table,read){
    const ids=new Set(),chunks=[];
    for(let id=start;id!==END;id=table[id]){
      if(id>=table.length || ids.has(id) || chunks.length*64>bytes.length) invalid();
      ids.add(id);chunks.push(read(id));
    }
    const result=new Uint8Array(chunks.reduce((n,c)=>n+c.length,0));
    let pos=0;for(const chunk of chunks){result.set(chunk,pos);pos+=chunk.length;}
    return result;
  }
  const directory=chain(head.getUint32(48,true),fat,sector),dv=view(directory);
  const utf16=new TextDecoder('utf-16le');
  const streams=new Map();
  for(let offset=0;offset+128<=directory.length;offset+=128){
    const length=dv.getUint16(offset+64,true);
    if(length<2 || length>64) continue;
    const name=utf16.decode(directory.subarray(offset,offset+length-2));
    streams.set(name,{start:dv.getUint32(offset+116,true),size:dv.getUint32(offset+120,true)});
  }
  let miniFat,miniStream;
  function stream(name){
    const entry=streams.get(name);
    if(!entry || entry.size>bytes.length) invalid();
    if(entry.size>=4096) return chain(entry.start,fat,sector).subarray(0,entry.size);
    if(!miniFat){
      const mini=view(chain(head.getUint32(60,true),fat,sector));
      miniFat=Array.from({length:mini.byteLength/4},(_,i)=>mini.getUint32(i*4,true));
      miniStream=chain(streams.get('Root Entry').start,fat,sector);
    }
    return chain(entry.start,miniFat,id=>{if((id+1)*64>miniStream.length)invalid();return miniStream.subarray(id*64,(id+1)*64);}).subarray(0,entry.size);
  }
  const word=stream('WordDocument'),w=view(word);
  if(word.length<426 || w.getUint16(0,true)!==0xa5ec || (w.getUint16(10,true)&0x0100)) invalid();
  const table=stream(w.getUint16(10,true)&0x0200?'1Table':'0Table');
  const start=w.getUint32(418,true),end=start+w.getUint32(422,true),t=view(table);
  if(end>table.length || start>=end) invalid();
  let pos=start;
  while(pos<end && table[pos]===1) pos+=3+t.getUint16(pos+1,true);
  if(table[pos++]!==2) invalid();
  const length=t.getUint32(pos,true);pos+=4;
  const n=(length-4)/12;
  if(!Number.isInteger(n)||n<1||pos+length>end) invalid();
  const ansi=new TextDecoder('windows-1252'),parts=[];
  for(let i=0;i<n;i++){
    const chars=t.getUint32(pos+(i+1)*4,true)-t.getUint32(pos+i*4,true);
    const encoded=t.getUint32(pos+(n+1)*4+i*8+2,true);
    const compressed=!!(encoded&0x40000000);
    const from=(encoded&0x3fffffff)/(compressed?2:1);
    const to=from+chars*(compressed?1:2);
    if(chars<0 || !Number.isInteger(from) || to>word.length) invalid();
    parts.push((compressed?ansi:utf16).decode(word.subarray(from,to)));
  }
  return parts.join('').replace(/\x13[^\x14\x15]*(?:\x14|\x15)/g,'').replace(/[\r\x07\x0b\x0c]/g,'\n').replace(/[\x00-\x08\x0e-\x1f]/g,'');
}
