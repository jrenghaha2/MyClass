import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSeededState,
  calcAvg,
  computeFormasi,
  extractAttendanceRecords,
  extractNilaiScores,
  fromVisualTeacherDeskPos,
  generateAttendanceCSV,
  getDayType,
  getVisualTeacherDeskPos,
  initSeats,
  moveTeacherDeskVisual,
  parseAttendanceCSV,
  shuffleSeatsPure,
  swapSeatsPure,
  syncAttendanceToSeating,
  syncStudentsBulk,
} from './kelaskuLogic';

test('teacherDeskPos mirrors accurately between Teacher POV and Student POV and moves visually', () => {
  // Default front-left -> top-left in Student POV, bottom-right in Teacher POV
  assert.deepEqual(getVisualTeacherDeskPos('front-left', 'student'), {
    edge: 'top',
    align: 'left',
  });
  assert.deepEqual(getVisualTeacherDeskPos('front-left', 'teacher'), {
    edge: 'bottom',
    align: 'right',
  });

  // Moving visually left in Teacher POV from bottom-right -> bottom-left (front-right in room)
  const movedLeft = moveTeacherDeskVisual('front-left', 'teacher', 'left');
  assert.equal(movedLeft, 'front-right');
  assert.deepEqual(getVisualTeacherDeskPos(movedLeft, 'teacher'), {
    edge: 'bottom',
    align: 'left',
  });

  // Moving to center and toggling edge
  const centered = moveTeacherDeskVisual(movedLeft, 'teacher', 'center');
  assert.equal(centered, 'front-center');
  const toggled = moveTeacherDeskVisual(centered, 'teacher', 'toggle-edge');
  assert.equal(toggled, 'back-center');
  assert.equal(fromVisualTeacherDeskPos('top', 'center', 'teacher'), 'back-center');
});

test('shuffleSeatsPure preserves locked seats and skips disabled seats and absent students', () => {
  const students = [
    { id: 's1', name: 'Andi', gender: 'male' as const, status: 'present' as const },
    { id: 's2', name: 'Budi', gender: 'male' as const, status: 'present' as const },
    { id: 's3', name: 'Citra', gender: 'female' as const, status: 'absent' as const },
    { id: 's4', name: 'Dian', gender: 'female' as const, status: 'present' as const },
  ];
  const seats = [
    { studentId: 's1', locked: true, disabled: false },
    { studentId: null, locked: false, disabled: true },
    { studentId: 's2', locked: false, disabled: false },
    { studentId: 's4', locked: false, disabled: false },
  ];

  // Reverse shuffler for deterministic verification
  const reverseShuffler = <T,>(arr: readonly T[]) => [...arr].reverse();
  const result = shuffleSeatsPure(students, seats, reverseShuffler);

  assert.equal(result.lockedCount, 1);
  assert.equal(result.shuffledCount, 2);
  assert.equal(result.nextSeats[0].studentId, 's1'); // locked kept
  assert.equal(result.nextSeats[1].studentId, null); // disabled untouched
  assert.equal(result.nextSeats[2].studentId, 's4'); // swapped
  assert.equal(result.nextSeats[3].studentId, 's2'); // swapped
  assert.equal(result.nextSeats.some((s) => s.studentId === 's3'), false); // absent excluded
});

test('computeFormasi calculates per-row active seats and flips between Teacher and Student POV', () => {
  const seats = initSeats(2, 3);
  seats[2].disabled = true; // Row 0 has 2 active seats, Row 1 has 3 active seats
  assert.equal(computeFormasi(2, 3, seats, 'student'), '2-3');
  assert.equal(computeFormasi(2, 3, seats, 'teacher'), '3-2');
});

test('getDayType and calcAvg handle Monday weekly quizzes, weekends, and includeZero option', () => {
  assert.equal(getDayType('2026-11-23'), 'monday');
  assert.equal(getDayType('2026-11-24'), 'weekday');
  assert.equal(getDayType('2026-11-22'), null); // Sunday

  assert.equal(calcAvg([80, 90, undefined], false, 3), '85.0');
  assert.equal(calcAvg([80, 90, undefined], true, 3), '56.7');
  assert.equal(calcAvg([undefined, null], false, 2), null);
});

