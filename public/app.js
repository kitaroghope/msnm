import { initExamWorkspace } from './exam-workspace.js';
import { panel, printRecord, setFeedback as showResult } from './ui.js';
import { initCurriculumWorkspace } from './curriculum-workspace.js';
import { initTeachingWorkspace } from './teaching-workspace.js';

const apiBase = '/api/v1';
let accessToken = null;
const $ = (selector) => document.querySelector(selector);
const structure = [
  { key:'departments', title:'Departments', description:'Organize the school’s academic units.', fields:[['code','Code'],['name','Name']] },
  { key:'programs', title:'Programmes', description:'Define programmes offered by a department.', fields:[['departmentId','Department ID'],['code','Code'],['name','Name']] },
  { key:'academic-years', title:'Academic years', description:'Set the dates for each academic year.', fields:[['code','Code'],['name','Name'],['startDate','Start date','date'],['endDate','End date','date']] },
  { key:'semesters', title:'Semesters', description:'Create teaching periods within an academic year.', fields:[['academicYearId','Academic year ID'],['code','Code'],['name','Name'],['sequenceNumber','Sequence number','number'],['startDate','Start date','date'],['endDate','End date','date']] },
];
const admissions = [
  { title:'Record a decision', description:'Record the outcome of an application review.', path:'admissions/decisions', fields:[['applicationId','Application ID'],['decisionType','Decision','select','admitted,conditionally_admitted,rejected,shortlisted,waitlisted,deferred,cancelled,pending'],['decisionReason','Reason (optional)','optional']] },
  { title:'Issue an offer', description:'Issue an offer against an admitted decision.', path:'admissions/offers', fields:[['admissionDecisionId','Decision ID'],['expiryDate','Expiry date (optional)','optional-date'],['terms','Terms (optional)','optional']] },
  { title:'Record a response', description:'Record the applicant’s response to an offer.', path:'admissions/offer-acceptances', fields:[['admissionOfferId','Offer ID'],['responseStatus','Response','select','accepted,declined,expired,deferred,withdrawn'],['notes','Notes (optional)','optional']] },
  { title:'Convert to student', description:'Create a student from an accepted offer.', path:'convert', fields:[['offerAcceptanceId','Offer acceptance ID']] },
  { title:'Preview transcript', description:'View an unofficial transcript preview for a student and enrolment.', path:'transcripts/preview', fields:[['studentId','Student ID'],['programEnrollmentId','Programme enrolment ID']] },
];
function field([name,label,type,options]) {
  const wrapper=document.createElement('label'); wrapper.append(document.createTextNode(label));
  let input;
  if (type === 'choices' || type === 'optional-choices') {
    input = document.createElement('select');
    input.required = type === 'choices';
    input.add(new Option(input.required ? 'Select an option' : 'None', ''));
    for (const [value, title] of options) input.add(new Option(title, value));
  } else if(type==='record'){ input=document.createElement('select'); input.required=true; } else if(type==='select'){ input=document.createElement('select'); options.split(',').forEach(value=>{const option=document.createElement('option');option.value=value;option.textContent=value.replaceAll('_',' ');input.append(option);}); }
  else { input=document.createElement('input');input.type=type==='optional-date'?'date':['date','number','time'].includes(type)?type:'text'; if(!type?.startsWith('optional')) input.required=true; if(type==='number') input.min='1'; }
  input.name=name; wrapper.append(input); return wrapper;
}
function values(form) { const data=Object.fromEntries(new FormData(form)); Object.keys(data).forEach(key=>{if(data[key]==='') delete data[key];}); if(data.sequenceNumber) data.sequenceNumber=Number(data.sequenceNumber); return data; }
async function request(path, options={}) {
  const response=await fetch(apiBase+'/'+path,{method:options.method||'GET',headers:{...(options.body?{'Content-Type':'application/json'}:{}),...(accessToken?{Authorization:'Bearer '+accessToken}:{})},...(options.body?{body:JSON.stringify(options.body)}:{})});
  const data=await response.json().catch(()=>({}));
  if(!response.ok) throw new Error(Array.isArray(data.message)?data.message.join(', '):data.message||'Request failed ('+response.status+')');
  return data;
}
function notify(text){const toast=$('#toast');toast.textContent=text;toast.classList.add('visible');setTimeout(()=>toast.classList.remove('visible'),4000);}
function printableResult(result, title, record) {
  const fields = [];
  function collect(values, prefix = '') {
    for (const [key, value] of Object.entries(values)) {
      if (value == null) continue;
      const label = prefix + key.replace(/([A-Z])/g, ' $1').replaceAll('_', ' ');
      if (typeof value === 'object') collect(value, label + ' ');
      else fields.push([label, value]);
    }
  }
  collect(record);

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'button button-outline print-button';
  button.textContent = 'Print record';
  button.addEventListener('click', () => {
    if (!printRecord({ title, fields, footer: 'Registry review copy' })) {
      notify('Allow pop-ups to print this record.');
    }
  });
  result.append(document.createElement('br'), button);
}
function makeForm(def, onSubmit, buttonText) {
  const form=document.createElement('form'); def.fields.forEach(f=>form.append(field(f)));
  const button=document.createElement('button');button.type='submit';button.className='button button-primary';button.textContent=buttonText;form.append(button);
  const result=document.createElement('div');result.className='result';result.setAttribute('role','status');form.append(result);
  form.addEventListener('submit',async event=>{event.preventDefault();if(!accessToken&&!def.public){showResult(result,'Please sign in first.',true);return;}button.disabled=true;showResult(result,'');try{await onSubmit(values(form),result);form.reset();}catch(error){showResult(result,error.message,true);}finally{button.disabled=Array.from(form.querySelectorAll('select')).some(select=>select.disabled);}});
  return form;
}
function renderStructure() {
  const container = $('#structureGrid');
  const metrics = $('#overviewMetrics');
  container.replaceChildren();
  metrics.replaceChildren();

  for (const definition of structure) {
    const metric = document.createElement('a');
    metric.className = 'card metric';
    metric.href = '#records-' + definition.key;
    const value = document.createElement('strong');
    value.dataset.count = definition.key;
    value.textContent = '—';
    metric.append(definition.title, value);
    metrics.append(metric);

    const card = panel(definition.title, definition.description);
    card.id = 'records-' + definition.key;
    const list = document.createElement('ul');
    list.className = 'record-list';
    list.dataset.list = definition.key;
    const empty = document.createElement('li');
    empty.textContent = 'Sign in to view records.';
    list.append(empty);
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = 'Add record';
    details.append(summary, makeForm(definition, async (data, result) => {
      const row = await request(definition.key, { method: 'POST', body: data });
      showResult(result, 'Created. ID: ' + row.id);
      await loadStructure();
    }, 'Create record'));
    card.append(list, details);
    container.append(card);
  }
}
async function loadStructure() {
  if(!accessToken){$('#structureNotice').textContent='Sign in with a staff account to load and manage academic structure.';return;}
  $('#structureNotice').textContent='Loading records…';
  const activeSession = accessToken;
  const responses=await Promise.allSettled(structure.map(def=>request(def.key)));
  if (accessToken !== activeSession) return;
  responses.forEach((response, index) => {
    const value = document.querySelector('[data-count="' + structure[index].key + '"]');
    value.textContent = response.status === 'fulfilled' ? response.value.length.toLocaleString() : '—';
  });
  let failed=0;
  responses.forEach((response,index)=>{const def=structure[index];const list=document.querySelector('[data-list="'+def.key+'"]');list.replaceChildren();if(response.status==='rejected'){failed++;const item=document.createElement('li');item.textContent='Unable to load: '+response.reason.message;list.append(item);return;}const rows=response.value;if(!rows.length){const item=document.createElement('li');item.textContent='No records yet.';list.append(item);}rows.forEach(row=>{const item=document.createElement('li');const strong=document.createElement('strong');strong.textContent=(row.name||row.code||'Record')+(row.code?' · '+row.code:'');const small=document.createElement('small');small.textContent='ID: '+row.id+(row.status?' · '+row.status.replaceAll('_',' '):'');item.append(strong,small);list.append(item);});});
  $('#structureNotice').textContent=failed?'Some lists could not be loaded. Check your permissions and try again.':'Showing current records. IDs are available below each entry.';
}
let review;
let reviewEpoch = 0;
const lookupFields = {
  applicationId: 'Application',
  admissionDecisionId: 'Decision',
  admissionOfferId: 'Offer',
  offerAcceptanceId: 'Accepted offer',
};

