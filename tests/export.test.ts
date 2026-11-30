import assert from 'node:assert/strict';
import {initial,mutate,type State} from '../src/model.ts';
import {makeXlsx} from '../src/export.ts';
function entries(bytes:Uint8Array){const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),files:Record<string,string>={};let i=0;const decoder=new TextDecoder();while(view.getUint32(i,true)===0x04034b50){const size=view.getUint32(i+18,true),names=view.getUint16(i+26,true),extra=view.getUint16(i+28,true);const path=decoder.decode(bytes.subarray(i+30,i+30+names)),start=i+30+names+extra;files[path]=decoder.decode(bytes.subarray(start,start+size));i=start+size;}return files;}
const s=initial(7);mutate(s,{action:'addStudents',names:'Anna\nBen\nClara',group:s.groups[0].id});mutate(s,{action:'assign',id:s.students[2].id,group:s.groups[1].id});
for(const date of ['2026-10-01','2026-10-08'])mutate(s,{action:'session',date});
for(const [i,status]of ['anwesend','abwesend','entschuldigt'].entries())mutate(s,{action:'mark',date:'2026-10-08',id:s.students[i].id,status});
const files=entries(makeXlsx(s)),sheet=files['xl/worksheets/sheet1.xml'],styles=files['xl/styles.xml'];
function cell(xml:string,address:string){const match=xml.match(new RegExp(`<c r="${address}" s="(\\d+)"[^>]*>(.*?)</c>`));assert.ok(match,`Missing cell ${address}`);return {style:Number(match[1]),body:match[2]};}
function cellFormats(styles:string){return [...styles.match(/<cellXfs[^>]*>(.*?)<\/cellXfs>/)![1].matchAll(/<xf\b[^>]*>.*?<\/xf>/g)].map(m=>m[0]);}
function format(address:string){return cellFormats(styles)[cell(sheet,address).style];}
assert.match(sheet,/rightToLeft="1"/);assert.match(sheet,/topLeftCell="C2"/);
for(const width of ['4','18','10.77734375','4.5546875'])assert.ok(sheet.includes(`width="${width}"`));
assert.ok([...sheet.matchAll(/<row [^>]*>/g)].every(m=>m[0].includes('ht="22.05"')));
assert.equal(cell(sheet,'A3').body,'<v>1</v>');assert.equal(cell(sheet,'A4').body,'<v>2</v>');assert.equal(cell(sheet,'A6').body,'<v>1</v>');
assert.match(cell(sheet,'C3').body,/>\?<\/t>/);assert.match(cell(sheet,'D3').body,/<t xml:space="preserve"><\/t>/);
assert.match(cell(sheet,'D4').body,/>abwesend<\/t>/);assert.match(cell(sheet,'D6').body,/>entschuldigt<\/t>/);
assert.match(cell(sheet,'E4').body,/<f>COUNTIF\(C4:D4,&quot;abwesend&quot;\)<\/f><v>1<\/v>/);
assert.match(cell(sheet,'E6').body,/<v>0<\/v>/);assert.ok(sheet.includes('A2:E2'));assert.ok(!sheet.includes('Schüler ·'));
assert.match(styles,/rgb="FFFF6161"/);assert.match(styles,/rgb="FF0086EA"/);assert.match(format('D4'),/fontId="2" fillId="2"/);assert.match(format('D6'),/fontId="2" fillId="3"/);
assert.match(format('A3'),/borderId="2"/);assert.match(format('D3'),/borderId="1"/);assert.match(format('E3'),/borderId="3"/);assert.match(format('A4'),/borderId="8"/);assert.match(format('D4'),/borderId="7"/);
assert.match(styles,/style="thin"/);assert.match(styles,/style="medium"/);
const filtered=entries(makeXlsx(s,'2026-10-08','2026-10-08',{absent:'A & <fehlt> *?"',excused:'=E'}))['xl/worksheets/sheet1.xml'];
assert.match(cell(filtered,'C4').body,/>A &amp; &lt;fehlt&gt; \*\?&quot;<\/t>/);assert.match(cell(filtered,'C6').body,/>=E<\/t>/);
assert.match(cell(filtered,'D4').body,/COUNTIF\(C4:C4,&quot;A &amp; &lt;fehlt&gt; ~\*~\?&quot;&quot;&quot;\)/);assert.ok(!filtered.includes('r="E1"'));
for(const absent of ['', 'entschuldigt','ENTSCHULDIGT','?','X','x','001']){
 const xml=entries(makeXlsx(s,'','',{absent}))['xl/worksheets/sheet1.xml'];assert.equal(cell(xml,'E4').body,'<v>1</v>');assert.equal(cell(xml,'E6').body,'<v>0</v>');
}
const operatorLabel=entries(makeXlsx(s,'','',{absent:'>0'}))['xl/worksheets/sheet1.xml'];
assert.match(cell(operatorLabel,'E4').body,/&quot;=&gt;0&quot;/);
const historical=structuredClone(s);historical.sessions[0].roster=historical.sessions[0].roster.filter(p=>p.id!==historical.students[0].id);historical.sessions[0].marks[historical.students[0].id]='abwesend';historical.sessions[1].cancelled='Ferien & frei';
const history=entries(makeXlsx(historical))['xl/worksheets/sheet1.xml'];assert.match(cell(history,'C3').body,/>X<\/t>/);assert.match(cell(history,'D3').body,/>Ausfall: Ferien &amp; frei<\/t>/);assert.match(cell(history,'E3').body,/<v>0<\/v>/);
const empty=entries(makeXlsx(s,'2030-01-01'))['xl/worksheets/sheet1.xml'];assert.equal(cell(empty,'C3').body,'<v>0</v>');assert.ok(!empty.includes('<f>'));assert.ok(!empty.includes('max="2" width="10.'));
assert.ok(entries(makeXlsx(initial()))['xl/worksheets/sheet1.xml'].includes('r="C1"'));
const wide:State=structuredClone(s);wide.sessions=Array.from({length:30},(_,i)=>({...s.sessions[1],date:`2026-11-${String(i+1).padStart(2,'0')}`}));
assert.match(cell(entries(makeXlsx(wide))['xl/worksheets/sheet1.xml'],'AG4').body,/COUNTIF\(C4:AF4,/);

// Resolve the actual border of every status cell, including blank presence cells.
// Border zero is Excel's unbordered default and must never be used for the grid.
function assertStatusBorders(state:State){
 const files=entries(makeXlsx(state)),sheet=files['xl/worksheets/sheet1.xml'],styles=files['xl/styles.xml'];
 const formats=cellFormats(styles),borders=[...styles.match(/<borders[^>]*>(.*?)<\/borders>/)![1].matchAll(/<border>.*?<\/border>/g)].map(m=>m[0]);
 assert.ok(!borders[0].includes('style='));
 assert.match(formats[0],/borderId="0"/);
 const classRows=new Set([...sheet.matchAll(/<mergeCell ref="A(\d+):/g)].map(m=>Number(m[1])));
 let checked=0;
 for(const match of sheet.matchAll(/<c r="([A-Z]+)(\d+)" s="(\d+)"[^>]*>/g)){
  const [,column,row,style]=match;
  if(Number(row)===1||classRows.has(Number(row))||column==='A'||column==='B')continue;
  const borderId=Number(formats[Number(style)].match(/borderId="(\d+)"/)![1]);
  assert.ok(borderId>0,`${column}${row} must not use the default border`);
  for(const side of ['left','right','top','bottom'])assert.match(borders[borderId],new RegExp(`<${side} style="(?:thin|medium)">`),`${column}${row}: missing ${side} border`);
  checked++;
 }
 assert.equal(checked,state.students.length*(state.sessions.length+1));
}
// Check the header/date columns and name rows separately from status cells.
const borderRecords=[...styles.match(/<borders[^>]*>(.*?)<\/borders>/)![1].matchAll(/<border>.*?<\/border>/g)].map(m=>m[0]);
function resolvedBorder(address:string){return borderRecords[Number(format(address).match(/borderId="(\d+)"/)![1])];}
for(const address of ['C1','D1']){
 for(const side of ['left','right'])assert.match(resolvedBorder(address),new RegExp(`<${side} style="thin">`),`${address}: date column divider`);
}
for(const address of ['B3','B4','B6']){
 assert.match(resolvedBorder(address),/<top style="thin">/,`${address}: name row top`);
 assert.match(resolvedBorder(address),new RegExp(`<bottom style="${address==='B3'?'thin':'medium'}">`),`${address}: name row bottom`);
}
assertStatusBorders(s);
assertStatusBorders(historical);
assertStatusBorders(wide);
const allStatuses=structuredClone(s);
allStatuses.sessions=Array.from({length:6},(_,i)=>({...structuredClone(s.sessions[0]),date:`2026-12-0${i+1}`,marks:Object.fromEntries(s.students.map(p=>[p.id,['anwesend','abwesend','entschuldigt'][i%3]])) as State['sessions'][number]['marks']}));
assertStatusBorders(allStatuses);

{
 const n=structuredClone(s),day=n.sessions[1];day.counts={[n.students[0].id]:'12',[n.students[1].id]:'7',[n.students[2].id]:'x9'};
 const xml=entries(makeXlsx(n))['xl/worksheets/sheet1.xml'];
 assert.match(cell(xml,'D3').body,/<t xml:space="preserve">12<\/t>/,'present cell shows only the number');
 assert.match(xml,/<c r="D4" s="\d+" t="inlineStr"><is><t xml:space="preserve">abwesend\n7<\/t><\/is><\/c>/,'number on a second line below the status');
 assert.equal(cell(xml,'E4').body,'<v>1</v>','counter stays correct without COUNTIF when absent cells carry numbers');
 assert.match(cell(xml,'D6').body,/>entschuldigt<\/t>/,'invalid numbers are not exported');
 assert.match(xml,/<row r="3" ht="33"/);assert.match(xml,/<row r="5" ht="22.05"/);
}
console.log('Export checks passed: optional numbers, reference layout, RTL, class numbering, colors/borders, statuses, counters, literal custom labels, date filtering, empty and wide exports.');
