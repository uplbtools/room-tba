// extension/src/curriculum.js

// UPLB Curriculum Database
// Complete undergraduate programs for University of the Philippines Los Baños
// NOTE: This is UPLB only - not UP Diliman, UP Manila, etc.

const NON_GWA_PREFIXES = ['NSTP', 'HK', 'PE'];
const KNOWN_GE_CODES = new Set([
  'ARTS 1',
  'COMM 10',
  'ETHICS 1',
  'HIST 1',
  'HUM 3',
  'KAS 1',
  'KAS 1/HIST 1',
  'KAS 4',
  'MATH 10',
  'PHILARTS 1',
  'PHLO 1',
  'PI 10',
  'PS 21',
  'SAS 1',
  'SCIENCE 10',
  'SCIENCE 11',
  'SOSC 3',
  'STS 1',
  'WIKA 1'
]);

function normalizeCourseCode(code) {
  return (code || '').toString().toUpperCase().replace(/\s+/g, ' ').trim();
}

function isNonGwaCourseCode(courseCode) {
  const code = normalizeCourseCode(courseCode);
  // Word boundary so PEd and similar majors are not caught by PE.
  return NON_GWA_PREFIXES.some(prefix => new RegExp(`^${prefix}\\b`).test(code));
}

function isGECourse(courseCode, courseTitle) {
  if (courseTitle === undefined) {
    courseTitle = courseCode;
    courseCode = '';
  }
  const code = normalizeCourseCode(courseCode);
  const title = (courseTitle || '').toString().toUpperCase();
  return KNOWN_GE_CODES.has(code) ||
    code === 'GE' ||
    /^GE\s*\d*$/.test(code) ||
    code.includes('GE ELECTIVE') ||
    title.trim().startsWith('(GE)') ||
    /\bGE\s*(ELECTIVE|COURSE|\d)\b/.test(title) ||
    /\bGENERAL EDUCATION\b/.test(title);
}

function defaultSlot(index) {
  return {
    year: Math.floor(index / 2) + 1,
    sem: index % 2 === 0 ? '1' : '2'
  };
}

function genericRequirementCourses(program) {
  const existing = program?.majorCourses || [];
  const countExisting = predicate => existing.filter(predicate).length;
  const courses = [];

  const existingGE = countExisting(c => isGECourse(c.code, c.title));
  const geRequired = program?.geCoursesRequired == null ? 9 : program.geCoursesRequired;
  for (let i = existingGE; i < geRequired; i++) {
    const slot = defaultSlot(i);
    courses.push({
      code: `GE ${i + 1}`,
      title: 'General Education',
      units: 3,
      year: slot.year,
      sem: slot.sem,
      prereqs: [],
      genericRequirement: 'ge'
    });
  }

  const existingHK = countExisting(c => /^(HK|PE)\b/.test(normalizeCourseCode(c.code)));
  const hkRequired = program?.hkCoursesRequired == null ? 2 : program.hkCoursesRequired;
  // HK 11 comes first, then HK 12 once per activity.
  for (let i = existingHK; i < hkRequired; i++) {
    const slot = defaultSlot(i);
    courses.push({
      code: i === 0 ? 'HK 11' : i === 1 ? 'HK 12' : `HK 12 (${i})`,
      title: i === 0 ? 'Wellness and Basic Injury Management' : 'Human Kinetics Activities',
      units: 2,
      year: slot.year,
      sem: slot.sem,
      prereqs: [],
      genericRequirement: 'hk',
      ...(i === 0 && { allow: ['HK 11', 'PE 1'] })
    });
  }

  const existingNSTP = countExisting(c => normalizeCourseCode(c.code).startsWith('NSTP'));
  const nstpRequired = program?.nstpCoursesRequired == null ? 2 : program.nstpCoursesRequired;
  for (let i = existingNSTP; i < nstpRequired; i++) {
    const slot = defaultSlot(i);
    courses.push({
      code: `NSTP ${i + 1}`,
      title: 'National Service Training Program',
      units: 3,
      year: slot.year,
      sem: slot.sem,
      prereqs: [],
      genericRequirement: 'nstp'
    });
  }

  return courses;
}

// A known track key, else the program's default, else its first track.
function resolveTrack(program, track) {
  const tracks = program?.tracks;
  if (!tracks) return null;
  if (track && tracks[track]) return track;
  return program.defaultTrack || Object.keys(tracks)[0];
}

// Required courses for one track. Students take the SP course (e.g. CMSC 190)
// or the thesis course (CMSC 200), never both, so the other track's course is
// dropped whether or not the checklist row carries a `track` tag.
function trackCourses(program, track) {
  const chosen = resolveTrack(program, track);
  const otherCodes = new Set(
    Object.entries(program?.tracks || {})
      .filter(([key]) => key !== chosen)
      .map(([, t]) => normalizeCourseCode(t.code))
  );
  return (program?.majorCourses || []).filter(c =>
    !(c.track && chosen && c.track !== chosen) &&
    !otherCodes.has(normalizeCourseCode(c.code))
  );
}

// Free elective slots for the track (CMSC 190: 18 units, CMSC 200: 15),
// 3 units each, hinted into 3rd and 4th year.
function freeElectiveCourses(program, track) {
  if (!program?.tracks) return [];
  const units = getFreeElectiveUnits(track, program);
  const courses = [];
  for (let left = units, i = 0; left > 0; left -= 3, i++) {
    const slot = defaultSlot(4 + (i % 4));
    courses.push({
      code: `FE ${i + 1}`,
      title: 'Free Elective',
      units: Math.min(3, left),
      year: slot.year,
      sem: slot.sem,
      prereqs: [],
      genericRequirement: 'elective'
    });
  }
  return courses;
}

// A specialization (field or track of a major, like BS AAE's Agricultural
// Marketing and Prices) fills the program's MAJ slots from its pools. A pool
// with one course per slot puts those courses in the slots. A pool with more
// courses than slots keeps the slots and lists the courses as `options`.
// `courses` are full checklist rows the specialization adds (BS MST's
// specialization subjects); a row with `slot` replaces that slot instead.
// `majorCourses` is a major's whole checklist (BS ChE's Sugar Technology).
function applySpecialization(rows, program, specKey) {
  const spec = program?.specializations?.[specKey];
  if (!spec) return rows;
  if (spec.majorCourses) return spec.majorCourses;
  const bySlot = new Map();
  (spec.pools || []).forEach(pool => pool.slots.forEach((slot, i) => bySlot.set(slot, { pool, i })));
  const toRow = ({ slot, ...course }) => ({ prereqs: [], ...course });
  const fixed = new Map((spec.courses || []).filter(c => c.slot).map(c => [c.slot, toRow(c)]));
  return rows.map(row => {
    if (fixed.has(row.code)) return fixed.get(row.code);
    const hit = bySlot.get(row.code);
    if (!hit) return row;
    const { pool, i } = hit;
    if (pool.courses.length === pool.slots.length) {
      // Title, prerequisites and offerings come from the catalog.
      return { code: pool.courses[i], title: '', units: row.units, year: row.year, sem: row.sem, prereqs: [] };
    }
    return { ...row, title: `${pool.name}, ${spec.name}`, options: pool.courses };
  }).concat((spec.courses || []).filter(c => !c.slot).map(toRow));
}

function activeProgramCourses(program, specKey) {
  return applySpecialization(program?.majorCourses || [], program, specKey);
}

function specializationLabel(program) {
  return program?.specializationLabel || 'Specialization';
}

function detectSpecialization(program, rows) {
  const specs = program?.specializations;
  if (!specs) return null;
  const base = new Set((program.majorCourses || []).map(c => normalizeCourseCode(c.code)));
  const counts = new Map();
  const byKey = [];
  for (const [key, spec] of Object.entries(specs)) {
    const codes = new Set([
      ...(spec.pools || []).flatMap(p => p.courses),
      ...(spec.courses || []).map(c => c.code),
      ...(spec.majorCourses || []).map(c => c.code).filter(c => !base.has(normalizeCourseCode(c)))
    ].map(normalizeCourseCode));
    for (const c of codes) counts.set(c, (counts.get(c) || 0) + 1);
    byKey.push([key, codes]);
  }
  const taken = new Set(
    (rows || [])
      .filter(r => r && r.code && r.result !== 'failed' && r.result !== 'dropped')
      .map(r => normalizeCourseCode(r.code))
  );
  let bestKey = null;
  let bestScore = 0;
  let tied = false;
  for (const [key, codes] of byKey) {
    let score = 0;
    for (const c of codes) {
      if (counts.get(c) === 1 && taken.has(c)) score++;
    }
    if (score > bestScore) {
      bestKey = key;
      bestScore = score;
      tied = false;
    } else if (score > 0 && score === bestScore) {
      tied = true;
    }
  }
  return bestScore > 0 && !tied ? bestKey : null;
}

function getPlannerCourses(program, track, specKey) {
  return [
    ...applySpecialization(trackCourses(program, track), program, specKey),
    ...genericRequirementCourses(program),
    ...freeElectiveCourses(program, track)
  ];
}

function getCompletedRequirementSlotCodes(completedCourses, program) {
  const slots = genericRequirementCourses(program);
  const done = new Set();
  const counts = { ge: 0, hk: 0, nstp: 0 };
  const existingDone = { ge: 0, hk: 0, nstp: 0 };
  const existing = { ge: new Set(), hk: new Set(), nstp: new Set() };

  (program?.majorCourses || []).forEach(course => {
    const code = normalizeCourseCode(course.code);
    if (isGECourse(code, course.title)) existing.ge.add(code);
    else if (/^(HK|PE)\b/.test(code)) existing.hk.add(code);
    else if (code.startsWith('NSTP')) existing.nstp.add(code);
  });

  (completedCourses || []).forEach(course => {
    const code = normalizeCourseCode(course.code || course.courseCode);
    const title = course.title || course.courseTitle;
    if (isGECourse(code, title)) {
      counts.ge++;
      if (existing.ge.has(code)) existingDone.ge++;
    } else if (/^(HK|PE)\b/.test(code)) {
      counts.hk++;
      if (existing.hk.has(code)) existingDone.hk++;
    } else if (code.startsWith('NSTP')) {
      counts.nstp++;
      if (existing.nstp.has(code)) existingDone.nstp++;
    }
  });

  ['ge', 'hk', 'nstp'].forEach(type => {
    slots
      .filter(course => course.genericRequirement === type)
      .slice(0, Math.max(0, counts[type] - existingDone[type]))
      .forEach(course => done.add(normalizeCourseCode(course.code)));
  });

  return done;
}