test('syncStudentsBulk preserves existing student IDs, removes deleted, and expands grid when needed', () => {
  const base = buildSeededState('light', 'id');
  const firstId = base.students[0].id;
  const firstName = base.students[0].name;

  // Keep first student, remove 19, add 2 new students with Gemini AI gender overrides
  const { nextState, addedCount, removedCount } = syncStudentsBulk(
    base,
    `${firstName}\nRina Kartika\nAhmad Fauzi`,
    50,
    { 'Rina Kartika': 'female', 'Ahmad Fauzi': 'male' }
  );

  assert.equal(addedCount, 2);
  assert.equal(removedCount, 19);
  assert.equal(nextState.students.length, 3);
  assert.equal(nextState.students[0].id, firstId);
  assert.equal(nextState.students[1].gender, 'female');
  assert.equal(nextState.students[2].gender, 'male');
});

test('attendance CSV export and import round-trips including names containing commas', () => {
  const students = [
    { id: 'stu_1', name: 'Budi, Jr.', gender: 'male' as const, status: 'present' as const },
    { id: 'stu_2', name: 'Siti Rahayu', gender: 'female' as const, status: 'present' as const },
  ];
  const docs = [
    { date: '2026-11-20', records: { stu_1: 'H' as const, stu_2: 'S' as const } },
    { date: '2026-11-21', records: { stu_1: 'I' as const, stu_2: 'A' as const } },
  ];

  const csv = generateAttendanceCSV(students, docs);
  const parsed = parseAttendanceCSV(csv, students);

  assert.deepEqual(parsed['2026-11-20'], { stu_1: 'H', stu_2: 'S' });
  assert.deepEqual(parsed['2026-11-21'], { stu_1: 'I', stu_2: 'A' });
});

test('extractAttendanceRecords and extractNilaiScores support both structured and legacy flat docs', () => {
  const structuredAtt = extractAttendanceRecords({
    _date: '2026-11-22',
    records: { stu_1: 'H', stu_2: 'I' },
  });
  const legacyAtt = extractAttendanceRecords({
    _date: '2026-11-22',
    stu_1: 'S',
    stu_2: 'A',
  });
  assert.deepEqual(structuredAtt, { stu_1: 'H', stu_2: 'I' });
  assert.deepEqual(legacyAtt, { stu_1: 'S', stu_2: 'A' });

  const structuredNilai = extractNilaiScores({
    _date: '2026-11-22',
    scores: { stu_1: 95, stu_2: 120 },
  });
  const legacyNilai = extractNilaiScores({
    _date: '2026-11-22',
    _type: 'monday',
    _week: 47,
    stu_1: 88,
  });
  assert.deepEqual(structuredNilai, { stu_1: 95, stu_2: 100 });
  assert.deepEqual(legacyNilai, { stu_1: 88 });
});

test('syncAttendanceToSeating evicts S/I/A (even locked) and seats unseated H into open non-disabled seats', () => {
  const students = [
    { id: 's1', name: 'Abel', gender: 'male' as const, status: 'present' as const },
    { id: 's2', name: 'Ishak', gender: 'male' as const, status: 'absent' as const },
    { id: 's3', name: 'Citra', gender: 'female' as const, status: 'present' as const },
    { id: 's4', name: 'Dian', gender: 'female' as const, status: 'present' as const },
  ];
  const seats = [
    { studentId: 's1', locked: true, disabled: false }, // Abel will be marked A -> must evict & unlock
    { studentId: null, locked: false, disabled: true }, // Disabled -> must stay empty
    { studentId: 's3', locked: false, disabled: false }, // Citra stays H -> keeps seat 2
    { studentId: 's4', locked: false, disabled: false }, // Dian will be marked S -> must evict
    { studentId: null, locked: false, disabled: false }, // Open seat
  ];

  const res = syncAttendanceToSeating(students, seats, {
    s1: 'A',
    s2: 'H',
    s3: 'H',
    s4: 'S',
  });

  assert.equal(res.changed, true);
  assert.equal(res.presentCount, 2);
  assert.equal(res.absentCount, 2);
  assert.equal(res.nextStudents.find((s) => s.id === 's1')?.status, 'absent');
  assert.equal(res.nextStudents.find((s) => s.id === 's2')?.status, 'present');
  assert.equal(res.nextStudents.find((s) => s.id === 's4')?.status, 'absent');

  // Seat 0 was emptied when s1 became A, so unseated present s2 takes first open non-disabled seat (0)
  assert.equal(res.nextSeats[0].studentId, 's2');
  assert.equal(res.nextSeats[0].locked, false);
  // Disabled seat 1 remains empty
  assert.equal(res.nextSeats[1].studentId, null);
  // Already-seated present s3 keeps exact seat 2
  assert.equal(res.nextSeats[2].studentId, 's3');
  // Evicted s4's seat 3 is now empty
  assert.equal(res.nextSeats[3].studentId, null);
  // No absent students anywhere on seats
  assert.equal(res.nextSeats.some((s) => s.studentId === 's1' || s.studentId === 's4'), false);
});

