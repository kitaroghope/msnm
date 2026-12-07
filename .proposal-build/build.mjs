import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const root=process.cwd();
const stage=path.join(root,'.proposal-build');
const out=path.join(root,'deliverables');
const runtime='C:/Users/ADMIN/.cache/codex-runtimes/codex-primary-runtime/dependencies';
const skill='C:/Users/ADMIN/.codex/plugins/cache/openai-primary-runtime/presentations/26.1119.11507/skills/presentations';
const {Presentation,PresentationFile}=await import(pathToFileURL(path.join(runtime,'node/node_modules/@oai/artifact-tool/dist/artifact_tool.mjs')).href);
const p=Presentation.create({slideSize:{width:1280,height:720}});
const colors={ink:'#132F3B',muted:'#3E5861',teal:'#006B64',paper:'#F4F8F5',white:'#FFFFFF',line:'#BFD4CD',mint:'#A9E0CE'};
const slides=[["The implemented University workflow","A single chain of records connects admissions to semester delivery.",[["01","Apply and review","An applicant submits one programme choice and uploads supporting evidence."],["02","Admit and convert","Admissions staff record the decision, offer and response, then create the student record."],["03","Enroll and assign","The registrar records programme enrollment, a curriculum assignment and semester registration."],["04","Register and deliver","Teaching staff schedule offerings. Authorized staff register students and track course attempts."]],"implementation/implementation roadmap.md, Milestones 0–3"],["Milestone 0  /  Delivery foundation","The application records who performed controlled actions and when.",[["Access","Role-based staff permissions protect administrative actions. Login uses access tokens and rotating refresh tokens."],["Traceability","Append-only audit logs capture high-trust actions. The system allocates unique business references."],["Operations","PostgreSQL migrations, environment validation, unit tests and database integration tests support the platform."]],"src/platform/auth; src/platform/audit; src/platform/numbering; src/platform/config; drizzle"],["Milestone 1  /  Online application","The public portal creates the application and gives the applicant a reference.",[["Applicant","Select an active intake and one programme, enter personal and contact details, and submit."],["System","Generate applicant and application references. Show a printable confirmation and a checklist based on the application context."],["Applicant follow-up","Upload supporting files from the confirmation page during the upload session. Check status with the application reference and email."]],"public/apply.html; public/apply.js; src/domains/admissions/applications.service.ts; src/domains/admissions/applicant-documents.controller.ts"],["Document review and admission decisions","University staff work from the application reference and its supporting evidence.",[["Find and inspect","Staff open the application, view its checklist, and download submitted documents."],["Verify or reject","Authorized staff record verification or rejection. The API supports a waiver with a reason where the requirement allows it."],["Record the decision","Staff record an admissions decision. Configured document requirements can block decision or conversion while unresolved."]],"public/index.html; public/app.js; src/domains/admissions/application-documents.controller.ts; src/domains/admissions/application-documents.service.ts"],["An accepted offer enables student conversion","Admissions staff complete the handoff before the registrar enrolls the student.",[["01","Issue the offer","An admitted or conditionally admitted decision can lead to a numbered offer with terms and an optional expiry date."],["02","Record the response","Staff record the applicant’s response. An accepted offer is required for conversion."],["03","Convert the applicant","Authorized staff convert the applicant when blocking document requirements are satisfied or waived."],["04","Create the student record","The system assigns a student number and links the student to the application. Repeating conversion returns the existing student."]],"src/domains/admissions/decisions.service.ts; src/domains/admissions/actions/convert-applicant-to-student.action.ts; src/domains/identity/students.service.ts"],["Milestone 2  /  Enrollment and curriculum","The student record gains a programme, curriculum version and approved semester.",[["Programme enrollment","The registrar records the student’s programme enrollment. The service tracks the current enrollment and retains earlier records."],["Curriculum assignment","Staff maintain the course catalogue, publish curriculum versions, define requirement categories and units, and assign a version to the student’s enrollment."],["Semester registration","Staff create a semester registration against the enrollment. An authorized officer records approval before course registration can proceed."]],"src/domains/academic-lifecycle/enrollments.service.ts; src/domains/curriculum/curriculum.controller.ts; src/domains/curriculum/curriculum-assignments.service.ts"],["Milestone 3  /  Teaching delivery","Academic staff turn catalogue course units into scheduled semester offerings.",[["Create the offering","Academic staff create a semester course offering for a catalogue course unit."],["Assign teaching staff","Staff assign lecturers or instructors to the offering. Teaching assignments use staff profiles."],["Schedule the timetable","Staff create venues and timetable slots. Slot creation checks for overlapping bookings for the venue and assigned lecturers."]],"src/domains/teaching/teaching.controller.ts; src/domains/teaching/course-offerings.service.ts; src/domains/teaching/schema/teaching.schema.ts"],["Course registration and attempt history","An approved semester registration is the starting point for course registration.",[["01","Check eligibility","Confirm the semester registration belongs to the student and is approved. Check the course unit and any mandatory prerequisites."],["02","Register the course","Refuse duplicates for the same unit and semester registration. Record the registration and attempt in one transaction."],["03","Record the attempt","Number attempts per student and unit. The system distinguishes the first attempt from subsequent repeat or retake attempts."],["04","Record approval","An authorized officer approves the course registration. Earlier attempts stay in the academic record."]],"src/domains/teaching/course-registrations.service.ts; src/domains/teaching/schema/teaching.schema.ts"],["Records and outputs available today","The browser provides admissions printables. Milestones 2 and 3 provide academic records through staff APIs.",[["Applicant portal","Application confirmation with the applicant and application references, selected programme and intake."],["Registry workspace","Printable review copies for admission decisions, offers, responses and conversion results. Offer references and student numbers come from the underlying records."],["Academic staff APIs","Programme enrollment, curriculum assignment, semester approval, teaching schedules, course registrations and numbered attempts."]],"public/apply.js; public/app.js; public/ui.js; public/print.css; academic lifecycle, curriculum and teaching controllers"],["Applicant service and staff delivery gaps","These workflows still require implementation before broader rollout.",[["Drafts and choices","Applicants currently submit one programme per application. Draft saving, later resumption and ranked alternatives are open."],["Messages and payments","Automatic submission emails, forms delivery and application fee payment instructions or confirmation are open."],["Formal outputs","The offer currently has a review copy. An official admission letter template and a browser workflow for the Milestone 2–3 staff APIs are open."]],"public/apply.html; public/apply.js; public/app.js; project notification status and application service"],["Verification and rollout evidence","The implementation was exercised in a test environment.",[["Live workflow checks","Online application and uploads, staff document review, offer and acceptance, student conversion, and rejection of overlapping academic periods."],["Automated suite","137 unit tests and 5 PostgreSQL integration tests passed in the latest recorded run. The TypeScript check passed."],["Scope of evidence","Staff APIs and test coverage establish implementation through Milestone 3. The recorded live browser checks cover admissions and the shared print preview."]],"Recorded project verification: full Jest unit run, PostgreSQL e2e run, and HTTP/Chrome workflow checks."]];
function txt(s,text,x,y,w,h,size,{color=colors.ink,bold=false}={}) {
  const shape=s.shapes.add({geometry:'textbox',position:{left:x,top:y,width:w,height:h},text:{text}});
  shape.text.style={fontSize:size,color,bold,typeface:'Aptos'};
}
function rule(s,x,y,w,h,color=colors.line){
  s.shapes.add({geometry:'rect',position:{left:x,top:y,width:w,height:h},fill:color});
}
const cover=p.slides.add(); cover.background.fill=colors.ink;
rule(cover,77,122,82,6,colors.mint);
txt(cover,'IMPLEMENTATION PROPOSAL',72,154,1120,36,20,{color:colors.mint,bold:true});
txt(cover,'University Academic Records\nand Student Services',69,226,1140,192,69,{color:colors.white,bold:true});
txt(cover,'Implemented workflows through Milestone 3',74,467,1110,57,32,{color:'#DEF1EB'});
txt(cover,'Admissions, enrollment, curriculum and teaching delivery',76,532,1110,42,23,{color:'#BBD8D5'});
cover.speakerNotes.text='Institution-neutral proposal based on the implemented features and the Milestones 0–3 roadmap.';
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
  txt(s,String(index+2).padStart(2,'0'),1152,650,55,34,15,{color:colors.muted});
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
const finalPath=path.join(out,'University Academic Records and Student Services.pptx');
const result=await finalizePresentation({workspaceDir:root,candidatePath,finalPath,
  pythonExecutable:path.join(runtime,'python/python.exe'),
  integrityValidatorPath:path.join(skill,'container_tools/inspect_presentation_package_integrity.py'),
  layoutValidatorPath:path.join(skill,'container_tools/inspect_presentation_layout_geometry.py'),
  explicitTotalSlideCount:slides.length+1,
  requiredNativeTableOwnerSlides:[],
  layoutArgs:['--expected-slide-size-emu','12192000,6858000','--validate-heading-fit'],
  verifyArtifactToolImport:true,
  fontPolicy:{basis:'design',families:['Aptos']},
  receiptPath:path.join(stage,'validation.json'),
});
console.log(JSON.stringify({finalPath,result}));