const UPLB_PROGRAMS = {
  "BSCS": {
    "code": "BSCS",
    "name": "BS Computer Science",
    "college": "CAS",
    "collegeName": "College of Arts and Sciences",
    "available": true,
    "totalUnitsRequired": 130,
    "geCoursesRequired": 9,
    "tracks": {
      "thesis": {
        "name": "Thesis Track",
        "code": "CMSC 200",
        "freeElectiveUnits": 15
      },
      "sp": {
        "name": "Special Problem Track",
        "code": "CMSC 190",
        "freeElectiveUnits": 18
      }
    },
    "defaultTrack": "sp",
    "majorCourses": [
      {
        "code": "MATH 27",
        "title": "Analytic Geometry and Calculus II",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 28",
        "title": "Analytic Geometry and Calculus III",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [
          "MATH 27"
        ]
      },
      {
        "code": "CMSC 12",
        "title": "Foundations of Computer Science",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CMSC 21",
        "title": "Fundamentals of Programming",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [
          "CMSC 12"
        ]
      },
      {
        "code": "CMSC 22",
        "title": "Object-Oriented Programming",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [
          "CMSC 12"
        ]
      },
      {
        "code": "CMSC 23",
        "title": "Mobile Computing",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [
          "CMSC 22"
        ]
      },
      {
        "code": "CMSC 56",
        "title": "Discrete Mathematical Structures in Computer Science I",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CMSC 57",
        "title": "Discrete Mathematical Structures in Computer Science II",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [
          "CMSC 56"
        ]
      },
      {
        "code": "CMSC 100",
        "title": "Web Programming",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [
          "CMSC 22"
        ]
      },
      {
        "code": "CMSC 123",
        "title": "Data Structures",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [
          "CMSC 57",
          "CMSC 21"
        ]
      },
      {
        "code": "CMSC 124",
        "title": "Design and Implementation of Programming Languages",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [
          "CMSC 123"
        ]
      },
      {
        "code": "CMSC 125",
        "title": "Operating Systems",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [
          "CMSC 123"
        ]
      },
      {
        "code": "CMSC 127",
        "title": "File Processing and Database Systems",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [
          "CMSC 22"
        ]
      },
      {
        "code": "CMSC 128",
        "title": "Introduction to Software Engineering",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [
          "CMSC 123"
        ]
      },
      {
        "code": "CMSC 130",
        "title": "Logic Design and Digital Computer Circuits",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [
          "CMSC 57"
        ]
      },
      {
        "code": "CMSC 131",
        "title": "Introduction to Computer Organization and Machine Level Programming",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [
          "CMSC 21"
        ]
      },
      {
        "code": "CMSC 132",
        "title": "Computer Architecture",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [
          "CMSC 131"
        ]
      },
      {
        "code": "CMSC 137",
        "title": "Data Communications and Networking",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [
          "CMSC 125"
        ]
      },
      {
        "code": "CMSC 141",
        "title": "Automata and Language Theory",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [
          "CMSC 123"
        ]
      },
      {
        "code": "CMSC 142",
        "title": "Design and Analysis of Algorithms",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [
          "CMSC 123"
        ]
      },
      {
        "code": "CMSC 150",
        "title": "Numerical and Symbolic Computation",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [
          "CMSC 21",
          "MATH 27"
        ]
      },
      {
        "code": "CMSC 170",
        "title": "Introduction to Artificial Intelligence",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [
          "CMSC 123"
        ]
      },
      {
        "code": "CMSC 173",
        "title": "Human Computer Interaction",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [
          "CMSC 123",
          "STAT 101"
        ]
      },
      {
        "code": "CMSC 180",
        "title": "Introduction to Parallel Computing",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [
          "CMSC 132"
        ]
      },
      {
        "code": "CMSC 190",
        "title": "Special Problem",
        "units": 1,
        "track": "sp",
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CMSC 190 (2)",
        "title": "Special Problem",
        "units": 2,
        "track": "sp",
        "year": 4,
        "sem": "2",
        "catalogSem": "1s,2s",
        "prereqs": [
          "CMSC 190"
        ]
      },
      {
        "code": "CMSC 198",
        "title": "Practicum",
        "units": 3,
        "year": 3,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "CMSC 199",
        "title": "Undergraduate Seminar",
        "units": 1,
        "year": 4,
        "sem": "1",
        "catalogSem": "1s,2s",
        "prereqs": []
      },
      {
        "code": "CMSC 200",
        "title": "Undergraduate Thesis",
        "units": 3,
        "track": "thesis",
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CMSC 200 (2)",
        "title": "Undergraduate Thesis",
        "units": 3,
        "track": "thesis",
        "year": 4,
        "sem": "2",
        "catalogSem": "1s,2s",
        "prereqs": [
          "CMSC 200"
        ]
      },
      {
        "code": "STAT 101",
        "title": "Statistical Methods",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ENG 10",
        "title": "Writing of Scientific Papers",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      }
    ],
    "requiredCodes": [
      "MATH 27",
      "MATH 28",
      "CMSC 12",
      "CMSC 21",
      "CMSC 22",
      "CMSC 23",
      "CMSC 56",
      "CMSC 57",
      "CMSC 100",
      "CMSC 123",
      "CMSC 124",
      "CMSC 125",
      "CMSC 127",
      "CMSC 128",
      "CMSC 130",
      "CMSC 131",
      "CMSC 132",
      "CMSC 137",
      "CMSC 141",
      "CMSC 142",
      "CMSC 150",
      "CMSC 170",
      "CMSC 173",
      "CMSC 180",
      "CMSC 190",
      "CMSC 198",
      "CMSC 199",
      "CMSC 200",
      "STAT 101",
      "ENG 10"
    ],
    "hkCoursesRequired": 4
  },
  "BSMATH": {
    "code": "BSMATH",
    "name": "BS Mathematics",
    "college": "CAS",
    "collegeName": "College of Arts and Sciences",
    "available": true,
    "totalUnitsRequired": 131,
    "geCoursesRequired": 9,
    "hkCoursesRequired": 4,
    "nstpCoursesRequired": 2,
    "tracks": {
      "thesis": {
        "name": "Thesis Track",
        "code": "MATH 200",
        "freeElectiveUnits": 6,
        "majorElectiveUnits": 9
      },
      "sp": {
        "name": "Special Problem Track",
        "code": "MATH 190",
        "freeElectiveUnits": 6,
        "majorElectiveUnits": 12
      }
    },
    "defaultTrack": "sp",
    "majorCourses": [
      {
        "code": "MATH 20",
        "title": "The Landscape of Mathematics",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 36",
        "title": "Mathematical Analysis I",
        "units": 5,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 18",
        "title": "University Chemistry",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "KAS 1 / HIST 1",
        "title": "Kasaysayan ng Pilipinas / Philippine History",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 11",
        "title": "Wellness and Basic Injury Management",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 37",
        "title": "Mathematical Analysis II",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STAT 101",
        "title": "Statistical Methods",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "BIO 11.1",
        "title": "Investigative Biology Laboratory",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 18.1",
        "title": "University Chemistry Laboratory",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "HK 12",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MATH 38",
        "title": "Mathematical Analysis III",
        "units": 5,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 101",
        "title": "Logic and Set Theory",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 51",
        "title": "Elements of Physics",
        "units": 4,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 51.1",
        "title": "Elements of Physics Laboratory",
        "units": 1,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "HK 12 (2)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "NSTP 1",
        "title": "National Service Training Program I",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 103",
        "title": "Elementary Theory of Numbers",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MATH 138",
        "title": "Introductory Topology",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MATH 141",
        "title": "Introductory Combinatorics",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AMAT 152",
        "title": "Fundamentals of Mathematical Computing",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STS 1",
        "title": "Science, Technology, and Society",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "HK 12 (3)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "NSTP 2",
        "title": "National Service Training Program II",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MATH 111",
        "title": "Modern Algebra I",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 155",
        "title": "Advanced Calculus I",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 195",
        "title": "Research Methods in Mathematics",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PI 10",
        "title": "The Life and Works of Jose Rizal",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MAJ 1",
        "title": "Major Elective",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "MATH"
        ]
      },
      {
        "code": "MATH 120",
        "title": "Linear Algebra",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MATH 133",
        "title": "Euclidean and Non-Euclidean Geometry",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MATH 151",
        "title": "Ordinary Differential Equations",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MAJ 2",
        "title": "Major Elective",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "MATH"
        ]
      },
      {
        "code": "COMA 150",
        "title": "Workplace Communication",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MATH 198",
        "title": "Practicum",
        "units": 3,
        "year": 3,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "MATH 135",
        "title": "Projective Geometry",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 165",
        "title": "Complex Analysis I",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 181",
        "title": "Introduction to Probability Theory",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MAJ 3",
        "title": "Major Elective",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "MATH"
        ]
      },
      {
        "code": "FE 1",
        "title": "Elective",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MATH 190",
        "title": "Special Problems",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MATH 192",
        "title": "Foundations of Mathematics",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MATH 199",
        "title": "Undergraduate Seminar",
        "units": 1,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MAJ 4",
        "title": "Major Elective",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "MATH"
        ]
      },
      {
        "code": "FE 2",
        "title": "Elective",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      }
    ],
    "requiredCodes": [
      "MATH 20",
      "MATH 36",
      "CHEM 18",
      "KAS 1",
      "ETHICS 1",
      "MATH 37",
      "STAT 101",
      "BIO 11.1",
      "CHEM 18.1",
      "ARTS 1",
      "MATH 38",
      "MATH 101",
      "PHYS 51",
      "PHYS 51.1",
      "MATH 103",
      "MATH 138",
      "MATH 141",
      "AMAT 152",
      "STS 1",
      "MATH 111",
      "MATH 155",
      "MATH 195",
      "PI 10",
      "COMM 10",
      "MATH 120",
      "MATH 133",
      "MATH 151",
      "COMA 150",
      "MATH 198",
      "MATH 200",
      "MATH 135",
      "MATH 165",
      "MATH 181",
      "MATH 190",
      "MATH 192",
      "MATH 199"
    ]
  },
  "BSAPMATH": {
    "code": "BSAPMATH",
    "name": "BS Applied Mathematics",
    "college": "CAS",
    "collegeName": "College of Arts and Sciences",
    "available": true,
    "totalUnitsRequired": 131,
    "geCoursesRequired": 9,
    "hkCoursesRequired": 4,
    "nstpCoursesRequired": 2,
    "tracks": {
      "thesis": {
        "name": "Thesis Track",
        "code": "AMAT 200",
        "freeElectiveUnits": 12,
        "majorElectiveUnits": 12
      },
      "sp": {
        "name": "Special Problem Track",
        "code": "AMAT 190",
        "freeElectiveUnits": 12,
        "majorElectiveUnits": 15
      }
    },
    "defaultTrack": "sp",
    "majorCourses": [
      {
        "code": "AMAT 19",
        "title": "Finite Mathematics",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 36",
        "title": "Mathematical Analysis I",
        "units": 5,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 18",
        "title": "University Chemistry",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "KAS 1 / HIST 1",
        "title": "Kasaysayan ng Pilipinas / Philippine History",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 11",
        "title": "Wellness and Basic Injury Management",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 37",
        "title": "Mathematical Analysis II",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STAT 101",
        "title": "Statistical Methods",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "BIO 11.1",
        "title": "Investigative Biology Laboratory",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 18.1",
        "title": "University Chemistry Laboratory",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "HK 12",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AMAT 110",
        "title": "Mathematical Modeling",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 38",
        "title": "Mathematical Analysis III",
        "units": 5,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 101",
        "title": "Logic and Set Theory",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 51",
        "title": "Elements of Physics",
        "units": 4,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 51.1",
        "title": "Elements of Physics Laboratory",
        "units": 1,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 12 (2)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "NSTP 1",
        "title": "National Service Training Program I",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AMAT 105",
        "title": "Matrices and Applications",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AMAT 112",
        "title": "Introduction to Mathematical Optimization",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AMAT 152",
        "title": "Fundamentals of Mathematical Computing",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AMAT 170",
        "title": "Theory of Interest",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STS 1",
        "title": "Science, Technology, and Society",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "HK 12 (3)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "NSTP 2",
        "title": "National Service Training Program II",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MATH 151",
        "title": "Ordinary Differential Equations",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 174",
        "title": "Numerical Analysis I",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 181",
        "title": "Introduction to Probability Theory",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FE 1",
        "title": "Elective (AMAT/MATH)",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "AMAT",
          "MATH"
        ]
      },
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "MATH 155",
        "title": "Advanced Calculus I",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MATH 175",
        "title": "Numerical Analysis II",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MATH 195",
        "title": "Research Methods in Mathematics",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FE 2",
        "title": "Elective (AMAT/MATH)",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "AMAT",
          "MATH"
        ]
      },
      {
        "code": "COMA 150",
        "title": "Workplace Communication",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AMAT 198",
        "title": "Practicum",
        "units": 3,
        "year": 3,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "FE 3",
        "title": "Elective (AMAT/MATH)",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "AMAT",
          "MATH"
        ]
      },
      {
        "code": "FE 4",
        "title": "Elective (AMAT/MATH)",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "AMAT",
          "MATH"
        ]
      },
      {
        "code": "PI 10",
        "title": "The Life and Works of Jose Rizal",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FE 5",
        "title": "Elective",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "FE 6",
        "title": "Elective",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "AMAT 190",
        "title": "Special Problems",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AMAT 199",
        "title": "Undergraduate Seminar",
        "units": 1,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FE 7",
        "title": "Elective (AMAT/MATH)",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "AMAT",
          "MATH"
        ]
      },
      {
        "code": "FE 8",
        "title": "Elective",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "FE 9",
        "title": "Elective",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      }
    ],
    "requiredCodes": [
      "AMAT 19",
      "MATH 36",
      "CHEM 18",
      "KAS 1",
      "ETHICS 1",
      "MATH 37",
      "STAT 101",
      "BIO 11.1",
      "CHEM 18.1",
      "ARTS 1",
      "AMAT 110",
      "MATH 38",
      "MATH 101",
      "PHYS 51",
      "PHYS 51.1",
      "AMAT 105",
      "AMAT 112",
      "AMAT 152",
      "AMAT 170",
      "STS 1",
      "MATH 151",
      "MATH 174",
      "MATH 181",
      "COMM 10",
      "MATH 155",
      "MATH 175",
      "MATH 195",
      "COMA 150",
      "AMAT 198",
      "AMAT 200",
      "PI 10",
      "AMAT 190",
      "AMAT 199"
    ]
  },
  "BSSTAT": {
    "code": "BSSTAT",
    "name": "BS Statistics",
    "college": "CAS",
    "collegeName": "College of Arts and Sciences",
    "available": true,
    "totalUnitsRequired": 143,
    "geCoursesRequired": 9,
    "hkCoursesRequired": 4,
    "nstpCoursesRequired": 2,
    "majorCourses": [
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "KAS 1 / HIST 1",
        "title": "Kasaysayan ng Pilipinas / Philippine History",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 27",
        "title": "Analytic Geometry and Calculus II",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "BIO 30",
        "title": "Genetics",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STAT 101",
        "title": "Statistical Methods",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 11",
        "title": "Wellness and Basic Injury Management",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "MATH 28",
        "title": "Analytic Geometry and Calculus III",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CMSC 12",
        "title": "Foundations of Computer Science",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STAT 162",
        "title": "Experimental Designs",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 12",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STAT 135",
        "title": "Logic and Matrix Algebra in Statistics",
        "units": 3,
        "year": 1,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "STAT 182",
        "title": "Statistical Packages",
        "units": 3,
        "year": 1,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "STS 1",
        "title": "Science, Technology, and Society",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CMSC 21",
        "title": "Fundamentals of Programming",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ECON 11",
        "title": "General Economics",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STAT 144",
        "title": "Introductory Statistical Theory I",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STAT 168",
        "title": "Response Surface Methodology",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 12 (2)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 182",
        "title": "Introduction to Stochastic Processes",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CMSC 22",
        "title": "Object-Oriented Programming",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ABME 10",
        "title": "Foundations of Entrepreneurship",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STAT 145",
        "title": "Introductory Statistical Theory II",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STAT 163",
        "title": "Survey Designs",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 12 (3)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "NSTP 1",
        "title": "National Service Training Program I",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "midyear",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "midyear",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MAJ 1",
        "title": "Elective Track",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "STAT 146",
        "title": "Introductory Statistical Theory III",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STAT 173",
        "title": "Survey Operations",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STAT 175",
        "title": "Analysis of Multivariate Data",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STAT 181",
        "title": "Statistical Computing",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "NSTP 2",
        "title": "National Service Training Program II",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MAJ 2",
        "title": "Elective Track",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "CMSC 127",
        "title": "File Processing and Database Systems",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STAT 147",
        "title": "Introduction to the Theory of Nonparametric Statistics",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STAT 151",
        "title": "Applied Regression and Correlation",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STAT 156",
        "title": "Introductory Time Series Analysis",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STAT 198",
        "title": "Practicum",
        "units": 3,
        "year": 3,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "MAJ 3",
        "title": "Elective Track",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "ENG 10",
        "title": "Writing of Scientific Papers",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STAT 148",
        "title": "Introductory Bayesian Statistics",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STAT 165",
        "title": "Categorical Data Analysis",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STAT 190",
        "title": "Special Problem",
        "units": 1,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STAT 191",
        "title": "Special Topics",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STAT 174",
        "title": "Introductory Biostatistics",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STAT 192.1",
        "title": "Statistical Consulting Laboratory",
        "units": 1,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PI 10",
        "title": "The Life and Works of Jose Rizal",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STAT 157",
        "title": "Financial Risk Analysis",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STAT 167",
        "title": "Statistical Quality Control",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STAT 183",
        "title": "Introductory Data Analytics",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STAT 190 (2)",
        "title": "Special Problem",
        "units": 1,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STAT 199",
        "title": "Undergraduate Seminar",
        "units": 1,
        "year": 4,
        "sem": "2",
        "prereqs": []
      }
    ],
    "requiredCodes": [
      "ETHICS 1",
      "KAS 1",
      "MATH 27",
      "BIO 30",
      "STAT 101",
      "ARTS 1",
      "MATH 28",
      "CMSC 12",
      "STAT 162",
      "STAT 135",
      "STAT 182",
      "STS 1",
      "CMSC 21",
      "ECON 11",
      "STAT 144",
      "STAT 168",
      "MATH 182",
      "CMSC 22",
      "ABME 10",
      "STAT 145",
      "STAT 163",
      "COMM 10",
      "STAT 146",
      "STAT 173",
      "STAT 175",
      "STAT 181",
      "CMSC 127",
      "STAT 147",
      "STAT 151",
      "STAT 156",
      "STAT 198",
      "ENG 10",
      "STAT 148",
      "STAT 165",
      "STAT 190",
      "STAT 191",
      "STAT 174",
      "STAT 192.1",
      "PI 10",
      "STAT 157",
      "STAT 167",
      "STAT 183",
      "STAT 199"
    ]
  },
  "BSMST": {
    "code": "BSMST",
    "name": "BS Mathematics and Science Teaching",
    "college": "CAS",
    "collegeName": "College of Arts and Sciences",
    "available": true,
    "totalUnitsRequired": 140,
    "geCoursesRequired": 9,
    "hkCoursesRequired": 4,
    "nstpCoursesRequired": 2,
    "specializationLabel": "Major",
    "specializationWhen": "Major courses start in 2nd year.",
    "tracks": null,
    "defaultTrack": null,
    "majorCourses": [
      {
        "code": "STS 1",
        "title": "Science, Technology, and Society",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PI 10",
        "title": "The Life and Works of Jose Rizal",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 18",
        "title": "University Chemistry",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 18.1",
        "title": "University Chemistry Laboratory",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "BIO 11.1",
        "title": "Investigative Biology Laboratory",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 25",
        "title": "Fundamental Calculus",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 50",
        "title": "Foundations of Physics",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MST 101A",
        "title": "Field Study I",
        "units": 1,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "KAS 1",
        "title": "Kasaysayan ng Pilipinas",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "BIO 14",
        "title": "Biodiversity",
        "units": 5,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MATH 27",
        "title": "Analytic Geometry and Calculus II",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AMAT 19",
        "title": "Finite Mathematics",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 40",
        "title": "Basic Organic Chemistry",
        "units": 4,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 40.1",
        "title": "Basic Organic Chemistry Laboratory",
        "units": 1,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MST 101B",
        "title": "Field Study II",
        "units": 1,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "EDUC 102",
        "title": "Theories and Principles of Education",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "BIO 30",
        "title": "Genetics",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STAT 166",
        "title": "Statistics for the Social Sciences",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "SPCM 156",
        "title": "Speech Communication Strategies for Classroom Instruction",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "EDUC 111",
        "title": "Educational Psychology",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MST 101C",
        "title": "Field Study III",
        "units": 1,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "EDUC 122",
        "title": "Principles and Strategies of Teaching",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PHYS 71",
        "title": "University Physics I",
        "units": 4,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PHYS 71.1",
        "title": "University Physics I Laboratory",
        "units": 1,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "DEVC 40",
        "title": "Fundamentals of Educational Communication and Technology",
        "alt": ["MST 40"],
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 160",
        "title": "Introductory Biochemistry",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MST 101D",
        "title": "Field Study IV",
        "units": 1,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "COMA 150",
        "title": "Workplace Communication",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STAT 162",
        "title": "Experimental Designs",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "EDUC 144",
        "title": "Evaluation of Learning Outcomes",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MST 123",
        "title": "The Teaching of Mathematics and Science",
        "units": 5,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MATH 18",
        "title": "College Geometry",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MST 195",
        "title": "Research Methodologies in Education",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MST 199",
        "title": "Undergraduate Seminar",
        "units": 1,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MST 200A",
        "title": "Student Teaching I (on-campus)",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MST 190",
        "title": "Special Problems",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MST 191",
        "title": "Special Topics",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MST 200B",
        "title": "Student Teaching II (off-campus)",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 72",
        "title": "University Physics II",
        "units": 4,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PHYS 72.1",
        "title": "University Physics II Laboratory",
        "units": 1,
        "year": 4,
        "sem": "2",
        "prereqs": []
      }
    ],
    "specializations": {
      "biology": {
        "name": "Biology",
        "source": "UPLB catalog, College of Arts and Sciences, page 58",
        "note": "143 units in all with this specialization.",
        "courses": [
          {
            "code": "BOT 14",
            "title": "University Botany",
            "units": 3,
            "year": 2,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "BIO 150",
            "title": "Ecology",
            "units": 4,
            "year": 3,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "MCB 11",
            "title": "Biology and Applications of Microorganisms",
            "units": 3,
            "year": 3,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "ZOO 14",
            "title": "University Zoology",
            "units": 3,
            "year": 3,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "HFDS 130",
            "title": "Human Physiology",
            "units": 3,
            "year": 4,
            "sem": "2",
            "prereqs": []
          }
        ]
      },
      "chemistry": {
        "name": "Chemistry",
        "source": "UPLB catalog, College of Arts and Sciences, page 59",
        "note": "140 units in all with this specialization.",
        "courses": [
          {
            "code": "CHEM 32",
            "title": "Quantitative Inorganic Analysis",
            "units": 3,
            "year": 2,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "CHEM 32.1",
            "title": "Quantitative Inorganic Analysis Laboratory",
            "units": 2,
            "year": 2,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "CHEM 160.1",
            "title": "Introductory Biochemistry Laboratory",
            "units": 2,
            "year": 3,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "CHEM 102",
            "title": "Elementary Physical Chemistry",
            "units": 3,
            "year": 3,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "CHEM 180",
            "title": "General Environmental Chemistry",
            "units": 3,
            "year": 4,
            "sem": "1",
            "prereqs": []
          }
        ]
      },
      "mathematics": {
        "name": "Mathematics",
        "source": "UPLB catalog, College of Arts and Sciences, page 60",
        "note": "142 units in all with this specialization.",
        "courses": [
          {
            "code": "MATH 20",
            "title": "The Landscape of Mathematics",
            "units": 3,
            "year": 2,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "MATH 28",
            "title": "Analytic Geometry and Calculus III",
            "units": 3,
            "year": 2,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "MATH 101",
            "title": "Logic and Set Theory",
            "units": 3,
            "year": 2,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "MATH 103",
            "title": "Elementary Theory of Numbers",
            "units": 3,
            "year": 3,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "AMAT 105",
            "title": "Matrices and Applications",
            "units": 3,
            "year": 4,
            "sem": "2",
            "prereqs": []
          }
        ]
      },
      "physics": {
        "name": "Physics",
        "source": "UPLB catalog, College of Arts and Sciences, page 61",
        "note": "140 units in all with this specialization.",
        "courses": [
          {
            "code": "APHY 101",
            "title": "Physics in Scientific Instruments",
            "units": 3,
            "year": 3,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "CMSC 12",
            "title": "Foundations of Computer Science",
            "units": 3,
            "year": 3,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "PHYS 192.1",
            "title": "Experimental Physics I",
            "units": 2,
            "year": 3,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "APHY 102",
            "title": "Physics of Electronic Devices",
            "units": 3,
            "year": 3,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "PHYS 193.1",
            "title": "Experimental Physics II",
            "units": 2,
            "year": 4,
            "sem": "1",
            "prereqs": []
          }
        ]
      }
    }
  },
  "BSBIO": {
    "code": "BSBIO",
    "name": "BS Biology",
    "college": "CAS",
    "collegeName": "College of Arts and Sciences",
    "available": true,
    "totalUnitsRequired": 143,
    "geCoursesRequired": 9,
    "hkCoursesRequired": 4,
    "nstpCoursesRequired": 2,
    "specializationLabel": "Major",
    "specializationWhen": "Major orientation is usually in March of 2nd year; major courses start in 3rd year.",
    "majorCourses": [
      {
        "code": "CHEM 18",
        "title": "University Chemistry",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 25",
        "title": "Fundamental Calculus",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MCB 11",
        "title": "Biology and Applications of Microorganisms",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "KAS 1 / HIST 1",
        "title": "Kasaysayan ng Pilipinas / Philippine History",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STS 1",
        "title": "Science, Technology, and Society",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 11",
        "title": "Wellness and Basic Injury Management",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "BIO 11.1",
        "title": "Investigative Biology Laboratory",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 18.1",
        "title": "University Chemistry Laboratory",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "BIO 30",
        "title": "Genetics",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PI 10",
        "title": "The Life and Works of Jose Rizal",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "HK 12",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 40",
        "title": "Basic Organic Chemistry",
        "units": 4,
        "year": 1,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "CHEM 40.1",
        "title": "Basic Organic Chemistry Laboratory",
        "units": 1,
        "year": 1,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "BIO 14",
        "title": "Biodiversity",
        "units": 5,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "BOT 14",
        "title": "University Botany",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ZOO 14",
        "title": "University Zoology",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 160",
        "title": "Introductory Biochemistry",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "BIO 150",
        "title": "Ecology",
        "units": 4,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 12 (2)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "NSTP 1",
        "title": "National Service Training Program I",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 51",
        "title": "Elements of Physics",
        "units": 4,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PHYS 51.1",
        "title": "Elements of Physics Laboratory",
        "units": 1,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "BIO 101",
        "title": "Introductory Molecular Biology",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 160.1",
        "title": "Introductory Biochemistry Laboratory",
        "units": 2,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "BIO 140",
        "title": "Evolutionary Biology",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "ABME 10",
        "title": "Foundations of Entrepreneurship",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 12 (3)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "NSTP 2",
        "title": "National Service Training Program II",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STAT 164",
        "title": "Statistics for the Biological Sciences",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "BIO 120",
        "title": "Cell Biology",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "BIO 142",
        "title": "Principles of Systematic Biology",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MAJ 1",
        "title": "Major",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MAJ 2",
        "title": "Major",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "BIO 195",
        "title": "Research Methods in the Biological Sciences",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "BIO 127",
        "title": "Developmental Biology",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MAJ 3",
        "title": "Major",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MAJ 4",
        "title": "Major",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "FE 1",
        "title": "Elective",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "BIO 198",
        "title": "Practicum",
        "units": 3,
        "year": 3,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "COMA 150",
        "title": "Workplace Communication",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "BIO 199",
        "title": "Undergraduate Seminar",
        "units": 1,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MAJ 5",
        "title": "Major",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MAJ 6",
        "title": "Major",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MAJ 7",
        "title": "Major",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "FE 2",
        "title": "Elective",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "BIO 200",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MAJ 8",
        "title": "Major",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "FE 3",
        "title": "Elective",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "BIO 200 (2)",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      }
    ],
    "requiredCodes": [
      "CHEM 18",
      "MATH 25",
      "MCB 11",
      "KAS 1",
      "ARTS 1",
      "STS 1",
      "BIO 11.1",
      "CHEM 18.1",
      "BIO 30",
      "PI 10",
      "CHEM 40",
      "CHEM 40.1",
      "BIO 14",
      "BOT 14",
      "ZOO 14",
      "CHEM 160",
      "BIO 150",
      "PHYS 51",
      "PHYS 51.1",
      "BIO 101",
      "CHEM 160.1",
      "BIO 140",
      "ABME 10",
      "STAT 164",
      "BIO 120",
      "BIO 142",
      "COMM 10",
      "BIO 195",
      "BIO 127",
      "ETHICS 1",
      "BIO 198",
      "COMA 150",
      "BIO 199",
      "BIO 200"
    ],
    "specializations": {
      "cmb": {
        "name": "Cell and Molecular Biology",
        "source": "UPLB catalog, College of Arts and Sciences, page 54 and page 66",
        "note": "BIO 101, already in the core, is the course this major needs before BIO 198 Practicum. Your Major slots are courses your adviser approves.",
        "courses": []
      },
      "ecology": {
        "name": "Ecology",
        "source": "UPLB catalog, College of Arts and Sciences, page 54 and page 66",
        "note": "The catalog names only the courses this major needs before BIO 198 Practicum. Your other Major slots are courses your adviser approves.",
        "courses": [
          {
            "slot": "MAJ 1",
            "code": "BIO 151",
            "title": "Environmental Management",
            "units": 3,
            "year": 3,
            "sem": "1",
            "prereqs": []
          }
        ]
      },
      "genetics": {
        "name": "Genetics",
        "source": "UPLB catalog, College of Arts and Sciences, page 54 and page 66",
        "note": "The catalog names only the courses this major needs before BIO 198 Practicum. Your other Major slots are courses your adviser approves.",
        "courses": [
          {
            "slot": "MAJ 1",
            "code": "BIO 130A",
            "title": "Intermediate Genetics I",
            "units": 3,
            "year": 3,
            "sem": "1",
            "prereqs": []
          },
          {
            "slot": "MAJ 3",
            "code": "BIO 130B",
            "title": "Intermediate Genetics II",
            "units": 3,
            "year": 3,
            "sem": "2",
            "prereqs": []
          }
        ]
      },
      "microbiology": {
        "name": "Microbiology",
        "source": "UPLB catalog, College of Arts and Sciences, page 54 and page 66",
        "note": "The catalog names only the courses this major needs before BIO 198 Practicum. Your other Major slots are courses your adviser approves.",
        "courses": [
          {
            "slot": "MAJ 1",
            "code": "MCB 101",
            "title": "Microbial Identification Techniques",
            "units": 3,
            "year": 3,
            "sem": "1",
            "prereqs": []
          },
          {
            "slot": "MAJ 3",
            "code": "MCB 180",
            "title": "Introductory Food Microbiology",
            "units": 3,
            "year": 3,
            "sem": "2",
            "prereqs": []
          }
        ]
      },
      "plant": {
        "name": "Plant Biology",
        "source": "UPLB catalog, College of Arts and Sciences, page 54 and page 66",
        "note": "The catalog names only the courses this major needs before BIO 198 Practicum. Your other Major slots are courses your adviser approves.",
        "courses": [
          {
            "slot": "MAJ 1",
            "code": "BOT 20",
            "title": "Fundamentals of Plant Physiology",
            "units": 3,
            "year": 3,
            "sem": "1",
            "prereqs": []
          },
          {
            "slot": "MAJ 2",
            "code": "BOT 110",
            "title": "Morphology and Anatomy of Plants",
            "units": 3,
            "year": 3,
            "sem": "1",
            "prereqs": []
          }
        ]
      },
      "systematics": {
        "name": "Systematics",
        "source": "UPLB catalog, College of Arts and Sciences, page 54 and page 66",
        "note": "The catalog names only the courses this major needs before BIO 198 Practicum. Your other Major slots are courses your adviser approves.",
        "courses": [
          {
            "slot": "MAJ 1",
            "code": "BOT 140",
            "title": "Systematics of the Spermatophytes",
            "units": 3,
            "year": 3,
            "sem": "1",
            "prereqs": []
          },
          {
            "slot": "MAJ 2",
            "code": "ZOO 140",
            "title": "Animal Taxonomy",
            "units": 3,
            "year": 3,
            "sem": "1",
            "prereqs": []
          }
        ]
      },
      "wildlife": {
        "name": "Wildlife Biology",
        "source": "UPLB catalog, College of Arts and Sciences, page 54 and page 66",
        "note": "The catalog names only the courses this major needs before BIO 198 Practicum. Your other Major slots are courses your adviser approves.",
        "courses": [
          {
            "slot": "MAJ 1",
            "code": "WLDL 101",
            "title": "Introduction to Philippine Wildlife",
            "units": 3,
            "year": 3,
            "sem": "1",
            "prereqs": []
          }
        ]
      },
      "zoology": {
        "name": "Zoology",
        "source": "UPLB catalog, College of Arts and Sciences, page 54 and page 66",
        "note": "The catalog names only the courses this major needs before BIO 198 Practicum. Your other Major slots are courses your adviser approves.",
        "courses": [
          {
            "slot": "MAJ 1",
            "code": "ZOO 113",
            "title": "Comparative Vertebrate Anatomy",
            "units": 5,
            "year": 3,
            "sem": "1",
            "prereqs": []
          }
        ]
      }
    }
  },
  "BSCHEM": {
    "code": "BSCHEM",
    "name": "BS Chemistry",
    "college": "CAS",
    "collegeName": "College of Arts and Sciences",
    "available": true,
    "totalUnitsRequired": 142,
    "geCoursesRequired": 9,
    "hkCoursesRequired": 4,
    "nstpCoursesRequired": 2,
    "majorCourses": [
      {
        "code": "CHEM 18",
        "title": "University Chemistry",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MCB 11",
        "title": "Biology and Applications of Microorganisms",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 27",
        "title": "Analytic Geometry and Calculus II",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "KAS 1 / HIST 1",
        "title": "Kasaysayan ng Pilipinas / Philippine History",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 11",
        "title": "Wellness and Basic Injury Management",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 19",
        "title": "Chemical Structure and Properties",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 18.1",
        "title": "University Chemistry Laboratory",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MATH 28",
        "title": "Analytic Geometry and Calculus III",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PHYS 71",
        "title": "University Physics I",
        "units": 4,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PHYS 71.1",
        "title": "University Physics I Laboratory",
        "units": 1,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "HK 12",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 32",
        "title": "Quantitative Inorganic Analysis",
        "units": 3,
        "year": 1,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "CHEM 32.1",
        "title": "Quantitative Inorganic Analysis Laboratory",
        "units": 2,
        "year": 1,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "CHEM 43",
        "title": "Organic Chemistry I",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 72",
        "title": "University Physics II",
        "units": 4,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 72.1",
        "title": "University Physics II Laboratory",
        "units": 1,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CMSC 12 / AMAT 152",
        "title": "Foundations of Computer Science",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 111",
        "title": "Physical Chemistry I",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "HK 12 (2)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 43.1",
        "title": "Organic Chemistry I Laboratory",
        "units": 2,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 112",
        "title": "Physical Chemistry II",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "STAT 162",
        "title": "Experimental Designs",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PI 10",
        "title": "The Life and Works of Jose Rizal",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 12 (3)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "NSTP 1",
        "title": "National Service Training Program I",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 44",
        "title": "Organic Chemistry II",
        "units": 3,
        "year": 2,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "CHEM 44.1",
        "title": "Organic Chemistry II Laboratory",
        "units": 2,
        "year": 2,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "CHEM 111.1",
        "title": "Physical Chemistry I Laboratory",
        "units": 2,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FE 1",
        "title": "Elective (NON-CHEM)",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective",
        "deny": [
          "CHEM"
        ]
      },
      {
        "code": "CHEM 137",
        "title": "Modern Analytical Chemistry",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 140",
        "title": "Organic Analysis",
        "units": 4,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 161A",
        "title": "Biochemistry I",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 192",
        "title": "Chemical Information, Literature and Communication",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "NSTP 2",
        "title": "National Service Training Program II",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 112.1",
        "title": "Physical Chemistry II Laboratory",
        "units": 2,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 115",
        "title": "Physical Chemistry III",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 137.1",
        "title": "Modern Analytical Chemistry Laboratory",
        "units": 2,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 161.1",
        "title": "General Biochemistry Laboratory",
        "units": 2,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 180",
        "title": "Environmental Chemistry",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 161B",
        "title": "Biochemistry II",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 198",
        "title": "Practicum",
        "units": 3,
        "year": 3,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "CHEM 120",
        "title": "Inorganic Chemistry",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 131",
        "title": "Technical Analysis I (Foods and Feeds)",
        "units": 4,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 200",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FE 2",
        "title": "Elective (NON-CHEM)",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective",
        "deny": [
          "CHEM"
        ]
      },
      {
        "code": "STS 1",
        "title": "Science, Technology, and Society",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 120.1",
        "title": "Inorganic Chemistry Laboratory",
        "units": 2,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 171",
        "title": "Industrial Chemistry",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 199",
        "title": "Undergraduate Seminar",
        "units": 1,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 200 (2)",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FE 3",
        "title": "Elective (CHEM)",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "CHEM"
        ]
      }
    ],
    "requiredCodes": [
      "CHEM 18",
      "ARTS 1",
      "MCB 11",
      "MATH 27",
      "ETHICS 1",
      "KAS 1",
      "CHEM 19",
      "CHEM 18.1",
      "MATH 28",
      "PHYS 71",
      "PHYS 71.1",
      "CHEM 32",
      "CHEM 32.1",
      "CHEM 43",
      "PHYS 72",
      "PHYS 72.1",
      "CMSC 12",
      "CHEM 111",
      "CHEM 43.1",
      "CHEM 112",
      "STAT 162",
      "PI 10",
      "COMM 10",
      "CHEM 44",
      "CHEM 44.1",
      "CHEM 111.1",
      "CHEM 137",
      "CHEM 140",
      "CHEM 161A",
      "CHEM 192",
      "CHEM 112.1",
      "CHEM 115",
      "CHEM 137.1",
      "CHEM 161.1",
      "CHEM 180",
      "CHEM 161B",
      "CHEM 198",
      "CHEM 120",
      "CHEM 131",
      "CHEM 200",
      "STS 1",
      "CHEM 120.1",
      "CHEM 171",
      "CHEM 199"
    ]
  },
  "BSAPPHY": {
    "code": "BSAPPHY",
    "name": "BS Applied Physics",
    "college": "CAS",
    "collegeName": "College of Arts and Sciences",
    "available": true,
    "totalUnitsRequired": 143,
    "geCoursesRequired": 9,
    "hkCoursesRequired": 4,
    "nstpCoursesRequired": 2,
    "majorCourses": [
      {
        "code": "PHYS 101",
        "title": "Newtonian Mechanics",
        "units": 4,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 18",
        "title": "University Chemistry",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 27",
        "title": "Analytic Geometry and Calculus II",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "KAS 1 / HIST 1",
        "title": "Kasaysayan ng Pilipinas / Philippine History",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 11",
        "title": "Wellness and Basic Injury Management",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 102",
        "title": "Electromagnetism",
        "units": 4,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PHYS 111",
        "title": "Mathematical Methods of Physics I",
        "units": 4,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MATH 28",
        "title": "Analytic Geometry and Calculus III",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "COMA 150",
        "title": "Workplace Communication",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 18.1",
        "title": "University Chemistry Laboratory",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "HK 12",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "APHY 10.1",
        "title": "Programming in Physics",
        "units": 1,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 103",
        "title": "Mechanical Waves, Optics, and Thermodynamics",
        "units": 4,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 112",
        "title": "Mathematical Methods of Physics II",
        "units": 4,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 121",
        "title": "Theoretical Mechanics I",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "HK 12 (2)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "NSTP 1",
        "title": "National Service Training Program I",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "APHY 101",
        "title": "Physics in Scientific Instruments",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PHYS 104",
        "title": "Modern Physics",
        "units": 4,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PHYS 113",
        "title": "Mathematical Methods of Physics III",
        "units": 4,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PHYS 131",
        "title": "Electromagnetic Theory I",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "HK 12 (3)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "NSTP 2",
        "title": "National Service Training Program II",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PHYS 115",
        "title": "Computational Physics",
        "units": 4,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 122",
        "title": "Theoretical Mechanics II",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 132",
        "title": "Electromagnetic Theory II",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 141",
        "title": "Quantum Physics I",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 195",
        "title": "Research Methods in Physics",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PI 10",
        "title": "The Life and Works of Jose Rizal",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "APHY 102",
        "title": "Physics of Electronic Devices",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PHYS 151",
        "title": "Statistical Physics I",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PHYS 165",
        "title": "Optical Physics",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PHYS 192.1",
        "title": "Experimental Physics I",
        "units": 2,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FE 1",
        "title": "Elective (APHY/PHYS)",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "APHY",
          "PHYS"
        ]
      },
      {
        "code": "APHY 198",
        "title": "Practicum",
        "units": 3,
        "year": 3,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "APHY 200",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 142",
        "title": "Quantum Physics II",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FE 2",
        "title": "Elective (APHY/PHYS)",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "APHY",
          "PHYS"
        ]
      },
      {
        "code": "FE 3",
        "title": "Elective (APHY/PHYS)",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "APHY",
          "PHYS"
        ]
      },
      {
        "code": "FE 4",
        "title": "Elective (APHY/PHYS)",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "APHY",
          "PHYS"
        ]
      },
      {
        "code": "FE 5",
        "title": "Elective",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "APHY 191",
        "title": "Special Topics",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "APHY 199",
        "title": "Undergraduate Seminar",
        "units": 1,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "APHY 200 (2)",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STS 1",
        "title": "Science, Technology, and Society",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FE 6",
        "title": "Elective (APHY/PHYS)",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "APHY",
          "PHYS"
        ]
      },
      {
        "code": "FE 7",
        "title": "Elective",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      }
    ],
    "requiredCodes": [
      "PHYS 101",
      "CHEM 18",
      "MATH 27",
      "ARTS 1",
      "KAS 1",
      "PHYS 102",
      "PHYS 111",
      "MATH 28",
      "COMA 150",
      "CHEM 18.1",
      "APHY 10.1",
      "PHYS 103",
      "PHYS 112",
      "PHYS 121",
      "ETHICS 1",
      "APHY 101",
      "PHYS 104",
      "PHYS 113",
      "PHYS 131",
      "PHYS 115",
      "PHYS 122",
      "PHYS 132",
      "PHYS 141",
      "PHYS 195",
      "PI 10",
      "APHY 102",
      "PHYS 151",
      "PHYS 165",
      "PHYS 192.1",
      "COMM 10",
      "APHY 198",
      "APHY 200",
      "PHYS 142",
      "APHY 191",
      "APHY 199",
      "STS 1"
    ]
  },
  "BACOMM": {
    "code": "BACOMM",
    "name": "BA Communication Arts",
    "college": "CAS",
    "collegeName": "College of Arts and Sciences",
    "available": true,
    "totalUnitsRequired": 145,
    "geCoursesRequired": 9,
    "hkCoursesRequired": 4,
    "nstpCoursesRequired": 2,
    "specializationLabel": "Major",
    "specializationWhen": "Major courses start in 2nd year 2nd sem.",
    "specializations": {
      "speech": {
        "name": "Speech Communication",
        "source": "UPLB catalog, College of Arts and Sciences, page 45 and page 75",
        "pools": [
          {
            "name": "Major",
            "slots": [
              "MAJ 1",
              "MAJ 2",
              "MAJ 3",
              "MAJ 4",
              "MAJ 5",
              "MAJ 9",
              "MAJ 10"
            ],
            "courses": [
              "SPCM 151",
              "SPCM 152",
              "SPCM 153",
              "SPCM 154",
              "SPCM 155",
              "SPCM 156",
              "SPCM 157",
              "SPCM 158",
              "SPCM 159"
            ]
          }
        ]
      },
      "writing": {
        "name": "Writing",
        "source": "UPLB catalog, College of Arts and Sciences, page 45 and page 70",
        "pools": [
          {
            "name": "Major",
            "slots": [
              "MAJ 1",
              "MAJ 2",
              "MAJ 3",
              "MAJ 4",
              "MAJ 5",
              "MAJ 9",
              "MAJ 10"
            ],
            "courses": [
              "ENG 151",
              "ENG 152",
              "ENG 153",
              "ENG 154",
              "ENG 155",
              "ENG 156",
              "ENG 157",
              "ENG 158",
              "FIL 150",
              "FIL 155"
            ]
          }
        ]
      },
      "theatre": {
        "name": "Theatre Arts",
        "source": "UPLB catalog, College of Arts and Sciences, page 45 and page 75",
        "note": "On the DHUM sheet, Theatre majors take COMA 105 in 3rd year 1st sem and two Major courses in 4th year 1st sem.",
        "pools": [
          {
            "name": "Major",
            "slots": [
              "MAJ 1",
              "MAJ 2",
              "MAJ 3",
              "MAJ 4",
              "MAJ 5",
              "MAJ 9",
              "MAJ 10"
            ],
            "courses": [
              "THEA 151",
              "THEA 152",
              "THEA 153",
              "THEA 154",
              "THEA 155",
              "THEA 156",
              "THEA 157"
            ]
          }
        ]
      }
    },
    "majorCourses": [
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "KAS 1 / HIST 1",
        "title": "Kasaysayan ng Pilipinas / Philippine History",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "COMA 101",
        "title": "Language and Communication",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HUM 100",
        "title": "Critical Theories",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "SPCM 102",
        "title": "Voice and Diction",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 11",
        "title": "Wellness and Basic Injury Management",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STS 1",
        "title": "Science, Technology, and Society",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "COMA 102",
        "title": "Language and Culture",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ENG 100",
        "title": "Rereading the Literary Canons",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "SPCM 101",
        "title": "Rhetoric",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 12",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "ENG 101",
        "title": "English Prose Styles",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ENG 104",
        "title": "Argumentative Writing",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HUM 101",
        "title": "Visual Culture",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "THEA 101",
        "title": "History of the Theatre",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "THEA 102",
        "title": "Theatre Communication",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 12 (2)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "NSTP 1",
        "title": "National Service Training Program I",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "COMA 103",
        "title": "Introduction to Discourse Analysis",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "COMA 192",
        "title": "Introduction to Research",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "SPCM 104",
        "title": "Occasional Speeches",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MAJ 1",
        "title": "Major",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MAJ 2",
        "title": "Major",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MAJ 3",
        "title": "Major",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "HK 12 (3)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "NSTP 2",
        "title": "National Service Training Program II",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "COMA 190",
        "title": "Special Problems",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MAJ 4",
        "title": "Major",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MAJ 5",
        "title": "Major",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "FE 1",
        "title": "Elective (Foreign Language)",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "FRCH",
          "JAP",
          "SPAN"
        ]
      },
      {
        "code": "FE 2",
        "title": "Elective (SOSC or PHLO)",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "ANTH",
          "ECON",
          "HIST",
          "POSC",
          "PSY",
          "SOC",
          "SOSC",
          "PHLO",
          "AERS"
        ]
      },
      {
        "code": "FE 3",
        "title": "Elective (STAT)",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "STAT"
        ]
      },
      {
        "code": "COMA 150",
        "title": "Workplace Communication",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "COMA 193",
        "title": "Workshop",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "COMA 199",
        "title": "Undergraduate Seminar",
        "units": 1,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MAJ 6",
        "title": "Major",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MAJ 7",
        "title": "Major",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MAJ 8",
        "title": "Major",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "FE 4",
        "title": "Elective (Foreign Language)",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "FRCH",
          "JAP",
          "SPAN"
        ]
      },
      {
        "code": "COMA 200A",
        "title": "Practicum",
        "units": 3,
        "year": 3,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "COMA 105",
        "title": "Principles of Public Relations and Advertising",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "COMA 200",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "COMA 200A (2)",
        "title": "Practicum",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HUM 102",
        "title": "New Media Art",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "THEA 103",
        "title": "Philippine Theatre",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FE 5",
        "title": "Elective (SOSC or PHLO)",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "ANTH",
          "ECON",
          "HIST",
          "POSC",
          "PSY",
          "SOC",
          "SOSC",
          "PHLO",
          "AERS"
        ]
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "PI 10",
        "title": "The Life and Works of Jose Rizal",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "COMA 200 (2)",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HUM 104",
        "title": "Culture and Arts Management",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HUM 170",
        "title": "Philippine Art and Society",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FE 6",
        "title": "Elective (SOSC or PHLO)",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "ANTH",
          "ECON",
          "HIST",
          "POSC",
          "PSY",
          "SOC",
          "SOSC",
          "PHLO",
          "AERS"
        ]
      }
    ],
    "requiredCodes": [
      "ARTS 1",
      "COMM 10",
      "KAS 1",
      "COMA 101",
      "HUM 100",
      "SPCM 102",
      "ETHICS 1",
      "STS 1",
      "COMA 102",
      "ENG 100",
      "SPCM 101",
      "ENG 101",
      "ENG 104",
      "HUM 101",
      "THEA 101",
      "THEA 102",
      "COMA 103",
      "COMA 192",
      "SPCM 104",
      "COMA 190",
      "COMA 150",
      "COMA 193",
      "COMA 199",
      "COMA 200A",
      "COMA 105",
      "COMA 200",
      "HUM 102",
      "THEA 103",
      "PI 10",
      "HUM 104",
      "HUM 170"
    ]
  },
  "BASOCIO": {
    "code": "BASOCIO",
    "name": "BA Sociology",
    "college": "CAS",
    "collegeName": "College of Arts and Sciences",
    "available": true,
    "totalUnitsRequired": 136,
    "geCoursesRequired": 9,
    "hkCoursesRequired": 4,
    "nstpCoursesRequired": 2,
    "majorCourses": [
      {
        "code": "KAS 1 / HIST 1",
        "title": "Kasaysayan ng Pilipinas / Philippine History",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "SOC 10",
        "title": "General Principles of Sociology",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ANTH 10",
        "title": "Introduction to Social and Cultural Anthropology",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PSY 10",
        "title": "Foundations of Psychology",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 11",
        "title": "Wellness and Basic Injury Management",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "HIST 10",
        "title": "Introduction to History",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "SOC 100",
        "title": "Social Organization",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "POSC 10",
        "title": "Principles of Government and Politics",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "SOC 110",
        "title": "Sociology of the Family",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 12",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STS 1",
        "title": "Science, Technology, and Society",
        "units": 3,
        "year": 1,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 1,
        "sem": "midyear",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ECON 11",
        "title": "General Economics",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STAT 166",
        "title": "Statistics for the Social Sciences",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "SOC 116",
        "title": "Sociology of Religion",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "SOC 130 / SOC 135",
        "title": "Social Psychology",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 12 (2)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "NSTP 1",
        "title": "National Service Training Program I",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AERS 160",
        "title": "Rural Sociology",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "SOC 140",
        "title": "Introduction to Demography",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FE 1",
        "title": "Elective (SOSC)",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "ANTH",
          "ECON",
          "HIST",
          "POSC",
          "PSY",
          "SOC",
          "SOSC",
          "PHLO",
          "AERS"
        ]
      },
      {
        "code": "FE 2",
        "title": "Elective (SOSC)",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "ANTH",
          "ECON",
          "HIST",
          "POSC",
          "PSY",
          "SOC",
          "SOSC",
          "PHLO",
          "AERS"
        ]
      },
      {
        "code": "FE 3",
        "title": "Elective",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "HK 12 (3)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "NSTP 2",
        "title": "National Service Training Program II",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PI 10",
        "title": "The Life and Works of Jose Rizal",
        "units": 3,
        "year": 2,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "midyear",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "FE 4",
        "title": "Elective (SOSC)",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "ANTH",
          "ECON",
          "HIST",
          "POSC",
          "PSY",
          "SOC",
          "SOSC",
          "PHLO",
          "AERS"
        ]
      },
      {
        "code": "FE 5",
        "title": "Elective (SOSC)",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "ANTH",
          "ECON",
          "HIST",
          "POSC",
          "PSY",
          "SOC",
          "SOSC",
          "PHLO",
          "AERS"
        ]
      },
      {
        "code": "SOC 107",
        "title": "Gender Relations",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "SOC 151",
        "title": "Classical Sociological Theories",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "SOC 195",
        "title": "Research Methodologies in the Social Sciences",
        "units": 2,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "SOC 195.1",
        "title": "Research Methodologies in the Social Sciences Laboratory",
        "units": 1,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "SOC 166",
        "title": "Social Program Evaluation",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "SOC 152",
        "title": "Contemporary Sociological Theories",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "SOC 192",
        "title": "Introduction to Qualitative Social Research",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FE 6",
        "title": "Elective",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "SOC 198",
        "title": "Internship",
        "units": 3,
        "year": 3,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "SOC 199",
        "title": "Undergraduate Seminar",
        "units": 1,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "SOC 114",
        "title": "Sociology of Economic Life",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "SOC 120",
        "title": "Urban Sociology",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "SOC 180",
        "title": "Collective Behavior",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "SOC 191",
        "title": "Special Topics",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "SOC 200",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "SOC 112",
        "title": "Sociology of Politics",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "SOC 160 / SOC 165",
        "title": "Social Change",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "SOC 170 / SOC 175",
        "title": "Social Problems",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "SOC 200 (2)",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FE 7",
        "title": "Elective",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      }
    ],
    "requiredCodes": [
      "KAS 1",
      "ETHICS 1",
      "SOC 10",
      "ANTH 10",
      "PSY 10",
      "HIST 10",
      "SOC 100",
      "POSC 10",
      "SOC 110",
      "STS 1",
      "ARTS 1",
      "ECON 11",
      "STAT 166",
      "SOC 116",
      "SOC 130",
      "AERS 160",
      "SOC 140",
      "PI 10",
      "SOC 107",
      "SOC 151",
      "SOC 195",
      "SOC 195.1",
      "SOC 166",
      "SOC 152",
      "SOC 192",
      "COMM 10",
      "SOC 198",
      "SOC 199",
      "SOC 114",
      "SOC 120",
      "SOC 180",
      "SOC 191",
      "SOC 200",
      "SOC 112",
      "SOC 160",
      "SOC 170"
    ]
  },
  "BAPHILO": {
    "code": "BAPHILO",
    "name": "BA Philosophy",
    "college": "CAS",
    "collegeName": "College of Arts and Sciences",
    "available": true,
    "totalUnitsRequired": 132,
    "geCoursesRequired": 9,
    "hkCoursesRequired": 4,
    "nstpCoursesRequired": 2,
    "tracks": {
      "thesis": {
        "name": "Thesis Track",
        "code": "PHLO 200",
        "freeElectiveUnits": 12,
        "majorElectiveUnits": 24
      },
      "sp": {
        "name": "Special Problem Track",
        "code": "PHLO 190",
        "freeElectiveUnits": 12,
        "majorElectiveUnits": 24
      }
    },
    "defaultTrack": "thesis",
    "majorCourses": [
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "KAS 1 / HIST 1",
        "title": "Kasaysayan ng Pilipinas / Philippine History",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STS 1",
        "title": "Science, Technology, and Society",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHLO 11",
        "title": "Fundamental Approaches to Philosophy",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHLO 12",
        "title": "Logic",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 11",
        "title": "Wellness and Basic Injury Management",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PI 10",
        "title": "The Life and Works of Jose Rizal",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "PHLO 150",
        "title": "Epistemology",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PHLO 171",
        "title": "Ethics",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ECON 11 / POSC 10",
        "title": "General Economics",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MAJ 1",
        "title": "Readings in Speculative Thought",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "HK 12",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "FE 1",
        "title": "Elective",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "PHLO 110",
        "title": "Ancient Philosophy",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHLO 112",
        "title": "Modern Philosophy",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHLO 173",
        "title": "Practical Ethics",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "NSTP 1",
        "title": "National Service Training Program I",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 12 (2)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MAJ 2",
        "title": "PHLO Elective",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "PHLO"
        ]
      },
      {
        "code": "PHLO 111",
        "title": "Medieval Philosophy",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PHLO 120",
        "title": "Philosophical Reasoning",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "FE 2",
        "title": "Elective",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "HK 12 (3)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "NSTP 2",
        "title": "National Service Training Program II",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PHLO 197",
        "title": "Philosophic Problems",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHLO 174",
        "title": "Biomedical Ethics",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHLO 181",
        "title": "Aesthetics",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHLO 195",
        "title": "Philosophy of Language",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FE 3",
        "title": "Elective (PHLO)",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "PHLO"
        ]
      },
      {
        "code": "PHLO 113",
        "title": "Contemporary Philosophy",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PHLO 182",
        "title": "Philosophy and Semiotics",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MAJ 3",
        "title": "Specialized Course (Elective in One Discipline)",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "FE 4",
        "title": "Elective (PHLO)",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "PHLO"
        ]
      },
      {
        "code": "FE 5",
        "title": "Elective (PHLO)",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "PHLO"
        ]
      },
      {
        "code": "FE 6",
        "title": "Elective",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "PHLO 178",
        "title": "Environmental Ethics",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHLO 176",
        "title": "Social and Political Philosophy",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FE 7",
        "title": "Elective (PHLO)",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "PHLO"
        ]
      },
      {
        "code": "MAJ 4",
        "title": "Specialized Course (Elective in One Discipline)",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MAJ 5",
        "title": "Specialized Course (Elective in One Discipline)",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "PHLO 184",
        "title": "Feminist Philosophy",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PHLO 185",
        "title": "Critical Perspectives in Filipino Philosophy",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PHLO 160",
        "title": "Philosophy of Science",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PHLO 200",
        "title": "Undergraduate Thesis",
        "units": 6,
        "year": 4,
        "sem": "2",
        "prereqs": []
      }
    ],
    "requiredCodes": [
      "ETHICS 1",
      "KAS 1",
      "ARTS 1",
      "STS 1",
      "PHLO 11",
      "PHLO 12",
      "PI 10",
      "PHLO 150",
      "PHLO 171",
      "ECON 11",
      "COMM 10",
      "PHLO 110",
      "PHLO 112",
      "PHLO 173",
      "PHLO 111",
      "PHLO 120",
      "PHLO 197",
      "PHLO 174",
      "PHLO 181",
      "PHLO 195",
      "PHLO 113",
      "PHLO 182",
      "PHLO 178",
      "PHLO 176",
      "PHLO 190",
      "PHLO 184",
      "PHLO 185",
      "PHLO 160",
      "PHLO 200"
    ]
  },
  "AASS": {
    "code": "AASS",
    "name": "Associate in Arts (Sports Studies)",
    "college": "CAS",
    "collegeName": "College of Arts and Sciences",
    "available": true,
    "totalUnitsRequired": 78,
    "geCoursesRequired": 6,
    "tracks": null,
    "defaultTrack": null,
    "majorCourses": [
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": [],
        "alt": ["STS 1"]
      },
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "SS 102",
        "title": "Human Anatomy and Physiology 1",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MAJ 1",
        "title": "HK Elective",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": ["PED 120.1", "PED 120.2", "PED 130.2", "PED 131.1", "PED 131.2", "PED 133.1", "PED 133.2", "PED 158"]
      },
      {
        "code": "MAJ 2",
        "title": "HK Elective",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": ["PED 120.1", "PED 120.2", "PED 130.2", "PED 131.1", "PED 131.2", "PED 133.1", "PED 133.2", "PED 158"]
      },
      {
        "code": "PED 91",
        "title": "Fundamental Rhythms",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "SS 110",
        "title": "Basic Weight Training",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [
          "SS 102"
        ]
      },
      {
        "code": "MAJ 3",
        "title": "HK Elective",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": ["PED 120.1", "PED 120.2", "PED 130.2", "PED 131.1", "PED 131.2", "PED 133.1", "PED 133.2", "PED 158"]
      },
      {
        "code": "PED 92",
        "title": "Philippine Games",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "SS 103",
        "title": "Human Anatomy and Physiology 2",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [
          "SS 102"
        ]
      },
      {
        "code": "PED 151",
        "title": "Folk Dance",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "KAS 1",
        "title": "Kasaysayan ng Pilipinas/Philippine History",
        "units": 3,
        "year": 1,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "SS 104",
        "title": "Tests and Measurement in Exercise and Sport Sciences",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PED 93",
        "title": "Philosophy of Sports and Physical Education",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "SS 130",
        "title": "First Aid",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [
          "SS 102"
        ]
      },
      {
        "code": "PED 174",
        "title": "Outdoor Recreation",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PED 176",
        "title": "Recreation for Special Groups",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MAJ 4",
        "title": "HK Elective",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": ["PED 120.1", "PED 120.2", "PED 130.2", "PED 131.1", "PED 131.2", "PED 133.1", "PED 133.2", "PED 158"]
      },
      {
        "code": "MATH 10",
        "title": "Mathematics, Culture, and Society",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "SS 120",
        "title": "Basic Fitness Dance",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PI 10",
        "title": "The Life and Works of Jose Rizal",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PED 172",
        "title": "Community Recreation",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PED 100",
        "title": "Introduction to Physical Education and Exercise and Sport Sciences",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PED 196",
        "title": "AASS Internship",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [],
        "standing": "junior"
      },
      {
        "code": "PED 130.1",
        "title": "Basic Aquatics",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      }
    ],
    "requiredCodes": [
      "ARTS 1",
      "ETHICS 1",
      "SS 102",
      "PED 91",
      "COMM 10",
      "SS 110",
      "PED 92",
      "SS 103",
      "PED 151",
      "KAS 1",
      "SS 104",
      "PED 93",
      "SS 130",
      "PED 174",
      "PED 176",
      "MATH 10",
      "SS 120",
      "PI 10",
      "PED 172",
      "PED 100",
      "PED 196",
      "PED 130.1"
    ],
    "hkCoursesRequired": 4,
    "nstpCoursesRequired": 2
  },
  "BSAGRI": {
    "code": "BSAGRI",
    "name": "BS Agriculture",
    "college": "CAFS",
    "collegeName": "College of Agriculture and Food Science",
    "available": true,
    "totalUnitsRequired": 145,
    "geCoursesRequired": 9,
    "hkCoursesRequired": 4,
    "nstpCoursesRequired": 2,
    "specializationLabel": "Major",
    "specializationWhen": "Major courses start in 3rd year 1st sem.",
    "specializations": {
      "agronomy": {
        "name": "Agronomy",
        "source": "ICropS, Agronomy Undergraduate Programs (March 2025), page 1",
        "note": "The specialized courses are picked with the major adviser.",
        "pools": [
          {
            "name": "Major course",
            "slots": [
              "MAJ 1",
              "MAJ 2",
              "MAJ 3",
              "MAJ 6",
              "MAJ 7",
              "MAJ 8"
            ],
            "courses": [
              "AGR 141",
              "AGR 170",
              "CRSC 101",
              "CRSC 102",
              "CRSC 105",
              "SOIL 111",
              "SOIL 150",
              "SOIL 170"
            ]
          },
          {
            "name": "Seminar",
            "slots": [
              "MAJ 10"
            ],
            "courses": [
              "CRSC 199"
            ]
          }
        ]
      },
      "horticulture": {
        "name": "Horticulture",
        "source": "ICropS, Horticulture Undergraduate Programs (March 2025), page 1",
        "note": "The specialized courses are picked with the major adviser.",
        "pools": [
          {
            "name": "Major course",
            "slots": [
              "MAJ 1",
              "MAJ 2",
              "MAJ 3",
              "MAJ 6",
              "MAJ 7",
              "MAJ 8"
            ],
            "courses": [
              "CRSC 101",
              "CRSC 102",
              "CRSC 105",
              "HORT 104",
              "HORT 132",
              "BOT 132",
              "HORT 180"
            ]
          },
          {
            "name": "Seminar",
            "slots": [
              "MAJ 10"
            ],
            "courses": [
              "CRSC 199"
            ]
          }
        ]
      },
      "ansc": {
        "name": "Animal Science",
        "source": "Institute of Animal Science, BSA major in Animal Science, https://web.archive.org/web/20240727064052/https://ias.uplb.edu.ph/?p=138198",
        "pools": [
          {
            "name": "Major course",
            "slots": [
              "MAJ 1",
              "MAJ 2",
              "MAJ 3",
              "MAJ 6",
              "MAJ 7",
              "MAJ 8"
            ],
            "courses": [
              "ANSC 101",
              "ANSC 102",
              "ANSC 103",
              "ANSC 104",
              "ANSC 105",
              "ANSC 106",
              "ABT 120"
            ]
          },
          {
            "name": "Specialized course",
            "slots": [
              "MAJ 4",
              "MAJ 11",
              "MAJ 12",
              "MAJ 13"
            ],
            "courses": [
              "ANSC 111",
              "ANSC 116",
              "ANSC 117",
              "ANSC 121",
              "ANSC 122",
              "ANSC 131",
              "ANSC 132",
              "ANSC 135",
              "ANSC 136",
              "ANSC 137",
              "ANSC 142",
              "ANSC 143",
              "ANSC 144",
              "ANSC 145",
              "ANSC 161",
              "ANSC 172",
              "ANSC 173",
              "ANSC 191"
            ]
          }
        ]
      },
      "asys": {
        "name": "Agricultural Systems",
        "source": "ASI brochure on asi.cafs.uplb.edu.ph, page 2, read from web.archive.org",
        "pools": [
          {
            "name": "Major course",
            "slots": [
              "MAJ 1",
              "MAJ 2",
              "MAJ 3",
              "MAJ 6",
              "MAJ 7",
              "MAJ 8"
            ],
            "courses": [
              "ASYS 101",
              "ASYS 110",
              "ASYS 120",
              "ASYS 145",
              "ASYS 146",
              "SOIL 111"
            ]
          },
          {
            "name": "Specialized course",
            "slots": [
              "MAJ 4",
              "MAJ 11",
              "MAJ 12",
              "MAJ 13"
            ],
            "courses": [
              "AGRI 161",
              "ASYS 130",
              "LAF 101",
              "SOIL 161"
            ]
          }
        ],
        "courses": [
          {
            "code": "ASYS 199",
            "title": "Seminar in Agricultural Systems",
            "units": 1,
            "year": 4,
            "sem": "1",
            "slot": "MAJ 10"
          }
        ]
      },
      "laf": {
        "name": "Landscape Agroforestry",
        "source": "ASI brochure on asi.cafs.uplb.edu.ph, page 2, read from web.archive.org",
        "pools": [
          {
            "name": "Major course",
            "slots": [
              "MAJ 3",
              "MAJ 6",
              "MAJ 7",
              "MAJ 8"
            ],
            "courses": [
              "LAF 101",
              "ASYS 145",
              "SFFG 133",
              "SOIL 161"
            ]
          },
          {
            "name": "Specialized course",
            "slots": [
              "MAJ 4",
              "MAJ 11",
              "MAJ 12",
              "MAJ 13"
            ],
            "courses": [
              "SOIL 170",
              "ASYS 110",
              "ASYS 120",
              "ASYS 146"
            ]
          }
        ],
        "courses": [
          {
            "code": "SFI 123",
            "title": "Fundamentals of Agroforestry",
            "units": 3,
            "year": 3,
            "sem": "1",
            "slot": "MAJ 1"
          },
          {
            "code": "SFI 143",
            "title": "Agroforestry Design and Development",
            "units": 3,
            "year": 3,
            "sem": "2",
            "slot": "MAJ 2"
          },
          {
            "code": "AF 199",
            "title": "Seminar in Agroforestry",
            "units": 1,
            "year": 4,
            "sem": "1",
            "slot": "MAJ 10"
          }
        ]
      },
      "soil": {
        "name": "Soil Science",
        "source": "ASI brochure on asi.cafs.uplb.edu.ph, page 2, read from web.archive.org",
        "pools": [
          {
            "name": "Major course",
            "slots": [
              "MAJ 1",
              "MAJ 2",
              "MAJ 3",
              "MAJ 6",
              "MAJ 7",
              "MAJ 8"
            ],
            "courses": [
              "SOIL 101",
              "SOIL 110",
              "SOIL 120",
              "SOIL 130",
              "SOIL 140",
              "SOIL 150"
            ]
          },
          {
            "name": "Specialized course",
            "slots": [
              "MAJ 4",
              "MAJ 11",
              "MAJ 12",
              "MAJ 13"
            ],
            "courses": [
              "SOIL 142",
              "SOIL 151",
              "SOIL 161",
              "SOIL 170",
              "SOIL 191"
            ]
          },
          {
            "name": "Seminar",
            "slots": [
              "MAJ 10"
            ],
            "courses": [
              "SOIL 199"
            ]
          }
        ]
      },
      "aers": {
        "name": "Agricultural Extension",
        "source": "ASI brochure on asi.cafs.uplb.edu.ph, page 2, read from web.archive.org",
        "pools": [
          {
            "name": "Major course",
            "slots": [
              "MAJ 1",
              "MAJ 2",
              "MAJ 3",
              "MAJ 6",
              "MAJ 7",
              "MAJ 8"
            ],
            "courses": [
              "AERS 141",
              "AERS 142",
              "AERS 154",
              "AERS 160",
              "DEVC 40",
              "EDUC 111"
            ]
          },
          {
            "name": "Specialized course",
            "slots": [
              "MAJ 4",
              "MAJ 11",
              "MAJ 12",
              "MAJ 13"
            ],
            "courses": [
              "EDUC 102",
              "EDUC 144",
              "EDUC 122",
              "DEVC 70",
              "DEVC 80",
              "DEVC 153",
              "DEVC 154",
              "DEVC 180",
              "SDS 172"
            ]
          }
        ],
        "courses": [
          {
            "code": "AERS 199",
            "title": "Undergraduate Seminar",
            "units": 1,
            "year": 4,
            "sem": "1",
            "slot": "MAJ 10"
          }
        ]
      },
      "entomology": {
        "name": "Entomology",
        "source": "UPLB catalog, College of Agriculture and Food Science, page 32 and page 50",
        "pools": [
          {
            "name": "Major and specialized course",
            "slots": [
              "MAJ 1",
              "MAJ 2",
              "MAJ 3",
              "MAJ 4",
              "MAJ 6",
              "MAJ 7",
              "MAJ 8",
              "MAJ 11",
              "MAJ 12",
              "MAJ 13"
            ],
            "courses": [
              "ENT 101",
              "ENT 110",
              "ENT 120",
              "ENT 125",
              "ENT 137",
              "ENT 140",
              "ENT 146",
              "ENT 151",
              "ENT 170",
              "ENT 172",
              "ENT 174",
              "ENT 176",
              "ENT 178",
              "ENT 195"
            ]
          },
          {
            "name": "Seminar",
            "slots": [
              "MAJ 10"
            ],
            "courses": [
              "ENT 199"
            ]
          }
        ]
      },
      "plant_pathology": {
        "name": "Plant Pathology",
        "source": "UPLB catalog, College of Agriculture and Food Science, page 33 and page 51",
        "pools": [
          {
            "name": "Major and specialized course",
            "slots": [
              "MAJ 1",
              "MAJ 2",
              "MAJ 3",
              "MAJ 4",
              "MAJ 6",
              "MAJ 7",
              "MAJ 8",
              "MAJ 11",
              "MAJ 12",
              "MAJ 13"
            ],
            "courses": [
              "PPTH 101",
              "PPTH 102",
              "PPTH 103",
              "PPTH 104",
              "PPTH 106",
              "PPTH 111",
              "PPTH 112",
              "PPTH 114",
              "PPTH 115",
              "PPTH 121",
              "PPTH 131",
              "PPTH 141"
            ]
          },
          {
            "name": "Seminar",
            "slots": [
              "MAJ 10"
            ],
            "courses": [
              "PPTH 199"
            ]
          }
        ]
      },
      "weed_science": {
        "name": "Weed Science",
        "source": "UPLB catalog, College of Agriculture and Food Science, page 33 and page 52",
        "note": "The specialized courses are picked with the major adviser.",
        "pools": [
          {
            "name": "Major course",
            "slots": [
              "MAJ 1",
              "MAJ 2",
              "MAJ 3",
              "MAJ 6",
              "MAJ 7",
              "MAJ 8"
            ],
            "courses": [
              "WSC 101",
              "WSC 111",
              "WSC 121",
              "WSC 141",
              "WSC 142",
              "WSC 145"
            ]
          },
          {
            "name": "Seminar",
            "slots": [
              "MAJ 10"
            ],
            "courses": [
              "WSC 199"
            ]
          }
        ]
      }
    },
    "majorCourses": [
      {
        "code": "AGRI 11",
        "title": "Introduction to Agriculture",
        "units": 1,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AGRI 21",
        "title": "Introduction to Animal Science",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AGRI 31",
        "title": "Fundamentals of Crop Science I",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AGRI 41",
        "title": "Principles of Crop Protection",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STS 1",
        "title": "Science, Technology, and Society",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AGRI 51",
        "title": "Principles of Soil Science",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AGRI 22",
        "title": "Introduction to Livestock and Poultry Production",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AGRI 32",
        "title": "Fundamentals of Crop Science II",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 18",
        "title": "University Chemistry",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 11",
        "title": "Wellness and Basic Injury Management",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 18.1",
        "title": "University Chemistry Laboratory",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ABME 10",
        "title": "Foundations of Entrepreneurship",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AGRI 42",
        "title": "Pest Management",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AGRI 61",
        "title": "Fundamentals of Agricultural Extension Communication",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ABT 10",
        "title": "Traditional and Modern Biotechnology: Principles and Applications",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "HK 12",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "KAS 1 / HIST 1",
        "title": "Kasaysayan ng Pilipinas / Philippine History",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ECON 11",
        "title": "General Economics",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "BOT 20",
        "title": "Fundamentals of Plant Physiology",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AGRI 111",
        "title": "Introduction to Farming Systems",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AGRI 171",
        "title": "Ethics, Laws and Policies in Agriculture",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 40",
        "title": "Basic Organic Chemistry",
        "units": 4,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 40.1",
        "title": "Basic Organic Chemistry Laboratory",
        "units": 1,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "NSTP 1",
        "title": "National Service Training Program I",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "BIO 30",
        "title": "Genetics",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "STAT 162",
        "title": "Experimental Designs",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MGT 101",
        "title": "Concepts and Dynamics of Management",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MAJ 1",
        "title": "Major Course",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "NSTP 2",
        "title": "National Service Training Program II",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AAE 111",
        "title": "Farm Management",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AGRI 195",
        "title": "Research Methods in Agriculture and Food Science",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AGRI 121",
        "title": "Introduction to Ecological Agriculture",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MAJ 2",
        "title": "Major Course",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MAJ 3",
        "title": "Major Course",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MAJ 4",
        "title": "Specialization Course",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "PI 10",
        "title": "The Life and Works of Jose Rizal",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 12 (2)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MAJ 5",
        "title": "Major Practicum or Major Farm Practice",
        "units": 3,
        "year": 3,
        "sem": "midyear",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "AGRI 199",
        "title": "Colloquium in Agriculture",
        "units": 1,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MAJ 6",
        "title": "Major Course",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MAJ 7",
        "title": "Major Course",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MAJ 8",
        "title": "Major Course",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "ABE 1",
        "title": "Fundamentals of Agricultural and Biosystems Engineering I",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MAJ 9",
        "title": "Major Undergraduate Thesis or Special Problem",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MAJ 10",
        "title": "Major Undergraduate Seminar",
        "units": 1,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 12 (3)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MAJ 11",
        "title": "Specialization Course",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MAJ 12",
        "title": "Specialization Course",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MAJ 13",
        "title": "Specialization Course",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "FE 1",
        "title": "Elective",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MAJ 14",
        "title": "Major Undergraduate Thesis or Major Farm Practice",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      }
    ],
    "requiredCodes": [
      "AGRI 11",
      "AGRI 21",
      "AGRI 31",
      "AGRI 41",
      "ARTS 1",
      "STS 1",
      "AGRI 51",
      "AGRI 22",
      "AGRI 32",
      "CHEM 18",
      "ETHICS 1",
      "CHEM 18.1",
      "ABME 10",
      "AGRI 42",
      "AGRI 61",
      "ABT 10",
      "KAS 1",
      "ECON 11",
      "BOT 20",
      "AGRI 111",
      "AGRI 171",
      "CHEM 40",
      "CHEM 40.1",
      "BIO 30",
      "STAT 162",
      "MGT 101",
      "AAE 111",
      "AGRI 195",
      "AGRI 121",
      "PI 10",
      "AGRI 199",
      "ABE 1",
      "COMM 10"
    ]
  },
  "BSABIO": {
    "code": "BSABIO",
    "name": "BS Agricultural Biotechnology",
    "college": "CAFS",
    "collegeName": "College of Agriculture and Food Science",
    "available": true,
    "totalUnitsRequired": 142,
    "geCoursesRequired": 9,
    "hkCoursesRequired": 4,
    "nstpCoursesRequired": 2,
    "specializationLabel": "Major",
    "specializationWhen": "Specialization courses start in 3rd year 2nd sem; ABT 101 is needed before applying.",
    "specializations": {
      "crop": {
        "name": "Crop Biotechnology",
        "source": "UPLB catalog, College of Agriculture and Food Science, page 33 and page 35",
        "note": "Your 4 specialization courses are picked with your ICropS adviser."
      },
      "animal": {
        "name": "Animal Biotechnology",
        "source": "UPLB catalog, College of Agriculture and Food Science, page 33 and page 41",
        "note": "Your other 3 specialization courses are picked with your IAS adviser.",
        "pools": [
          {
            "name": "Major course",
            "slots": [
              "MAJ 1"
            ],
            "courses": [
              "ABT 120"
            ]
          }
        ]
      },
      "food": {
        "name": "Food Biotechnology",
        "source": "UPLB catalog, College of Agriculture and Food Science, page 33 and page 35",
        "note": "Your 4 specialization courses are picked with your IFST adviser."
      },
      "crop_protection": {
        "name": "Crop Protection Biotechnology",
        "source": "UPLB catalog, College of Agriculture and Food Science, page 33 and page 52",
        "note": "Your other 3 specialization courses are picked with your IWEP adviser.",
        "pools": [
          {
            "name": "Major course",
            "slots": [
              "MAJ 1"
            ],
            "courses": [
              "ABT 140"
            ]
          }
        ]
      }
    },
    "majorCourses": [
      {
        "code": "ABT 11",
        "title": "Introduction to Agricultural Biotechnology",
        "units": 1,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 18",
        "title": "University Chemistry",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AGRI 21",
        "title": "Introduction to Animal Science",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AGRI 31",
        "title": "Fundamentals of Crop Science I",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STS 1",
        "title": "Science, Technology, and Society",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AGRI 22",
        "title": "Introduction to Livestock and Poultry Production",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AGRI 32",
        "title": "Fundamentals of Crop Science II",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AGRI 41",
        "title": "Principles of Crop Protection",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 18.1",
        "title": "University Chemistry Laboratory",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HIST 1 / KAS 1",
        "title": "Philippine History",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 11",
        "title": "Wellness and Basic Injury Management",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 40",
        "title": "Basic Organic Chemistry",
        "units": 4,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 40.1",
        "title": "Basic Organic Chemistry Laboratory",
        "units": 1,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AGRI 42",
        "title": "Pest Management",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MCB 11",
        "title": "Biology and Applications of Microorganisms",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "BIO 30",
        "title": "Genetics",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 12",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 160",
        "title": "Introductory Biochemistry",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ABT 101",
        "title": "Fundamentals of Agricultural Biotechnology",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STAT 162",
        "title": "Experimental Designs I",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CMSC 12",
        "title": "Introduction to Computer Science",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MATH 25",
        "title": "Fundamental Calculus",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AGRI 51",
        "title": "Principles of Soil Science",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "NSTP 1",
        "title": "National Service Training Program I",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ABT 103",
        "title": "Experimental Techniques in Agricultural Biotechnology I",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "BIO 101",
        "title": "Introductory Molecular Biology",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AGRI 61",
        "title": "Agricultural Extension Communication",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PI 10",
        "title": "The Life and Works of Jose Rizal",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ABME 10",
        "title": "Foundations of Entrepreneurship",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "ABT 106",
        "title": "Molecular Markers",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ABT 104",
        "title": "Experimental Techniques in Agricultural Biotechnology II",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FE 1",
        "title": "Elective Course",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "ECON 11",
        "title": "General Economics",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AGRI 171",
        "title": "Ethics, Laws, and Policies in Agriculture",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MAJ 1",
        "title": "Specialization Course",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "HK 12 (2)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ABT 198 / ABT 200A",
        "title": "Practicum",
        "units": 3,
        "year": 3,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "MGT 101",
        "title": "Concepts and Dynamics of Management",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ABT 107",
        "title": "Recombinant DNA Technology",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MAJ 2",
        "title": "Specialization Course",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MAJ 3",
        "title": "Specialization Course",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MAJ 4",
        "title": "Specialization Course",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "ABT 200 / ABT 200A",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 12 (3)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ABT 108",
        "title": "Issues and Regulation of Agricultural Biotechnology",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ABT 199",
        "title": "Undergraduate Seminar",
        "units": 1,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AGRI 199",
        "title": "Colloquium in Agriculture",
        "units": 1,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FE 2",
        "title": "Elective Course",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "ABT 200 / ABT 190",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      }
    ],
    "requiredCodes": [
      "ABT 11",
      "CHEM 18",
      "AGRI 21",
      "AGRI 31",
      "ARTS 1",
      "STS 1",
      "AGRI 22",
      "AGRI 32",
      "AGRI 41",
      "CHEM 18.1",
      "KAS 1",
      "ETHICS 1",
      "CHEM 40",
      "CHEM 40.1",
      "AGRI 42",
      "MCB 11",
      "BIO 30",
      "CHEM 160",
      "ABT 101",
      "STAT 162",
      "CMSC 12",
      "MATH 25",
      "AGRI 51",
      "ABT 103",
      "BIO 101",
      "AGRI 61",
      "PI 10",
      "ABME 10",
      "COMM 10",
      "ABT 106",
      "ABT 104",
      "ECON 11",
      "AGRI 171",
      "ABT 198",
      "MGT 101",
      "ABT 107",
      "ABT 200",
      "ABT 108",
      "ABT 199",
      "AGRI 199"
    ]
  },
  "BSFST": {
    "code": "BSFST",
    "name": "BS Food Science and Technology",
    "college": "CAFS",
    "collegeName": "College of Agriculture and Food Science",
    "available": true,
    "totalUnitsRequired": 143,
    "geCoursesRequired": 9,
    "hkCoursesRequired": 4,
    "nstpCoursesRequired": 2,
    "majorCourses": [
      {
        "code": "FST 11",
        "title": "Fundamentals of Food Science and Technology",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AGRI 21",
        "title": "Introduction to Animal Science",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AGRI 31",
        "title": "Fundamentals of Crop Science I",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 18",
        "title": "University Chemistry",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 11",
        "title": "Wellness and Basic Injury Management",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "MCB 11",
        "title": "Biology and Applications of Microorganisms",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MATH 27",
        "title": "Analytic Geometry and Calculus II",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 18.1",
        "title": "University Chemistry Laboratory",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "PHYS 51",
        "title": "Elements of Physics",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PHYS 51.1",
        "title": "Elements of Physics Laboratory",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 12",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 40",
        "title": "Basic Organic Chemistry",
        "units": 4,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 40.1",
        "title": "Basic Organic Chemistry Laboratory",
        "units": 1,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ABME 10",
        "title": "Foundations of Entrepreneurship",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 32",
        "title": "Quantitative Inorganic Analysis",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 32.1",
        "title": "Quantitative Inorganic Analysis Laboratory",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STS 1",
        "title": "Science, Technology, and Society",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 12 (2)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "NSTP 1",
        "title": "National Service Training Program I",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STAT 101",
        "title": "Statistical Methods",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MGT 101",
        "title": "Concepts and Dynamics of Management",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 160",
        "title": "Introductory Biochemistry",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MCB 180",
        "title": "Introductory Food Microbiology",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FST 101",
        "title": "Food Chemistry I",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FST 130",
        "title": "Food Engineering I",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 12 (3)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "NSTP 2",
        "title": "National Service Training Program II",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FST 102",
        "title": "Food Analysis",
        "units": 4,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FST 131",
        "title": "Food Engineering II",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FST 140",
        "title": "Food Processing I",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FST 141",
        "title": "Food Processing II",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FST 167",
        "title": "Food Safety",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PI 10",
        "title": "The Life and Works of Jose Rizal",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AGRI 171",
        "title": "Ethics, Laws and Policies in Agriculture",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AGRI 195",
        "title": "Research Methods in Agriculture and Food Science",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FST 111",
        "title": "Food Chemistry II",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FST 151",
        "title": "Sensory Evaluation of Food Products",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FST 200",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FST 198",
        "title": "Practicum",
        "units": 3,
        "year": 3,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "FST 165",
        "title": "Food Quality Assurance",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FST 170",
        "title": "Food Processing Management",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ABME 172",
        "title": "Product Ideation and Creation",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FST 200 (2)",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HIST 1 / KAS 1",
        "title": "Philippine History",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FE 1",
        "title": "Elective",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "FE 2",
        "title": "Elective",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "FST 147",
        "title": "Principles of Food Product and Process Development",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FST 175",
        "title": "Food Laws and Regulations",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FST 199",
        "title": "Undergraduate Seminar",
        "units": 1,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AGRI 199",
        "title": "Colloquium in Agriculture",
        "units": 1,
        "year": 4,
        "sem": "2",
        "prereqs": []
      }
    ],
    "requiredCodes": [
      "FST 11",
      "AGRI 21",
      "AGRI 31",
      "ARTS 1",
      "ETHICS 1",
      "CHEM 18",
      "MCB 11",
      "MATH 27",
      "CHEM 18.1",
      "PHYS 51",
      "PHYS 51.1",
      "CHEM 40",
      "CHEM 40.1",
      "ABME 10",
      "CHEM 32",
      "CHEM 32.1",
      "STS 1",
      "STAT 101",
      "MGT 101",
      "CHEM 160",
      "MCB 180",
      "FST 101",
      "FST 130",
      "COMM 10",
      "FST 102",
      "FST 131",
      "FST 140",
      "FST 141",
      "FST 167",
      "PI 10",
      "AGRI 171",
      "AGRI 195",
      "FST 111",
      "FST 151",
      "FST 200",
      "FST 198",
      "FST 165",
      "FST 170",
      "ABME 172",
      "KAS 1",
      "FST 147",
      "FST 175",
      "FST 199",
      "AGRI 199"
    ]
  },
  "BSACHEM": {
    "code": "BSACHEM",
    "name": "BS Agricultural Chemistry",
    "college": "CAFS",
    "collegeName": "College of Agriculture and Food Science",
    "available": true,
    "totalUnitsRequired": 190,
    "geCoursesRequired": 9,
    "hkCoursesRequired": 4,
    "nstpCoursesRequired": 2,
    "majorCourses": [
      {
        "code": "CHEM 18",
        "title": "University Chemistry",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MCB 11",
        "title": "Biology and Applications of Microorganisms",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 27",
        "title": "Analytic Geometry and Calculus II",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "KAS 1 / HIST 1",
        "title": "Kasaysayan ng Pilipinas / Philippine History",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 11",
        "title": "Wellness and Basic Injury Management",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 19",
        "title": "Chemical Structure and Properties",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MATH 28",
        "title": "Analytic Geometry and Calculus III",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "BIO 30",
        "title": "Genetics",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AGRI 31",
        "title": "Fundamentals of Crop Science I",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 18.1",
        "title": "University Chemistry Laboratory",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "HK 12",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ECON 11",
        "title": "General Economics",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 43",
        "title": "Organic Chemistry I",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 71",
        "title": "University Physics I",
        "units": 4,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 71.1",
        "title": "University Physics I Laboratory",
        "units": 1,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "BOT 20",
        "title": "Fundamentals of Plant Physiology",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CMSC 12 / AMAT 152",
        "title": "Foundations of Computer Science",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PI 10",
        "title": "The Life and Works of Jose Rizal",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 12 (2)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 32.1",
        "title": "Quantitative Inorganic Analysis Laboratory",
        "units": 2,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 43.1",
        "title": "Organic Chemistry I Laboratory",
        "units": 2,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PHYS 72",
        "title": "University Physics II",
        "units": 4,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PHYS 72.1",
        "title": "University Physics II Laboratory",
        "units": 1,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AGRI 21",
        "title": "Introduction to Animal Science",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AGRI 32",
        "title": "Fundamentals of Crop Science II",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 32",
        "title": "Quantitative Inorganic Analysis",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 12 (3)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "NSTP 1",
        "title": "National Service Training Program I",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 44",
        "title": "Organic Chemistry II",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STAT 162",
        "title": "Experimental Designs",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AGRI 22",
        "title": "Introduction to Livestock and Poultry Production",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AAE 111 / AAE 120",
        "title": "Farm Management",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AGRI 61",
        "title": "Fundamentals of Agricultural Extension Communication",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "NSTP 2",
        "title": "National Service Training Program II",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 111",
        "title": "Physical Chemistry I",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 131",
        "title": "Technical Analysis I (Foods and Feeds)",
        "units": 4,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 44.1",
        "title": "Organic Chemistry II Laboratory",
        "units": 2,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AGRI 51",
        "title": "Principles of Soil Science",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AGRI 41",
        "title": "Principles of Crop Protection",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 161A",
        "title": "Biochemistry I",
        "units": 3,
        "year": 3,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "CHEM 111.1",
        "title": "Physical Chemistry I Laboratory",
        "units": 2,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 112",
        "title": "Physical Chemistry II",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 137",
        "title": "Modern Analytical Chemistry",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 161B",
        "title": "Biochemistry II",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 140",
        "title": "Organic Analysis",
        "units": 4,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AGRI 42",
        "title": "Pest Management",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MAJ 1",
        "title": "SPECIALIZATION",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "CHEM 112.1",
        "title": "Physical Chemistry II Laboratory",
        "units": 2,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 115",
        "title": "Physical Chemistry III",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 137.1",
        "title": "Modern Analytical Chemistry Laboratory",
        "units": 2,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 161.1",
        "title": "General Biochemistry Laboratory",
        "units": 2,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 192",
        "title": "Chemical Information, Literature and Communication",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MAJ 2",
        "title": "SPECIALIZATION",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "CHEM 198",
        "title": "Practicum",
        "units": 3,
        "year": 4,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "CHEM 180",
        "title": "Environmental Chemistry",
        "units": 3,
        "year": 5,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 120",
        "title": "Inorganic Chemistry",
        "units": 3,
        "year": 5,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 199",
        "title": "Undergraduate Seminar",
        "units": 1,
        "year": 5,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AGRI 171",
        "title": "Ethics, Laws and Policies in Agriculture",
        "units": 3,
        "year": 5,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ACHM 200",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 5,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STS 1",
        "title": "Science, Technology, and Society",
        "units": 3,
        "year": 5,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MAJ 3",
        "title": "SPECIALIZATION",
        "units": 3,
        "year": 5,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "CHEM 133",
        "title": "Technical Analysis II (Soils, Fertilizers, and Pesticides)",
        "units": 4,
        "year": 5,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 185",
        "title": "Structure and Reactivity of Agricultural Chemicals",
        "units": 3,
        "year": 5,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AGRI 199",
        "title": "Colloquium in Agriculture",
        "units": 1,
        "year": 5,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ACHM 200 (2)",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 5,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 5,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "MAJ 4",
        "title": "SPECIALIZATION",
        "units": 3,
        "year": 5,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      }
    ],
    "requiredCodes": [
      "CHEM 18",
      "ARTS 1",
      "MCB 11",
      "MATH 27",
      "ETHICS 1",
      "KAS 1",
      "CHEM 19",
      "MATH 28",
      "BIO 30",
      "AGRI 31",
      "CHEM 18.1",
      "ECON 11",
      "CHEM 43",
      "PHYS 71",
      "PHYS 71.1",
      "BOT 20",
      "CMSC 12",
      "PI 10",
      "CHEM 32.1",
      "CHEM 43.1",
      "PHYS 72",
      "PHYS 72.1",
      "AGRI 21",
      "AGRI 32",
      "CHEM 32",
      "CHEM 44",
      "STAT 162",
      "AGRI 22",
      "AAE 111",
      "AGRI 61",
      "CHEM 111",
      "CHEM 131",
      "CHEM 44.1",
      "COMM 10",
      "AGRI 51",
      "AGRI 41",
      "CHEM 161A",
      "CHEM 111.1",
      "CHEM 112",
      "CHEM 137",
      "CHEM 161B",
      "CHEM 140",
      "AGRI 42",
      "CHEM 112.1",
      "CHEM 115",
      "CHEM 137.1",
      "CHEM 161.1",
      "CHEM 192",
      "CHEM 198",
      "CHEM 180",
      "CHEM 120",
      "CHEM 199",
      "AGRI 171",
      "ACHM 200",
      "STS 1",
      "CHEM 133",
      "CHEM 185",
      "AGRI 199"
    ]
  },
  "BSABE": {
    "code": "BSABE",
    "name": "BS Agricultural and Biosystems Engineering",
    "college": "CEAT",
    "collegeName": "College of Engineering and Agro-Industrial Technology",
    "available": true,
    "totalUnitsRequired": 161,
    "geCoursesRequired": 9,
    "specializationLabel": "Specialization",
    "specializationWhen": "Specialization courses start in 3rd year 2nd sem.",
    "specializations": {
      "afbe": {
        "name": "Agricultural, Food and Bioprocess Engineering",
        "source": "UPLB catalog, College of Engineering and Agro-Industrial Technology, page 101 and page 114",
        "pools": [
          {
            "name": "Specialization",
            "slots": [
              "MAJ 1",
              "MAJ 2",
              "MAJ 3"
            ],
            "courses": [
              "AFBE 155",
              "AFBE 156",
              "AFBE 165",
              "AFBE 166",
              "AFBE 176",
              "AFBE 186",
              "AFBE 196"
            ]
          }
        ]
      },
      "ampe": {
        "name": "Agribiosystems Machinery and Power Engineering",
        "source": "UPLB catalog, College of Engineering and Agro-Industrial Technology, page 101 and page 115",
        "pools": [
          {
            "name": "Specialization",
            "slots": [
              "MAJ 1",
              "MAJ 2",
              "MAJ 3"
            ],
            "courses": [
              "AMPE 113",
              "AMPE 123",
              "AMPE 133",
              "AMPE 134",
              "AMPE 153",
              "AMPE 173",
              "AMPE 183"
            ]
          }
        ]
      },
      "absee": {
        "name": "Agrometeorology, Bio-structures, and Environment Engineering",
        "source": "UPLB catalog, College of Engineering and Agro-Industrial Technology, page 101 and page 116",
        "pools": [
          {
            "name": "Specialization",
            "slots": [
              "MAJ 1",
              "MAJ 2",
              "MAJ 3"
            ],
            "courses": [
              "ABSE 141",
              "ABSE 142",
              "ABSE 152",
              "ABSE 162",
              "ABSE 172",
              "ABSE 181",
              "ABSE 182"
            ]
          }
        ]
      },
      "lwre": {
        "name": "Land and Water Resources Engineering",
        "source": "UPLB catalog, College of Engineering and Agro-Industrial Technology, page 101 and page 117",
        "pools": [
          {
            "name": "Specialization",
            "slots": [
              "MAJ 1",
              "MAJ 2",
              "MAJ 3"
            ],
            "courses": [
              "LWRE 167",
              "LWRE 177",
              "LWRE 178",
              "LWRE 179",
              "LWRE 187",
              "LWRE 188"
            ]
          }
        ]
      },
      "fpe": {
        "name": "Forest Products Engineering",
        "source": "UPLB catalog, College of Engineering and Agro-Industrial Technology, page 101",
        "note": "Offered with CFNR's Department of Forest Products and Paper Science. Your 3 specialization courses are picked with your adviser."
      }
    },
    "tracks": null,
    "defaultTrack": null,
    "majorCourses": [
      {
        "code": "ABE 30",
        "title": "Introduction to Agricultural and Biosystems Engineering",
        "units": 1,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AGRI 31",
        "title": "Fundamentals of Crop Science I",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ENSC 10.1",
        "title": "Engineering Graphics Laboratory",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 27",
        "title": "Analytic Geometry and Calculus II",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 51",
        "title": "Elements of Physics",
        "units": 4,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 51.1",
        "title": "Elements of Physics Laboratory",
        "units": 1,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "KAS 1",
        "title": "Kasaysayan ng Pilipinas/Philippine History",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PI 10",
        "title": "The Life and Works of Jose Rizal",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "NSTP 1",
        "title": "National Service Training Program I",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 11",
        "title": "Wellness and Basic Injury Management",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AGRI 21",
        "title": "Introduction to Animal Science",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 18",
        "title": "University Chemistry",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 18.1",
        "title": "University Chemistry Laboratory",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AGRI 32",
        "title": "Fundamentals of Crop Science II",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ENSC 11",
        "title": "Statics of Rigid Bodies",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MATH 28",
        "title": "Analytic Geometry and Calculus III",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "NSTP 2",
        "title": "National Service Training Program II",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 12",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "ABE 43",
        "title": "Engineering Shop",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ABE 48",
        "title": "Fundamentals of Surveying",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ENSC 12",
        "title": "Dynamics of Rigid Bodies",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ENSC 13",
        "title": "Strength of Materials",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ENSC 14A",
        "title": "Engineering Thermodynamics and Heat Transfer",
        "units": 5,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AGRI 51",
        "title": "Principles of Soil Science",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 12 (2)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ABE 52",
        "title": "Agricultural Structures I",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ABE 53",
        "title": "Machine Design for Bio-production Systems I",
        "units": 4,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ABE 56",
        "title": "Engineering Properties of Agricultural and Biological Materials",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ABE 57",
        "title": "Field Hydrology",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ENSC 16",
        "title": "Fluid Mechanics",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "HK 12 (3)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ABE 62",
        "title": "Environmental Control Engineering",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ABE 63",
        "title": "Agricultural and Biosystems Power Engineering",
        "units": 4,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ABE 65",
        "title": "Quantitative Approaches in Agricultural and Biosystems Engineering",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ABE 66",
        "title": "Agricultural Processing I",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ABE 67",
        "title": "Irrigation and Drainage Engineering I",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FPPS 183",
        "title": "Engineering Economic Analysis",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ABE 74",
        "title": "Machinery for Bioproduction Systems, Management, and Technopreneurship",
        "units": 4,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ABE 79",
        "title": "Agricultural and Biosystems Engineering Laws, Specifications, Contracts, and Ethics",
        "units": 1,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ABE 77",
        "title": "Soil and Water Conservation Engineering",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STAT 101",
        "title": "Statistical Methods",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FE 1",
        "title": "Elective",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MAJ 1",
        "title": "Specialization Course",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "ABE 198",
        "title": "Internship",
        "units": 3,
        "year": 3,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "ABE 80",
        "title": "Computer-aided Solutions in Agricultural and Biosystems Engineering",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ABE 88",
        "title": "Aquaculture Engineering I",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "ENG 10",
        "title": "Writing of Scientific Papers",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FE 2",
        "title": "Elective",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MAJ 2",
        "title": "Specialization Course",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "ABE 200 / ABE 200B / ABE 200C",
        "title": "Undergraduate Thesis/Innovationeering/Engineering Industry Research",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ABE 83",
        "title": "Electrical System Design for Agricultural and Biosystems Structures",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STS 1",
        "title": "Science, Technology, and Society",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MAJ 3",
        "title": "Specialization Course",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "ABE 199",
        "title": "Undergraduate Seminar",
        "units": 1,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ABE 200 / ABE 200B / ABE 200C",
        "title": "Undergraduate Thesis/Innovationeering/Engineering Industry Research",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      }
    ],
    "requiredCodes": [
      "ABE 30",
      "AGRI 31",
      "ENSC 10.1",
      "MATH 27",
      "PHYS 51",
      "PHYS 51.1",
      "KAS 1",
      "PI 10",
      "AGRI 21",
      "CHEM 18",
      "CHEM 18.1",
      "AGRI 32",
      "ENSC 11",
      "MATH 28",
      "ABE 43",
      "ABE 48",
      "ENSC 12",
      "ENSC 13",
      "ENSC 14A",
      "AGRI 51",
      "ABE 52",
      "ABE 53",
      "ABE 56",
      "ABE 57",
      "ENSC 16",
      "ABE 198",
      "ABE 62",
      "ABE 63",
      "ABE 65",
      "ABE 66",
      "ABE 67",
      "FPPS 183",
      "ABE 74",
      "ABE 79",
      "ABE 77",
      "COMM 10",
      "STAT 101",
      "ABE 80",
      "ABE 88",
      "ENG 10",
      "ABE 200",
      "ABE 83",
      "ETHICS 1",
      "ARTS 1",
      "STS 1",
      "ABE 199"
    ],
    "hkCoursesRequired": 4
  },
  "BSCHE": {
    "code": "BSCHE",
    "name": "BS Chemical Engineering",
    "college": "CEAT",
    "collegeName": "College of Engineering and Agro-Industrial Technology",
    "available": true,
    "totalUnitsRequired": 163,
    "geCoursesRequired": 9,
    "hkCoursesRequired": 4,
    "nstpCoursesRequired": 2,
    "specializationLabel": "Major",
    "specializationWhen": "Curricula diverge starting 1st year 1st sem.",
    "majorCourses": [
      {
        "code": "CHE 10",
        "title": "Introduction to Chemical Engineering Profession",
        "units": 1,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 18",
        "title": "University Chemistry",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 27",
        "title": "Analytic Geometry and Calculus II",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 51",
        "title": "Elements of Physics",
        "units": 4,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 51.1",
        "title": "Elements of Physics Laboratory",
        "units": 1,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PI 10",
        "title": "The Life and Works of Jose Rizal",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 11",
        "title": "Wellness and Basic Injury Management",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 18.1",
        "title": "University Chemistry Laboratory",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MCB 11",
        "title": "Biology and Applications of Microorganisms",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ENSC 11",
        "title": "Statics of Rigid Bodies",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MATH 28",
        "title": "Analytic Geometry and Calculus III",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HIST 1 / KAS 1",
        "title": "Philippine History",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 12",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "NSTP 1",
        "title": "National Service Training Program I",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STS 1",
        "title": "Science, Technology and Society",
        "units": 3,
        "year": 1,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 1,
        "sem": "midyear",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 1,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "CHE 30",
        "title": "Fundamentals of Chemical Engineering",
        "units": 4,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ENSC 10.1",
        "title": "Engineering Graphics Laboratory",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "EE 1",
        "title": "Basic Electrical Engineering",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 32",
        "title": "Quantitative Inorganic Analysis",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 32.1",
        "title": "Quantitative Inorganic Analysis Laboratory",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 40",
        "title": "Basic Organic Chemistry",
        "units": 4,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 40.1",
        "title": "Basic Organic Chemistry Laboratory",
        "units": 1,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 12 (2)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "NSTP 2",
        "title": "National Service Training Program II",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ENSC 26",
        "title": "Computer Applications in Engineering",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHE 32",
        "title": "Industrial Stoichiometry",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ENSC 12",
        "title": "Dynamics of Rigid Bodies",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ENSC 21",
        "title": "Mathematical Methods in Engineering",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 111",
        "title": "Physical Chemistry I",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 160",
        "title": "Introductory Biochemistry",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "HK 12 (3)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHE 142",
        "title": "Chemical Engineering Thermodynamics I",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHE 147",
        "title": "Application of Fluid Dynamics in Chemical Engineering",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHE 149",
        "title": "Transport Phenomena",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHE 152",
        "title": "Separation Processes",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 112",
        "title": "Physical Chemistry II",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STAT 168",
        "title": "Response Surface Methodology",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHE 143",
        "title": "Chemical Engineering Thermodynamics II",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHE 145",
        "title": "Chemical Reaction Engineering",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHE 153",
        "title": "Transfer Operations I",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHE 154",
        "title": "Transfer Operations II",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ENSC 13",
        "title": "Strength of Materials",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 111.1",
        "title": "Physical Chemistry I Laboratory",
        "units": 2,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ENG 10",
        "title": "Writing of Scientific Papers",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHE 198",
        "title": "Internship",
        "units": 3,
        "year": 3,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "CHE 157.1",
        "title": "Chemical Engineering Unit Operations Laboratory",
        "units": 2,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHE 191",
        "title": "Special Topics",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHE 192",
        "title": "Chemical Process Equipment Design",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHE 200 / CHE 200B / CHE 200C",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MAJ 1",
        "title": "Cognate",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "CHE 172",
        "title": "Introduction to Biochemical Engineering",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHE 180",
        "title": "Agro-Industrial Waste Management",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHE 170",
        "title": "Instrumentation and Process Dynamics and Control",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHE 185",
        "title": "Chemical Engineering Laws, Ethics, Specifications and Contracts",
        "units": 2,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHE 193",
        "title": "Plant Design",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHE 199",
        "title": "Plant Inspection and Seminar",
        "units": 1,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHE 200 / CHE 200B / CHE 200C",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MAJ 2",
        "title": "Cognate",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      }
    ],
    "specializations": {
      "general": {
        "name": "General Chemical Engineering",
        "source": "Department of Chemical Engineering curriculum sheets, https://dche.uplb.edu.ph/curriculum-details-bs-che/"
      },
      "sugar": {
        "name": "Sugar Technology",
        "source": "Department of Chemical Engineering curriculum sheets, https://dche.uplb.edu.ph/curriculum-details-bs-che/",
        "note": "163 units in all. The department sheet lists ChE 198 twice, and GradeSim keeps the third-year midyear one.",
        "majorCourses": [
          {
            "code": "CHE 10",
            "title": "Introduction to Chemical Engineering Profession",
            "units": 1,
            "year": 1,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "CHEM 18",
            "title": "University Chemistry",
            "units": 3,
            "year": 1,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "CHEM 18.1",
            "title": "University Chemistry Laboratory",
            "units": 2,
            "year": 1,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "MATH 27",
            "title": "Analytic Geometry and Calculus II",
            "units": 3,
            "year": 1,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "PHYS 51",
            "title": "Elements of Physics",
            "units": 4,
            "year": 1,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "PHYS 51.1",
            "title": "Elements of Physics Laboratory",
            "units": 1,
            "year": 1,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "MCB 11",
            "title": "Biology and Applications of Microorganisms",
            "units": 3,
            "year": 1,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "PI 10",
            "title": "The Life and Works of Jose Rizal",
            "units": 3,
            "year": 1,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "CHEM 32",
            "title": "Quantitative Inorganic Analysis",
            "units": 3,
            "year": 1,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "CHEM 32.1",
            "title": "Quantitative Inorganic Analysis Laboratory",
            "units": 2,
            "year": 1,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "CHEM 40",
            "title": "Basic Organic Chemistry",
            "units": 4,
            "year": 1,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "CHEM 40.1",
            "title": "Basic Organic Chemistry Laboratory",
            "units": 1,
            "year": 1,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "MATH 28",
            "title": "Analytic Geometry and Calculus III",
            "units": 3,
            "year": 1,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "ARTS 1",
            "title": "Critical Perspectives in the Arts",
            "units": 3,
            "year": 1,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "STS 1",
            "title": "Science, Technology and Society",
            "units": 3,
            "year": 1,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "ENSC 11",
            "title": "Statics of Rigid Bodies",
            "units": 3,
            "year": 1,
            "sem": "midyear",
            "prereqs": []
          },
          {
            "code": "SUTC 148",
            "title": "Sugar Analysis and Factory Operations Control",
            "units": 3,
            "year": 1,
            "sem": "midyear",
            "prereqs": []
          },
          {
            "code": "CHE 30",
            "title": "Fundamentals of Chemical Engineering",
            "units": 4,
            "year": 2,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "SUTC 185",
            "title": "Sugar Laws and Economics",
            "units": 2,
            "year": 2,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "ENSC 12",
            "title": "Dynamics of Rigid Bodies",
            "units": 3,
            "year": 2,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "EE 1",
            "title": "Basic Electrical Engineering",
            "units": 3,
            "year": 2,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "CHEM 111",
            "title": "Physical Chemistry I",
            "units": 3,
            "year": 2,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "CHEM 160",
            "title": "Introductory Biochemistry",
            "units": 3,
            "year": 2,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "KAS 1",
            "title": "Kasaysayan ng Pilipinas",
            "units": 3,
            "year": 2,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "ENSC 26",
            "title": "Computer Applications in Engineering",
            "units": 3,
            "year": 2,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "CHE 185",
            "title": "Chemical Engineering Laws, Ethics, Specifications and Contracts",
            "units": 2,
            "year": 2,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "ENSC 10.1",
            "title": "Engineering Graphics Laboratory",
            "units": 2,
            "year": 2,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "ENSC 21",
            "title": "Mathematical Methods in Engineering",
            "units": 3,
            "year": 2,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "CHEM 111.1",
            "title": "Physical Chemistry I Laboratory",
            "units": 2,
            "year": 2,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "CHEM 112",
            "title": "Physical Chemistry II",
            "units": 3,
            "year": 2,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "CHE 32",
            "title": "Industrial Stoichiometry",
            "units": 3,
            "year": 2,
            "sem": "midyear",
            "prereqs": []
          },
          {
            "code": "SUTC 181",
            "title": "Waste Management in the Sugar Industry",
            "units": 3,
            "year": 2,
            "sem": "midyear",
            "prereqs": []
          },
          {
            "code": "CHE 142",
            "title": "Chemical Engineering Thermodynamics I",
            "units": 3,
            "year": 3,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "CHE 147",
            "title": "Application of Fluid Dynamics in Chemical Engineering",
            "units": 3,
            "year": 3,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "CHE 149",
            "title": "Transport Phenomena",
            "units": 3,
            "year": 3,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "CHE 152",
            "title": "Separation Processes",
            "units": 3,
            "year": 3,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "COMM 10",
            "title": "Critical Perspectives in Communication",
            "units": 3,
            "year": 3,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "ETHICS 1",
            "title": "Ethics and Moral Reasoning in Everyday Life",
            "units": 3,
            "year": 3,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "ENSC 13",
            "title": "Strength of Materials",
            "units": 3,
            "year": 3,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "CHE 143",
            "title": "Chemical Engineering Thermodynamics II",
            "units": 3,
            "year": 3,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "CHE 145",
            "title": "Chemical Reaction Engineering",
            "units": 3,
            "year": 3,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "CHE 153",
            "title": "Transfer Operations I",
            "units": 3,
            "year": 3,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "CHE 154",
            "title": "Transfer Operations II",
            "units": 3,
            "year": 3,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "SUTC 154",
            "title": "Field and Factory Operations and Processes",
            "units": 5,
            "year": 3,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "ENG 10",
            "title": "Writing of Scientific Papers",
            "units": 3,
            "year": 3,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "CHE 198",
            "title": "Internship",
            "units": 3,
            "year": 3,
            "sem": "midyear",
            "prereqs": []
          },
          {
            "code": "CHE 157.1",
            "title": "Chemical Engineering Unit Operations Laboratory",
            "units": 2,
            "year": 4,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "CHE 192",
            "title": "Chemical Process Equipment Design",
            "units": 3,
            "year": 4,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "SUTC 170",
            "title": "Instrumentation and Process Control Application to Sugar Industries",
            "units": 3,
            "year": 4,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "SUTC 171",
            "title": "Sugarcane By-Products Utilization and Sucrochemistry",
            "units": 3,
            "year": 4,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "SUTC 193",
            "title": "Sugar Process Engineering and Plant Design",
            "units": 3,
            "year": 4,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "STAT 168",
            "title": "Response Surface Methodology",
            "units": 3,
            "year": 4,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "SUTC 200",
            "title": "Undergraduate Thesis",
            "units": 3,
            "year": 4,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "SUTC 200 (2)",
            "title": "Undergraduate Thesis",
            "units": 3,
            "year": 4,
            "sem": "2",
            "prereqs": [
              "SUTC 200"
            ]
          }
        ]
      },
      "pulp": {
        "name": "Pulp and Paper Technology",
        "source": "Department of Chemical Engineering curriculum sheets, https://dche.uplb.edu.ph/curriculum-details-bs-che/",
        "note": "165 units in all.",
        "majorCourses": [
          {
            "code": "CHE 10",
            "title": "Introduction to Chemical Engineering Profession",
            "units": 1,
            "year": 1,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "CHEM 18",
            "title": "University Chemistry",
            "units": 3,
            "year": 1,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "CHEM 18.1",
            "title": "University Chemistry Laboratory",
            "units": 2,
            "year": 1,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "MATH 27",
            "title": "Analytic Geometry and Calculus II",
            "units": 3,
            "year": 1,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "PHYS 51",
            "title": "Elements of Physics",
            "units": 4,
            "year": 1,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "PHYS 51.1",
            "title": "Elements of Physics Laboratory",
            "units": 1,
            "year": 1,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "MCB 11",
            "title": "Biology and Applications of Microorganisms",
            "units": 3,
            "year": 1,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "PI 10",
            "title": "The Life and Works of Jose Rizal",
            "units": 3,
            "year": 1,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "CHEM 32",
            "title": "Quantitative Inorganic Analysis",
            "units": 3,
            "year": 1,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "CHEM 32.1",
            "title": "Quantitative Inorganic Analysis Laboratory",
            "units": 2,
            "year": 1,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "CHEM 40",
            "title": "Basic Organic Chemistry",
            "units": 4,
            "year": 1,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "CHEM 40.1",
            "title": "Basic Organic Chemistry Laboratory",
            "units": 1,
            "year": 1,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "MATH 28",
            "title": "Analytic Geometry and Calculus III",
            "units": 3,
            "year": 1,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "ARTS 1",
            "title": "Critical Perspectives in the Arts",
            "units": 3,
            "year": 1,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "STS 1",
            "title": "Science, Technology and Society",
            "units": 3,
            "year": 1,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "CHE 30",
            "title": "Fundamentals of Chemical Engineering",
            "units": 4,
            "year": 2,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "ENSC 11",
            "title": "Statics of Rigid Bodies",
            "units": 3,
            "year": 2,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "ENSC 10.1",
            "title": "Engineering Graphics Laboratory",
            "units": 2,
            "year": 2,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "EE 1",
            "title": "Basic Electrical Engineering",
            "units": 3,
            "year": 2,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "CHEM 160",
            "title": "Introductory Biochemistry",
            "units": 3,
            "year": 2,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "CHEM 111",
            "title": "Physical Chemistry I",
            "units": 3,
            "year": 2,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "KAS 1",
            "title": "Kasaysayan ng Pilipinas",
            "units": 3,
            "year": 2,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "CHE 32",
            "title": "Industrial Stoichiometry",
            "units": 3,
            "year": 2,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "FPPS 111",
            "title": "Wood and Fiber Anatomy",
            "units": 3,
            "year": 2,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "FPPS 131",
            "title": "Wood Chemistry I",
            "units": 3,
            "year": 2,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "ENSC 12",
            "title": "Dynamics of Rigid Bodies",
            "units": 3,
            "year": 2,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "ENSC 21",
            "title": "Mathematical Methods in Engineering",
            "units": 3,
            "year": 2,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "CHEM 111.1",
            "title": "Physical Chemistry I Laboratory",
            "units": 2,
            "year": 2,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "CHEM 112",
            "title": "Physical Chemistry II",
            "units": 3,
            "year": 2,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "CHE 142",
            "title": "Chemical Engineering Thermodynamics I",
            "units": 3,
            "year": 3,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "CHE 147",
            "title": "Application of Fluid Dynamics in Chemical Engineering",
            "units": 3,
            "year": 3,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "CHE 149",
            "title": "Transport Phenomena",
            "units": 3,
            "year": 3,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "CHE 152",
            "title": "Separation Processes",
            "units": 3,
            "year": 3,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "FPPS 132",
            "title": "Pulp and Paper Technology",
            "units": 3,
            "year": 3,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "FPPS 132.1",
            "title": "Pulp and Paper Laboratory",
            "units": 2,
            "year": 3,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "ENSC 13",
            "title": "Strength of Materials",
            "units": 3,
            "year": 3,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "ENSC 26",
            "title": "Computer Applications in Engineering",
            "units": 3,
            "year": 3,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "CHE 143",
            "title": "Chemical Engineering Thermodynamics II",
            "units": 3,
            "year": 3,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "CHE 145",
            "title": "Chemical Reaction Engineering",
            "units": 3,
            "year": 3,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "CHE 153",
            "title": "Transfer Operations I",
            "units": 3,
            "year": 3,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "CHE 154",
            "title": "Transfer Operations II",
            "units": 3,
            "year": 3,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "PPT 170",
            "title": "Instrumentation and Process Control for the Pulp and Paper Industry",
            "units": 3,
            "year": 3,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "COMM 10",
            "title": "Critical Perspectives in Communication",
            "units": 3,
            "year": 3,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "PPT 198",
            "title": "Internship",
            "units": 3,
            "year": 3,
            "sem": "midyear",
            "prereqs": []
          },
          {
            "code": "CHE 157.1",
            "title": "Chemical Engineering Unit Operations Laboratory",
            "units": 2,
            "year": 4,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "CHE 185",
            "title": "Chemical Engineering Laws, Ethics, Specifications and Contracts",
            "units": 2,
            "year": 4,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "CHE 192",
            "title": "Chemical Process Equipment Design",
            "units": 3,
            "year": 4,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "PPT 188",
            "title": "Environmental Technology for the Pulp and Paper Industry",
            "units": 3,
            "year": 4,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "PPT 200",
            "title": "Undergraduate Thesis",
            "units": 3,
            "year": 4,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "ENG 10",
            "title": "Writing of Scientific Papers",
            "units": 3,
            "year": 4,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "STAT 168",
            "title": "Response Surface Methodology",
            "units": 3,
            "year": 4,
            "sem": "1",
            "prereqs": []
          },
          {
            "code": "PPT 193",
            "title": "Pulp and Paper Plant Design",
            "units": 3,
            "year": 4,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "PPT 199",
            "title": "Undergraduate Seminar in Pulp and Paper",
            "units": 1,
            "year": 4,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "PPT 200 (2)",
            "title": "Undergraduate Thesis",
            "units": 3,
            "year": 4,
            "sem": "2",
            "prereqs": [
              "PPT 200"
            ]
          },
          {
            "code": "FPPS 183",
            "title": "Engineering Economic Analysis",
            "units": 3,
            "year": 4,
            "sem": "2",
            "prereqs": []
          },
          {
            "code": "ETHICS 1",
            "title": "Ethics and Moral Reasoning in Everyday Life",
            "units": 3,
            "year": 4,
            "sem": "2",
            "prereqs": []
          }
        ]
      }
    },
    "requiredCodes": [
      "CHE 10",
      "CHEM 18",
      "MATH 27",
      "PHYS 51",
      "PHYS 51.1",
      "PI 10",
      "CHEM 18.1",
      "MCB 11",
      "ENSC 11",
      "MATH 28",
      "KAS 1",
      "STS 1",
      "ARTS 1",
      "CHE 30",
      "ENSC 10.1",
      "EE 1",
      "CHEM 32",
      "CHEM 32.1",
      "CHEM 40",
      "CHEM 40.1",
      "ENSC 26",
      "CHE 32",
      "ENSC 12",
      "ENSC 21",
      "CHEM 111",
      "CHEM 160",
      "CHE 142",
      "CHE 147",
      "CHE 149",
      "CHE 152",
      "CHEM 112",
      "STAT 168",
      "COMM 10",
      "CHE 143",
      "CHE 145",
      "CHE 153",
      "CHE 154",
      "ENSC 13",
      "CHEM 111.1",
      "ENG 10",
      "CHE 198",
      "CHE 157.1",
      "CHE 191",
      "CHE 192",
      "CHE 200",
      "CHE 172",
      "CHE 180",
      "CHE 170",
      "CHE 185",
      "CHE 193",
      "CHE 199",
      "ETHICS 1"
    ]
  },
  "BSCE": {
    "code": "BSCE",
    "name": "BS Civil Engineering",
    "college": "CEAT",
    "collegeName": "College of Engineering and Agro-Industrial Technology",
    "available": true,
    "totalUnitsRequired": 160,
    "geCoursesRequired": 9,
    "hkCoursesRequired": 4,
    "nstpCoursesRequired": 2,
    "majorCourses": [
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CE 10",
        "title": "Fundamentals of Civil Engineering",
        "units": 1,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "HIST 1 / KAS 1",
        "title": "Philippine History",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 27",
        "title": "Analytic Geometry and Calculus II",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 71",
        "title": "University Physics I",
        "units": 4,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 71.1",
        "title": "University Physics I Laboratory",
        "units": 1,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ENSC 10.1",
        "title": "Engineering Graphics Laboratory",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ENSC 11",
        "title": "Statics of Rigid Bodies",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MATH 28",
        "title": "Analytic Geometry and Calculus III",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PHYS 72",
        "title": "University Physics II",
        "units": 4,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PHYS 72.1",
        "title": "University Physics II Laboratory",
        "units": 1,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STS 1",
        "title": "Science, Technology and Society",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "HK 11",
        "title": "Wellness and Basic Injury Management",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "EE 1",
        "title": "Basic Electrical Engineering",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ENSC 12",
        "title": "Dynamics of Rigid Bodies",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ENSC 13",
        "title": "Strength of Materials",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ENSC 21",
        "title": "Mathematical Methods in Engineering",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STAT 101",
        "title": "Statistical Methods",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "ABE 48",
        "title": "Fundamentals of Surveying",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 12",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "NSTP 1",
        "title": "National Service Training Program I",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 18",
        "title": "University Chemistry",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 18.1",
        "title": "University Chemistry Laboratory",
        "units": 2,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CE 120",
        "title": "Higher Surveying",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CE 131",
        "title": "Structural Analysis I",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ENSC 16",
        "title": "Fluid Mechanics",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PI 10",
        "title": "The Life, Works, and Writings of Rizal",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 12 (2)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "NSTP 2",
        "title": "National Service Training Program II",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ABE 57",
        "title": "Field Hydrology",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CE 121",
        "title": "Transportation Engineering I",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CE 132",
        "title": "Structural Analysis II",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CE 133",
        "title": "Design of Timber Members",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CE 151",
        "title": "Sanitary Engineering I",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CE 170",
        "title": "Geotechnical Engineering",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FPPS 183",
        "title": "Engineering Economic Analysis",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 12 (3)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CE 122",
        "title": "Transportation Engineering II",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CE 134",
        "title": "Design of Reinforced Concrete Members",
        "units": 4,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CE 152",
        "title": "Sanitary Engineering II",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CE 161",
        "title": "Construction Materials and Testing",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CE 163",
        "title": "Civil Engineering Laws, Contracts and Ethics",
        "units": 2,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ENSC 16.1",
        "title": "Fluid Mechanics Laboratory",
        "units": 2,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "IE 184",
        "title": "Project Development and Management",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CE 198",
        "title": "Internship",
        "units": 3,
        "year": 3,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "CE 135",
        "title": "Design of Steel Members",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CE 137",
        "title": "Structural Dynamics and Earthquake Engineering",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CE 141",
        "title": "Hydraulic Engineering",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CE 164",
        "title": "Construction Project Planning and Management",
        "units": 4,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CE 171",
        "title": "Foundation Engineering",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CE 200 / CE 200B",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ABE 67",
        "title": "Irrigation and Drainage Engineering",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CE 197",
        "title": "Civil Engineering Project Integration",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CE 199",
        "title": "Seminar",
        "units": 1,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CE 200 / CE 200B",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ENG 10",
        "title": "Writing of Scientific Papers",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ENSC 26",
        "title": "Computer Applications in Engineering",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      }
    ],
    "requiredCodes": [
      "ARTS 1",
      "CE 10",
      "KAS 1",
      "MATH 27",
      "PHYS 71",
      "PHYS 71.1",
      "ENSC 10.1",
      "ENSC 11",
      "MATH 28",
      "PHYS 72",
      "PHYS 72.1",
      "STS 1",
      "EE 1",
      "ENSC 12",
      "ENSC 13",
      "ENSC 21",
      "STAT 101",
      "ABE 48",
      "CHEM 18",
      "CHEM 18.1",
      "CE 120",
      "CE 131",
      "ENSC 16",
      "ETHICS 1",
      "PI 10",
      "ABE 57",
      "CE 121",
      "CE 132",
      "CE 133",
      "CE 151",
      "CE 170",
      "FPPS 183",
      "CE 122",
      "CE 134",
      "CE 152",
      "CE 161",
      "CE 163",
      "ENSC 16.1",
      "IE 184",
      "CE 198",
      "CE 135",
      "CE 137",
      "CE 141",
      "CE 164",
      "CE 171",
      "CE 200",
      "ABE 67",
      "CE 197",
      "CE 199",
      "COMM 10",
      "ENG 10",
      "ENSC 26"
    ]
  },
  "BSEE": {
    "code": "BSEE",
    "name": "BS Electrical Engineering",
    "college": "CEAT",
    "collegeName": "College of Engineering and Agro-Industrial Technology",
    "available": true,
    "totalUnitsRequired": 159,
    "geCoursesRequired": 9,
    "hkCoursesRequired": 4,
    "nstpCoursesRequired": 2,
    "specializationLabel": "Specialization",
    "specializationWhen": "Specialization courses are taken in 4th year; students usually pick by 3rd year.",
    "specializations": {
      "power": {
        "name": "Power Engineering",
        "source": "UPLB catalog, College of Engineering and Agro-Industrial Technology, page 103 and page 123",
        "pools": [
          {
            "name": "Specialization",
            "slots": [
              "MAJ 1",
              "MAJ 2",
              "MAJ 3"
            ],
            "courses": [
              "EE 161",
              "EE 162",
              "EE 163",
              "EE 177"
            ]
          }
        ]
      },
      "electronics": {
        "name": "Electronics Engineering",
        "source": "UPLB catalog, College of Engineering and Agro-Industrial Technology, page 103 and page 123",
        "pools": [
          {
            "name": "Specialization",
            "slots": [
              "MAJ 1",
              "MAJ 2",
              "MAJ 3"
            ],
            "courses": [
              "EE 177",
              "EE 186",
              "EE 187",
              "EE 188"
            ]
          }
        ]
      },
      "computer": {
        "name": "Computer Engineering",
        "source": "UPLB catalog, College of Engineering and Agro-Industrial Technology, page 103 and page 123",
        "note": "EE 176 is 4 units.",
        "pools": [
          {
            "name": "Specialization",
            "slots": [
              "MAJ 1",
              "MAJ 2",
              "MAJ 3"
            ],
            "courses": [
              "EE 175",
              "EE 176",
              "EE 187",
              "EE 188"
            ]
          }
        ]
      }
    },
    "majorCourses": [
      {
        "code": "MATH 27",
        "title": "Analytic Geometry and Calculus II",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 71",
        "title": "University Physics I",
        "units": 4,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 71.1",
        "title": "University Physics I Laboratory",
        "units": 1,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "EE 30",
        "title": "Introduction to Electrical Engineering",
        "units": 1,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PI 10",
        "title": "The Life and Works of Jose Rizal",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 11",
        "title": "Wellness and Basic Injury Management",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "NSTP 1",
        "title": "National Service Training Program I",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 28",
        "title": "Analytic Geometry and Calculus III",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PHYS 72",
        "title": "University Physics II",
        "units": 4,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PHYS 72.1",
        "title": "University Physics II Laboratory",
        "units": 1,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ENSC 10.1",
        "title": "Engineering Graphics Laboratory",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ENSC 11",
        "title": "Statics of Rigid Bodies",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "HK 12",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "NSTP 2",
        "title": "National Service Training Program II",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "EE 40",
        "title": "Fundamentals of Electrical Engineering I",
        "units": 4,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "EE 45",
        "title": "Fundamentals of Engineering Electromagnetics",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ENSC 12",
        "title": "Dynamics of Rigid Bodies",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ENSC 14A",
        "title": "Engineering Thermodynamics and Heat Transfer",
        "units": 5,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ENSC 21",
        "title": "Mathematical Methods in Engineering",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STS 1",
        "title": "Science, Technology, and Society",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 12 (2)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "EE 50",
        "title": "Fundamentals of Electrical Engineering II",
        "units": 4,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "EE 51",
        "title": "Electromechanical Energy Conversion for DC",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "EE 55",
        "title": "Semiconductor Devices",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ENSC 26",
        "title": "Computer Applications in Engineering",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "KAS 1 / HIST 1",
        "title": "Kasaysayan ng Pilipinas / Philippine History",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "HK 12 (3)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "EE 60",
        "title": "Signals and Systems",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "EE 65",
        "title": "Electronic Circuits",
        "units": 4,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "EE 61",
        "title": "Electromechanical Energy Conversion for AC",
        "units": 4,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "EE 62",
        "title": "Principles of Power Systems",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "EE 66",
        "title": "Signals and Noise in Electrical Engineering Networks",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ENG 10",
        "title": "Writing of Scientific Papers",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "EE 70",
        "title": "Instrumentation Engineering",
        "units": 4,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "EE 75",
        "title": "Digital Electronics",
        "units": 4,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "EE 71",
        "title": "Analysis of Power Systems",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "EE 79",
        "title": "Electrical Engineering Law, Ethics, and Contracts",
        "units": 1,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FPPS 183",
        "title": "Engineering Economic Analysis",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "IE 184",
        "title": "Project Development and Management",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "EE 199",
        "title": "Undergraduate Seminar",
        "units": 1,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "EE 198",
        "title": "Internship",
        "units": 3,
        "year": 3,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "EE 85",
        "title": "Industrial Electronics",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "EE 80",
        "title": "Control Systems Analysis",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "EE 86",
        "title": "Electronic Communication Systems I",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "EE 81",
        "title": "Maintenance of Electrical Equipment and Devices",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "EE 200 / EE 200B / EE 200C",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MAJ 1",
        "title": "Specialization Course",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "EE 200 / EE 200B / EE 200C",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MAJ 2",
        "title": "Specialization Course",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MAJ 3",
        "title": "Specialization Course",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "FE 1",
        "title": "Elective",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "FE 2",
        "title": "Elective",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "EE 91",
        "title": "Electrical System Design, Planning, and Estimation",
        "units": 4,
        "year": 4,
        "sem": "2",
        "prereqs": []
      }
    ],
    "requiredCodes": [
      "MATH 27",
      "PHYS 71",
      "PHYS 71.1",
      "EE 30",
      "PI 10",
      "ARTS 1",
      "ETHICS 1",
      "MATH 28",
      "PHYS 72",
      "PHYS 72.1",
      "ENSC 10.1",
      "ENSC 11",
      "EE 40",
      "EE 45",
      "ENSC 12",
      "ENSC 14A",
      "ENSC 21",
      "STS 1",
      "EE 50",
      "EE 51",
      "EE 55",
      "ENSC 26",
      "KAS 1",
      "EE 60",
      "EE 65",
      "EE 61",
      "EE 62",
      "EE 66",
      "ENG 10",
      "EE 70",
      "EE 75",
      "EE 71",
      "EE 79",
      "FPPS 183",
      "IE 184",
      "EE 199",
      "EE 198",
      "EE 85",
      "EE 80",
      "EE 86",
      "EE 81",
      "COMM 10",
      "EE 200",
      "EE 91"
    ]
  },
  "BSIE": {
    "code": "BSIE",
    "name": "BS Industrial Engineering",
    "college": "CEAT",
    "collegeName": "College of Engineering and Agro-Industrial Technology",
    "available": true,
    "totalUnitsRequired": 160,
    "geCoursesRequired": 9,
    "hkCoursesRequired": 4,
    "nstpCoursesRequired": 2,
    "majorCourses": [
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STS 1",
        "title": "Science, Technology, and Society",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 27",
        "title": "Analytic Geometry and Calculus II",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "IE 10",
        "title": "Foundations of Industrial Engineering",
        "units": 1,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 51",
        "title": "Elements of Physics",
        "units": 4,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 51.1",
        "title": "Elements of Physics Laboratory",
        "units": 1,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 18",
        "title": "University Chemistry",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 18.1",
        "title": "University Chemistry Laboratory",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 11",
        "title": "Wellness and Basic Injury Management",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "NSTP 1",
        "title": "National Service Training Program I",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ENSC 11",
        "title": "Statics of Rigid Bodies",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MATH 28",
        "title": "Analytic Geometry and Calculus III",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "IE 31",
        "title": "Industrial Organization and Management",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "IE 21",
        "title": "Industrial Processes",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STAT 101",
        "title": "Statistical Methods",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "KAS 1 / HIST 1",
        "title": "Kasaysayan ng Pilipinas / Philippine History",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "HK 12",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "NSTP 2",
        "title": "National Service Training Program II",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PI 10",
        "title": "The Life and Works of Jose Rizal",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ENSC 21",
        "title": "Mathematical Methods in Engineering",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "IE 141",
        "title": "Operations Research I",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "IE 132",
        "title": "Methods of Engineering",
        "units": 5,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "IE 125",
        "title": "Industrial Quality Control",
        "units": 5,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 12 (2)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "IE 142",
        "title": "Operations Research II",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ENSC 12",
        "title": "Dynamics of Rigid Bodies",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ENSC 10.1",
        "title": "Engineering Graphics Laboratory",
        "units": 2,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "IE 151",
        "title": "Production Systems",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "IE 150",
        "title": "Systems Evaluation",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MGT 111",
        "title": "Principles of Accounting",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 12 (3)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "IE 198",
        "title": "Internship",
        "units": 3,
        "year": 2,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "ENSC 13",
        "title": "Strength of Materials",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "IE 143",
        "title": "Stochastic Processes in Industrial Engineering",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ABE 43",
        "title": "Engineering Shop",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "IE 152",
        "title": "Manufacturing Planning and Design",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ENSC 26",
        "title": "Computer Applications in Engineering",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "IE 134",
        "title": "Ergonomics",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ENSC 16",
        "title": "Fluid Mechanics",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ENSC 14A",
        "title": "Engineering Thermodynamics and Heat Transfer",
        "units": 5,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "IE 144",
        "title": "Systems Simulation",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "IE 184",
        "title": "Project Development and Management",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "IE 164",
        "title": "Information Systems I",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "IE 136",
        "title": "Industrial Safety and Health",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MAJ 1",
        "title": "Technical Cognate",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "IE 191",
          "CHE 180",
          "MGT 131",
          "MGT 133",
          "CMSC 21",
          "CMSC 22"
        ]
      },
      {
        "code": "ENG 10",
        "title": "Writing of Scientific Papers",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "IE 158",
        "title": "Supply Chain Engineering",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "IE 165",
        "title": "Information Systems II",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "IE 185",
        "title": "Industrial Systems Design",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "IE 199",
        "title": "Undergraduate Seminar",
        "units": 1,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "IE 200 / IE 200B / IE 200C",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MAJ 2",
        "title": "Technical Cognate",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "IE 191",
          "CHE 180",
          "MGT 131",
          "MGT 133",
          "CMSC 21",
          "CMSC 22"
        ]
      },
      {
        "code": "IE 90",
        "title": "Ethics for Industrial Engineers",
        "units": 2,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "EE 1",
        "title": "Basic Electrical Engineering",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "IE 200 / IE 200B / IE 200C",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      }
    ],
    "requiredCodes": [
      "ARTS 1",
      "STS 1",
      "MATH 27",
      "IE 10",
      "PHYS 51",
      "PHYS 51.1",
      "CHEM 18",
      "CHEM 18.1",
      "ENSC 11",
      "MATH 28",
      "IE 31",
      "IE 21",
      "STAT 101",
      "KAS 1",
      "PI 10",
      "ENSC 21",
      "IE 141",
      "IE 132",
      "IE 125",
      "ETHICS 1",
      "IE 142",
      "ENSC 12",
      "ENSC 10.1",
      "IE 151",
      "IE 150",
      "MGT 111",
      "IE 198",
      "ENSC 13",
      "IE 143",
      "ABE 43",
      "IE 152",
      "ENSC 26",
      "IE 134",
      "ENSC 16",
      "ENSC 14A",
      "IE 144",
      "IE 184",
      "IE 164",
      "IE 136",
      "ENG 10",
      "IE 158",
      "IE 165",
      "IE 185",
      "IE 199",
      "IE 200",
      "IE 90",
      "COMM 10",
      "EE 1"
    ]
  },
  "BSME": {
    "code": "BSME",
    "name": "BS Mechanical Engineering",
    "college": "CEAT",
    "collegeName": "College of Engineering and Agro-Industrial Technology",
    "available": true,
    "totalUnitsRequired": 161,
    "geCoursesRequired": 9,
    "hkCoursesRequired": 4,
    "nstpCoursesRequired": 2,
    "majorCourses": [
      {
        "code": "KAS 1 / HIST 1",
        "title": "Kasaysayan ng Pilipinas / Philippine History",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ME 10",
        "title": "Introduction to Mechanical Engineering",
        "units": 1,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ENSC 10.1",
        "title": "Engineering Graphics Laboratory",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 18",
        "title": "University Chemistry",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 18.1",
        "title": "University Chemistry Laboratory",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 27",
        "title": "Analytic Geometry and Calculus II",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 71",
        "title": "University Physics I",
        "units": 4,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 71.1",
        "title": "University Physics I Laboratory",
        "units": 1,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 11",
        "title": "Wellness and Basic Injury Management",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "EE 1",
        "title": "Basic Electrical Engineering",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PI 10",
        "title": "The Life, Works, and Writings of Rizal",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ENSC 11",
        "title": "Statics of Rigid Bodies",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MATH 28",
        "title": "Analytic Geometry and Calculus III",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "IE 31",
        "title": "Industrial Organization and Management",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ME 43",
        "title": "ME 43",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "NSTP 1",
        "title": "National Service Training Program I",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 12",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "EE 2",
        "title": "Basic Electronics Engineering",
        "units": 4,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ENSC 12",
        "title": "Dynamics of Rigid Bodies",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ENSC 13",
        "title": "Strength of Materials",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ENSC 14",
        "title": "Basic Thermodynamics",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ME 113",
        "title": "ME 113",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "NSTP 2",
        "title": "National Service Training Program II",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 12 (2)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "EE 3",
        "title": "Basic Electrical Machines",
        "units": 4,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ENSC 15",
        "title": "Fundamentals of Heat Transfer",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ENSC 16",
        "title": "Fluid Mechanics",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ENSC 21",
        "title": "Mathematical Methods in Engineering",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ME 45",
        "title": "Analysis of Machine Elements",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ME 70",
        "title": "Mechanical Engineering Thermodynamics",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 12 (3)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STS 1",
        "title": "Science, Technology and Society",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "IE 150",
        "title": "Systems Evaluation",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ME 53",
        "title": "ME 53",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ME 160",
        "title": "Mechanical Vibrations",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ME 171",
        "title": "Fluid Machinery",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ME 172",
        "title": "Combustion Engineering",
        "units": 2,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ME 175",
        "title": "Refrigeration Systems",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ENG 10",
        "title": "Writing of Scientific Papers",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ENSC 26",
        "title": "Computer Applications in Engineering",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ME 154",
        "title": "Design of Machinery",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ME 173.1",
        "title": "Mechanical Engineering Laboratory I",
        "units": 1,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ME 176",
        "title": "Air Conditioning and Ventilation Systems",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "IE 184",
        "title": "Project Development and Management",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ME 198",
        "title": "Internship",
        "units": 3,
        "year": 3,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "EE 28",
        "title": "Introduction to Control Systems",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STAT 101",
        "title": "Statistical Methods",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ME 90",
        "title": "Mechanical Engineering Laws, Ethics, Codes and Standards",
        "units": 2,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ME 174.1",
        "title": "Mechanical Engineering Laboratory II",
        "units": 2,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ME 199",
        "title": "Undergraduate Seminar",
        "units": 1,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ME 200 / ME 200B / ME 200C",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "ME 181",
        "title": "Industrial Plant Engineering and Design",
        "units": 4,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ME 182",
        "title": "Power Plant Engineering and Design",
        "units": 4,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ME 200 / ME 200B / ME 200C",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FE 1",
        "title": "Elective",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      }
    ],
    "requiredCodes": [
      "KAS 1",
      "ME 10",
      "ENSC 10.1",
      "CHEM 18",
      "CHEM 18.1",
      "MATH 27",
      "PHYS 71",
      "PHYS 71.1",
      "ARTS 1",
      "EE 1",
      "PI 10",
      "ENSC 11",
      "MATH 28",
      "IE 31",
      "ABE 43",
      "ETHICS 1",
      "EE 2",
      "ENSC 12",
      "ENSC 13",
      "ENSC 14",
      "AMPE 113",
      "EE 3",
      "ENSC 15",
      "ENSC 16",
      "ENSC 21",
      "ME 45",
      "ME 70",
      "STS 1",
      "IE 150",
      "ABE 53",
      "ME 160",
      "ME 171",
      "ME 172",
      "ME 175",
      "COMM 10",
      "ENG 10",
      "ENSC 26",
      "ME 154",
      "ME 173.1",
      "ME 176",
      "IE 184",
      "ME 198",
      "EE 28",
      "STAT 101",
      "ME 90",
      "ME 174.1",
      "ME 199",
      "ME 200",
      "ME 181",
      "ME 182"
    ]
  },
  "BSMATE": {
    "code": "BSMATE",
    "name": "BS Materials Engineering",
    "college": "CEAT",
    "collegeName": "College of Engineering and Agro-Industrial Technology",
    "available": true,
    "totalUnitsRequired": 159,
    "geCoursesRequired": 9,
    "tracks": null,
    "defaultTrack": null,
    "majorCourses": [
      {
        "code": "KAS 1",
        "title": "Kasaysayan ng Pilipinas/Philippine History",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 27",
        "title": "Analytic Geometry and Calculus II",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 71",
        "title": "University Physics I",
        "units": 4,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 71.1",
        "title": "University Physics I Laboratory",
        "units": 1,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 18",
        "title": "University Chemistry",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 18.1",
        "title": "University Chemistry Laboratory",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATE 10",
        "title": "Introduction to Materials Engineering",
        "units": 1,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MATH 28",
        "title": "Analytic Geometry and Calculus III",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 40",
        "title": "Basic Organic Chemistry",
        "units": 4,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 40.1",
        "title": "Basic Organic Chemistry Laboratory",
        "units": 1,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ENSC 10.1",
        "title": "Engineering Graphics Laboratory",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ENSC 11",
        "title": "Statics of Rigid Bodies",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "EE 1",
        "title": "Basic Electrical Engineering",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MATE 21",
        "title": "Structure-Property Relationship of Materials I",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [
          "CHEM 18",
          "PHYS 71"
        ]
      },
      {
        "code": "PHYS 72",
        "title": "University Physics II",
        "units": 4,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PHYS 72.1",
        "title": "University Physics II Laboratory",
        "units": 1,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 32",
        "title": "Quantitative Inorganic Analysis",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 32.1",
        "title": "Quantitative Inorganic Analysis Laboratory",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ENSC 13",
        "title": "Strength of Materials",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ENSC 21",
        "title": "Mathematical Methods in Engineering",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATE 101",
        "title": "Thermodynamics of Materials",
        "units": 4,
        "year": 2,
        "sem": "1",
        "prereqs": [
          "MATE 21"
        ]
      },
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MATE 22",
        "title": "Structure-Property Relationship of Materials II",
        "units": 4,
        "year": 2,
        "sem": "2",
        "prereqs": [
          "MATE 21",
          "ENSC 13",
          "ENSC 21"
        ]
      },
      {
        "code": "MATE 23",
        "title": "Structure-Property Relationship of Materials III",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [
          "MATE 21",
          "PHYS 72"
        ]
      },
      {
        "code": "MATE 103",
        "title": "Rate Processes in Materials Engineering",
        "units": 4,
        "year": 2,
        "sem": "2",
        "prereqs": [
          "MATE 101",
          "ENSC 21"
        ]
      },
      {
        "code": "ENSC 12",
        "title": "Dynamics of Rigid Bodies",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "EE 2",
        "title": "Basic Electronics Engineering",
        "units": 4,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STS 1",
        "title": "Science, Technology and Society",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ENSC 16",
        "title": "Fluid Mechanics",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ENSC 26",
        "title": "Computer Applications in Engineering",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "IE 150",
        "title": "Systems Evaluation",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STAT 162",
        "title": "Experimental Designs",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATE 105",
        "title": "Materials Analysis and Testing",
        "units": 4,
        "year": 3,
        "sem": "1",
        "prereqs": [
          "CHEM 32",
          "MATE 22",
          "MATE 23"
        ]
      },
      {
        "code": "IE 184",
        "title": "Project Management and Development",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MATE 165",
        "title": "Materials Synthesis and Processing",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [
          "CHEM 40",
          "MATE 103",
          "MATE 105"
        ]
      },
      {
        "code": "MATE 165.1",
        "title": "Materials Synthesis and Processing Laboratory",
        "units": 2,
        "year": 3,
        "sem": "2",
        "prereqs": [
          "STAT 162"
        ]
      },
      {
        "code": "MATE 175",
        "title": "Materials Fabrication",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [
          "MATE 103",
          "ENSC 16"
        ]
      },
      {
        "code": "MATE 175.1",
        "title": "Materials Fabrication Laboratory",
        "units": 2,
        "year": 3,
        "sem": "2",
        "prereqs": [
          "STAT 162"
        ]
      },
      {
        "code": "MATE 199",
        "title": "Undergraduate Seminar",
        "units": 1,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MATE 198",
        "title": "Internship",
        "units": 3,
        "year": 3,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "ENG 10",
        "title": "Writing of Scientific Papers",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATE 171",
        "title": "Degradation of Materials",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATE 194",
        "title": "Materials Selection and Design",
        "units": 5,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MAJ 1",
        "title": "Elective (MatE)",
        "allow": ["MATE"],
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MATE 200",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PI 10",
        "title": "The Life and Works of Jose Rizal",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MATE 90",
        "title": "Laws and Ethics for Materials Engineers",
        "units": 2,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MATE 173",
        "title": "Forensic Engineering in Materials",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [
          "MATE 171"
        ]
      },
      {
        "code": "MAJ 2",
        "title": "Elective (MatE)",
        "allow": ["MATE"],
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MATE 200 (2)",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [
          "MATE 200"
        ]
      }
    ],
    "requiredCodes": [
      "KAS 1",
      "COMM 10",
      "MATH 27",
      "PHYS 71",
      "PHYS 71.1",
      "CHEM 18",
      "CHEM 18.1",
      "MATE 10",
      "ARTS 1",
      "MATH 28",
      "CHEM 40",
      "CHEM 40.1",
      "ENSC 10.1",
      "ENSC 11",
      "EE 1",
      "MATE 21",
      "PHYS 72",
      "PHYS 72.1",
      "CHEM 32",
      "CHEM 32.1",
      "ENSC 13",
      "ENSC 21",
      "MATE 101",
      "ETHICS 1",
      "MATE 22",
      "MATE 23",
      "MATE 103",
      "ENSC 12",
      "EE 2",
      "STS 1",
      "ENSC 16",
      "ENSC 26",
      "IE 150",
      "STAT 162",
      "MATE 105",
      "IE 184",
      "MATE 165",
      "MATE 165.1",
      "MATE 175",
      "MATE 175.1",
      "MATE 199",
      "MATE 198",
      "ENG 10",
      "MATE 171",
      "MATE 194",
      "MATE 200",
      "PI 10",
      "MATE 90",
      "MATE 173"
    ],
    "hkCoursesRequired": 4,
    "nstpCoursesRequired": 2
  },
  "BSECON": {
    "code": "BSECON",
    "name": "BS Economics",
    "college": "CEM",
    "collegeName": "College of Economics and Management",
    "available": true,
    "totalUnitsRequired": 135,
    "geCoursesRequired": 9,
    "hkCoursesRequired": 4,
    "nstpCoursesRequired": 2,
    "specializationLabel": "Specialization",
    "specializationWhen": "Specialization courses start in 3rd year 2nd sem.",
    "specializations": {
      "development": {
        "name": "Development Economics",
        "source": "UPLB catalog, College of Economics and Management, page 97",
        "note": "Up to two mandatory courses of the other field can count as specialization electives.",
        "pools": [
          {
            "name": "Mandatory specialization course",
            "slots": [
              "MAJ 3",
              "MAJ 5",
              "MAJ 6"
            ],
            "courses": [
              "ECON 134",
              "ECON 155",
              "ECON 181"
            ]
          },
          {
            "name": "Specialization elective",
            "slots": [
              "MAJ 4",
              "MAJ 7",
              "MAJ 8"
            ],
            "courses": [
              "AAE 110",
              "AAE 145",
              "AAE 171",
              "AAE 150",
              "AAE 151",
              "AGRS 115",
              "COST 110",
              "ECON 106",
              "ECON 191",
              "FRM 110",
              "FRM 184",
              "MGT 131",
              "SFFG 120",
              "SFFG 133",
              "SFFG 152",
              "ECON 166",
              "ECON 172",
              "ECON 176"
            ]
          }
        ]
      },
      "environmental": {
        "name": "Environmental Economics",
        "source": "UPLB catalog, College of Economics and Management, page 97",
        "note": "Up to two mandatory courses of the other field can count as specialization electives.",
        "pools": [
          {
            "name": "Mandatory specialization course",
            "slots": [
              "MAJ 3",
              "MAJ 5",
              "MAJ 6"
            ],
            "courses": [
              "ECON 166",
              "ECON 172",
              "ECON 176"
            ]
          },
          {
            "name": "Specialization elective",
            "slots": [
              "MAJ 4",
              "MAJ 7",
              "MAJ 8"
            ],
            "courses": [
              "AAE 110",
              "AAE 145",
              "AAE 171",
              "AAE 150",
              "AAE 151",
              "AGRS 115",
              "COST 110",
              "ECON 106",
              "ECON 191",
              "FRM 110",
              "FRM 184",
              "MGT 131",
              "SFFG 120",
              "SFFG 133",
              "SFFG 152",
              "ECON 134",
              "ECON 155",
              "ECON 181"
            ]
          }
        ]
      }
    },
    "majorCourses": [
      {
        "code": "KAS 1 / HIST 1",
        "title": "Kasaysayan ng Pilipinas / Philippine History",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STS 1",
        "title": "Science, Technology, and Society",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 25",
        "title": "Fundamental Calculus",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ECON 11",
        "title": "General Economics",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 11",
        "title": "Wellness and Basic Injury Management",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "MGT 101",
        "title": "Concepts and Dynamics of Management",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "COST 10",
        "title": "Introduction to Collective Action",
        "units": 1,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ECON 101",
        "title": "Intermediate Macroeconomic Theory",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ECON 102",
        "title": "Intermediate Microeconomic Theory",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 12",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "FE 1",
        "title": "Language Elective",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "FRCH",
          "JAP",
          "SPAN"
        ]
      },
      {
        "code": "PI 10",
        "title": "The Life and Works of Jose Rizal",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ECON 103",
        "title": "Introduction to Growth Theory and Open Economy Macroeconomics",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ECON 104",
        "title": "Introduction to Factor Market Analysis, General Equilibrium and Welfare Economics",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STAT 101",
        "title": "Statistical Methods",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "NSTP 1",
        "title": "National Service Training Program I",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 12 (2)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FE 2",
        "title": "Language Elective",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "FRCH",
          "JAP",
          "SPAN"
        ]
      },
      {
        "code": "MGT 111",
        "title": "Principles of Accounting",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ECON 130",
        "title": "Elements of Mathematical Economics",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ECON 137",
        "title": "Introduction to Econometrics",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 12 (3)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "NSTP 2",
        "title": "National Service Training Program II",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ECON 115",
        "title": "Philippine Economic History",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ECON 121",
        "title": "Money and Banking",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ECON 138",
        "title": "Intermediate Econometrics",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ECON 170",
        "title": "Intermediate Environmental Economics",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ECON 175",
        "title": "Benefit Cost Analysis",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MGT 115",
        "title": "Introduction to Financial Management",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ENG 10",
        "title": "Writing of Scientific Papers",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ECON 141",
        "title": "International Economics",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ECON 151",
        "title": "Public Economics",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MAJ 1",
        "title": "Specialization Course. Mandatory",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MAJ 2",
        "title": "Specialization Course. Elective",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "ECON 198",
        "title": "Internship",
        "units": 3,
        "year": 3,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "FE 3",
        "title": "Elective",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "ECON 199",
        "title": "Undergraduate Seminar",
        "units": 1,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ECON 200",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MAJ 3",
        "title": "Specialization Course. Mandatory",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MAJ 4",
        "title": "Specialization Course. Mandatory",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MAJ 5",
        "title": "Specialization Course. Elective",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "FE 4",
        "title": "Free Elective",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "ECON 110",
        "title": "History of Economic Doctrines",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ECON 185",
        "title": "Development Economics",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ECON 199 (2)",
        "title": "Undergraduate Seminar",
        "units": 1,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ECON 200 (2)",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MAJ 6",
        "title": "Specialization Course. Elective",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      }
    ],
    "requiredCodes": [
      "KAS 1",
      "ARTS 1",
      "STS 1",
      "MATH 25",
      "ECON 11",
      "MGT 101",
      "COST 10",
      "ECON 101",
      "ECON 102",
      "PI 10",
      "ECON 103",
      "ECON 104",
      "STAT 101",
      "ETHICS 1",
      "MGT 111",
      "ECON 130",
      "ECON 137",
      "ECON 115",
      "ECON 121",
      "ECON 138",
      "ECON 170",
      "ECON 175",
      "MGT 115",
      "COMM 10",
      "ENG 10",
      "ECON 141",
      "ECON 151",
      "ECON 198",
      "ECON 199",
      "ECON 200",
      "ECON 110",
      "ECON 185"
    ]
  },
  "BSAAE": {
    "code": "BSAAE",
    "name": "BS Agricultural and Applied Economics",
    "college": "CEM",
    "collegeName": "College of Economics and Management",
    "available": true,
    "totalUnitsRequired": 138,
    "geCoursesRequired": 9,
    "hkCoursesRequired": 4,
    "nstpCoursesRequired": 2,
    "specializationLabel": "Specialization",
    "specializationWhen": "Track courses start in 3rd year 2nd sem.",
    "specializations": {
      "pefm": {
        "name": "Production Economics and Farm Management",
        "source": "UPLB catalog, College of Economics and Management, page 95",
        "pools": [
          {
            "name": "Technical course",
            "slots": [
              "MAJ 2"
            ],
            "courses": [
              "AGRI 41",
              "ABE 1"
            ]
          },
          {
            "name": "AAE course",
            "slots": [
              "MAJ 1",
              "MAJ 3",
              "MAJ 4"
            ],
            "courses": [
              "AAE 113",
              "AAE 115",
              "AAE 117",
              "AAE 145"
            ]
          }
        ]
      },
      "amp": {
        "name": "Agricultural Marketing and Prices",
        "source": "UPLB catalog, College of Economics and Management, page 95",
        "pools": [
          {
            "name": "Technical course",
            "slots": [
              "MAJ 2"
            ],
            "courses": [
              "AGRI 41",
              "FST 11"
            ]
          },
          {
            "name": "AAE course",
            "slots": [
              "MAJ 1",
              "MAJ 3",
              "MAJ 4"
            ],
            "courses": [
              "AAE 121",
              "AAE 122",
              "AAE 125",
              "MGT 151"
            ]
          }
        ]
      },
      "rfc": {
        "name": "Rural Finance and Cooperatives",
        "source": "UPLB catalog, College of Economics and Management, page 95",
        "pools": [
          {
            "name": "Technical course",
            "slots": [
              "MAJ 2"
            ],
            "courses": [
              "AGRI 41",
              "AGRI 61"
            ]
          },
          {
            "name": "AAE course",
            "slots": [
              "MAJ 1",
              "MAJ 3",
              "MAJ 4"
            ],
            "courses": [
              "AAE 133",
              "AAE 135",
              "ECON 121",
              "COST 110",
              "COST 140"
            ]
          }
        ]
      },
      "nre": {
        "name": "Natural Resource Economics",
        "source": "UPLB catalog, College of Economics and Management, page 95",
        "pools": [
          {
            "name": "Technical course",
            "slots": [
              "MAJ 2"
            ],
            "courses": [
              "ABE 1",
              "SFFG 120",
              "SFFG 152"
            ]
          },
          {
            "name": "AAE course",
            "slots": [
              "MAJ 1",
              "MAJ 3",
              "MAJ 4"
            ],
            "courses": [
              "AAE 117",
              "AAE 143",
              "AAE 145",
              "AAE 148",
              "ECON 166"
            ]
          }
        ]
      },
      "fne": {
        "name": "Food and Nutrition Economics",
        "source": "UPLB catalog, College of Economics and Management, page 95",
        "note": "The catalog lists FST 11 and HNF 121 as the prescribed technical course.",
        "pools": [
          {
            "name": "Prescribed technical course",
            "slots": [
              "MAJ 2"
            ],
            "courses": [
              "FST 11",
              "HNF 121"
            ]
          },
          {
            "name": "AAE course",
            "slots": [
              "MAJ 1",
              "MAJ 3",
              "MAJ 4"
            ],
            "courses": [
              "AAE 121",
              "AAE 125",
              "AAE 163",
              "ECON 106"
            ]
          }
        ]
      }
    },
    "tracks": {
      "thesis": {
        "name": "Thesis Track",
        "code": "AAE 200",
        "freeElectiveUnits": 0,
        "majorElectiveUnits": 12
      },
      "mfp": {
        "name": "Major Farm Practice Track",
        "code": "AAE 200A",
        "freeElectiveUnits": 0,
        "majorElectiveUnits": 12
      }
    },
    "defaultTrack": "thesis",
    "majorCourses": [
      {
        "code": "KAS 1 / HIST 1",
        "title": "Kasaysayan ng Pilipinas / Philippine History",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AAE 10",
        "title": "Introduction to Agricultural and Applied Economics",
        "units": 1,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AGRI 51",
        "title": "Principles of Soil Science",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MGT 101",
        "title": "Concepts and Dynamics of Management",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 25",
        "title": "Fundamental Calculus",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ECON 11",
        "title": "General Economics",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 11",
        "title": "Wellness and Basic Injury Management",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "COST 10",
        "title": "Introduction to Collective Action",
        "units": 1,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AGRI 21",
        "title": "Introduction to Animal Science",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AGRI 31",
        "title": "Fundamentals of Crop Science I",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AAE 111",
        "title": "Farm Management",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ECON 102",
        "title": "Intermediate Microeconomic Theory",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STAT 101",
        "title": "Statistical Methods",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 12",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AAE 103",
        "title": "Statistical Analysis of Agricultural and Applied Economics Data",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AAE 120",
        "title": "Agricultural Marketing I",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AAE 104",
        "title": "Farm Business Accounting",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AGRI 22",
        "title": "Introduction to Livestock and Poultry Production",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AGRI 32",
        "title": "Fundamentals of Crop Science II",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ECON 101",
        "title": "Intermediate Macroeconomic Theory",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 12 (2)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "NSTP 1",
        "title": "National Service Training Program I",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PI 10",
        "title": "The Life and Works of Jose Rizal",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HNF 141",
        "title": "Food and Nutrition Systems",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "NRC 170",
        "title": "Watershed Management",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ECON 130",
        "title": "Elements of Mathematical Economics",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 12 (3)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "NSTP 2",
        "title": "National Service Training Program II",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ENG 10",
        "title": "Writing of Scientific Papers",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ABE 2",
        "title": "Fundamentals of Agricultural and Biosystems Engineering II",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AAE 110",
        "title": "Agricultural Production Economics",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AAE 130",
        "title": "Agricultural Finance",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AAE 142",
        "title": "Natural Resource Economics I",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AAE 171",
        "title": "Feasibility Studies of Agri-Based Enterprises and Agro-Industrial Development Projects",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AAE 195",
        "title": "Research Methods in Agricultural and Applied Economics",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AAE 161",
        "title": "Food and Nutrition Economics",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AAE 123",
        "title": "Agricultural and International Trade",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MAJ 1",
        "title": "AAE/ECON/MGT/COST Track Course",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "AAE",
          "ECON",
          "MGT",
          "COST"
        ]
      },
      {
        "code": "AAE 198",
        "title": "Internship",
        "units": 3,
        "year": 3,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "AAE 151",
        "title": "Agricultural Policy",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AAE 200 / AAE 200A",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AAE 199",
        "title": "Undergraduate Seminar",
        "units": 1,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MAJ 2",
        "title": "Technical Track Course",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MAJ 3",
        "title": "AAE/ECON/MGT/COST Track Course",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "AAE",
          "ECON",
          "MGT",
          "COST"
        ]
      },
      {
        "code": "MAJ 4",
        "title": "AAE/ECON/MGT/COST Track Course",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "AAE",
          "ECON",
          "MGT",
          "COST"
        ]
      },
      {
        "code": "AAE 150",
        "title": "Economics of Agricultural Development",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AAE 200 / AAE 200A",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STS 1",
        "title": "Science, Technology, and Society",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      }
    ],
    "requiredCodes": [
      "KAS 1",
      "AAE 10",
      "AGRI 51",
      "MGT 101",
      "MATH 25",
      "ECON 11",
      "COST 10",
      "ETHICS 1",
      "AGRI 21",
      "AGRI 31",
      "AAE 111",
      "ECON 102",
      "STAT 101",
      "AAE 103",
      "AAE 120",
      "AAE 104",
      "AGRI 22",
      "AGRI 32",
      "ECON 101",
      "ARTS 1",
      "PI 10",
      "HNF 141",
      "NRC 170",
      "ECON 130",
      "ENG 10",
      "ABE 2",
      "AAE 110",
      "AAE 130",
      "AAE 142",
      "AAE 171",
      "COMM 10",
      "AAE 195",
      "AAE 161",
      "AAE 123",
      "AAE 198",
      "AAE 151",
      "AAE 200",
      "AAE 200A",
      "AAE 199",
      "AAE 150",
      "STS 1"
    ]
  },
  "BSABME": {
    "code": "BSABME",
    "name": "BS Agribusiness Management and Entrepreneurship",
    "college": "CEM",
    "collegeName": "College of Economics and Management",
    "available": true,
    "totalUnitsRequired": 137,
    "geCoursesRequired": 9,
    "hkCoursesRequired": 4,
    "nstpCoursesRequired": 2,
    "specializationLabel": "Track",
    "specializationWhen": "Track courses start in 3rd year 1st sem.",
    "specializations": {
      "management": {
        "name": "Agribusiness Management",
        "source": "UPLB catalog, College of Economics and Management, page 93",
        "pools": [
          {
            "name": "Track course",
            "slots": [
              "MAJ 1",
              "MAJ 2",
              "MAJ 3"
            ],
            "courses": [
              "MGT 115",
              "MGT 133",
              "ABME 195"
            ]
          }
        ]
      },
      "entrepreneurship": {
        "name": "Agribusiness Entrepreneurship",
        "source": "UPLB catalog, College of Economics and Management, page 93",
        "pools": [
          {
            "name": "Track course",
            "slots": [
              "MAJ 1",
              "MAJ 2",
              "MAJ 3"
            ],
            "courses": [
              "ABME 115",
              "ABME 174",
              "ABME 176"
            ]
          }
        ]
      }
    },
    "majorCourses": [
      {
        "code": "ABME 10",
        "title": "Foundations of Entrepreneurship",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ABME 11",
        "title": "Introduction to Agribusiness Management and Entrepreneurship",
        "units": 1,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AGRI 41",
        "title": "Principles of Crop Protection",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ABT 10",
        "title": "Traditional and Modern Biotechnology: Principles and Applications",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ECON 11",
        "title": "General Economics",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 25",
        "title": "Fundamental Calculus",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "COST 10",
        "title": "Introduction to Collective Action",
        "units": 1,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 11",
        "title": "Wellness and Basic Injury Management",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AGRI 21",
        "title": "Introduction to Animal Science",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "AGRI 31",
        "title": "Fundamentals of Crop Science I",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MGT 101",
        "title": "Concepts and Dynamics of Management",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MGT 111",
        "title": "Principles of Accounting",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "KAS 1 / HIST 1",
        "title": "Kasaysayan ng Pilipinas / Philippine History",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 12",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ABME 103",
        "title": "Agribusiness Systems and Modalities",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AGRI 22",
        "title": "Introduction to Livestock and Poultry Production",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AGRI 32",
        "title": "Fundamentals of Crop Science II",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MGT 121",
        "title": "Quantitative Business Analysis",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MGT 151",
        "title": "Introduction to Marketing Management",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "HK 12 (2)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "NSTP 1",
        "title": "National Service Training Program I",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ECON 102",
        "title": "Intermediate Microeconomic Theory",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ABE 2",
        "title": "Fundamentals of Agricultural and Biosystems Engineering II",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MGT 113",
        "title": "Managerial Accounting",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MGT 131",
        "title": "Introduction to Human Relations and Behavior in Organizations",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MGT 141",
        "title": "Fundamentals of Operations Management",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ABME 172",
        "title": "Product Ideation and Creation",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 12 (3)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "NSTP 2",
        "title": "National Service Training Program II",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ECON 101",
        "title": "Intermediate Macroeconomic Theory",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MGT 109",
        "title": "Managerial Economics",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "AAE 111",
        "title": "Farm Management",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MAJ 1",
        "title": "Track Course",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "PI 10",
        "title": "The Life and Works of Jose Rizal",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STAT 101",
        "title": "Statistical Methods",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FE 1",
        "title": "Elective",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MAJ 2",
        "title": "Track Course",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "ABME 198",
        "title": "Internship",
        "units": 3,
        "year": 3,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "MGT 161",
        "title": "Business Law",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MAJ 3",
        "title": "Track Course",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "FE 2",
        "title": "Elective",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "FE 3",
        "title": "Elective",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "ABME 190",
        "title": "Special Problems",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MGT 155",
        "title": "International Marketing",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MGT 181",
        "title": "Fundamentals of Strategic Business Management",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STS 1",
        "title": "Science, Technology, and Society",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FE 4",
        "title": "Elective",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      }
    ],
    "requiredCodes": [
      "ABME 10",
      "ABME 11",
      "AGRI 41",
      "ABT 10",
      "ECON 11",
      "MATH 25",
      "COST 10",
      "AGRI 21",
      "AGRI 31",
      "MGT 101",
      "MGT 111",
      "ETHICS 1",
      "KAS 1",
      "ABME 103",
      "AGRI 22",
      "AGRI 32",
      "MGT 121",
      "MGT 151",
      "ECON 102",
      "ABE 2",
      "MGT 113",
      "MGT 131",
      "MGT 141",
      "ABME 172",
      "ECON 101",
      "MGT 109",
      "AAE 111",
      "COMM 10",
      "PI 10",
      "STAT 101",
      "ABME 198",
      "MGT 161",
      "ARTS 1",
      "ABME 190",
      "MGT 155",
      "MGT 181",
      "STS 1"
    ]
  },
  "AAENTREP": {
    "code": "AAENTREP",
    "name": "Associate in Arts in Entrepreneurship",
    "college": "CEM",
    "collegeName": "College of Economics and Management",
    "available": true,
    "totalUnitsRequired": 75,
    "geCoursesRequired": 9,
    "tracks": null,
    "defaultTrack": null,
    "majorCourses": [
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "KAS 1",
        "title": "Kasaysayan ng Pilipinas/Philippine History",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STS 1",
        "title": "Science, Technology, and Society",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ABME 10",
        "title": "Foundations of Entrepreneurship",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MGT 101",
        "title": "Concepts and Dynamics of Management",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MGT 111",
        "title": "Principles of Accounting",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MGT 113",
        "title": "Managerial Accounting",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [
          "MGT 111"
        ]
      },
      {
        "code": "MGT 151",
        "title": "Introduction to Marketing Management",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [
          "MGT 101"
        ]
      },
      {
        "code": "FE 1",
        "title": "Elective",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "FE 2",
        "title": "Elective",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "ENTR 198",
        "title": "Internship",
        "units": 3,
        "year": 1,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "ABME 172",
        "title": "Product Ideation and Creation",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [
          "ABME 10"
        ]
      },
      {
        "code": "ABME 115",
        "title": "Entrepreneurial Finance",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [
          "MGT 111"
        ]
      },
      {
        "code": "MGT 131",
        "title": "Introduction to Human Relations and Behavior in Organizations",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [
          "MGT 101"
        ]
      },
      {
        "code": "FE 3",
        "title": "Elective",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "FE 4",
        "title": "Elective",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PI 10",
        "title": "The Life and Works of Jose Rizal",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ABME 174",
        "title": "Business Planning",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [
          "ABME 115",
          "ABME 172"
        ]
      },
      {
        "code": "MGT 161",
        "title": "Business Law",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [
          "MGT 101"
        ]
      },
      {
        "code": "FE 5",
        "title": "Elective",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      }
    ],
    "requiredCodes": [
      "COMM 10",
      "KAS 1",
      "STS 1",
      "ABME 10",
      "MGT 101",
      "MGT 111",
      "ARTS 1",
      "MGT 113",
      "MGT 151",
      "ENTR 198",
      "ABME 172",
      "ABME 115",
      "MGT 131",
      "ETHICS 1",
      "PI 10",
      "ABME 174",
      "MGT 161"
    ],
    "hkCoursesRequired": 4,
    "nstpCoursesRequired": 2
  },
  "BSACCT": {
    "code": "BSACCT",
    "name": "BS Accountancy",
    "college": "CEM",
    "collegeName": "College of Economics and Management",
    "available": true,
    "totalUnitsRequired": 166,
    "geCoursesRequired": 9,
    "tracks": null,
    "defaultTrack": null,
    "majorCourses": [
      {
        "code": "KAS 1 / HIST 1",
        "title": "Kasaysayan ng Pilipinas/Philippine History",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STS 1",
        "title": "Science, Technology, and Society",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MATH 25",
        "title": "Fundamental Calculus",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ECON 11",
        "title": "General Economics",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MGT 101",
        "title": "Concepts and Dynamics of Management",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "BA 99.1",
        "title": "Fundamental Accounting Theory and Practice I",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "NSTP 1",
        "title": "National Service Training Program I",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 11",
        "title": "Wellness and Basic Injury Management",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning for Everyday Life",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STAT 101",
        "title": "Statistical Methods",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ECON 101",
        "title": "Intermediate Macroeconomic Theory",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [
          "ECON 11"
        ]
      },
      {
        "code": "BA 99.2",
        "title": "Fundamental Accounting Theory and Practice II",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [
          "BA 99.1"
        ]
      },
      {
        "code": "NSTP 2",
        "title": "National Service Training Program II",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 12",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "BA 183",
        "title": "Introduction to Database Management for Accounting",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "ECON 102",
        "title": "Intermediate Microeconomic Theory",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [
          "ECON 11",
          "MATH 25"
        ]
      },
      {
        "code": "MGT 121",
        "title": "Quantitative Business Analysis",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MGT 131",
        "title": "Introduction to Human Relations and Behavior in Organization",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [
          "MGT 101"
        ]
      },
      {
        "code": "MGT 151",
        "title": "Introduction to Marketing Management",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [
          "MGT 101"
        ]
      },
      {
        "code": "BA 114.1",
        "title": "Accounting Theory and Practice I",
        "units": 6,
        "year": 2,
        "sem": "1",
        "prereqs": [
          "BA 99.2"
        ]
      },
      {
        "code": "HK 12 (2)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "MGT 141",
        "title": "Fundamentals of Operations Management",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [
          "MGT 121"
        ]
      },
      {
        "code": "BA 114.2",
        "title": "Accounting Theory and Practice II",
        "units": 6,
        "year": 2,
        "sem": "2",
        "prereqs": [
          "BA 114.1"
        ]
      },
      {
        "code": "BA 116",
        "title": "Cost Accounting",
        "units": 6,
        "year": 2,
        "sem": "2",
        "prereqs": [
          "BA 99.2"
        ]
      },
      {
        "code": "HK 12 (3)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "BA 198.1",
        "title": "Internship I",
        "units": 3,
        "year": 2,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "PI 10",
        "title": "The Life, Works, and Writings of Jose Rizal",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "BA 117",
        "title": "Managerial Cost Accounting and Control",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [
          "BA 116"
        ]
      },
      {
        "code": "BA 118.1",
        "title": "Advanced Accounting I",
        "units": 6,
        "year": 3,
        "sem": "1",
        "prereqs": [
          "BA 114.2"
        ]
      },
      {
        "code": "BA 127",
        "title": "Tax Accounting I",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [
          "BA 114.2"
        ]
      },
      {
        "code": "BA 141",
        "title": "Business Finance I",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "BA 161",
        "title": "Law on Business Transactions",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ENG 10",
        "title": "Writing of Scientific Papers",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "BA 142",
        "title": "Business Finance II",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [
          "BA 141"
        ]
      },
      {
        "code": "BA 118.2",
        "title": "Advanced Accounting II",
        "units": 6,
        "year": 3,
        "sem": "2",
        "prereqs": [
          "BA 118.1"
        ]
      },
      {
        "code": "BA 120.1",
        "title": "Audit Theory",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [
          "BA 116",
          "BA 114.2"
        ]
      },
      {
        "code": "BA 128",
        "title": "Tax Accounting II",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [
          "BA 116",
          "BA 127"
        ]
      },
      {
        "code": "BA 162",
        "title": "Law on Business Associations",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [
          "BA 161"
        ]
      },
      {
        "code": "BA 198.2",
        "title": "Internship II",
        "units": 3,
        "year": 3,
        "sem": "midyear",
        "prereqs": [
          "BA 198.1"
        ]
      },
      {
        "code": "FE 1",
        "title": "Elective",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MGT 117",
        "title": "Investment Management",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MGT 181",
        "title": "Strategic Business Management",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "BA 122",
        "title": "Government Accounting and Auditing: Theory and Practice",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [
          "BA 114.2"
        ]
      },
      {
        "code": "BA 164",
        "title": "Law on Negotiable Instruments and Banking Related Laws",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [
          "BA 161"
        ]
      },
      {
        "code": "BA 184.1",
        "title": "Computer-based Accounting Systems",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [
          "BA 183",
          "BA 114.2",
          "BA 117"
        ]
      },
      {
        "code": "BA 190",
        "title": "Special Problems",
        "units": 1,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FE 2",
        "title": "Elective",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "BA 120.2",
        "title": "Audit Practice",
        "units": 6,
        "year": 4,
        "sem": "2",
        "prereqs": [
          "BA 118.2",
          "BA 120.1"
        ]
      },
      {
        "code": "BA 167",
        "title": "Sales and Bailments and other Special Laws",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [
          "BA 161"
        ]
      },
      {
        "code": "BA 184.2",
        "title": "Audit of Computer-based Accounting Systems",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [
          "BA 184.1"
        ]
      },
      {
        "code": "BA 191",
        "title": "Special Topics",
        "units": 1,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "BA 190 (2)",
        "title": "Special Problems",
        "units": 2,
        "year": 4,
        "sem": "2",
        "prereqs": []
      }
    ],
    "requiredCodes": [
      "KAS 1",
      "STS 1",
      "MATH 25",
      "ECON 11",
      "ECON 101",
      "ECON 102",
      "ETHICS 1",
      "ARTS 1",
      "COMM 10",
      "PI 10",
      "ENG 10",
      "STAT 101",
      "MGT 101",
      "MGT 121",
      "MGT 131",
      "MGT 141",
      "MGT 151",
      "MGT 117",
      "MGT 181",
      "BA 99.1",
      "BA 99.2",
      "BA 114.1",
      "BA 114.2",
      "BA 116",
      "BA 117",
      "BA 118.1",
      "BA 118.2",
      "BA 120.1",
      "BA 120.2",
      "BA 122",
      "BA 127",
      "BA 128",
      "BA 141",
      "BA 142",
      "BA 161",
      "BA 162",
      "BA 164",
      "BA 167",
      "BA 183",
      "BA 184.1",
      "BA 184.2",
      "BA 190",
      "BA 191",
      "BA 198.1",
      "BA 198.2"
    ],
    "hkCoursesRequired": 4,
    "nstpCoursesRequired": 2
  },
  "BSFOR": {
    "code": "BSFOR",
    "name": "BS Forestry",
    "college": "CFNR",
    "collegeName": "College of Forestry and Natural Resources",
    "available": true,
    "totalUnitsRequired": 146,
    "geCoursesRequired": 9,
    "hkCoursesRequired": 4,
    "nstpCoursesRequired": 2,
    "specializationLabel": "Stream",
    "specializationWhen": "Specialization courses start in 3rd year 1st sem (12 units).",
    "specializations": {
      "environmental": {
        "name": "Environmental Forestry",
        "source": "UPLB catalog, College of Forestry and Natural Resources, page 125 and page 128",
        "note": "Pick 12 units (4 specialization courses) in this stream with your CFNR adviser."
      },
      "production": {
        "name": "Production and Industrial Forestry",
        "source": "UPLB catalog, College of Forestry and Natural Resources, page 125 and page 128",
        "note": "Pick 12 units (4 specialization courses) in this stream with your CFNR adviser."
      },
      "social": {
        "name": "Social Forestry and Agroforestry",
        "source": "UPLB catalog, College of Forestry and Natural Resources, page 125 and page 128",
        "note": "Pick 12 units (4 specialization courses) in this stream with your CFNR adviser."
      }
    },
    "majorCourses": [
      {
        "code": "FOR 1",
        "title": "Introduction to Forests and Forestry",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "SFI 100",
        "title": "Geology and Forest Soils",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FBS 10",
        "title": "Biology of Tropical Forest Plants",
        "units": 4,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ECON 11",
        "title": "General Economics",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PI 10",
        "title": "The Life and Works of Jose Rizal",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 11",
        "title": "Wellness and Basic Injury Management",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "SFFG 101",
        "title": "Principles and Concepts of Social Forestry",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FRM 92",
        "title": "Forest Engineering",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FBS 21",
        "title": "Taxonomy of Forest Plants",
        "units": 4,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FRM 120",
        "title": "Forestry Economics",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "HK 12",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "SFFG 123",
        "title": "Forest Policy and Institution",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FPPS 11",
        "title": "Wood Structure and Identification",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FBS 31",
        "title": "Plant Physiology",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "NRC 140",
        "title": "Introduction to Geographic Information Systems",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "KAS 1 / HIST 1",
        "title": "Kasaysayan ng Pilipinas / Philippine History",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "NSTP 1",
        "title": "National Service Training Program I",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 12 (2)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "NRC 170",
        "title": "Watershed Management",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FPPS 127",
        "title": "Properties and Utilization of Forest Products",
        "units": 4,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FBS 36",
        "title": "Fundamentals of Forest Ecology",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "SFI 103",
        "title": "Fundamentals of Agroforestry",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "STS 1",
        "title": "Science, Technology, and Society",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "NSTP 2",
        "title": "National Service Training Program II",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 12 (3)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MAJ 1",
        "title": "Specialization Course",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "SFI 140",
        "title": "Tropical Silviculture",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FBS 45",
        "title": "Forest Insect Pests and Diseases",
        "units": 4,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "SFFG 113",
        "title": "Forestry Extension",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FBS 101",
        "title": "Forest Biodiversity",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MAJ 2",
        "title": "Specialization Course",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "FPPS 128",
        "title": "Non-Timber Forest Products",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "SFI 142",
        "title": "Plantation Forestry",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FBS 172",
        "title": "Forest Genetics",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FOR 195",
        "title": "Research Methods in Forestry and Natural Resources",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FRM 61",
        "title": "Forest Biometry",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MAJ 3",
        "title": "Specialization Course",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "FOR 198",
        "title": "Internship",
        "units": 3,
        "year": 3,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "FOR 200",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "SFFG 125",
        "title": "Political Economy and Administration of Forestry Development",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FRM 131",
        "title": "Forest-based Enterprise Development and Management",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "SFFG 152",
        "title": "Sociology of Natural Resources",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FOR 199",
        "title": "Undergraduate Seminar",
        "units": 1,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FOR 200 (2)",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FPPS 147",
        "title": "Furniture and Handicraft Production",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FRM 183",
        "title": "Timber Production Management",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FRM 184",
        "title": "Integrated Forest Resource Management",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MAJ 4",
        "title": "Specialization Course",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      }
    ],
    "requiredCodes": [
      "FOR 1",
      "SFI 100",
      "FBS 10",
      "ECON 11",
      "ARTS 1",
      "PI 10",
      "SFFG 101",
      "FRM 92",
      "FBS 21",
      "FRM 120",
      "SFFG 123",
      "FPPS 11",
      "FBS 31",
      "NRC 140",
      "KAS 1",
      "ETHICS 1",
      "NRC 170",
      "FPPS 127",
      "FBS 36",
      "SFI 103",
      "STS 1",
      "SFI 140",
      "FBS 45",
      "SFFG 113",
      "FBS 101",
      "FPPS 128",
      "SFI 142",
      "FBS 172",
      "FOR 195",
      "FRM 61",
      "FOR 198",
      "FOR 200",
      "SFFG 125",
      "FRM 131",
      "COMM 10",
      "SFFG 152",
      "FOR 199",
      "FPPS 147",
      "FRM 183",
      "FRM 184"
    ]
  },
  "AAFOR": {
    "code": "AAFOR",
    "name": "Associate of Science in Forestry",
    "college": "CFNR",
    "collegeName": "College of Forestry and Natural Resources",
    "available": true,
    "totalUnitsRequired": 75,
    "geCoursesRequired": 6,
    "tracks": null,
    "defaultTrack": null,
    "majorCourses": [
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FBS 10",
        "title": "Biology of Tropical Forest Plants",
        "units": 4,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FOR 1",
        "title": "Introduction to Forests and Forestry",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FPPS 11",
        "title": "Wood Structure and Identification",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "SFI 30",
        "title": "Forest Nurseries",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FRM 92",
        "title": "Forest Engineering",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FBS 21",
        "title": "Taxonomy of Forest Plants",
        "units": 4,
        "year": 1,
        "sem": "2",
        "prereqs": [
          "FBS 10"
        ]
      },
      {
        "code": "WLDL 101",
        "title": "Introduction to Philippine Wildlife",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "SFFG 101",
        "title": "Principles and Concepts of Social Forestry",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [
          "FOR 1"
        ]
      },
      {
        "code": "SFFG 123",
        "title": "Forest Policy and Institutions",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "KAS 1",
        "title": "Kasaysayan ng Pilipinas/Philippine History",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STS 1",
        "title": "Science, Technology, and Society",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FPPS 127",
        "title": "Properties and Utilization of Forest Products",
        "units": 4,
        "year": 2,
        "sem": "1",
        "prereqs": [
          "FPPS 11"
        ]
      },
      {
        "code": "FRM 61",
        "title": "Forest Biometry",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [
          "FBS 21"
        ]
      },
      {
        "code": "FRM 94",
        "title": "Forest Products Harvesting",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [
          "FRM 92"
        ]
      },
      {
        "code": "SFFG 180",
        "title": "Organizing Forest-Dependent Communities",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PI 10",
        "title": "The Life and Works of Jose Rizal",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FPPS 182",
        "title": "Production Planning and Control",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FRM 165",
        "title": "Forest Surveys",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [
          "FBS 21",
          "FRM 61",
          "FRM 92"
        ]
      },
      {
        "code": "NRC 140",
        "title": "Introduction to Geographic Information Systems",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "SFFG 113",
        "title": "Forestry Extension",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "SFI 103",
        "title": "Fundamentals of Agroforestry",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      }
    ],
    "requiredCodes": [
      "COMM 10",
      "FBS 10",
      "FOR 1",
      "FPPS 11",
      "SFI 30",
      "FRM 92",
      "ARTS 1",
      "ETHICS 1",
      "FBS 21",
      "WLDL 101",
      "SFFG 101",
      "SFFG 123",
      "KAS 1",
      "STS 1",
      "FPPS 127",
      "FRM 61",
      "FRM 94",
      "SFFG 180",
      "PI 10",
      "FPPS 182",
      "FRM 165",
      "NRC 140",
      "SFFG 113",
      "SFI 103"
    ],
    "hkCoursesRequired": 4,
    "nstpCoursesRequired": 2
  },
  "BSHE": {
    "code": "BSHE",
    "name": "BS Human Ecology",
    "college": "CHE",
    "collegeName": "College of Human Ecology",
    "available": true,
    "totalUnitsRequired": 140,
    "geCoursesRequired": 9,
    "hkCoursesRequired": 4,
    "nstpCoursesRequired": 2,
    "specializationLabel": "Major",
    "specializationWhen": "Major courses start in 3rd year 1st sem.",
    "specializations": {
      "hsp": {
        "name": "Human Settlements Planning",
        "source": "DCERP undergraduate page, https://dcerp.che.uplb.edu.ph/?p=2646",
        "note": "Graduates can take the Environmental Planner (EnP) licensure exam.",
        "pools": [
          {
            "name": "Major",
            "slots": [
              "MAJ 1",
              "MAJ 2",
              "MAJ 3",
              "MAJ 4",
              "MAJ 5",
              "MAJ 6",
              "MAJ 7"
            ],
            "courses": [
              "CERP 122",
              "CERP 162",
              "CERP 163",
              "CERP 164",
              "CERP 165",
              "CERP 166",
              "CERP 170"
            ]
          }
        ]
      },
      "hfd": {
        "name": "Human and Family Development",
        "source": "UPLB catalog, College of Human Ecology, page 135 and page 138",
        "note": "Pick 7 HFDS courses with your adviser. Thesis is HFDS 200.",
        "pools": [
          {
            "name": "Major",
            "slots": [
              "MAJ 1",
              "MAJ 2",
              "MAJ 3",
              "MAJ 4",
              "MAJ 5",
              "MAJ 6",
              "MAJ 7"
            ],
            "courses": [
              "HFDS 105",
              "HFDS 115",
              "HFDS 124",
              "HFDS 130",
              "HFDS 135",
              "HFDS 140",
              "HFDS 145",
              "HFDS 150",
              "HFDS 155",
              "HFDS 160",
              "HFDS 165",
              "HFDS 170",
              "HFDS 175",
              "HFDS 180"
            ]
          }
        ]
      },
      "soctech": {
        "name": "Social Technology",
        "source": "UPLB catalog, College of Human Ecology, page 135 and page 140",
        "note": "Your 7th Major slot is picked with your adviser (such as HUME 190 or HUME 191). Thesis is SDS 200.",
        "pools": [
          {
            "name": "Major",
            "slots": [
              "MAJ 1",
              "MAJ 2",
              "MAJ 3",
              "MAJ 4",
              "MAJ 5",
              "MAJ 6"
            ],
            "courses": [
              "SDS 152",
              "SDS 153",
              "SDS 162",
              "SDS 163",
              "SDS 168",
              "SDS 174"
            ]
          }
        ]
      }
    },
    "majorCourses": [
      {
        "code": "KAS 1 / HIST 1",
        "title": "Kasaysayan ng Pilipinas / Philippine History",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HFDS 101",
        "title": "Family and the Environment",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HUME 100",
        "title": "Introduction to Human Ecology",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CERP 101",
        "title": "Fundamentals of Human Settlements",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "SDS 101",
        "title": "Introduction to Social Development",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 11",
        "title": "Wellness and Basic Injury Management",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HUME 112",
        "title": "Sustainability Science",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HUME 107",
        "title": "Principles of Human Development",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HUME 105",
        "title": "Humans and Their Environment",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "SOC 140",
        "title": "Introduction to Demography",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "BIO 150",
        "title": "Ecology",
        "units": 4,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 12",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 1,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 1,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "HUME 110",
        "title": "Ecology and Value Systems",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HUME 111",
        "title": "Human Ecological Perspective in Development",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HUME 115",
        "title": "Social Policies",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PI 10",
        "title": "The Life and Works of Jose Rizal",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "HK 12 (2)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "NSTP 1",
        "title": "National Service Training Program I",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STS 1",
        "title": "Science, Technology, and Society",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STAT 166",
        "title": "Statistics for the Social Sciences",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HUME 114",
        "title": "Material and Energy Flows",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CERP 161",
        "title": "Planning Theory and Practice I",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HUME 113",
        "title": "Community Study in Human Welfare",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 12 (3)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "NSTP 2",
        "title": "National Service Training Program II",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 2,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "midyear",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "midyear",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "CERP 140",
        "title": "Fundamentals of Environmental Economics",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HUME 122",
        "title": "Human Needs and the Built Environment",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "SDS 173",
        "title": "Consumer Education",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HUME 195",
        "title": "Research Methods in Human Ecology",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MAJ 1",
        "title": "Major",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "HUME 125",
        "title": "Human Ecological Systems Mapping",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HUME 124",
        "title": "Environmental Health",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "SDS 172",
        "title": "Techniques in Community Organizing",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HFDS 110",
        "title": "Migration",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MAJ 2",
        "title": "Major",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MAJ 3",
        "title": "Major",
        "units": 3,
        "year": 3,
        "sem": "midyear",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MAJ 4",
        "title": "Major",
        "units": 3,
        "year": 3,
        "sem": "midyear",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MAJ 5",
        "title": "Major",
        "units": 3,
        "year": 3,
        "sem": "midyear",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "HUME 123",
        "title": "Climate Change Adaptation and Disaster Risk Reduction in Human Ecosystems",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HNF 141",
        "title": "Food and Nutrition Systems",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "MAJ 6",
        "title": "Major",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "MAJ 7",
        "title": "Major",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "CERP 200 / HFDS 200 / SDS 200",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HUME 200A",
        "title": "Supervised Field Experience",
        "units": 6,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HUME 199",
        "title": "Seminar in Human Ecology",
        "units": 1,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CERP 200 / HFDS 200 / SDS 200",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      }
    ],
    "requiredCodes": [
      "KAS 1",
      "HFDS 101",
      "HUME 100",
      "CERP 101",
      "SDS 101",
      "HUME 112",
      "HUME 107",
      "HUME 105",
      "SOC 140",
      "BIO 150",
      "ETHICS 1",
      "ARTS 1",
      "HUME 110",
      "HUME 111",
      "HUME 115",
      "PI 10",
      "STS 1",
      "STAT 166",
      "HUME 114",
      "CERP 161",
      "HUME 113",
      "COMM 10",
      "CERP 140",
      "HUME 122",
      "SDS 173",
      "HUME 195",
      "HUME 125",
      "HUME 124",
      "SDS 172",
      "HFDS 110",
      "HUME 123",
      "HNF 141",
      "CERP 200",
      "HUME 200A",
      "HUME 199"
    ]
  },
  "BSNUTRI": {
    "code": "BSNUTRI",
    "name": "BS Nutrition",
    "college": "CHE",
    "collegeName": "College of Human Ecology",
    "available": true,
    "totalUnitsRequired": 145,
    "geCoursesRequired": 9,
    "hkCoursesRequired": 4,
    "nstpCoursesRequired": 2,
    "majorCourses": [
      {
        "code": "ABT 11",
        "title": "Introduction to Agricultural Biotechnology",
        "units": 1,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "BIO 30",
        "title": "Genetics",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HUME 100",
        "title": "Introduction to Human Ecology",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HFDS 130",
        "title": "Human Physiology",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 18",
        "title": "University Chemistry",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 18.1",
        "title": "University Chemistry Laboratory",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 11",
        "title": "Wellness and Basic Injury Management",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "KAS 1 / HIST 1",
        "title": "Kasaysayan ng Pilipinas / Philippine History",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "CHEM 40",
        "title": "Organic Chemistry",
        "units": 4,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 40.1",
        "title": "Organic Chemistry Laboratory",
        "units": 1,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MCB 11",
        "title": "Biology and Applications of Microorganisms",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HNF 101",
        "title": "Food Selection and Preparation",
        "units": 4,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 12",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MGT 101",
        "title": "Concepts and Dynamics of Management",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HNF 103",
        "title": "Food Preservation",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HNF 122",
        "title": "Food and Nutrition",
        "units": 4,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HNF 141",
        "title": "Food and Nutrition Systems",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 160",
        "title": "Introductory Biochemistry",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HNF 102",
        "title": "Meal Management",
        "units": 4,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 12 (2)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "NSTP 1",
        "title": "National Service Training Program I",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STS 1",
        "title": "Science, Technology, and Society",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "PI 10",
        "title": "The Life and Works of Jose Rizal",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "STAT 101",
        "title": "Statistical Methods",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "MGT 111",
        "title": "Principles of Accounting",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HNF 123",
        "title": "Nutritional Assessment",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 12 (3)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "NSTP 2",
        "title": "National Service Training Program II",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HNF 142",
        "title": "Public Health Nutrition",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HNF 104",
        "title": "Food Service Systems I",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HNF 127",
        "title": "Nutrition in the Life Stages",
        "units": 4,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HNF 128",
        "title": "Medical Nutrition Therapy I",
        "units": 5,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HNF 195",
        "title": "Food and Nutrition Research",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HNF 105",
        "title": "Food Service Systems II",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HNF 143",
        "title": "Nutrition Education",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HNF 129",
        "title": "Medical Nutrition Therapy II",
        "units": 5,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HNF 200",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HNF 126",
        "title": "Sports Nutrition",
        "units": 2,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HNF 200 (2)",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 3,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "HNF 199",
        "title": "Undergraduate Seminar",
        "units": 1,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HNF 200A",
        "title": "Practicum I",
        "units": 12,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HNF 200B",
        "title": "Practicum II",
        "units": 12,
        "year": 4,
        "sem": "2",
        "prereqs": []
      }
    ],
    "requiredCodes": [
      "ABT 11",
      "BIO 30",
      "ARTS 1",
      "HUME 100",
      "HFDS 130",
      "CHEM 18",
      "CHEM 18.1",
      "KAS 1",
      "ETHICS 1",
      "CHEM 40",
      "CHEM 40.1",
      "MCB 11",
      "HNF 101",
      "MGT 101",
      "HNF 103",
      "HNF 122",
      "HNF 141",
      "CHEM 160",
      "HNF 102",
      "STS 1",
      "PI 10",
      "STAT 101",
      "MGT 111",
      "HNF 123",
      "HNF 142",
      "HNF 104",
      "HNF 127",
      "HNF 128",
      "HNF 195",
      "HNF 105",
      "HNF 143",
      "HNF 129",
      "HNF 200",
      "HNF 126",
      "COMM 10",
      "HNF 199",
      "HNF 200A",
      "HNF 200B"
    ]
  },
  "BSDC": {
    "code": "BSDC",
    "name": "BS Development Communication",
    "college": "CDC",
    "collegeName": "College of Development Communication",
    "available": true,
    "totalUnitsRequired": 145,
    "geCoursesRequired": 9,
    "hkCoursesRequired": 4,
    "nstpCoursesRequired": 2,
    "majorCourses": [
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STS 1",
        "title": "Science, Technology, and Society",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PI 10",
        "title": "The Life and Works of Jose Rizal",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "DEVC 10",
        "title": "Introduction to Development Communication",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "DEVC 11",
        "title": "Introduction to Media Writing for Development",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ECON 11",
        "title": "General Economics",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 11",
        "title": "Wellness and Basic Injury Management",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "NSTP 1",
        "title": "National Service Training Program I",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "KAS 1 / HIST 1",
        "title": "Kasaysayan ng Pilipinas / Philippine History",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "DEVC 20",
        "title": "Fundamentals of Development Journalism",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "DEVC 30",
        "title": "Fundamentals of Community Broadcasting",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "DEVC 40",
        "title": "Fundamentals of Educational Communication and Technology",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "DEVC 50",
        "title": "Introduction to Science Communication",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 12",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "NSTP 2",
        "title": "National Service Training Program II",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "DEVC 70",
        "title": "Interpersonal Communication in Development",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "DEVC 80",
        "title": "Communication and Society",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "DEVC 101",
        "title": "Introduction to Communication Theory",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 12 (2)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "DEVC 125",
        "title": "Writing and Reporting for Development",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "DEVC 135",
        "title": "Multi-media Materials Planning and Design",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STAT 166",
        "title": "Statistics for the Social Sciences",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FE 1",
        "title": "Elective (Technical)",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "DEVC",
          "CMSC",
          "STAT",
          "COMM",
          "COMA",
          "SPCM",
          "THEA",
          "ENG",
          "FIL",
          "WIKA"
        ]
      },
      {
        "code": "FE 2",
        "title": "Elective (Technical)",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "DEVC",
          "CMSC",
          "STAT",
          "COMM",
          "COMA",
          "SPCM",
          "THEA",
          "ENG",
          "FIL",
          "WIKA"
        ]
      },
      {
        "code": "DEVC 103",
        "title": "Visual and Audiovisual Media Production",
        "units": 3,
        "year": 2,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "DEVC 126",
        "title": "Participatory Development Journalism",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "DEVC 144",
        "title": "Media-based Learning Systems",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "DEVC 153",
        "title": "Managing Information for Development",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "FE 3",
        "title": "Elective (Technical)",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "DEVC",
          "CMSC",
          "STAT",
          "COMM",
          "COMA",
          "SPCM",
          "THEA",
          "ENG",
          "FIL",
          "WIKA"
        ]
      },
      {
        "code": "FE 4",
        "title": "Elective (Technical)",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "DEVC",
          "CMSC",
          "STAT",
          "COMM",
          "COMA",
          "SPCM",
          "THEA",
          "ENG",
          "FIL",
          "WIKA"
        ]
      },
      {
        "code": "HK 12 (3)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "DEVC 136",
        "title": "Multi-media Materials Production and Management",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "DEVC 154",
        "title": "Communicating Science for Development",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "DEVC 195",
        "title": "Introduction to Communication Research",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FE 5",
        "title": "Elective (Technical)",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "DEVC",
          "CMSC",
          "STAT",
          "COMM",
          "COMA",
          "SPCM",
          "THEA",
          "ENG",
          "FIL",
          "WIKA"
        ]
      },
      {
        "code": "FE 6",
        "title": "Elective (SOSC)",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "ANTH",
          "ECON",
          "HIST",
          "POSC",
          "PSY",
          "SOC",
          "SOSC",
          "PHLO",
          "AERS"
        ]
      },
      {
        "code": "FE 7",
        "title": "Elective (SOSC)",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "ANTH",
          "ECON",
          "HIST",
          "POSC",
          "PSY",
          "SOC",
          "SOSC",
          "PHLO",
          "AERS"
        ]
      },
      {
        "code": "DEVC 198",
        "title": "Internship",
        "units": 3,
        "year": 3,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "DEVC 127",
        "title": "Data Journalism for Development",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "DEVC 145",
        "title": "Distance Learning Systems in Development Communication",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "DEVC 200",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "FE 8",
        "title": "Elective (Technical)",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "DEVC",
          "CMSC",
          "STAT",
          "COMM",
          "COMA",
          "SPCM",
          "THEA",
          "ENG",
          "FIL",
          "WIKA"
        ]
      },
      {
        "code": "FE 9",
        "title": "Elective (Technical)",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "DEVC",
          "CMSC",
          "STAT",
          "COMM",
          "COMA",
          "SPCM",
          "THEA",
          "ENG",
          "FIL",
          "WIKA"
        ]
      },
      {
        "code": "FE 10",
        "title": "Elective (SOSC)",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "ANTH",
          "ECON",
          "HIST",
          "POSC",
          "PSY",
          "SOC",
          "SOSC",
          "PHLO",
          "AERS"
        ]
      },
      {
        "code": "DEVC 128",
        "title": "Science Journalism",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "DEVC 155",
        "title": "Knowledge Management for Development",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "DEVC 180",
        "title": "Communication Campaigns and Programs",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "DEVC 199",
        "title": "Undergraduate Seminar",
        "units": 1,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "DEVC 200 (2)",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "FE 11",
        "title": "Elective (SOSC)",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective",
        "allow": [
          "ANTH",
          "ECON",
          "HIST",
          "POSC",
          "PSY",
          "SOC",
          "SOSC",
          "PHLO",
          "AERS"
        ]
      }
    ],
    "requiredCodes": [
      "ARTS 1",
      "STS 1",
      "PI 10",
      "DEVC 10",
      "DEVC 11",
      "ECON 11",
      "KAS 1",
      "ETHICS 1",
      "DEVC 20",
      "DEVC 30",
      "DEVC 40",
      "DEVC 50",
      "COMM 10",
      "DEVC 70",
      "DEVC 80",
      "DEVC 101",
      "DEVC 125",
      "DEVC 135",
      "STAT 166",
      "DEVC 103",
      "DEVC 126",
      "DEVC 144",
      "DEVC 153",
      "DEVC 136",
      "DEVC 154",
      "DEVC 195",
      "DEVC 198",
      "DEVC 127",
      "DEVC 145",
      "DEVC 200",
      "DEVC 128",
      "DEVC 155",
      "DEVC 180",
      "DEVC 199"
    ]
  },
  "ASDC": {
    "code": "ASDC",
    "name": "Associate of Science in Development Communication",
    "college": "CDC",
    "collegeName": "College of Development Communication",
    "available": true,
    "totalUnitsRequired": 72,
    "geCoursesRequired": 9,
    "tracks": null,
    "defaultTrack": null,
    "majorCourses": [
      {
        "code": "KAS 1",
        "title": "Kasaysayan ng Pilipinas/Philippine History",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STS 1",
        "title": "Science, Technology, and Society",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PI 10",
        "title": "The Life and Works of Jose Rizal",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "WIKA 1",
        "title": "Wika, Kultura, at Lipunan",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "DEVC 10",
        "title": "Introduction to Development Communication",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "DEVC 11",
        "title": "Introduction to Media Writing for Development",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "DEVC 20",
        "title": "Fundamentals of Development Journalism",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [
          "DEVC 11"
        ]
      },
      {
        "code": "DEVC 30",
        "title": "Fundamentals of Community Broadcasting",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [
          "DEVC 11"
        ]
      },
      {
        "code": "DEVC 40",
        "title": "Fundamentals of Educational Communication and Technology",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [
          "DEVC 11"
        ]
      },
      {
        "code": "DEVC 50",
        "title": "Introduction to Science Communication",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [
          "DEVC 11"
        ]
      },
      {
        "code": "DEVC 70",
        "title": "Interpersonal Communication in Development",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [
          "DEVC 10"
        ]
      },
      {
        "code": "DEVC 103",
        "title": "Visual and Audiovisual Media Production",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [
          "DEVC 40"
        ]
      },
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "DEVC 135",
        "title": "Multi-Media Materials Planning and Design",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [
          "DEVC 103"
        ]
      },
      {
        "code": "DEVC 125",
        "title": "Writing and Reporting for Development",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [
          "DEVC 20",
          "DEVC 30"
        ]
      },
      {
        "code": "MAJ 1",
        "title": "Technical Elective",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "elective"
      },
      {
        "code": "DEVC 80",
        "title": "Communication and Society",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [
          "DEVC 10"
        ]
      },
      {
        "code": "DEVC 144",
        "title": "Media-Based Learning Systems",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [
          "DEVC 135"
        ]
      },
      {
        "code": "DEVC 153",
        "title": "Managing Information for Development",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [
          "DEVC 50"
        ]
      },
      {
        "code": "MAJ 2",
        "title": "Technical Elective",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "elective"
      }
    ],
    "requiredCodes": [
      "KAS 1",
      "STS 1",
      "PI 10",
      "WIKA 1",
      "DEVC 10",
      "DEVC 11",
      "ARTS 1",
      "ETHICS 1",
      "DEVC 20",
      "DEVC 30",
      "DEVC 40",
      "DEVC 50",
      "DEVC 70",
      "DEVC 103",
      "COMM 10",
      "DEVC 135",
      "DEVC 125",
      "DEVC 80",
      "DEVC 144",
      "DEVC 153"
    ],
    "hkCoursesRequired": 3,
    "nstpCoursesRequired": 2
  },
  "DVM": {
    "code": "DVM",
    "name": "Doctor of Veterinary Medicine",
    "college": "CVM",
    "collegeName": "College of Veterinary Medicine",
    "available": true,
    "totalUnitsRequired": 221,
    "geCoursesRequired": 9,
    "hkCoursesRequired": 4,
    "nstpCoursesRequired": 2,
    "majorCourses": [
      {
        "code": "ETHICS 1",
        "title": "Ethics and Moral Reasoning in Everyday Life",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "KAS 1 / HIST 1",
        "title": "Kasaysayan ng Pilipinas / Philippine History",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "PI 10",
        "title": "The Life and Works of Jose Rizal",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "VMED 101",
        "title": "Animal Welfare",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "STS 1",
        "title": "Science, Technology, and Society",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 18",
        "title": "University Chemistry",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "NSTP 1",
        "title": "National Service Training Program I",
        "units": 3,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 11",
        "title": "Wellness and Basic Injury Management",
        "units": 2,
        "year": 1,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ARTS 1",
        "title": "Critical Perspectives in the Arts",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "CHEM 18.1",
        "title": "University Chemistry Laboratory",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "STAT 164",
        "title": "Statistics for the Biological Sciences",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ZOTC 111",
        "title": "General Principles of Animal Production",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "NSTP 2",
        "title": "National Service Training Program II",
        "units": 3,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 12",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 1,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "CHEM 40",
        "title": "Basic Organic Chemistry",
        "units": 4,
        "year": 1,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "CHEM 40.1",
        "title": "Basic Organic Chemistry Laboratory",
        "units": 1,
        "year": 1,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "GE",
        "title": "GE Elective",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": [],
        "genericRequirement": "ge"
      },
      {
        "code": "ABME 10",
        "title": "Foundations of Entrepreneurship",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ZOTC 112",
        "title": "Principles of Animal Breeding",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "CHEM 160",
        "title": "Introductory Biochemistry",
        "units": 3,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "VPHY 140",
        "title": "Biochemical Aspects of Animal Processes",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "HK 12 (2)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "COMM 10",
        "title": "Critical Perspectives in Communication",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "VETA 101",
        "title": "Macroscopic Anatomy I",
        "units": 5,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "VETA 105",
        "title": "Microscopic and Developmental Anatomy I",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ZOTC 113",
        "title": "Principles of Animal Nutrition",
        "units": 3,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "VPHY 141",
        "title": "General Physiology",
        "units": 4,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "HK 12 (3)",
        "title": "Human Kinetics Activities",
        "units": 2,
        "year": 2,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "VMCB 121",
        "title": "General Microbiology",
        "units": 4,
        "year": 2,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "VETA 102",
        "title": "Macroscopic Anatomy II",
        "units": 4,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "VETA 106",
        "title": "Microscopic and Developmental Anatomy II",
        "units": 4,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "VPHY 142",
        "title": "Systemic Physiology",
        "units": 4,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ZOTC 114",
        "title": "Swine Production",
        "units": 3,
        "year": 3,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "VMCB 123",
        "title": "Veterinary Virology",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "VPAR 131",
        "title": "Veterinary Entomology and Protozoology",
        "units": 4,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "VPHM 141",
        "title": "Veterinary Pharmacology and Therapeutics I",
        "units": 4,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "ZOTC 115",
        "title": "Ruminant Production",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "VMCB 122",
        "title": "Veterinary Bacteriology and Mycology",
        "units": 3,
        "year": 3,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "VPTH 121",
        "title": "General Pathology",
        "units": 4,
        "year": 3,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "ZOTC 116",
        "title": "Poultry Production",
        "units": 3,
        "year": 3,
        "sem": "midyear",
        "prereqs": []
      },
      {
        "code": "VMCB 124",
        "title": "Fundamentals of Immunology",
        "units": 2,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "VPAR 132",
        "title": "Veterinary Helminthology",
        "units": 4,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "VPH 121",
        "title": "Epidemiology",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "VPHM 142",
        "title": "Veterinary Pharmacology and Therapeutics II",
        "units": 4,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "VPTH 122",
        "title": "Systemic Pathology",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ZOTC 117",
        "title": "Equine Production",
        "units": 2,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "ZOTC 119",
        "title": "Husbandry and Health Management of Laboratory Animals",
        "units": 3,
        "year": 4,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "VMED 151",
        "title": "General Principles of Veterinary Medicine",
        "units": 2,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "VMED 195",
        "title": "Research Methods in Veterinary Medicine",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "VPH 122",
        "title": "Zoonoses",
        "units": 2,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "VPTH 123",
        "title": "Clinical Pathology",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "VPHY 143",
        "title": "Veterinary Endocrinology and Reproductive Physiology",
        "units": 4,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "VSUR 151",
        "title": "Principles of Veterinary Anesthesiology and Surgery",
        "units": 3,
        "year": 4,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "VSUR 154",
        "title": "Veterinary Diagnostic Imaging",
        "units": 2,
        "year": 5,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "VETC 171",
        "title": "Introduction to Clinics",
        "units": 2,
        "year": 5,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "VMED 152",
        "title": "Canine and Feline Medicine",
        "units": 4,
        "year": 5,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "VMED 162",
        "title": "Poultry Medicine",
        "units": 3,
        "year": 5,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "VPH 123",
        "title": "Food Hygiene",
        "units": 4,
        "year": 5,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "VSUR 152",
        "title": "Small Animal Surgery",
        "units": 4,
        "year": 5,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "VETC 172",
        "title": "Clinical Clerkship",
        "units": 2,
        "year": 5,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "VMED 155",
        "title": "Theriogenology",
        "units": 3,
        "year": 5,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "VMED 161",
        "title": "Equine Medicine",
        "units": 2,
        "year": 5,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "VMED 163",
        "title": "Ruminant Medicine",
        "units": 2,
        "year": 5,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "VMED 164",
        "title": "Swine Medicine",
        "units": 3,
        "year": 5,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "VMED 165",
        "title": "Aquatic and Wildlife Medicine",
        "units": 2,
        "year": 5,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "VSUR 153",
        "title": "Large Animal Surgery",
        "units": 3,
        "year": 5,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "VMED 200",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 5,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "VETC 173",
        "title": "Clinical Conference I",
        "units": 1,
        "year": 6,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "VETC 175",
        "title": "Clinical Internship I",
        "units": 6,
        "year": 6,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "VELD 161.1",
        "title": "Laboratory Diagnostics in Veterinary Medicine",
        "units": 2,
        "year": 6,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "VMED 156",
        "title": "Jurisprudence, Ethics and Economics",
        "units": 2,
        "year": 6,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "VMED 200 (2)",
        "title": "Undergraduate Thesis",
        "units": 3,
        "year": 6,
        "sem": "1",
        "prereqs": []
      },
      {
        "code": "VETC 174",
        "title": "Clinical Conference II",
        "units": 1,
        "year": 6,
        "sem": "2",
        "prereqs": []
      },
      {
        "code": "VETC 176",
        "title": "Clinical Internship II",
        "units": 14,
        "year": 6,
        "sem": "2",
        "prereqs": []
      }
    ],
    "requiredCodes": [
      "ETHICS 1",
      "KAS 1",
      "PI 10",
      "VMED 101",
      "STS 1",
      "CHEM 18",
      "ARTS 1",
      "CHEM 18.1",
      "STAT 164",
      "ZOTC 111",
      "CHEM 40",
      "CHEM 40.1",
      "ABME 10",
      "ZOTC 112",
      "CHEM 160",
      "VPHY 140",
      "COMM 10",
      "VETA 101",
      "VETA 105",
      "ZOTC 113",
      "VPHY 141",
      "VMCB 121",
      "VETA 102",
      "VETA 106",
      "VPHY 142",
      "ZOTC 114",
      "VMCB 123",
      "VPAR 131",
      "VPHM 141",
      "ZOTC 115",
      "VMCB 122",
      "VPTH 121",
      "ZOTC 116",
      "VMCB 124",
      "VPAR 132",
      "VPH 121",
      "VPHM 142",
      "VPTH 122",
      "ZOTC 117",
      "ZOTC 119",
      "VMED 151",
      "VMED 195",
      "VPH 122",
      "VPTH 123",
      "VPHY 143",
      "VSUR 151",
      "VSUR 154",
      "VETC 171",
      "VMED 152",
      "VMED 162",
      "VPH 123",
      "VSUR 152",
      "VETC 172",
      "VMED 155",
      "VMED 161",
      "VMED 163",
      "VMED 164",
      "VMED 165",
      "VSUR 153",
      "VMED 200",
      "VETC 173",
      "VETC 175",
      "VELD 161.1",
      "VMED 156",
      "VETC 174",
      "VETC 176"
    ]
  }
};