test('shuffleSeatsPure evicts absent students even from locked seats and handles all-absent gracefully', () => {
  const students = [
    { id: 's1', name: 'Andi', gender: 'male' as const, status: 'absent' as const },
    { id: 's2', name: 'Budi', gender: 'male' as const, status: 'present' as const },
  ];
  const seats = [
    { studentId: 's1', locked: true, disabled: false },
    { studentId: 's2', locked: false, disabled: false },
  ];

  const res = shuffleSeatsPure(students, seats, (arr) => [...arr]);
  assert.equal(res.lockedCount, 0);
  assert.equal(res.nextSeats.some((s) => s.studentId === 's1'), false);
  assert.equal(res.nextSeats.some((s) => s.studentId === 's2'), true);

  // All absent -> all seats cleared
  const allAbsentRes = shuffleSeatsPure(
    students.map((s) => ({ ...s, status: 'absent' as const })),
    seats
  );
  assert.equal(allAbsentRes.nextSeats.every((s) => s.studentId === null && !s.locked), true);
});

test('swapSeatsPure swaps occupied seats with lock following each student and moves cleanly into empty seats', () => {
  const baseSeats = [
    { studentId: 's1', locked: true, disabled: false },
    { studentId: 's2', locked: false, disabled: false },
    { studentId: null, locked: false, disabled: false },
    { studentId: null, locked: false, disabled: true },
  ];

  // 1. Swap locked s1 with unlocked s2 -> lock travels with s1 to seat 1, seat 0 becomes unlocked s2
  const swapped = swapSeatsPure(baseSeats, 0, 1);
  assert.equal(swapped.changed, true);
  assert.equal(swapped.action, 'swap');
  assert.equal(swapped.movedStudentId, 's1');
  assert.equal(swapped.swappedStudentId, 's2');
  assert.equal(swapped.nextSeats[0].studentId, 's2');
  assert.equal(swapped.nextSeats[0].locked, false);
  assert.equal(swapped.nextSeats[1].studentId, 's1');
  assert.equal(swapped.nextSeats[1].locked, true);

  // 2. Move locked s1 from seat 1 into empty seat 2 -> lock travels with s1; emptied seat 1 unlocks
  const moved = swapSeatsPure(swapped.nextSeats, 1, 2);
  assert.equal(moved.changed, true);
  assert.equal(moved.action, 'move');
  assert.equal(moved.movedStudentId, 's1');
  assert.equal(moved.swappedStudentId, null);
  assert.equal(moved.nextSeats[1].studentId, null);
  assert.equal(moved.nextSeats[1].locked, false);
  assert.equal(moved.nextSeats[2].studentId, 's1');
  assert.equal(moved.nextSeats[2].locked, true);

  // 3. Reject disabled target, empty source, same index, and out-of-bounds
  assert.equal(swapSeatsPure(moved.nextSeats, 2, 3).changed, false); // disabled target
  assert.equal(swapSeatsPure(moved.nextSeats, 1, 0).changed, false); // empty source
  assert.equal(swapSeatsPure(moved.nextSeats, 0, 0).changed, false); // same seat
  assert.equal(swapSeatsPure(moved.nextSeats, -1, 2).changed, false); // out of bounds
  assert.equal(swapSeatsPure(moved.nextSeats, 0, 99).changed, false); // out of bounds
});


