import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const root=process.cwd();
const stage=path.join(root,'.proposal-build','student-lifecycle-fees-review');
const out=path.join(root,'.proposal-build','student-lifecycle-fees-final');
const runtime='C:/Users/ADMIN/.cache/codex-runtimes/codex-primary-runtime/dependencies';
const skill='C:/Users/ADMIN/.codex/plugins/cache/openai-primary-runtime/presentations/26.1119.11507/skills/presentations';
const {Presentation,PresentationFile}=await import(pathToFileURL(path.join(runtime,'node/node_modules/@oai/artifact-tool/dist/artifact_tool.mjs')).href);
const p=Presentation.create({slideSize:{width:1280,height:720}});
const color={dark:'#102A3A',ink:'#142F3E',muted:'#415B65',teal:'#006B61',paper:'#F4F8F6',white:'#FFFFFF',line:'#CFDFD9',mint:'#BDECD9'};
const stages=[["Apply to the University","01 / ADMISSIONS",[["Applicant","Choose an intake and programme, enter your details, and submit the application."],["Supporting documents","Upload the files listed on your checklist. The University decides which documents apply to your programme and intake."],["Confirmation","Save or print the application reference. Use the reference and your email to check your status."]],"Available in the applicant portal. Drafts, ranked programme choices, and emailed application fee instructions are planned.","Admissions and Identity Foundation. Applicant portal and application documents controller."],["The application fee","01 / APPLICATION FEES",[["When it applies","The planned flow gives applicants payment instructions after they submit an application and receive a reference."],["Amount and payment","The University sets the non-refundable fee, currency and approved payment channels. The applicant uses their application reference when paying."],["Payment confirmation","Finance matches the payment to the application. The University decides whether review can begin before payment is confirmed."]],"Planned. The application fee, emailed instructions and payment confirmation are separate from semester billing.","Admissions fee follow-up. Non-refundable fee policy, amount and review gate require University approval."],["Receive and accept an offer","02 / ADMISSIONS",[["Admissions staff","Review your documents and record the decision. If admitted, you receive an offer with its terms and any expiry date."],["Applicant","Decide whether to accept the offer. Admissions staff currently record your response."],["Becoming a student","An authorized officer confirms acceptance and resolves any blocking document requirements. The system creates your student record and gives you a student number."]],"This staff workflow is available today. Automatic offer emails and an official letter layout are planned.","Admissions and Identity Foundation. Decisions Service. Applicant-to-Student Conversion action."],["Enroll and register for the semester","03 / ACADEMIC REGISTRY",[["Programme enrollment","The registrar links your student record to the programme you will study."],["Curriculum assignment","The registrar assigns a published curriculum version that defines your required courses. The plan places those courses in each year and semester."],["Semester registration","Staff record and approve your registration for the current semester. The approval lets course registration proceed."]],"Staff APIs support enrollment and semester approval. Semester-by-semester course placement and the registrar’s screens are planned.","Enrollment and Curriculum Backbone. Shared course and semester planning. Academic Lifecycle and Curriculum controllers."],["Register for courses and attend classes","04 / COURSE REGISTRATION",[["Choose your courses","Once your semester registration is approved, register for the courses available to you. The system checks mandatory prerequisites and blocks duplicate registration."],["Shared classes","Diploma and Degree students can join the same planned class while keeping their own course codes. Staff schedule the class once."],["Add or drop a course","The planned workflow lets you request a change. Staff approve off-plan additions, and a drop stays on your registration history."]],"Staff APIs support course registration and timetable checks. Shared classes, the student course list, and add/drop are planned.","Registration and Teaching. Course registrations service. Shared delivery plan."],["Check and pay your fees","05 / STUDENT FINANCE",[["Standard fees","Your bill adds functional fees, approved registered credits multiplied by the rate per credit, and one computer fee if a course qualifies."],["Flat offer","If the University offers a flat semester price and you qualify, finance staff can apply it as the sole charge."],["Payment and balance","Finance records payments and applies them to invoices. Your outstanding balance shows what you still owe."]],"Semester pricing and payment recording are implemented in the finance API. Application fee processing is planned.","Finance and Billing. Standard Semester Fees and Flat Offers. Fee invoice and payment services."],["What a semester invoice can look like","05 / BILLING EXAMPLE",[["Standard invoice\nUGX 375,000","UGX 100,000 functional fees + (5 approved credits × UGX 50,000) + UGX 25,000 computer fee for a qualifying course."],["Flat offer\nUGX 300,000","One configured price covers the semester for an eligible student. The system issues a single invoice line."],["What changes the total","The standard invoice depends on approved registered credits and course eligibility. A flat offer depends on the University’s configured price and scope."]],"Illustrative amounts from the billing test. The University sets the rates applicants and students will pay.","Finance and Billing, Standard Semester Fees and Flat Offers. Live verification on the designated test database."],["How payments affect the balance","05 / PAYMENTS AND CLEARANCE",[["Pay against an invoice","Use the University’s approved payment channel and keep the payment reference. Finance records the payment in your student account."],["Partial payment","Finance applies payments to invoice lines. If you pay part of the bill, the account keeps the remaining balance visible."],["Clearance and records","The University can apply finance clearance rules during the course of study. The current transcript issuance check requires a zero outstanding balance."]],"Payment posting and allocation are implemented through staff APIs. Formal receipt issuance and applicant payment are planned.","Finance and Billing, Payment and Allocation Guidance and Receipt and Official Payment Acknowledgement. Transcripts Service."],["Sit your exams","06 / EXAMINATIONS",[["Regular exam","Check the published date, time and venue. Students in a shared class take the same exam under their own registered course codes."],["Missed or special exam","If you miss a paper, request a special sitting and give the required reason or evidence. Approved cases usually sit in the first month of the next semester."],["Retake after a failed attempt","Once approved, join the next regular sitting alongside the cohort taking that course. Your retake has a linked attempt and preserves the original."]],"The timetable, candidate booking and exam requests are planned. The system already records course attempts.","Assessment and Results. Examination timetable and repeat sittings. Teaching course-attempt history."],["Fees for retakes and special exams","06 / EXAM FEES",[["Retake","An approved retake candidate joins the next regular exam sitting. A retake fee applies only if University policy sets one."],["Special or missed exam","An approved candidate joins the special timetable, normally in the first month of the next semester. Any fee or waiver follows University policy."],["Full course repeat","A student repeating the whole course registers for it again. The University decides whether to charge per course, per credit, or by another approved rule."]],"These fee rules are planned. Semester billing supports the standard and flat pricing options today.","Finance and Billing, Retake and Repeat Fees. Assessment and Results, Examination Timetable. Amounts and waivers require University approval."],["Receive results and move forward","07 / RESULTS AND PROGRESSION",[["Marks and results","Lecturers enter marks. Authorized staff review and approve results before publishing them."],["Progress review","The University evaluates your progress and academic standing. Your record shows completed courses and outstanding requirements."],["Next semester","Continue to the next semester if your results and University rules allow. If a course must be repeated, register for it again and keep the earlier attempt on record."]],"Staff APIs support mark review, result publication and standing. A student results view is planned.","Assessment and Results. Progress Evaluations and Academic Standing. Teaching attempt history."],["Complete graduation review","08 / GRADUATION",[["Student","Finish your programme requirements and clear outstanding obligations. Follow up with the registrar if something is missing."],["Registrar and finance","Review the academic record against your assigned curriculum, confirm your standing, and check your outstanding balance."],["Graduation decision","An authorized officer reviews the eligible case and records the decision. The University uses the approved record to complete its graduation process."]],"The current graduation assessment checks academic standing and the balance. Staff review programme completion.","Policy and Graduation. Graduation Decisions Service. Current evaluation checks financial clearance and good academic standing; it does not independently run every curriculum completion check."],["Receive your official academic record","09 / AFTER GRADUATION",[["Official transcript","The registry can issue the official transcript after an approved graduation decision and a zero outstanding balance."],["What it records","The transcript records your academic results as issued. The system assigns a transcript number and keeps a copy of the issued record."],["Award and ceremony","The University confirms the award and communicates ceremony or collection arrangements through its graduation process."]],"Transcript issuance exists through staff APIs. Student requests, automatic notices and award collection workflows are planned.","Reporting and Transcript. Transcripts Service. Award communications are described as University operations rather than automated features."]];
function text(s,value,x,y,w,h,size,options={}){
  const shape=s.shapes.add({geometry:'textbox',position:{left:x,top:y,width:w,height:h},text:{text:value}});
  shape.text.style={fontSize:size,typeface:'Aptos',color:options.color||color.ink,bold:options.bold||false};
}
function rect(s,x,y,w,h,fill){
  s.shapes.add({geometry:'rect',position:{left:x,top:y,width:w,height:h},fill});
}
function slide(bg=color.white){const s=p.slides.add();s.background.fill=bg;return s;}
const cover=slide(color.dark);
rect(cover,78,135,72,6,color.mint);
text(cover,'UNIVERSITY STUDENT SERVICES',73,164,1100,38,22,{color:color.mint,bold:true});
text(cover,'The student lifecycle',69,245,1140,106,80,{color:color.white,bold:true});
text(cover,'From application to graduation, with fees',76,376,1120,54,36,{color:color.mint});
text(cover,'Applications, semester invoices, exam fees and financial clearance',78,488,1050,71,26,{color:'#E2EEEF'});
cover.speakerNotes.text='Institution-neutral walkthrough of the current and planned University processes. The delivery notes on each slide identify the implementation status.';