function updateWorkflow() {
  const history = review?.history || [];
  const choices = {
    applicationId: review ? [[review.id, review.reference]] : [],
    admissionDecisionId: history.filter(row => ['admitted', 'conditionally_admitted'].includes(row.decisionType))
      .map(row => [row.decisionId, row.decisionType.replaceAll('_', ' ') + ' · ' + new Date(row.decisionDate).toLocaleString()]),
    admissionOfferId: history.filter(row => row.offerStatus === 'issued' && !row.responseId)
      .map(row => [row.offerId, row.offerReference]),
    offerAcceptanceId: history.filter(row => row.responseStatus === 'accepted').map(row => [row.responseId, row.offerReference]),
  };
  for (const [name, rows] of Object.entries(choices)) {
    const select = document.querySelector('#admissionForms select[name="' + name + '"]');
    const unique = new Map(rows);
    select.replaceChildren(new Option(unique.size ? 'Choose ' + lookupFields[name].toLowerCase() : 'None available', ''));
    for (const [id, label] of unique) select.add(new Option(label, id));
    if (unique.size === 1) select.options[1].defaultSelected = true;
    select.disabled = !unique.size;
    select.form.querySelector('button[type="submit"]').disabled = !unique.size;
  }
}

function renderAdmissions() {
  for (const definition of admissions) {
    const card = panel(definition.title, definition.description);
    const fields = definition.fields.map(([name, ...rest]) =>
      lookupFields[name] ? [name, lookupFields[name], 'record'] : [name, ...rest]);
    card.append(makeForm({ ...definition, fields }, async (data, result) => {
      const reference = review?.reference;
      const session = accessToken;
      const convert = definition.path === 'convert';
      const path = convert ? 'admissions/offer-acceptances/' + encodeURIComponent(data.offerAcceptanceId) + '/convert' : definition.path;
      const row = await request(path, { method: 'POST', body: convert ? {} : data });
      if (session !== accessToken || (reference && review?.reference !== reference)) return;
      showResult(result, row.student ? 'Student: ' + row.student.studentNumber : 'Saved.');
      printableResult(result, definition.title, row);
      if (convert && row.student?.studentNumber) {
        const link = document.createElement('a');
        link.className = 'button button-outline';
        link.href = '#enrollment';
        link.textContent = 'Open student enrollment';
        link.addEventListener('click', () => {
          const form = document.querySelector('#studentEnrollmentSearch');
          form.elements.studentNumber.value = row.student.studentNumber;
          form.requestSubmit();
        });
        result.append(link);
      }
      if (reference && review?.reference === reference) await loadReview(reference, true);
    }, 'Submit'));
    document.querySelector('#admissionForms').append(card);
  }
  updateWorkflow();
}

