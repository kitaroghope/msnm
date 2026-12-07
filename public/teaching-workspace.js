import { panel, printRecord, setFeedback } from './ui.js';

const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const named = item => item.code + ' · ' + item.name;
const unitName = item => item.code + ' · ' + item.title;
const staffName = item => item.fullName || [item.firstName, item.lastName].filter(Boolean).join(' ') || item.staffNumber;
const studentCourse = row => [row.studentNumber, row.fullName, row.courseCode].filter(Boolean).join(' · ');
const field = (key, label, records, name, optional = false) =>
  [key, label, optional ? 'optional-choices' : 'choices', records.map(item => [item.id, name(item)])];

export function initTeachingWorkspace({ makeForm, request, session, notify }) {
  const notice = document.querySelector('#teachingNotice');
  const forms = document.querySelector('#teachingForms');
  const details = document.querySelector('#teachingDetails');
  let selectedId;
  let revision = 0;

  function addForm(card, fields, label, submit) {
    card.append(makeForm({ fields }, submit, label));
  }

  function post(path, body) {
    return request(path, { method: 'POST', body });
  }

  function recordCard(title, description, records, footer) {
    const card = panel(title, description);
    if (!records.length) return card;
    const list = document.createElement('ul');
    list.className = 'record-list';
    for (const [label, value] of records) {
      const row = document.createElement('li');
      row.textContent = label + ' · ' + value;
      list.append(row);
    }
    card.append(list);
    if (footer) {
      const print = document.createElement('button');
      print.type = 'button';
      print.className = 'button button-outline print-button';
      print.textContent = 'Print ' + title.toLowerCase();
      print.addEventListener('click', () => {
        if (!printRecord({ title, fields: records, footer })) notify('Allow pop-ups to print this record.');
      });
      card.append(print);
    }
    return card;
  }

  function registrationCard(offering, refresh) {
    const card = panel('Register a student', 'Use the student number to find their eligible course code for this class.');
    const choices = document.createElement('div');
    let search = 0;
    addForm(card, [['studentNumber', 'Student number']], 'Find student', async ({ studentNumber }) => {
      const current = ++search;
      choices.replaceChildren();
      const { student, enrollments, registrations } = await request(
        'academic/student-enrollment?studentNumber=' + encodeURIComponent(studentNumber.trim()),
      );
      const enrollment = enrollments.find(row => row.isCurrent && row.status === 'active');
      const semester = registrations.find(row => row.programEnrollmentId === enrollment?.id
        && row.semesterId === offering.semesterId && row.status === 'approved');
      if (!semester) throw new Error('This student needs an approved registration for the class semester.');
      const resource = 'course-offerings/' + offering.id + '/';
      const semesterQuery = '?semesterRegistrationId=' + semester.id;
      const [units, addable] = await Promise.all([
        request(resource + 'eligible-course-units' + semesterQuery),
        request(resource + 'addable-course-units' + semesterQuery),
      ]);
      if (current !== search || !card.isConnected) return;
      const studentLabel = document.createElement('p');
      studentLabel.textContent = student.studentNumber + ' · ' + student.fullName
        + ' · Year ' + semester.studyYear + ', semester ' + semester.studySemester;
      choices.append(studentLabel);
      if (!units.length) {
        studentLabel.append(' · No course code from this class is planned for the student’s study period.');
      } else {
        addForm(choices, [field('courseUnitId', 'Student’s course code', units, unitName)], 'Register for class',
          async ({ courseUnitId }) => {
            await post('course-registrations', {
              studentId: student.id, programEnrollmentId: enrollment.id,
              semesterRegistrationId: semester.id, courseUnitId, courseOfferingId: offering.id,
            });
            notify('Course registration saved.');
            await refresh();
          });
      }
      if (addable.length) {
        addForm(choices, [
          field('courseUnitId', 'Course to add', addable, unitName),
          ['reason', 'Reason for adding'],
        ], 'Request course add', async data => {
          await post('course-registration-changes/add', {
            ...data, semesterRegistrationId: semester.id, courseOfferingId: offering.id,
          });
          notify('Course add submitted for approval.');
          await refresh();
        });
      }
    });
    card.append(choices);
    return card;
  }

  async function loadDetails(offering, catalog) {
    const current = ++revision;
    const signedIn = session();
    const path = 'course-offerings/' + offering.id;
    details.replaceChildren();
    setFeedback(notice, 'Loading ' + offering.offeringCode + '…');
    try {
      const [[slots, assignments, roster], changeRequests] = await Promise.all([
        Promise.all(['timetable-slots', 'teaching-assignments', 'roster'].map(part => request(path + '/' + part))),
        request(path + '/course-changes').catch(() => null),
      ]);
      if (current !== revision || signedIn !== session()) return;
      const unit = catalog.units.find(item => item.id === offering.courseUnitId);
      const semester = catalog.semesters.find(item => item.id === offering.semesterId);
      const label = [offering.offeringCode, unit?.title, semester?.name, offering.groupCode].filter(Boolean).join(' · ');
      const refresh = () => loadDetails(offering, catalog);
      const save = async (endpoint, body, message) => {
        await post(endpoint, body);
        notify(message);
        if (current === revision && signedIn === session()) await refresh();
      };
      const timetableRows = slots.filter(slot => slot.status === 'active')
        .sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime))
        .map(slot => [
          days[slot.dayOfWeek - 1] + ' ' + slot.startTime.slice(0, 5) + '–' + slot.endTime.slice(0, 5),
          catalog.venues.find(item => item.id === slot.venueId)?.name || 'Venue not listed',
        ]);
      const timetable = recordCard('Class timetable', timetableRows.length ? label : 'No timetable slots yet.', timetableRows, label);
      addForm(timetable, [
        ['dayOfWeek', 'Day', 'choices', days.map((day, index) => [String(index + 1), day])],
        ['startTime', 'Start time', 'time'], ['endTime', 'End time', 'time'],
        field('venueId', 'Venue', catalog.venues, named, true),
      ], 'Add timetable slot', data => save('timetable-slots', {
        ...data, courseOfferingId: offering.id, dayOfWeek: Number(data.dayOfWeek),
      }, 'Timetable slot added.'));
      const lecturers = recordCard('Teaching staff', assignments.length ? label : 'No teaching staff assigned yet.',
        assignments.map(row => [
          staffName(catalog.staff.find(item => item.id === row.staffProfileId) || { fullName: 'Staff member' }),
          row.assignmentRole.replaceAll('_', ' '),
        ]));
      if (catalog.staff.length) {
        addForm(lecturers, [field('staffProfileId', 'Staff member', catalog.staff, staffName)], 'Assign lecturer',
          data => save('teaching-assignments', { ...data, courseOfferingId: offering.id }, 'Lecturer assigned.'));
      }
      const register = recordCard('Class register', roster.length ? label : 'No student registrations yet.',
        roster.map(row => [
          [row.studentNumber, row.fullName].filter(Boolean).join(' · ') || 'Student',
          [row.courseCode, row.approvalStatus].filter(Boolean).join(' · '),
        ]), label);
      const pending = roster.filter(row => row.approvalStatus === 'pending');
      if (pending.length) {
        addForm(register, [field('id', 'Pending registration', pending, row => row.studentNumber + ' · ' + row.courseCode)],
          'Approve registration', ({ id }) => save('course-registrations/' + id + '/approve', {}, 'Registration approved.'));
      }
      if (changeRequests) {
        const droppable = roster.filter(row => row.approvalStatus === 'approved');
        if (droppable.length) {
          addForm(register, [
            field('id', 'Registration to drop', droppable, studentCourse), ['reason', 'Reason for dropping'],
          ], 'Request course drop', ({ id, reason }) => save(
            'course-registrations/' + id + '/drop-request', { reason }, 'Course drop submitted for approval.',
          ));
        }
        const changeLabel = row => (row.changeType === 'add' ? 'Add' : 'Drop') + ' · ' + studentCourse(row);
        const changes = recordCard('Course change approvals',
          changeRequests.length ? 'Review the request before making a decision.' : 'No pending course changes.',
          changeRequests.map(row => [changeLabel(row), row.reason]));
        if (changeRequests.length) {
          addForm(changes, [
            field('id', 'Request', changeRequests, changeLabel),
            ['decision', 'Decision', 'choices', [['approved', 'Approve'], ['rejected', 'Reject']]],
            ['decisionReason', 'Decision reason (required for rejection)', 'optional'],
          ], 'Save decision', ({ id, ...decision }) => save(
            'course-registration-changes/' + id + '/decision', decision, 'Course change decision saved.',
          ));
        }
        details.append(changes);
      }
      details.append(timetable, lecturers, register, registrationCard(offering, async () => {
        if (current === revision && signedIn === session()) await refresh();
      }));
      setFeedback(notice, label);
    } catch (error) {
      if (current === revision && signedIn === session()) setFeedback(notice, error.message, true);
    }
  }

  async function load() {
    const signedIn = session();
    if (!signedIn) {
      setFeedback(notice, 'Sign in to manage teaching records.', true);
      return;
    }
    const current = ++revision;
    setFeedback(notice, 'Loading teaching records…');
    try {
      const [[offerings, venues], supporting] = await Promise.all([
        Promise.all(['course-offerings', 'venues'].map(path => request(path))),
        Promise.allSettled(['course-units', 'semesters', 'staff'].map(path => request(path))),
      ]);
      if (signedIn !== session() || current !== revision) return;
      const [units, semesters, staff] = supporting.map(result => result.status === 'fulfilled' ? result.value : []);
      const catalog = { units, semesters, staff: staff.filter(item => item.status === 'active'), venues };
      const active = offerings.filter(item => item.status === 'active');
      const pick = panel('Open a class', active.length ? 'Choose a class to open its timetable and register.' : 'Create an offering to get started.');
      if (active.length) {
        addForm(pick, [field('id', 'Class offering', active, item => {
          const semester = semesters.find(row => row.id === item.semesterId);
          return [item.offeringCode, item.groupCode, semester?.name].filter(Boolean).join(' · ');
        })], 'Open class', async ({ id }) => {
          selectedId = id;
          await loadDetails(active.find(item => item.id === id), catalog);
        });
      }
      const venue = panel('Create a venue', 'Add a room for class scheduling.');
      addForm(venue, [['code', 'Venue code'], ['name', 'Venue name']], 'Save venue', async data => {
        await post('venues', data);
        if (signedIn === session()) await load();
      });
      forms.replaceChildren(pick, venue);
      if (units.length && semesters.length) {
        const create = panel('Create a class offering', 'Choose the parent course unit and semester for a shared class.');
        addForm(create, [
          field('courseUnitId', 'Course unit', units.filter(item => item.status === 'active' && !item.parentCourseUnitId), unitName),
          field('semesterId', 'Semester', semesters, named), ['offeringCode', 'Offering code'],
          ['groupCode', 'Group code (optional)', 'optional'],
        ], 'Save offering', async data => {
          const offering = await post('course-offerings', data);
          if (signedIn !== session()) return;
          selectedId = offering.id;
          await load();
        });
        forms.append(create);
      }
      const selected = active.find(item => item.id === selectedId);
      if (selected) await loadDetails(selected, catalog);
      else {
        details.replaceChildren();
        setFeedback(notice, 'Teaching records loaded.');
      }
    } catch (error) {
      if (signedIn === session() && current === revision) setFeedback(notice, error.message, true);
    }
  }

  document.querySelector('#loadTeaching').addEventListener('click', load);
  return {
    clear() {
      revision += 1;
      selectedId = null;
      forms.replaceChildren();
      details.replaceChildren();
      setFeedback(notice, 'Sign in to manage teaching records.');
    },
  };
}
