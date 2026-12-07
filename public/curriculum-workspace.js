import { panel, printRecord, setFeedback } from './ui.js';

const find = (selector) => document.querySelector(selector);
const options = (records, label) => records.map(record => [record.id, label(record)]);
const named = (record) => record.code + ' · ' + record.name;

export function initCurriculumWorkspace({ makeForm, request, session, notify }) {
  let catalog;
  let versionId;
  let planRequest = 0;
  let studentRequest = 0;
  const catalogMessage = find('#curriculumNotice');
  const studentMessage = find('#studentEnrollmentNotice');
  const planPanel = find('#studyPlan');
  const enrollmentPanel = find('#enrollmentForms');

  function addAction(target, title, description, fields, path, prepare = data => data, after = loadCatalog) {
    const card = panel(title, description);
    card.append(makeForm({ fields }, async (data) => {
      const sessionId = session();
      const result = await request(path, { method: 'POST', body: prepare(data) });
      if (sessionId !== session()) return;
      notify(title + ' saved.');
      await after(result);
    }, 'Save'));
    target.append(card);
  }

  function selectField(name, label, records, show = named, optional = false) {
    return [name, label, optional ? 'optional-choices' : 'choices', options(records, show)];
  }

  function actionButton(label, run) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button button-outline';
    button.textContent = label;
    button.addEventListener('click', async () => {
      button.disabled = true;
      try { await run(); }
      catch (error) { notify(error.message); }
      finally { button.disabled = false; }
    });
    return button;
  }

  function renderCatalog() {
    const target = find('#curriculumForms');
    target.replaceChildren();
    addAction(target, 'Create course unit', 'Set the catalogue code and credit value. Choose a parent when this unit shares teaching.',
      [['code', 'Course code'], ['title', 'Course title'], ['creditUnits', 'Credits', 'number'],
        selectField('parentCourseUnitId', 'Shared class parent',
          catalog.units.filter(unit => !unit.parentCourseUnitId && unit.status === 'active'),
          unit => unit.code + ' · ' + unit.title, true)],
      'course-units', data => ({ ...data, creditUnits: Number(data.creditUnits) }));
    addAction(target, 'Create curriculum', 'Connect a curriculum to its programme.',
      [selectField('programId', 'Programme', catalog.programs), ['code', 'Curriculum code'], ['name', 'Curriculum name']],
      'curricula');
    addAction(target, 'Create curriculum version', 'Create the draft that will hold this programme’s requirements.',
      [selectField('curriculumId', 'Curriculum', catalog.curricula), ['versionCode', 'Version code'],
        ['versionName', 'Version name'], ['effectiveStartDate', 'Effective start date', 'date']],
      'curriculum-versions', undefined, async (version) => { versionId = version.id; await loadCatalog(); });
    addAction(target, 'Create requirement category', 'Define a reusable category such as core or elective.',
      [['code', 'Category code'], ['name', 'Category name']], 'requirement-categories');
    const courseLabel = unit => unit.code + ' · ' + unit.title;
    addAction(target, 'Add prerequisite', 'Choose a course unit and the unit required before it.',
      [selectField('courseUnitId', 'Course unit', catalog.units, courseLabel),
        selectField('prerequisiteCourseUnitId', 'Required course unit', catalog.units, courseLabel)],
      'course-unit-prerequisites');

    const card = panel('Choose a study plan', 'Open a version to see its course units grouped by study semester.');
    const label = document.createElement('label');
    label.textContent = 'Curriculum version';
    const select = document.createElement('select');
    select.add(new Option('Select a version', ''));
    for (const version of catalog.versions) {
      const curriculum = catalog.curricula.find(item => item.id === version.curriculumId);
      select.add(new Option(
        (curriculum?.name || 'Curriculum') + ' · ' + version.versionName + ' · ' + version.status, version.id,
      ));
    }
    select.value = versionId || '';
    select.addEventListener('change', () => {
      versionId = select.value;
      void loadPlan();
    });
    label.append(select);
    card.append(label);
    target.append(card);
  }

  async function loadCatalog() {
    const sessionId = session();
    if (!sessionId) {
      setFeedback(catalogMessage, 'Sign in to manage curriculum records.', true);
      return;
    }
    setFeedback(catalogMessage, 'Loading curriculum records…');
    try {
      const [programs, units, curricula, versions, categories] = await Promise.all(
        ['programs', 'course-units', 'curricula', 'curriculum-versions', 'requirement-categories'].map(path => request(path)),
      );
      if (sessionId !== session()) return;
      catalog = { programs, units, curricula, versions, categories };
      renderCatalog();
      setFeedback(catalogMessage, 'Select a version to open its study plan.');
      if (versionId) await loadPlan();
    } catch (error) {
      if (sessionId === session()) setFeedback(catalogMessage, error.message, true);
    }
  }

  function renderPlan({ version, units }, requirements) {
    const card = panel(version.versionName, 'Status: ' + version.status);
    const list = document.createElement('ul');
    list.className = 'record-list';
    const fields = [['Version', version.versionName], ['Status', version.status]];
    for (const unit of units) {
      const period = unit.studyYear ? 'Year ' + unit.studyYear + ', semester ' + unit.studySemester : 'Study semester unassigned';
      const description = unit.code + ' · ' + unit.title + ' · ' + unit.creditUnits + ' credits · ' + unit.category;
      const entry = document.createElement('li');
      entry.textContent = period + ' · ' + description;
      list.append(entry);
      fields.push([period, description]);
    }
    card.append(units.length ? list : document.createTextNode('No course units have been linked to this version.'));
    card.append(actionButton('Print study plan', () => {
      if (!printRecord({ title: 'Curriculum study plan', fields, footer: 'Curriculum record' })) {
        notify('Allow pop-ups to print the study plan.');
      }
    }));
    if (version.status === 'draft' || version.status === 'approved') {
      card.append(actionButton('Publish version', async () => {
        await request('curriculum-versions/' + version.id + '/publish', { method: 'POST', body: {} });
        await loadCatalog();
      }));
    }
    planPanel.replaceChildren(card);
    if (version.status !== 'draft') return;

    const forms = document.createElement('div');
    forms.className = 'content-grid section';
    addAction(forms, 'Add requirement', 'Choose a category and how students satisfy this requirement.',
      [selectField('requirementCategoryId', 'Category', catalog.categories),
        ['code', 'Requirement code'], ['name', 'Requirement name'],
        ['selectionRuleType', 'Completion rule', 'select', 'all_mandatory,choose_n_units,choose_n_credits'],
        ['minimum', 'Minimum units or credits (if applicable)', 'optional']],
      'curriculum-requirements', ({ minimum, ...data }) => ({
        ...data, curriculumVersionId: version.id,
        ...(data.selectionRuleType === 'choose_n_units' && minimum ? { minUnitsRequired: Number(minimum) } : {}),
        ...(data.selectionRuleType === 'choose_n_credits' && minimum ? { minCreditUnitsRequired: Number(minimum) } : {}),
      }), loadPlan);
    addAction(forms, 'Place course unit', 'Link a course to a requirement and place it in the study plan.',
      [selectField('curriculumRequirementId', 'Requirement', requirements),
        selectField('courseUnitId', 'Course unit', catalog.units, unit => unit.code + ' · ' + unit.title),
        ['studyYear', 'Study year', 'number'], ['studySemester', 'Study semester', 'number'],
        ['isMandatory', 'Mandatory', 'select', 'true,false']],
      'curriculum-requirement-units', data => ({
        ...data, isMandatory: data.isMandatory === 'true', studyYear: Number(data.studyYear),
        studySemester: Number(data.studySemester),
      }), loadPlan);
    planPanel.append(forms);
  }

  async function loadPlan() {
    const sequence = ++planRequest;
    const sessionId = session();
    planPanel.replaceChildren();
    if (!catalog || !versionId || !sessionId) return;
    try {
      const [plan, requirements] = await Promise.all([
        request('curriculum-versions/' + versionId + '/study-plan'),
        request('curriculum-requirements?curriculumVersionId=' + encodeURIComponent(versionId)),
      ]);
      if (sequence === planRequest && sessionId === session()) renderPlan(plan, requirements);
    } catch (error) {
      if (sequence === planRequest && sessionId === session()) setFeedback(catalogMessage, error.message, true);
    }
  }

  async function loadStudent(number) {
    const sessionId = session();
    const sequence = ++studentRequest;
    enrollmentPanel.replaceChildren();
    if (!sessionId) {
      setFeedback(studentMessage, 'Sign in to find a student.', true);
      return;
    }
    setFeedback(studentMessage, 'Looking up the student…');
    try {
      const data = await request('academic/student-enrollment?studentNumber=' + encodeURIComponent(number));
      if (sequence !== studentRequest || sessionId !== session()) return;
      setFeedback(studentMessage, data.student.studentNumber + ' · ' + data.student.fullName);
      const [programs, semesters, curricula, versions] = await Promise.allSettled(
        ['programs', 'semesters', 'curricula', 'curriculum-versions'].map(path => request(path)),
      );
      if (sequence !== studentRequest || sessionId !== session()) return;
      const current = data.enrollments.find(row => row.isCurrent && row.status === 'active');
      const assignments = current ? await request('program-enrollments/' + current.id + '/curriculum-assignments').catch(() => null) : [];
      if (sequence !== studentRequest || sessionId !== session()) return;
      renderEnrollment(data, { programs, semesters, curricula, versions, assignments, current }, () => loadStudent(number));
    } catch (error) {
      if (sequence === studentRequest && sessionId === session()) setFeedback(studentMessage, error.message, true);
    }
  }

  function renderEnrollment({ student, enrollments, registrations }, data, reload) {
    const card = panel('Enrollment history', 'Current and previous programmes for this student.');
    const currentAssignment = data.assignments?.find(row => row.isCurrent);
    const list = document.createElement('ul');
    list.className = 'record-list';
    for (const enrollment of enrollments) {
      const entry = document.createElement('li');
      entry.textContent = enrollment.programName + ' · ' + (enrollment.isCurrent ? 'Current' : 'Previous') + ' · ' + enrollment.status;
      list.append(entry);
    }
    card.append(enrollments.length ? list : document.createTextNode('No programme enrollment yet.'));
    if (data.current) {
      const status = document.createElement('p');
      status.textContent = data.assignments === null ? 'Curriculum assignment unavailable for this account.'
        : 'Current curriculum: ' + (currentAssignment?.versionName || 'Unassigned');
      card.append(status);
    }
    enrollmentPanel.append(card);
    if (data.programs.status === 'fulfilled') {
      addAction(enrollmentPanel, 'Enroll in a programme', 'A new enrollment becomes the current one. Previous enrollments remain in history.',
        [selectField('programId', 'Programme', data.programs.value), ['startDate', 'Enrollment start date', 'date']],
        'program-enrollments', values => ({ ...values, studentId: student.id }), reload);
    }
    const registrationsCard = panel('Semester registrations', 'Review the student’s semester registration status.');
    const periodFields = [['studyYear', 'Study year', 'number'], ['studySemester', 'Study semester', 'number']];
    const periodValues = values => ({ studyYear: Number(values.studyYear), studySemester: Number(values.studySemester) });
    for (const registration of registrations) {
      const row = document.createElement('p');
      const periodLabel = registration.studyYear
        ? 'Year ' + registration.studyYear + ', semester ' + registration.studySemester
        : 'Study period unassigned';
      row.textContent = registration.semesterName + ' · ' + periodLabel + ' · ' + registration.status.replaceAll('_', ' ') + ' ';
      if (registration.status === 'pending_approval') {
        row.append(actionButton('Approve', async () => {
          await request('semester-registrations/' + registration.id + '/approve', { method: 'POST', body: {} });
          await reload();
        }));
      }
      registrationsCard.append(row);
      if (!registration.studyYear && registration.programEnrollmentId === data.current?.id
        && ['draft', 'pending_approval', 'approved'].includes(registration.status)) {
        registrationsCard.append(makeForm({ fields: periodFields }, async values => {
          await request('semester-registrations/' + registration.id + '/study-period', {
            method: 'POST', body: periodValues(values),
          });
          await reload();
        }, 'Record study period'));
      }
    }
    if (!registrations.length) registrationsCard.append('No semester registrations yet.');
    enrollmentPanel.append(registrationsCard);
    if (!data.current) return;
    const forCurrent = values => ({ ...values, studentId: student.id, programEnrollmentId: data.current.id });
    if (data.curricula.status === 'fulfilled' && data.versions.status === 'fulfilled') {
      const curriculumIds = new Set(data.curricula.value.filter(row => row.programId === data.current.programId).map(row => row.id));
      const versions = data.versions.value.filter(row => row.status === 'published' && curriculumIds.has(row.curriculumId));
      addAction(enrollmentPanel, 'Assign curriculum', 'Choose a published version for the current programme.',
        [selectField('curriculumVersionId', 'Published version', versions, row => row.versionCode + ' · ' + row.versionName),
          ['assignmentReason', 'Reason (optional)', 'optional']],
        'student-curriculum-assignments', forCurrent, reload);
    }
    if (data.semesters.status === 'fulfilled') {
      addAction(enrollmentPanel, 'Register semester', 'Choose the calendar semester and the student’s place in their study plan.',
        [selectField('semesterId', 'Calendar semester', data.semesters.value), ...periodFields],
        'semester-registrations', values => forCurrent({ ...values, ...periodValues(values) }), reload);
    }
  }

  find('#loadCurriculum').addEventListener('click', loadCatalog);
  find('#studentEnrollmentSearch').addEventListener('submit', event => {
    event.preventDefault();
    void loadStudent(new FormData(event.currentTarget).get('studentNumber').trim());
  });
  return { clear() {
    planRequest++;
    studentRequest++;
    catalog = undefined;
    versionId = undefined;
    find('#curriculumForms').replaceChildren();
    find('#studentEnrollmentSearch').reset();
    planPanel.replaceChildren();
    enrollmentPanel.replaceChildren();
    setFeedback(catalogMessage, 'Sign in to manage curriculum records.');
    setFeedback(studentMessage, 'Sign in to find a student.');
  } };
}
