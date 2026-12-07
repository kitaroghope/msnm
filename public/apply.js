import { printRecord, setFeedback as show } from './ui.js';

const api='/api/v1';
const form=document.querySelector('#applyForm');
const message=document.querySelector('#applyMessage');
const button=document.querySelector('#submitButton');
let receipt=null;
async function request(path,options={}){const response=await fetch(api+path,{method:options.method||'GET',headers:options.body?{'Content-Type':'application/json'}:{},...(options.body?{body:JSON.stringify(options.body)}:{})});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(Array.isArray(data.message)?data.message.join(', '):data.message||'Something went wrong. Please try again.');return data}
function loadSelect(name,rows,label){const select=form.elements[name];select.replaceChildren();const blank=document.createElement('option');blank.value='';blank.textContent=rows.length?'Select '+label:'None available';select.append(blank);rows.forEach(row=>{const option=document.createElement('option');option.value=row.id;option.textContent=row.name+(row.code?' ('+row.code+')':'');select.append(option)});select.disabled=!rows.length}
async function loadOptions(){try{const {cycles,programs}=await request('/apply/options');loadSelect('admissionCycleId',cycles,'an intake');loadSelect('programId',programs,'a programme');const ready=cycles.length&&programs.length;button.disabled=!ready;show(document.querySelector('#optionsMessage'),ready?'Choose your intake and programme to begin.':'Applications are not currently available. Please check back later.')}catch(error){show(document.querySelector('#optionsMessage'),'We could not load application options. Please refresh the page and try again.',true)}}
form.addEventListener('submit',async event=>{event.preventDefault();button.disabled=true;show(message,'');const data=Object.fromEntries(new FormData(form));Object.keys(data).forEach(key=>{data[key]=data[key].trim();if(!data[key])delete data[key]});try{const result=await request('/apply',{method:'POST',body:data});receipt={reference:result.applicationReference,applicantReference:result.applicantReference,name:data.firstName+' '+data.lastName,email:data.email,programme:form.elements.programId.selectedOptions[0].textContent,intake:form.elements.admissionCycleId.selectedOptions[0].textContent};document.querySelector('#reference').textContent=receipt.reference;form.hidden=true;document.querySelector('#optionsMessage').hidden=true;document.querySelector('#confirmation').hidden=false;document.querySelector('#confirmation').scrollIntoView({behavior:'smooth',block:'center'}); openApplicantDocuments(result.documentUploadToken)}catch(error){show(message,error.message,true);button.disabled=false}});
document.querySelector('#statusForm').addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget,button=form.querySelector('button'),result=document.querySelector('#statusMessage');button.disabled=true;show(result,'');try{const data=await request('/apply/status',{method:'POST',body:Object.fromEntries(new FormData(form))});show(result,'Application status: '+data.applicationStatus.replaceAll('_',' ')+' · Applicant status: '+data.applicantStatus.replaceAll('_',' '))}catch(error){show(result,error.message,true)}finally{button.disabled=false}});
document.querySelector('#printReceipt').addEventListener('click', () => {
  if (!receipt) return;
  const opened = printRecord({
    title: 'Application confirmation',
    fields: [
      ['Application reference', receipt.reference],
      ['Applicant reference', receipt.applicantReference],
      ['Applicant', receipt.name],
      ['Email', receipt.email],
      ['Programme', receipt.programme],
      ['Intake', receipt.intake],
    ],
    footer: 'Keep this confirmation for your records. Admissions staff will review your application.',
  });
  show(document.querySelector('#receiptPrintMessage'), opened ? '' : 'Allow pop-ups to print your confirmation.', !opened);
});
let documentToken;
const documentMessage = document.querySelector('#documentMessage');
const retryDocuments = document.querySelector('#retryDocuments');

async function documentRequest(body) {
  const response = await fetch(api + '/apply/documents', {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + documentToken },
    body,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(Array.isArray(data.message) ? data.message.join(', ') :
      data.message || 'Could not complete the document request. Try again.');
  }
  return data;
}

