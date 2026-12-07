import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const root=process.cwd();
const stage=path.join(root,'.proposal-build','revision');
const out=path.join(root,'deliverables');
const runtime='C:/Users/ADMIN/.cache/codex-runtimes/codex-primary-runtime/dependencies';
const skill='C:/Users/ADMIN/.codex/plugins/cache/openai-primary-runtime/presentations/26.1119.11507/skills/presentations';
const {FileBlob,PresentationFile}=await import(pathToFileURL(path.join(runtime,'node/node_modules/@oai/artifact-tool/dist/artifact_tool.mjs')).href);
const p=await PresentationFile.importPptx(await FileBlob.load(path.join(root,'deliverables','University Academic Records and Student Services.pptx')));
const colors={ink:'#132F3B',muted:'#3E5861',teal:'#006B64',paper:'#F4F8F5',white:'#FFFFFF',line:'#BFD4CD',mint:'#A9E0CE'};
const slides=[["Programme plans and shared course delivery","Planned for curriculum and registration. Signed-in staff can set up programmes.",[["Semester plans","Place each unit in a year and study semester of a curriculum version. Each programme retains its own course codes."],["Shared scheduling","A child unit points to a parent. Staff schedule one offering, timetable, roster and exam for the shared class."],["Student records","Registration, attempts and results use the student’s own course code. Separate sections still go through the normal clash checks."]],"Planning references: Curriculum and Versioning, Programme semester plans and shared course units. Registration and Teaching, Shared teaching and examination delivery."],["Regular exams, retakes and special exams","Planned for examinations. The examinations office sets dates each semester.",[["Regular timetable","Current students and approved retake candidates sit the same paper together. A retake result goes on a linked attempt and preserves the original."],["Special timetable","Approved missed or deferred exams normally take place in the first month of the new semester. The original attempt normally remains the record."],["Publication checks","Check room capacity and clashes for students, venues and invigilators across both windows. Reuse the shared print layout for schedules and attendance lists."]],"Planning reference: Assessment and Results, Examination timetable and repeat sittings. The approved retake joins the next regular sitting for the same course or shared delivery group."],["Semester fees and flat offers","Implemented in the finance API. Finance staff configure rates and offer eligibility.",[["Standard semester fees","Functional fees plus approved registered credits multiplied by the rate per credit. Add one computer fee when a registered course qualifies."],["Flat semester offer","A configured flat price becomes the sole charge. The system rejects duplicate fees and blocks combining an active flat offer with standard charges."],["Test figures","The standard invoice totaled UGX 375,000. The flat offer produced one UGX 300,000 line. These amounts come from test data."]],"Implementation references: Finance and Billing, Standard Semester Fees and Flat Offers. Semester invoice action and focused billing tests. Live verification used the designated test database. Browser fee setup remains pending."]];
function txt(s,text,x,y,w,h,size,{color=colors.ink,bold=false}={}) {
  const shape=s.shapes.add({geometry:'textbox',position:{left:x,top:y,width:w,height:h},text:{text}});
  shape.text.style={fontSize:size,color,bold,typeface:'Aptos'};
}
function rule(s,x,y,w,h,color=colors.line){
  s.shapes.add({geometry:'rect',position:{left:x,top:y,width:w,height:h},fill:color});
}
const existingSlideCount=p.slides.items.length;
for (const [index,[title,lead,rows,notes]] of slides.entries()) {
  const s=p.slides.add(); s.background.fill=index%3===1?colors.paper:colors.white;
  rule(s,74,62,55,5,colors.teal);
  txt(s,title,68,82,1140,65,43,{bold:true});
  txt(s,lead,70,157,1125,67,24,{color:colors.muted});
  const sequence=rows[0].length===3;
  const rowHeight=sequence?95:121;
  for (const [i,row] of rows.entries()) {
    const y=236+i*rowHeight;
    rule(s,76,y,1128,1);
    if (sequence) {
      txt(s,row[0],71,y+15,68,55,29,{bold:true,color:colors.teal});
      txt(s,row[1],151,y+16,285,64,24,{bold:true});
      txt(s,row[2],456,y+16,742,75,22,{color:colors.muted});
    } else {
      txt(s,row[0],70,y+21,316,75,26,{bold:true,color:colors.teal});
      txt(s,row[1],394,y+21,797,86,24,{color:colors.muted});
    }
  }
  txt(s,String(existingSlideCount+index+1).padStart(2,'0'),1152,650,55,34,15,{color:colors.muted});
  s.speakerNotes.text='Implementation evidence: '+notes;
}
await fs.mkdir(stage,{recursive:true});
await fs.mkdir(out,{recursive:true});
for (let index=0;index<p.slides.items.length;index++) {
  const png=await p.export({slide:p.slides.items[index],format:'png',scale:1});
  await fs.writeFile(path.join(stage,'slide-'+(index+1)+'.png'),new Uint8Array(await png.arrayBuffer()));
}
const candidatePath=path.join(stage,'candidate.pptx');
await (await PresentationFile.exportPptx(p)).save(candidatePath);
const {finalizePresentation}=await import(pathToFileURL(path.join(skill,'container_tools/artifact_tool_utils.mjs')).href);
const finalPath=path.join(out,'University Academic Records and Student Services - Updated.pptx');
const result=await finalizePresentation({workspaceDir:root,candidatePath,finalPath,
  pythonExecutable:path.join(runtime,'python/python.exe'),
  integrityValidatorPath:path.join(skill,'container_tools/inspect_presentation_package_integrity.py'),
  layoutValidatorPath:path.join(skill,'container_tools/inspect_presentation_layout_geometry.py'),
  explicitTotalSlideCount:existingSlideCount+slides.length,
  requiredNativeTableOwnerSlides:[],
  layoutArgs:['--expected-slide-size-emu','12192000,6858000','--validate-heading-fit'],
  verifyArtifactToolImport:true,
  fontPolicy:{basis:'design',families:['Aptos']},
  receiptPath:path.join(stage,'validation.json'),
});
console.log(JSON.stringify({finalPath,result}));