// Group programs by college
const COLLEGES = {
  "CAS": { name: "College of Arts and Sciences", programs: [] },
  "CAFS": { name: "College of Agriculture and Food Science", programs: [] },
  "CEAT": { name: "College of Engineering and Agro-Industrial Technology", programs: [] },
  "CFNR": { name: "College of Forestry and Natural Resources", programs: [] },
  "CEM": { name: "College of Economics and Management", programs: [] },
  "CHE": { name: "College of Human Ecology", programs: [] },
  "CVM": { name: "College of Veterinary Medicine", programs: [] },
  "CDC": { name: "College of Development Communication", programs: [] },
  "CPAf": { name: "College of Public Affairs and Development", programs: [] },
};

// Populate colleges with programs
Object.values(UPLB_PROGRAMS).forEach(program => {
  if (COLLEGES[program.college]) {
    COLLEGES[program.college].programs.push(program);
  }
});

// Current selected program (default to BSCS)
let currentProgram = UPLB_PROGRAMS["BSCS"];

// Get current curriculum based on selected program
function getCurrentCurriculum() {
  return currentProgram;
}

// Set current program
function setCurrentProgram(programCode) {
  if (UPLB_PROGRAMS[programCode]) {
    currentProgram = UPLB_PROGRAMS[programCode];
    return true;
  }
  return false;
}