function renderRequirement(requirement) {
  const item = document.createElement('section');
  item.className = 'document-requirement';
  const heading = document.createElement('h4');
  heading.textContent = requirement.name;
  const details = document.createElement('p');
  const statuses = { pending: 'Awaiting review', satisfied: 'Accepted', waived: 'Waived',
    missing: 'Awaiting upload', rejected: 'Needs replacement', expired: 'Expired' };
  details.textContent = (requirement.required ? 'Required' : 'Optional') + ' · ' +
    requirement.minimumCount + (requirement.minimumCount === 1 ? ' file' : ' files') +
    ' · ' + (statuses[requirement.status] || 'Check with admissions');
  item.append(heading, details);
  if (requirement.instructions) {
    const instructions = document.createElement('p');
    instructions.textContent = requirement.instructions;
    item.append(instructions);
  }
  if (['satisfied', 'waived'].includes(requirement.status)) return item;
  if (!requirement.types.length) {
    const unavailable = document.createElement('p');
    unavailable.textContent = 'Online upload is unavailable for this requirement. Contact the admissions office.';
    item.append(unavailable);
    return item;
  }

  const upload = document.createElement('form');
  const typeLabel = document.createElement('label');
  typeLabel.textContent = 'Document type';
  const select = document.createElement('select');
  select.required = true;
  for (const type of requirement.types) select.add(new Option(type.name, type.id));
  typeLabel.append(select);
  const fileLabel = document.createElement('label');
  fileLabel.textContent = 'Choose a file';
  const file = document.createElement('input');
  file.type = 'file';
  file.required = true;
  fileLabel.append(file);
  const limit = document.createElement('p');
  const submit = document.createElement('button');
  submit.className = 'button primary';
  submit.textContent = 'Upload file';
  const feedback = document.createElement('p');
  feedback.className = 'message';
  feedback.setAttribute('role', 'status');
  const chosenType = () => requirement.types.find((type) => type.id === select.value);
  function updateLimit() {
    const type = chosenType();
    file.accept = type.mimeTypes.join(',');
    const formats = { 'application/pdf': 'PDF', 'image/jpeg': 'JPEG', 'image/png': 'PNG' };
    limit.textContent = type.mimeTypes.map((mime) => formats[mime]).join(', ') + ' · Up to ' + type.maxSizeMb + ' MB';
  }
  select.addEventListener('change', () => { file.value = ''; updateLimit(); });
  updateLimit();
  upload.append(typeLabel, fileLabel, limit, submit, feedback);
  upload.addEventListener('submit', async (event) => {
    event.preventDefault();
    const selected = file.files[0];
    if (!selected) return;
    if (selected.size > chosenType().maxSizeMb * 1024 * 1024) {
      show(feedback, 'This file exceeds the size limit shown above.', true);
      return;
    }
    submit.disabled = true;
    submit.textContent = 'Uploading…';
    show(feedback, '');
    try {
      const body = new FormData();
      body.set('requirementId', requirement.id);
      body.set('documentTypeId', select.value);
      body.set('file', selected);
      await documentRequest(body);
      file.value = '';
      details.textContent = requirement.name + ' · Awaiting review';
      show(feedback, 'Uploaded ' + selected.name + '. Admissions will review this file.');
    } catch (error) {
      show(feedback, error.message, true);
    } finally {
      submit.disabled = false;
      submit.textContent = 'Upload file';
    }
  });
  item.append(upload);
  return item;
}

async function loadApplicantDocuments() {
  retryDocuments.hidden = true;
  show(documentMessage, 'Loading your document checklist…');
  try {
    const requirements = await documentRequest();
    document.querySelector('#documentRequirements').replaceChildren(...requirements.map(renderRequirement));
    show(documentMessage, requirements.length ? '' : 'No supporting documents are listed for this application.');
  } catch (error) {
    show(documentMessage, error.message, true);
    retryDocuments.hidden = false;
  }
}

function openApplicantDocuments(token) {
  if (!token) return;
  documentToken = token;
  document.querySelector('#applicantDocuments').hidden = false;
  void loadApplicantDocuments();
}

retryDocuments.addEventListener('click', loadApplicantDocuments);
loadOptions();
