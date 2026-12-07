import { panel, printRecord, setFeedback } from './ui.js';

const typeLabel = { regular: 'Regular exams', special: 'Special exams' };
const options = (key, label, rows, show) =>
  [key, label, 'choices', rows.map(row => [row.id, show(row)])];

export function initExamWorkspace({ makeForm, request, session, notify }) {
  const forms = document.querySelector('#examForms');
  const details = document.querySelector('#examDetails');
  const notice = document.querySelector('#examNotice');
  let revision = 0;

  function addForm(card, fields, label, submit) {
    card.append(makeForm({ fields }, submit, label));
  }

  function post(path, body) {
    return request(path, { method: 'POST', body });
  }

  async function openWindow(id, catalog) {
    const current = ++revision;
    const path = 'exam-windows/' + id;
    const [{ window, sittings }, windowCandidates, pendingCandidates] = await Promise.all([
      request(path + '/sittings'),
      request(path + '/candidates'),
      request('exam-candidates'),
    ]);
    if (current !== revision) return;
    const semester = catalog.semesters.find(row => row.id === window.semesterId);
    const title = typeLabel[window.windowType];
    const dates = window.startDate + ' to ' + window.endDate;
    const status = window.status === 'published' ? 'Published' : 'Draft';
    const card = panel(title, [semester?.name, dates, status].filter(Boolean).join(' · '));
    const records = sittings.map(row => [
      row.componentCode + ' · ' + row.componentName,
      row.examDate + ' · ' + row.startTime.slice(0, 5) + '–' + row.endTime.slice(0, 5) + ' · ' + (row.venueName ?? 'Venue unavailable'),
    ]);
    if (records.length) {
      const list = document.createElement('ul');
      list.className = 'record-list';
      for (const [name, schedule] of records) {
        const row = document.createElement('li');
        row.textContent = name + ' · ' + schedule;
        list.append(row);
      }
      const print = document.createElement('button');
      print.type = 'button';
      print.className = 'button button-outline print-button';
      print.textContent = 'Print timetable';
      print.addEventListener('click', () => {
        if (!printRecord({
          title: title + ' timetable',
          fields: [['Calendar semester', semester?.name ?? ''], ['Exam window', dates], ['Status', status], ...records],
          footer: status === 'Draft' ? 'Draft for examinations office review' : 'Published by the examinations office',
        })) notify('Allow pop-ups to print the timetable.');
      });
      card.append(list, print);
    } else card.append('No sittings scheduled.');

    const candidateType = window.windowType === 'regular' ? 'retake' : 'special';
    const relevantPending = pendingCandidates.filter(row => row.candidateType === candidateType && !row.examSittingId);
    const candidatesById = new Map([...windowCandidates, ...relevantPending].map(row => [row.id, row]));
    const candidateRows = [...candidatesById.values()];
    const candidateLabel = row => [
      row.studentNumber, row.fullName, row.courseCode,
      row.candidateType === 'retake' ? 'Retake' : 'Special exam',
    ].filter(Boolean).join(' · ');
    const roster = panel('Exam candidates',
      candidateRows.length ? 'Approved candidates and requests for this exam window.' : 'No exam candidates yet.');
    if (candidateRows.length) {
      const list = document.createElement('ul');
      list.className = 'record-list';
      for (const candidate of candidateRows) {
        const row = document.createElement('li');
        row.textContent = candidateLabel(candidate) + ' · ' + candidate.status.replaceAll('_', ' ');
        list.append(row);
      }
      roster.append(list);
      const booked = candidateRows.filter(row => row.status === 'booked');
      if (booked.length) {
        const attendance = document.createElement('button');
        attendance.type = 'button';
        attendance.className = 'button button-outline print-button';
        attendance.textContent = 'Print attendance list';
        attendance.addEventListener('click', () => {
          const fields = booked.map(row => [
            [row.studentNumber, row.fullName].filter(Boolean).join(' · '),
            [row.courseCode, row.candidateType].filter(Boolean).join(' · '),
          ]);
          if (!printRecord({
            title: title + ' attendance list', fields, footer: dates + ' · Examinations office',
          })) notify('Allow pop-ups to print the attendance list.');
        });
        roster.append(attendance);
      }
    }

    details.replaceChildren(card, roster);
    setFeedback(notice, title + ' · ' + status);
    if (window.status === 'published') {
      const refresh = () => openWindow(id, catalog);
      const pending = candidateRows.filter(row => row.status === 'pending');
      if (pending.length) {
        addForm(roster, [
          options('id', 'Pending request', pending, candidateLabel),
          ['decision', 'Decision', 'choices', [['approved', 'Approve'], ['rejected', 'Reject']]],
          ['decisionReason', 'Decision reason (required for rejection)', 'optional'],
        ], 'Save candidate decision', async ({ id: candidateId, ...decision }) => {
          await post('exam-candidates/' + candidateId + '/decision', decision);
          await refresh();
        });
      }
      const awaiting = candidateRows.filter(row => row.status === 'approved_pending_placement');
      if (awaiting.length && sittings.length) {
        addForm(roster, [
          options('id', 'Approved candidate', awaiting, candidateLabel),
          options('examSittingId', 'Exam sitting', sittings,
            row => row.componentCode + ' · ' + row.examDate + ' · ' + row.startTime.slice(0, 5)),
        ], 'Place candidate', async ({ id: candidateId, examSittingId }) => {
          await post('exam-candidates/' + candidateId + '/place', { examSittingId });
          await refresh();
        });
      }
      const requestCard = panel(
        candidateType === 'retake' ? 'Request retake exam' : 'Request missed or special exam',
        candidateType === 'retake'
          ? 'Find a student’s failed attempt. Placement must use this regular timetable.'
          : 'Find an incomplete, deferred or in-progress attempt. Placement must use this special timetable.',
      );
      const attemptFields = document.createElement('div');
      addForm(requestCard, [['studentNumber', 'Student number']], 'Find attempt', async ({ studentNumber }) => {
        attemptFields.replaceChildren();
        const { student } = await request(
          'academic/student-enrollment?studentNumber=' + encodeURIComponent(studentNumber.trim()),
        );
        const attempts = await request('students/' + student.id + '/course-attempts');
        const eligible = attempts.filter(row => candidateType === 'retake'
          ? row.attemptStatus === 'failed'
          : ['in_progress', 'deferred', 'incomplete'].includes(row.attemptStatus));
        if (!eligible.length) {
          attemptFields.textContent = 'No eligible course attempts were found.';
          return;
        }
        addForm(attemptFields, [
          options('originalAttemptId', 'Course attempt', eligible,
            row => [row.courseCode, row.courseTitle, 'Attempt ' + row.attemptNumber, row.attemptStatus].filter(Boolean).join(' · ')),
          ['examSittingId', 'Published sitting (optional)', 'optional-choices',
            sittings.map(row => [row.id, row.componentCode + ' · ' + row.examDate + ' · ' + row.startTime.slice(0, 5)])],
          ['reason', 'Reason'],
        ], 'Submit exam request', async data => {
          await post('exam-candidates', { ...data, candidateType });
          await refresh();
        });
      });
      requestCard.append(attemptFields);
      details.append(requestCard);
      return;
    }
    if (records.length) {
      addForm(card, [], 'Publish timetable', async () => {
        await post(path + '/publish', {});
        if (current === revision) await openWindow(id, catalog);
      });
    }
    const offerings = catalog.offerings.filter(row => window.windowType === 'special'
      || (row.semesterId === window.semesterId && row.status === 'active'));
    if (!offerings.length || !catalog.venues.length) return;
    const setup = panel('Schedule a sitting', 'Choose the class offering to load its assessment components.');
    const components = document.createElement('div');
    addForm(setup, [options('offeringId', 'Class offering', offerings, row => row.offeringCode)],
      'Load assessment components', async ({ offeringId }) => {
        const rows = await request('course-offerings/' + offeringId + '/assessment-components');
        if (current !== revision) return;
        const active = rows.filter(row => row.status === 'active');
        components.replaceChildren();
        if (!active.length) {
          components.textContent = 'This offering has no active assessment components.';
          return;
        }
        addForm(components, [
          options('assessmentComponentId', 'Assessment component', active, row => row.componentCode + ' · ' + row.name),
          options('venueId', 'Venue', catalog.venues, row => row.name),
          ['examDate', 'Exam date', 'date'], ['startTime', 'Start time', 'time'], ['endTime', 'End time', 'time'],
        ], 'Save sitting', async data => {
          await post(path + '/sittings', data);
          if (current === revision) await openWindow(id, catalog);
        });
      });
    setup.append(components);
    details.append(setup);
  }

  async function load() {
    if (!session()) {
      setFeedback(notice, 'Sign in to manage exam timetables.', true);
      return;
    }
    const current = ++revision;
    setFeedback(notice, 'Loading exam records…');
    try {
      const [semesters, venues, offerings] = await Promise.all(
        ['semesters', 'venues', 'course-offerings'].map(path => request(path)),
      );
      if (current !== revision) return;
      const catalog = { semesters, venues: venues.filter(row => row.status === 'active'), offerings };
      const semesterField = options('semesterId', 'Calendar semester', semesters, row => row.code + ' · ' + row.name);
      const picker = panel('Open exam timetable', 'Select a semester and exam window.');
      const windows = document.createElement('div');
      addForm(picker, [semesterField], 'Find exam windows', async ({ semesterId }) => {
        const lookup = ++revision;
        const rows = await request('exam-windows?semesterId=' + semesterId);
        if (lookup !== revision) return;
        windows.replaceChildren();
        details.replaceChildren();
        if (!rows.length) {
          windows.textContent = 'No exam windows for this semester.';
          return;
        }
        addForm(windows, [options('id', 'Exam window', rows, row => typeLabel[row.windowType])], 'Open timetable',
          ({ id }) => openWindow(id, catalog));
      });
      picker.append(windows);
      const create = panel('Create exam window', 'Use the dates set by the examinations office.');
      addForm(create, [semesterField, ['windowType', 'Exam window', 'choices', Object.entries(typeLabel)],
        ['startDate', 'First exam date', 'date'], ['endDate', 'Last exam date', 'date']],
      'Save exam window', async data => {
        const row = await post('exam-windows', data);
        if (create.isConnected) await openWindow(row.id, catalog);
      });
      forms.replaceChildren(picker, create);
      details.replaceChildren();
      setFeedback(notice, semesters.length ? 'Select a calendar semester.' : 'Create a calendar semester before scheduling exams.');
    } catch (error) {
      if (current === revision) setFeedback(notice, error.message, true);
    }
  }

  document.querySelector('#loadExams').addEventListener('click', load);
  return { clear() {
    revision += 1;
    forms.replaceChildren();
    details.replaceChildren();
    setFeedback(notice, 'Sign in to manage exam timetables.');
  } };
}