// Detect the student's track (SP or thesis) from AMIS rows. Any enrollment
// counts, including the course being taken right now (no grade yet) and a
// failed attempt; only a drop or withdrawal does not. Rows can be popup shape
// ({ courseCode, grade }) or curriculum shape ({ code }).
function detectTrack(courses, program = currentProgram) {
  if (!program?.tracks) return null;

  const codes = (courses || [])
    .filter(c => !['DRP', 'W'].includes(String(c.grade ?? '').toUpperCase().trim()))
    .map(c => normalizeCourseCode(c.code || c.courseCode));

  // Longest code first, so "AAE 200A" is not mistaken for "AAE 200".
  const tracks = Object.entries(program.tracks)
    .sort(([, a], [, b]) => b.code.length - a.code.length);
  for (const [trackKey, track] of tracks) {
    const trackCode = normalizeCourseCode(track.code);
    if (codes.some(code => code.startsWith(trackCode))) {
      return trackKey;
    }
  }

  return null;
}

// Get free elective units based on track
function getFreeElectiveUnits(track, program = currentProgram) {
  if (!program?.tracks) return 15; // Default
  return program.tracks[resolveTrack(program, track)]?.freeElectiveUnits ?? 15;
}

// Count completed GE courses
function countCompletedGE(completedCourses) {
  return completedCourses.filter(c => isGECourse(c.code || c.courseCode, c.title || c.courseTitle)).length;
}