const map=slide(color.paper);
text(map,'The journey at a glance',72,68,1120,72,54,{bold:true});
const groups=[
  ['Admission','Apply, submit documents,\naccept an offer'],
  ['Academic setup','Enroll in a programme,\nregister for a semester'],
  ['Semester study','Register for courses,\npay fees and sit exams'],
  ['Progression','Receive results, return for\nthe next semester'],
  ['Graduation','Complete the programme,\nreceive official records'],
];
for(const [i,[heading,description]] of groups.entries()){
  const x=75+i*227;
  rect(map,x,249,183,3,color.teal);
  text(map,String(i+1).padStart(2,'0'),x-5,188,100,53,33,{color:color.teal,bold:true});
  text(map,heading,x-5,276,214,55,27,{bold:true});
  text(map,description,x-5,347,216,90,21,{color:color.muted});
}
text(map,'Each semester, students return to registration, study, exams and results until they complete the programme.',72,527,1120,71,26,{color:color.teal,bold:true});
map.speakerNotes.text='This sequence combines the Admissions, Enrollment, Teaching, Assessment, Finance, Policy and Reporting plans.';

for(const [i,[title,scope,rows,delivery,notes]] of stages.entries()){
  const s=slide(i%2===0?color.white:color.paper);
  text(s,scope,71,45,1080,29,18,{color:color.teal,bold:true});
  text(s,title,68,80,1138,73,49,{bold:true});
  for(const [j,[label,body]] of rows.entries()){
    const y=181+j*129;
    rect(s,75,y,1129,1,color.line);
    text(s,label,69,y+21,291,84,27,{color:color.teal,bold:true});
    text(s,body,373,y+20,810,101,26,{color:color.ink});
  }
  rect(s,75,590,1129,1,color.line);
  text(s,delivery,69,610,1065,64,19,{color:color.muted});
  text(s,String(i+3).padStart(2,'0'),1161,648,54,29,16,{color:color.muted});
  s.speakerNotes.text=notes;
}
await fs.mkdir(stage,{recursive:true});
await fs.mkdir(out,{recursive:true});
for (let i=0;i<p.slides.items.length;i++){
  const blob=await p.export({slide:p.slides.items[i],format:'png',scale:1});
  await fs.writeFile(path.join(stage,'slide-'+(i+1)+'.png'),new Uint8Array(await blob.arrayBuffer()));
}
const candidatePath=path.join(stage,'candidate.pptx');
await (await PresentationFile.exportPptx(p)).save(candidatePath);
const {finalizePresentation}=await import(pathToFileURL(path.join(skill,'container_tools/artifact_tool_utils.mjs')).href);
const finalPath=path.join(out,'University Student Lifecycle - Fees Edition.pptx');
const result=await finalizePresentation({
  workspaceDir:root,candidatePath,finalPath,explicitTotalSlideCount:stages.length+2,
  pythonExecutable:path.join(runtime,'python/python.exe'),
  integrityValidatorPath:path.join(skill,'container_tools/inspect_presentation_package_integrity.py'),
  layoutValidatorPath:path.join(skill,'container_tools/inspect_presentation_layout_geometry.py'),
  layoutArgs:['--expected-slide-size-emu','12192000,6858000','--validate-heading-fit'],
  fontPolicy:{basis:'design',families:['Aptos']},verifyArtifactToolImport:true,
  receiptPath:path.join(stage,'validation.json'),
});
console.log(JSON.stringify({path:result.finalPath,slides:result.packageIntegrity.slide_count,layout:result.presentationLayout.finding_count,importPassed:result.firstPartyImport.passed}));


