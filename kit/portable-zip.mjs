// Single-disk, UTF-8, ZIP32. Store already-compressed binary assets, deflate text.
// Read the central directory before allocating output. Never create links or executables.
import fs from 'node:fs'
import path from 'node:path'
import {crc32,deflateRawSync,inflateRawSync} from 'node:zlib'
const cap=256*1024*1024, maxFiles=4096
function requireZip(ok){if(!ok)throw Object.assign(Error('归档不完整、超出限制或含不安全的路径'),{code:'INVALID_ARCHIVE'})}
function paths(){
 const seen=new Set()
 return name=>{
  requireZip(name.length<=512&&name.split('/').every(n=>n&&n[0]!=='.'&&!/[ .]$|[\\:*?"<>|\x00-\x1f]|^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(n)))
  const id=name.normalize('NFC').toLowerCase()
  requireZip(!seen.has(id));seen.add(id)
 }
}
export function archive(files){
 const chunks=[],dir=[],check=paths()
 let offset=0,total=0
 requireZip(files.size>0&&files.size<=maxFiles)
 for(const [name,raw] of files){
  check(name)
  const key=Buffer.from(name),data=Buffer.from(raw)
  total+=data.length;requireZip(total<=cap)
  const method=/\.(jpg|png|webp)$/i.test(name)?0:8
  const z=method?deflateRawSync(data,{level:4}):data
  const head=Buffer.alloc(30),index=Buffer.alloc(46)
  head.writeUInt32LE(0x04034b50)
  head.writeUInt16LE(20,4);head.writeUInt16LE(2048,6)
  head.writeUInt16LE(method,8);head.writeUInt16LE(33,12)
  head.writeUInt32LE(crc32(data),14);head.writeUInt32LE(z.length,18)
  head.writeUInt32LE(data.length,22);head.writeUInt16LE(key.length,26)
  index.writeUInt32LE(0x02014b50);index.writeUInt16LE(20,4)
  head.copy(index,6,4,30);index.writeUInt32LE(offset,42)
  dir.push(index,key);chunks.push(head,key,z);offset+=30+key.length+z.length
 }
 const end=Buffer.alloc(22),central=Buffer.concat(dir)
 end.writeUInt32LE(0x06054b50);end.writeUInt16LE(files.size,8);end.writeUInt16LE(files.size,10)
 end.writeUInt32LE(central.length,12);end.writeUInt32LE(offset,16)
 requireZip(offset+central.length+22<=cap)
 return Buffer.concat([...chunks,central,end])
}
export function unpack(file,empty,allowed){
 requireZip(fs.statSync(file).size<=cap)
 const b=fs.readFileSync(file),end=b.length-22,check=paths()
 const u16=i=>b.readUInt16LE(i),u32=i=>b.readUInt32LE(i)
 requireZip(end>=0&&u32(end)===0x06054b50&&!u32(end+4)&&!u16(end+20))
 const count=u16(end+10),offset=u32(end+16)
 requireZip(count>0&&count<=maxFiles&&u16(end+8)===count&&offset+u32(end+12)===end)
 let at=offset,total=0
 for(let i=0;i<count;i++){
  requireZip(at+46<=end&&u32(at)===0x02014b50)
  const method=u16(at+10),size=u32(at+24),length=u32(at+20),n=u16(at+28),local=u32(at+42)
  const name=new TextDecoder('utf-8',{fatal:true}).decode(b.subarray(at+46,at+46+n))
  check(name);total+=size
  requireZip(allowed(name)&&total<=cap&&[0,8].includes(method)&&!(u16(at+8)&1)&&local+30<=offset&&u32(local)===0x04034b50)
  const start=local+30+u16(local+26)+u16(local+28)
  requireZip(start+length<=offset&&b.toString('utf8',local+30,local+30+u16(local+26))===name)
  const src=b.subarray(start,start+length)
  const bytes=method?inflateRawSync(src,{maxOutputLength:Math.max(1,size)}):src
  requireZip(bytes.length===size&&crc32(bytes)===u32(at+16))
  const dest=path.join(empty,name)
  fs.mkdirSync(path.dirname(dest),{recursive:true})
  fs.writeFileSync(dest,bytes,{flag:'wx'})
  at+=46+n+u16(at+30)+u16(at+32)
 }
 requireZip(at===end)
}