// Whether the planner can trust a program's data, for a low-confidence banner.
function getProgramDataQuality(programCode) {
  const program = UPLB_PROGRAMS[programCode];
  if (!program) return { confident: false, reasons: ["This program isn't in GradeSim yet."] };
  const reasons = program.available ? [] : ['The checklist for this program is incomplete, so the plan may miss courses.'];
  return { confident: reasons.length === 0, reasons };
}

// For backwards compatibility
const BSCS_CURRICULUM = UPLB_PROGRAMS["BSCS"];

// Content scripts (Class Planner) read the program database through the
// isolated world, so expose it on the global object as well.
if (typeof globalThis === 'object') {
  globalThis.UPLB_PROGRAMS = UPLB_PROGRAMS;
  globalThis.UPLB_IS_GE = isGECourse;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    UPLB_PROGRAMS,
    COLLEGES,
    normalizeCourseCode,
    isNonGwaCourseCode,
    getCurrentCurriculum,
    setCurrentProgram,
    detectTrack,
    getFreeElectiveUnits,
    resolveTrack,
    trackCourses,
    freeElectiveCourses,
    isGECourse,
    genericRequirementCourses,
    applySpecialization,
    activeProgramCourses,
    specializationLabel,
    detectSpecialization,
    getPlannerCourses,
    getCompletedRequirementSlotCodes,
    countCompletedGE,
    getProgramDataQuality,
    BSCS_CURRICULUM
  };
}