async function downloadDocument(row) {
  const response = await fetch(apiBase + '/documents/' + row.id + '/download', {
    headers: { Authorization: 'Bearer ' + accessToken },
  });
  if (!response.ok) throw new Error('Could not download this file (HTTP ' + response.status + ').');
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = row.originalFilename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderDocuments(checklist, documents) {
  const container = document.querySelector('#documentReview');
  const card = panel('Supporting documents', 'Check the requirements and review submitted files.');
  const list = document.createElement('ul');
  list.className = 'record-list';
  for (const item of checklist.items) {
    const entry = document.createElement('li');
    entry.textContent = item.name + ' · ' + item.status.replaceAll('_', ' ');
    list.append(entry);
  }
  card.append(list);
  if (!documents.length) card.append('No documents uploaded.');
  const files = document.createElement('div');
  files.className = 'content-grid';
  for (const row of documents) {
    const file = panel(row.documentTypeName, row.originalFilename + ' · ' + row.status.replaceAll('_', ' '));
    const download = document.createElement('button');
    download.type = 'button';
    download.className = 'button button-outline';
    download.textContent = 'Download file';
    download.addEventListener('click', () => downloadDocument(row).catch(error => notify(error.message)));
    file.append(download);
    if (row.status === 'pending') {
      const change = async (action, data) => {
        const reference = review.reference;
        await request('documents/' + row.id + '/' + action, { method: 'POST', body: data });
        notify(action === 'verify' ? 'Document verified.' : 'Document rejected.');
        if (review?.reference === reference) await loadReview(reference, true);
      };
      file.append(
        makeForm({ fields: [['notes', 'Verification notes (optional)', 'optional'],
          ['originalSighted', 'Original sighted', 'select', 'false,true']] },
        data => change('verify', { ...data, originalSighted: data.originalSighted === 'true' }), 'Verify'),
        makeForm({ fields: [['reason', 'Reason for rejection']] }, data => change('reject', data), 'Reject'),
      );
    }
    files.append(file);
  }
  card.append(files);
  container.replaceChildren(card);
  container.hidden = false;
}

function clearReview() {
  review = undefined;
  reviewEpoch++;
  updateWorkflow();
  const documents = document.querySelector('#documentReview');
  documents.replaceChildren();
  documents.hidden = true;
  for (const result of document.querySelectorAll('#admissionForms .result')) showResult(result, '');
  showResult(document.querySelector('#applicationReviewResult'), 'Sign in to review an application.');
}

async function loadReview(reference, refresh = false) {
  const message = document.querySelector('#applicationReviewResult');
  if (!accessToken) {
    showResult(message, 'Sign in to review an application.', true);
    return;
  }
  if (!refresh) clearReview();
  const epoch = ++reviewEpoch;
  showResult(message, 'Loading application…');
  try {
    const application = await request('admissions/application-review?reference=' + encodeURIComponent(reference));
    if (epoch !== reviewEpoch) return;
    review = application;
    updateWorkflow();
    const summary = application.reference + ' · ' + application.firstName + ' ' + application.lastName +
      ' · ' + application.status.replaceAll('_', ' ');
    showResult(message, summary);
    const [checklist, documents] = await Promise.all([
      request('applications/' + application.id + '/document-checklist'),
      request('applications/' + application.id + '/documents'),
    ]);
    if (epoch === reviewEpoch) renderDocuments(checklist, documents);
  } catch (error) {
    if (epoch === reviewEpoch) showResult(message, error.message, true);
  }
}

document.querySelector('#applicationReviewForm').addEventListener('submit', event => {
  event.preventDefault();
  void loadReview(values(event.currentTarget).reference);
});
$('#loginButton').addEventListener('click',()=>$('#loginDialog').showModal());
$('#closeLogin').addEventListener('click',()=>$('#loginDialog').close());
$('#loginForm').addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget,button=form.querySelector('[type=submit]');button.disabled=true;try{const data=values(form);data.deviceLabel='MSNM registry workspace';const result=await request('auth/login',{method:'POST',body:data});accessToken=result.accessToken;$('#sessionLabel').textContent=data.email;$('#loginButton').hidden=true;$('#logoutButton').hidden=false;form.reset();$('#loginDialog').close();notify('Signed in successfully.');await loadStructure();}catch(error){showResult($('#loginResult'),error.message,true);}finally{button.disabled=Array.from(form.querySelectorAll('select')).some(select=>select.disabled);}});
$('#logoutButton').addEventListener('click',async()=>{try{await request('auth/logout',{method:'POST',body:{}});}catch(error){notify('Sign-out request failed: '+error.message);return;}accessToken=null;clearReview();curriculumWorkspace.clear();teachingWorkspace.clear();examWorkspace.clear();$('#sessionLabel').textContent='Not signed in';$('#loginButton').hidden=false;$('#logoutButton').hidden=true;renderStructure();$('#structureNotice').textContent='Sign in with a staff account to load and manage academic structure.';notify('Signed out.');});
$('#refreshStructure').addEventListener('click',loadStructure);
$('#statusForm').addEventListener('submit',async event=>{event.preventDefault();const result=$('#statusResult');try{const data=await request('apply/status',{method:'POST',body:values(event.currentTarget)});showResult(result,'Application: '+data.applicationStatus.replaceAll('_',' ')+' · Applicant: '+data.applicantStatus.replaceAll('_',' '));}catch(error){showResult(result,error.message,true);}});
function updateNavigation() {
  const target = location.hash.startsWith('#records-') ? '#structure' : location.hash || '#overview';
  for (const link of document.querySelectorAll('.sidebar a[href^="#"]')) {
    if (link.getAttribute('href') === target) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}

window.addEventListener('hashchange', updateNavigation);
updateNavigation();
renderStructure();
renderAdmissions();
const curriculumWorkspace = initCurriculumWorkspace({ makeForm, request, session: () => accessToken, notify });
const teachingWorkspace = initTeachingWorkspace({ makeForm, request, session: () => accessToken, notify });
const examWorkspace = initExamWorkspace({ makeForm, request, session: () => accessToken, notify });
