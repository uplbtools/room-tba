(function () {
  'use strict';
  // GradeSim planner schedule builder.
  //
  // Given one year/semester of the 2018 BSCS curriculum, pick a random set of
  // real AMIS sections that do not overlap, resolving the ELECTIVE slots from
  // courses outside the curriculum and the GE slots from the GE elective list.
  // Everything here is pure data + computation so it can be unit tested without
  // a browser.

  const data = globalThis.GradeSimAmis;
  const normalize = value => String(value || '').trim().replace(/\s+/g, ' ').toUpperCase();
  // A repeated enrollment is written "CHE 200 (2)" in the curriculum sheet.
  // AMIS still calls the subject "CHE 200", so search without the suffix.
  const baseCode = value => normalize(value).replace(/\s*\(\d+\)$/, '').trim();

  // The 2018 BSCS curriculum exactly as printed on the curriculum sheet.
  const BSCS_YEARS = [
    { key: '1-1', year: 1, sem: '1', label: '1st Year — 1st Sem',
      codes: ['CMSC 12', 'CMSC 56', 'ETHICS 1', 'MATH 27', 'STS 1', 'HK 11'] },
    { key: '1-2', year: 1, sem: '2', label: '1st Year — 2nd Sem',
      codes: ['ARTS 1', 'CMSC 21', 'CMSC 57', 'MATH 28', 'KAS 1 / HIST 1', 'HK 12 or 13'] },
    { key: '2-1', year: 2, sem: '1', label: '2nd Year — 1st Sem',
      codes: ['CMSC 22', 'CMSC 123', 'CMSC 130', 'CMSC 150', 'PI 10', 'HK 12 or 13', 'NSTP 1'] },
    { key: '2-2', year: 2, sem: '2', label: '2nd Year — 2nd Sem',
      codes: ['CMSC 23', 'CMSC 100', 'CMSC 127', 'CMSC 131', 'STAT 101', 'HK 12 or 13', 'NSTP 2'] },
    { key: '3-1', year: 3, sem: '1', label: '3rd Year — 1st Sem',
      codes: ['COMM 10', 'CMSC 124', 'CMSC 125', 'CMSC 132', 'CMSC 141', 'CMSC 170'] },
    { key: '3-2', year: 3, sem: '2', label: '3rd Year — 2nd Sem',
      codes: ['CMSC 128', 'CMSC 137', 'CMSC 142', 'CMSC 173', 'CMSC 180', 'GE'] },
    { key: '3-M', year: 3, sem: 'M', label: '3rd Year — Midyear',
      codes: ['CMSC 198'] },
    { key: '4-1-thesis', year: 4, sem: '1', label: '4th Year — 1st Sem (Thesis)',
      codes: ['CMSC 199', 'CMSC 200', 'ENG 10', 'GE', 'ELECTIVE', 'ELECTIVE'] },
    { key: '4-2-thesis', year: 4, sem: '2', label: '4th Year — 2nd Sem (Thesis)',
      codes: ['CMSC 200', 'GE', 'ELECTIVE', 'ELECTIVE', 'ELECTIVE', 'ELECTIVE'] },
    { key: '4-1-sp', year: 4, sem: '1', label: '4th Year — 1st Sem (SP)',
      codes: ['CMSC 190', 'CMSC 199', 'ENG 10', 'GE', 'ELECTIVE', 'ELECTIVE', 'ELECTIVE'] },
    { key: '4-2-sp', year: 4, sem: '2', label: '4th Year — 2nd Sem (SP)',
      codes: ['CMSC 190', 'GE', 'ELECTIVE', 'ELECTIVE', 'ELECTIVE', 'ELECTIVE'] },
  ];

  // GE elective list from the GE elective sheet.
  const GE_ELECTIVES = [
    'HUM 3', 'KAS 4', 'MATH 10', 'PHILARTS 1', 'PHLO 1', 'PS 21', 'SAS 1',
    'SCIENCE 10', 'SCIENCE 11', 'SOSC 3', 'WIKA 1',
  ];

  // Alternatives written with "or" / "/" on the curriculum sheet. HK 13 is not
  // an offered subject, so "HK 12 or 13" resolves to HK 12 only.
  const ALTERNATIVES = {
    'KAS 1 / HIST 1': ['KAS 1', 'HIST 1'],
    'HK 12 OR 13': ['HK 12'],
  };

  // Codes that appear on the sheet but are not real subjects.
  const INVALID_CODES = new Set(['HK 13']);

  const GE_TOKEN = 'GE';
  const ELECTIVE_TOKEN = 'ELECTIVE';
  const FE_TOKEN = /^FE(?:\s*\d+)?$/;
  const MAJ_TOKEN = /^MAJ(?:\s*\d+)?$/;
  // Placeholder tokens are never real AMIS course codes, even if a test fixture
  // or a malformed catalog row exposes them as live classes.
  const isPlaceholderCode = code => code === GE_TOKEN || code === ELECTIVE_TOKEN
    || FE_TOKEN.test(code) || MAJ_TOKEN.test(code);
  const isGeToken = code => code === GE_TOKEN || /^GE\s+ELECTIVE$/.test(code);

  // Any sheet choice written with "/" or "OR" is resolved as a 50/50 option
  // pair; HK 12/13 only ever yields HK 12 because HK 13 does not exist.
  function alternativesFor(token) {
    const key = normalize(token);
    if (!key) return [];
    if (/^HK\s*12\s*(?:\/|OR)\s*13$/.test(key)) return ['HK 12'];
    const direct = ALTERNATIVES[key];
    if (direct) return direct.map(baseCode).filter(code => !INVALID_CODES.has(code));
    if (/\/|\bOR\b/.test(key)) {
      const parts = key
        .split(/\s*(?:\/|\bOR\b)\s*/)
        .map(baseCode)
        .filter(Boolean);
      if (parts.length > 1
        && parts.every(part => /^[A-Z][A-Z0-9]*\s+\d/.test(part))) {
        return [...new Set(parts.filter(part => !INVALID_CODES.has(part)))];
      }
    }
    return [];
  }

  // Every literal course code that belongs to the BSCS curriculum. Used to keep
  // free electives from duplicating a curriculum subject.
  const CURRICULUM_CODES = new Set();
  for (const entry of BSCS_YEARS) {
    for (const token of entry.codes) {
      const alternatives = ALTERNATIVES[normalize(token)];
      if (alternatives) { for (const code of alternatives) CURRICULUM_CODES.add(baseCode(code)); continue; }
      if (token === GE_TOKEN || token === ELECTIVE_TOKEN) continue;
      if (INVALID_CODES.has(normalize(token))) continue;
      CURRICULUM_CODES.add(baseCode(token));
    }
  }
  // Thesis and SP routes are both part of the programme.
  for (const code of ['CMSC 190', 'CMSC 199', 'CMSC 200']) CURRICULUM_CODES.add(code);

  const GE_SET = new Set(GE_ELECTIVES.map(normalize));

  const shuffle = (items, rng) => {
    const copy = items.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  function meetingsOf(row) {
    const output = [];
    for (const date of row?.class_dates || []) {
      const days = data.meetingDays(date?.date);
      const start = data.minutes(date?.start_time);
      const end = data.minutes(date?.end_time);
      if (!days.length || start == null || end == null || end <= start) continue;
      output.push({ days, start, end });
    }
    return output;
  }

  const overlaps = (a, b) => a.days.some(day => b.days.includes(day)) && a.start < b.end && b.start < a.end;

  function fits(meetings, busy) {
    for (const meeting of meetings) {
      for (const other of busy) if (overlaps(meeting, other)) return false;
    }
    return true;
  }

  // Group AMIS rows into section choices: one lecture plus any child lab rows
  // that belong to the same section.
  // The planner stores a display string, not intervals, so build one it can parse.
  const clock = minutesValue => {
    const hour24 = Math.floor(minutesValue / 60);
    const hour = hour24 % 12 || 12;
    return `${hour}:${String(minutesValue % 60).padStart(2, '0')} ${hour24 < 12 ? 'AM' : 'PM'}`;
  };
  function scheduleText(meetings) {
    return (meetings || [])
      .map(meeting => `${meeting.days.join('')} ${clock(meeting.start)}-${clock(meeting.end)}`)
      .join(', ');
  }

  // A child slot ("A-1L", "AB3L", "AB1R", "B2C") belongs to its lecture unit.
  // AMIS sometimes supplies `parent`, but often only the section name carries
  // it, so both are used. The compact pattern is greedy so CD11C belongs to
  // CD1, not to a non-existent CD lecture. CPT components use the same shape
  // (ABE 52 B2C is the CPT child of ABE 52 B).
  const parentCandidatesOf = value => {
    const section = normalize(value);
    const out = [];
    const addChain = base => {
      let current = normalize(base);
      if (!/[A-Z]/.test(current)) return;
      while (current && current !== section) {
        if (!out.includes(current)) out.push(current);
        if (!/\d$/.test(current)) break;
        current = current.slice(0, -1);
      }
    };
    const hyphenated = section.match(/^(.+)-\d+[A-Z]+$/);
    if (hyphenated?.[1]) { addChain(hyphenated[1]); return out; }
    // Recit suffix before the compact pattern: AB1R belongs to AB1 (or AB if
    // AB1 is absent), not directly to AB. This also keeps WX1R -> WX1 -> WX.
    if (section.endsWith('R') && /[A-Z]/.test(section.slice(0, -1))) {
      addChain(section.slice(0, -1));
      return out;
    }
    // Require a leading letter so numeric-only lab sections such as CHEM
    // 18.1's 10L..16L stay standalone instead of becoming children of "1".
    const compactChild = section.match(/^(.+)\d+[A-Z]+$/);
    if (compactChild?.[1]) addChain(compactChild[1]);
    return out;
  };
  const parentOfSection = value => parentCandidatesOf(value)[0] || null;

  const parentSectionIn = (section, known) => {
    const value = normalize(section);
    for (const candidate of parentCandidatesOf(value)) {
      if (candidate && candidate !== value && known.has(candidate)) return candidate;
    }
    return null;
  };

  const sameMeeting = (a, b) => a.start === b.start && a.end === b.end
    && a.days.length === b.days.length && a.days.every(day => b.days.includes(day));

  // Build one offering's entries: a lecture plus exactly one lab/recit
  // alternative. Rows with the same section and type are merged (the same lab
  // offered as several meeting rows is one component; four lab alternatives are
  // four separate choices, never one offering with four labs).
  function offerEntries(rows) {
    const components = new Map();
    for (const row of rows) {
      const section = normalize(row.section);
      const type = normalize(row.type || 'LEC');
      if (!section) continue;
      const key = `${section}|${type}`;
      if (!components.has(key)) {
        components.set(key, {
          section,
          type,
          courseCode: normalize(row.course?.course_code || row.course_code),
          courseTitle: row.course?.title || '',
          roomCode: row.roomCode || row.room || row.facility?.code || row.facility_id || '',
          meetings: [],
        });
      }
      const component = components.get(key);
      if (!component.roomCode && (row.roomCode || row.room)) {
        component.roomCode = row.roomCode || row.room;
      }
      for (const meeting of meetingsOf(row)) {
        if (!component.meetings.some(existing => sameMeeting(existing, meeting))) {
          component.meetings.push(meeting);
        }
      }
    }
    const entries = [];
    const busy = [];
    for (const component of components.values()) {
      // A component may not overlap another component of the same offering
      // unless it is literally the same meeting (a shared lecture/lab slot).
      const clash = component.meetings.some(meeting =>
        busy.some(other => overlaps(meeting, other) && !sameMeeting(meeting, other)));
      if (clash) return { ok: false, entries: [], meetings: [] };
      busy.push(...component.meetings);
      entries.push({
        courseCode: component.courseCode,
        section: component.section,
        type: component.type,
        courseTitle: component.courseTitle,
        roomCode: component.roomCode,
        schedule: component.meetings.length ? scheduleText(component.meetings) : 'TBA',
        meetings: component.meetings,
      });
    }
    return { ok: entries.length > 0, entries, meetings: busy };
  }

  // AMIS lists child lab/recit rows with the parent LEC embedded in `parent`,
  // but often no separate lecture row. Without expanding it, a course looks
  // like a lab-only subject and its lecture never reaches the plan.
  function withEmbeddedParents(rows) {
    const list = Array.isArray(rows) ? rows.slice() : [];
    const ids = new Set(list.map(row => row?.id).filter(id => id != null));
    const sectionKeys = new Set(list.map(row => {
      const code = normalize(row.course?.course_code || row.course_code);
      return `sec:${code}|${normalize(row.section)}|${normalize(row.type || 'LEC')}`;
    }));
    const seen = new Set();
    for (const row of list) {
      const parent = row?.parent;
      if (!parent || !parent.section) continue;
      // A parent from another term is not this section's lecture.
      if (parent.term_id != null && row?.term_id != null
        && String(parent.term_id) !== String(row.term_id)) continue;
      const courseCode = normalize(row.course?.course_code || row.course_code);
      const sectionKey = `sec:${courseCode}|${normalize(parent.section)}|${normalize(parent.type || 'LEC')}`;
      const key = parent.id != null
        ? `id:${parent.id}`
        : sectionKey;
      if ((parent.id != null && ids.has(parent.id)) || seen.has(key) || sectionKeys.has(sectionKey)) continue;
      seen.add(key);
      list.push({
        ...parent,
        course: row.course || parent.course,
        course_code: row.course?.course_code || row.course_code,
        term_id: parent.term_id ?? row.term_id,
        id: parent.id ?? `gradesim-parent-${key}`,
        class_dates: Array.isArray(parent.class_dates) ? parent.class_dates : [],
        roomCode: parent.facility_id || parent.roomCode || row.facility_id || '',
        parent: undefined,
      });
    }
    return list;
  }

  function sectionChoices(rows) {
    const expanded = withEmbeddedParents(rows);
    const bySection = new Map();
    const explicitParent = new Map();
    for (const row of expanded) {
      const section = normalize(row.section);
      if (!section) continue;
      if (!bySection.has(section)) bySection.set(section, []);
      bySection.get(section).push(row);
      const parent = normalize(row.parent?.section);
      if (parent && parent !== section && !explicitParent.has(section)) explicitParent.set(section, parent);
    }
    const known = new Set(bySection.keys());
    const lectureSections = [...known].filter(candidate =>
      (bySection.get(candidate) || []).some(row => normalize(row.type || 'LEC') === 'LEC'));
    const lectureKnown = new Set(lectureSections);
    const componentTypes = new Set(['LAB', 'CPT', 'RCT', 'REC', 'RECIT', 'IND']);
    const childOf = new Map();
    const children = new Map();
    for (const section of known) {
      const own = bySection.get(section) || [];
      const lectureOnly = own.length > 0
        && own.every(row => normalize(row.type || 'LEC') === 'LEC');
      // AMIS's `parent` link is authoritative when it points at a known
      // section. The section-name pattern is the fallback for rows that omit
      // `parent` (not every CPT/recit name follows the same convention).
      // A lecture-only section is never a child of another section: without
      // this guard BMS 302 TBA1L (LEC) looked like a child of its TBA (LAB)
      // section and both became circular plan choices.
      const explicit = explicitParent.get(section);
      let parent = !lectureOnly && explicit && known.has(explicit) ? explicit : null;
      if (!parent && !lectureOnly) {
        parent = parentSectionIn(section, lectureKnown);
        // Digits-only, activity-letter, and reversed component names have no
        // parent Room TBA's patterns recognize. Resolve them by lecture name
        // only when this section's own rows are components, never for numeric
        // lecture aliases such as X1 or for ordinary lecture sections.
        if (!parent && own.some(row => componentTypes.has(normalize(row.type || '')))) {
          parent = lectureSections
            .filter(candidate => candidate !== section
              && section.startsWith(candidate) && /^\d+$/.test(section.slice(candidate.length)))
            .sort((a, b) => b.length - a.length)[0] || null;
          if (!parent) {
            // Activity-letter suffix: CHEM 192 EF1L under EF1, VMED 311/312
            // TBAL under TBA, VEPI 226 TBA under TB.
            parent = lectureSections
              .filter(candidate => candidate !== section
                && section.startsWith(candidate) && /^[A-Z]+$/.test(section.slice(candidate.length)))
              .sort((a, b) => b.length - a.length)[0] || null;
          }
          if (!parent) {
            // Reversed placeholder lab: VPHY 243 TBA under TBA1, BMS 302 TBA
            // under TBA1L.
            const reversed = lectureSections.filter(candidate => candidate !== section
              && candidate.startsWith(section)
              && /^(?:\d+[A-Z]*|[A-Z]+)$/.test(candidate.slice(section.length)));
            if (reversed.length === 1) parent = reversed[0];
          }
        }
      }
      childOf.set(section, parent);
      if (parent) {
        if (!children.has(parent)) children.set(parent, []);
        children.get(parent).push(section);
      }
    }
    const isNumericLectureAlias = section => {
      const match = section.match(/^(.+?)(\d+)$/);
      if (!match) return false;
      const base = match[1];
      if (!known.has(base)) return false;
      const own = bySection.get(section) || [];
      const baseRows = bySection.get(base) || [];
      if (!own.length || own.some(row => normalize(row.type || 'LEC') !== 'LEC')) return false;
      return baseRows.some(row => normalize(row.type || 'LEC') === 'LEC');
    };
    const choices = [];
    for (const section of known) {
      // AMIS can echo a lecture as "W" and "W1" (or "X" and "X1"). Room TBA
      // only lists the base section, so a standalone numeric alias would be
      // reported as not offered. Drop the alias whenever the base lecture
      // exists; a numeric section with no base (only "W1" live) still works.
      if (isNumericLectureAlias(section)) continue;
      const parent = childOf.get(section);
      const isChild = parent && parent !== section;
      const ownRows = bySection.get(section) || [];
      // A lecture with lab/recit alternatives is represented by its children;
      // adding a lecture-only choice would let the solver pick the lecture
      // without any lab. If the lecture section itself carries a lab, the
      // planner keeps that parent offering too, so keep it here.
      const parentHasLab = ownRows.some(row => normalize(row.type || 'LEC') !== 'LEC');
      if (!isChild && children.has(section) && !parentHasLab) continue;
      // A child offering is the parent's LECTURE plus the chosen child. Never
      // pull the parent's own lab into a child alternative; that is how one lab
      // could be multiplied or made to collide with its lecture.
      const parentLectures = isChild
        ? (bySection.get(parent) || []).filter(row => normalize(row.type || 'LEC') === 'LEC')
        : [];
      const group = isChild ? [...parentLectures, ...ownRows] : ownRows;
      const offering = offerEntries(group);
      if (!offering.ok) continue;
      choices.push({ section, entries: offering.entries, meetings: offering.meetings });
    }
    return choices;
  }

  function prereqMet(code, catalog, passed) {
    const entry = catalog?.[code];
    if (!entry) return true; // no data: do not exclude a live course
    for (const group of entry.pre || []) {
      const options = Array.isArray(group) ? group : [group];
      if (!options.some(option => passed.has(normalize(option)))) return false;
    }
    return true;
  }

  // A GE can hide behind a major prefix (PHLO 1, HIST 1), so check the shared
  // GE detector as well as the local BSCS elective list and catalog titles.
  function isGeneralEducation(code, catalog, rowTitle = '') {
    const key = normalize(code);
    if (!key) return false;
    if (GE_SET.has(key)) return true;
    const title = String(rowTitle || catalog?.[key]?.title || '');
    const check = globalThis.UPLB_IS_GE;
    if (typeof check === 'function' && check(key, title)) return true;
    return /^\s*\(?GE\)?(?:\b|\.)/i.test(title) || /\bGENERAL EDUCATION\b/i.test(title);
  }

  // Master's/doctoral subjects are numbered 200 and above. Undergraduate
  // thesis/practice courses also sit there, but the title filter below already
  // removes the research and field courses that should never be electives.
  const courseNumber = code => {
    const match = String(code || '').match(/\b(\d+)/);
    return match ? Number(match[1]) : 0;
  };
  const NON_ELECTIVE_TITLE = /\b(?:THESIS|DISSERTATION|SPECIAL\s+(?:TOPICS?|PROBLEMS?|STUDY|STUDIES|PROJECT)|PRACTICUM|(?:MAJOR\s+)?PRACTICE|INTERNSHIP|SUPERVISED\s+FIELD(?:\s+EXPERIENCE)?|STUDENT\s+TEACHING|SEMINARS?)\b/;
  const LANGUAGE_PREFIX = /^(?:SPAN|FRCH|JAP|KOR|CHIN|GERM|ITAL|LATIN|RUS|ARAB|THAI|VIET|FIL|WIKA|ENG|ENGL|ENGLISH|BAHASA|MALAY|PORT)\b/;

  function isBlockedElective(code, row, catalog) {
    const key = normalize(code);
    if (!key || /^(HK|PE|NSTP)\b/.test(key)) return true;
    const number = courseNumber(key);
    // 190/191 are special problems/topics; 198/199 are internship/seminar.
    if (number >= 200 || [190, 191, 198, 199].includes(number)) return true;
    const title = String(row?.course?.course_title || row?.course_title || catalog?.[key]?.title || '');
    if (isGeneralEducation(key, catalog, title)) return true;
    return NON_ELECTIVE_TITLE.test(title.toUpperCase());
  }

  const hasCoursePrefix = (code, prefix) => Boolean(prefix)
    && (code === prefix || code.startsWith(`${prefix} `));

  // Category-level weights keep a priority category's total probability stable
  // even when it has many fewer live sections than the related pool.
  function categoryWeightMap(categories) {
    const active = categories.filter(category => category.codes.length && category.share > 0);
    const totalShare = active.reduce((sum, category) => sum + category.share, 0) || 1;
    const totalCodes = active.reduce((sum, category) => sum + category.codes.length, 0) || 1;
    const weights = new Map();
    for (const category of active) {
      const each = (category.share / totalShare) * totalCodes / category.codes.length;
      for (const code of category.codes) weights.set(code, each);
    }
    return {
      weights,
      groups: active.map(category => ({
        key: category.key,
        share: category.share,
        codes: category.codes.slice(),
      })),
    };
  }

  // FE order: degree-prefix course, related cluster course, language without
  // prerequisites, other no-prerequisite course, prerequisite already satisfied,
  // unknown data. The cluster (primary + related) owns 70% of the total; the
  // remaining 30% keeps language/no-prerequisite/other electives reachable.
  function feWeightsFor(codes, catalog, primary, clusterPrefixes = new Set()) {
    const categories = {
      primary: [], cluster: [], language: [], noPrereq: [], prereq: [], unknown: [],
    };
    for (const code of codes) {
      if (hasCoursePrefix(code, primary)) { categories.primary.push(code); continue; }
      if (clusterPrefixes.has(code.split(' ')[0])) { categories.cluster.push(code); continue; }
      const entry = catalog?.[code];
      const prereqs = Array.isArray(entry?.pre) ? entry.pre : null;
      if (prereqs && prereqs.length === 0 && LANGUAGE_PREFIX.test(code)) categories.language.push(code);
      else if (prereqs && prereqs.length === 0) categories.noPrereq.push(code);
      else if (prereqs && prereqs.length > 0) categories.prereq.push(code);
      else categories.unknown.push(code);
    }
    return categoryWeightMap([
      { key: 'primary', codes: categories.primary, share: 0.43 },
      { key: 'cluster', codes: categories.cluster, share: 0.27 },
      { key: 'language', codes: categories.language, share: 0.11 },
      { key: 'noPrereq', codes: categories.noPrereq, share: 0.09 },
      { key: 'prereq', codes: categories.prereq, share: 0.07 },
      { key: 'unknown', codes: categories.unknown, share: 0.03 },
    ]);
  }

  function weightedShuffle(items, rng, weightOf) {
    return items
      .map(item => ({ item, key: Math.pow(rng(), 1 / Math.max(1e-6, weightOf(item))) }))
      .sort((a, b) => b.key - a.key)
      .map(entry => entry.item);
  }

  // A 30-code search window must not be filled entirely by one category. Give
  // each category a proportional quota (at least one live code), then fill the
  // rest by weight. This is what keeps related FE/MAJ categories reachable when
  // the degree-prefix pool has many sections.
  function stratifiedCodes(pool, rng, limit = 30) {
    const groups = pool?.groups || [];
    const all = groups.flatMap(group => group.codes);
    if (all.length <= limit) return shuffle(all, rng);
    const picked = new Set();
    let remaining = limit;
    const totalShare = groups.reduce((sum, group) => sum + group.share, 0) || 1;
    for (const group of groups) {
      if (!group.codes.length || remaining <= 0) continue;
      const quota = Math.min(
        group.codes.length,
        Math.max(1, Math.floor(limit * group.share / totalShare)),
        remaining,
      );
      for (const code of shuffle(group.codes, rng).slice(0, quota)) picked.add(code);
      remaining = limit - picked.size;
    }
    if (remaining > 0) {
      const rest = all.filter(code => !picked.has(code));
      const order = weightedShuffle(rest, rng, code => pool.weights.get(code) || 1);
      for (const code of order) {
        if (picked.size >= limit) break;
        picked.add(code);
      }
    }
    return [...picked];
  }

  function livePrefixesFor(classes) {
    const prefixes = new Set();
    for (const row of classes || []) {
      const code = normalize(row.course?.course_code || row.course_code);
      const prefix = code.split(' ')[0];
      if (prefix) prefixes.add(prefix);
    }
    return prefixes;
  }

  function titleCategoryPrefixes(title, livePrefixes) {
    const prefixes = new Set();
    for (const token of String(title || '').toUpperCase().match(/\b[A-Z]{2,12}\b/g) || []) {
      if (livePrefixes.has(token)) prefixes.add(token);
    }
    return prefixes;
  }

  // Free electives: live courses outside the curriculum whose prerequisites are
  // already satisfied by the assumed passed subjects.
  function electivePool({ classes, catalog, passed, excluded = CURRICULUM_CODES }) {
    const pool = new Map();
    for (const row of classes) {
      const code = normalize(row.course?.course_code || row.course_code);
      if (!code || isPlaceholderCode(code) || excluded.has(code) || isBlockedElective(code, row, catalog)) continue;
      if (!prereqMet(code, catalog, passed)) continue;
      if (!pool.has(code)) pool.set(code, []);
      pool.get(code).push(row);
    }
    return [...pool.entries()].map(([code, rows]) => ({ code, rows }));
  }

  function literalCodesForGroup(group) {
    const codes = [];
    for (const token of group?.codes || []) {
      const key = baseCode(token);
      if (!key) continue;
      if (isPlaceholderCode(key) || isGeToken(key)) continue;
      if (FE_TOKEN.test(key) || MAJ_TOKEN.test(key)) continue;
      const alternatives = alternativesFor(token);
      if (alternatives.length) { codes.push(...alternatives.map(baseCode)); continue; }
      if (!/\d/.test(key) || INVALID_CODES.has(key)) continue;
      codes.push(baseCode(key));
    }
    return codes;
  }

  function semRank(value) {
    return /^m/i.test(String(value || '')) ? 3 : Number(value) || 0;
  }

  function priorCodesFor(entry, groups) {
    const passed = new Set();
    const targetRank = semRank(entry.sem);
    for (const group of groups) {
      if (!group) continue;
      if (group.year < entry.year || (group.year === entry.year && semRank(group.sem) < targetRank)) {
        for (const code of literalCodesForGroup(group)) passed.add(normalize(code));
      }
    }
    return passed;
  }

  function requiredCodesFor(groups) {
    const required = new Set();
    for (const group of groups) {
      for (const code of literalCodesForGroup(group)) required.add(normalize(code));
    }
    return required;
  }

  function programForEntry(entry) {
    const code = normalize(entry?.programCode);
    if (!code) return null;
    const programs = globalThis.UPLB_PROGRAMS || {};
    return programs[code]
      || Object.values(programs).find(program => normalize(program?.code) === code)
      || null;
  }

  function addMajorCode(target, value, source = 'prefixes') {
    const code = baseCode(value);
    if (!code) return;
    const prefix = code.split(' ')[0];
    if (/\d/.test(code)) {
      target.exact.add(code);
      if (prefix && source === 'allow') target.allowPrefixes.add(prefix);
      if (prefix && source === 'spec') target.specPrefixes.add(prefix);
    } else {
      target.prefixes.add(code);
      if (source === 'allow') target.allowPrefixes.add(code);
      if (source === 'spec') target.specPrefixes.add(code);
    }
  }

  // The degree's own course-code prefix. Frequency alone is not enough: a
  // support-heavy programme such as BS Agribusiness has more MGT courses than
  // ABME courses, but its major electives still belong to ABME. Keep an explicit
  // map for every degree whose curriculum prefix is not obvious from the code.
  const PROGRAM_PRIMARY_PREFIX = {
    BSCS: 'CMSC',
    BSMATH: 'MATH',
    BSAPMATH: 'AMAT',
    BSSTAT: 'STAT',
    BSMST: 'MST',
    BSBIO: 'BIO',
    BSCHEM: 'CHEM',
    BSAPPHY: 'APHY',
    BACOMM: 'COMA',
    BASOCIO: 'SOC',
    BAPHILO: 'PHLO',
    AASS: 'PED',
    BSAGRI: 'AGRI',
    BSABIO: 'ABT',
    BSFST: 'FST',
    BSACHEM: 'CHEM',
    BSABE: 'ABE',
    BSCHE: 'CHE',
    BSCE: 'CE',
    BSEE: 'EE',
    BSIE: 'IE',
    BSME: 'ME',
    BSMATE: 'MATE',
    BSECON: 'ECON',
    BSAAE: 'AAE',
    BSABME: 'ABME',
    AAENTREP: 'MGT',
    BSACCT: 'BA',
    BSFOR: 'FOR',
    AAFOR: 'FOR',
    BSHE: 'HUME',
    BSNUTRI: 'HNF',
    BSDC: 'DEVC',
    ASDC: 'DEVC',
    DVM: 'VMED',
  };

  function majorDatabase(program) {
    const target = {
      exact: new Set(), prefixes: new Set(), primary: null,
      strong: new Set(), allowPrefixes: new Set(), specPrefixes: new Set(),
    };
    const counts = new Map();
    for (const row of program?.majorCourses || []) {
      for (const value of row.allow || []) addMajorCode(target, value, 'allow');
      const code = baseCode(row.code);
      if (code && /\d/.test(code) && !/^(GE|HK|NSTP|FE|MAJ)\b/.test(code)) {
        const prefix = code.split(' ')[0];
        if (prefix) {
          target.prefixes.add(prefix);
          counts.set(prefix, (counts.get(prefix) || 0) + 1);
        }
      }
    }
    // Prefer the mapped degree prefix when the curriculum actually carries it;
    // otherwise fall back to the most frequent prefix in the major courses.
    const mapped = PROGRAM_PRIMARY_PREFIX[normalize(program?.code)];
    const heuristic = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || null;
    target.primary = mapped && counts.has(mapped) ? mapped : heuristic;
    target.strong = new Set([...counts.entries()]
      .filter(([, count]) => count >= 2)
      .map(([prefix]) => prefix));
    for (const spec of Object.values(program?.specializations || {})) {
      for (const pool of spec.pools || []) for (const code of pool.courses || []) addMajorCode(target, code, 'spec');
      for (const course of spec.courses || []) addMajorCode(target, course.code, 'spec');
      for (const course of spec.majorCourses || []) addMajorCode(target, course.code, 'spec');
    }
    return target;
  }

  // Discipline clusters for Free Electives. Prefixes come from the degree's
  // major/support courses, mapped academic families, and prerequisite
  // correlation between live subject prefixes. Every prefix is still filtered
  // through the GE, curriculum, title, level and prerequisite checks later.
  const CLUSTER_GROUPS = {
    agri: ['AGRI', 'ABT', 'ABME', 'AAE', 'ABE', 'AGR', 'ANSC', 'HORT', 'CRSC', 'ENT',
      'PPTH', 'SOIL', 'FST', 'ACHM', 'ASYS', 'AFBE', 'ABSE', 'LWRE', 'AMPE', 'SUTC',
      'BIO', 'BOT', 'CHEM', 'ECON', 'MGT', 'STAT'],
    engineering: ['ABE', 'CE', 'EE', 'IE', 'ME', 'MATE', 'CHE', 'ENSC', 'AMPE', 'AFBE',
      'ABSE', 'LWRE', 'FPPS', 'SUTC'],
    chem: ['CHE', 'CHEM', 'ACHM', 'MCB', 'FST', 'MATE', 'BIO', 'BOT', 'ZOO', 'PHYS'],
    compute: ['CMSC', 'STAT', 'MATH', 'AMAT'],
    social: ['SOC', 'ANTH', 'PSY', 'HIST', 'POSC', 'ECON', 'SOSC', 'PHLO', 'AERS', 'DEV'],
    media: ['COMA', 'SPCM', 'THEA', 'ENG', 'HUM', 'FIL', 'DEVC', 'ARTS', 'COMM', 'WIKA'],
    business: ['BA', 'MGT', 'ECON', 'ACCT', 'ENTR', 'COST', 'AAE', 'ABME', 'STAT', 'MATH'],
    bio: ['BIO', 'BOT', 'ZOO', 'MCB', 'CHEM', 'PHYS', 'APHY', 'ABT', 'AGRI', 'FST',
      'HNF', 'ACHM'],
    physical: ['PHYS', 'APHY', 'CHEM', 'MATH', 'STAT', 'CMSC', 'MATE', 'ENSC', 'AMAT'],
    forestry: ['FOR', 'FBS', 'FRM', 'SFFG', 'SFI', 'FPPS', 'NRC', 'WLDL', 'AGRI', 'BIO',
      'CHEM', 'ECON', 'STAT'],
    humanEcology: ['HUME', 'CERP', 'SDS', 'HFDS', 'HNF', 'CHEM', 'BIO', 'MCB', 'SOC',
      'MGT', 'ABT', 'STAT'],
    food: ['FST', 'CHEM', 'MCB', 'AGRI', 'ABME', 'HNF', 'BIO', 'PHYS', 'MGT'],
    vet: ['VMED', 'ZOTC', 'VETC', 'VPHY', 'VETA', 'VMCB', 'VSUR', 'VPTH', 'VPH',
      'VPAR', 'VPHM', 'VELD', 'ANSC', 'CHEM', 'BIO', 'MCB', 'AGR'],
    sports: ['PED', 'SS', 'HUME', 'HFDS'],
    education: ['MST', 'EDUC', 'CHEM', 'PHYS', 'BIO', 'MATH', 'STAT', 'DEVC', 'SPCM',
      'COMA', 'COMM'],
  };

  const SECONDARY_CLUSTER_GROUPS = {
    AGRI: ['agri'], ABT: ['agri'], AAE: ['business'], ABME: ['business'], ABE: ['engineering'],
    AGR: ['agri'], ANSC: ['agri'], HORT: ['agri'], CRSC: ['agri'], ENT: ['agri'],
    PPTH: ['agri'], SOIL: ['agri'], ASYS: ['agri'], AFBE: ['agri'], ABSE: ['engineering'],
    LWRE: ['agri'], AMPE: ['engineering'], SUTC: ['chem'], ACHM: ['chem'],
    CHE: ['chem', 'engineering'], CHEM: ['chem'], MCB: ['chem'], MATE: ['engineering', 'chem'],
    CE: ['engineering'], EE: ['engineering'], IE: ['engineering'], ME: ['engineering'],
    ENSC: ['engineering'], FPPS: ['forestry'],
    CMSC: ['compute'], STAT: ['compute'], MATH: ['compute'], AMAT: ['compute'],
    SOC: ['social'], ANTH: ['social'], PSY: ['social'], HIST: ['social'], POSC: ['social'],
    PHLO: ['social'], AERS: ['social'], SOSC: ['social'], DEV: ['social'],
    COMA: ['media'], SPCM: ['media'], THEA: ['media'], ENG: ['media'], HUM: ['media'],
    FIL: ['media'], DEVC: ['media'], COMM: ['media'],
    BA: ['business'], MGT: ['business'], ACCT: ['business'], ENTR: ['business'],
    COST: ['business'],
    BIO: ['bio'], BOT: ['bio'], ZOO: ['bio'], PHYS: ['physical'], APHY: ['physical'],
    FST: ['food'], HNF: ['humanEcology'], HUME: ['humanEcology'], HFDS: ['humanEcology'],
    CERP: ['humanEcology'], SDS: ['humanEcology'],
    FOR: ['forestry'], FBS: ['forestry'], FRM: ['forestry'], SFFG: ['forestry'],
    SFI: ['forestry'], NRC: ['forestry'], WLDL: ['forestry'],
    VMED: ['vet'], ZOTC: ['vet'], VETC: ['vet'], VPHY: ['vet'], VETA: ['vet'],
    VMCB: ['vet'], VSUR: ['vet'], VPTH: ['vet'], VPH: ['vet'], VPAR: ['vet'],
    VPHM: ['vet'], VELD: ['vet'],
    PED: ['sports'], SS: ['sports'], MST: ['education'], EDUC: ['education'],
  };

  const PRIMARY_CLUSTER_OVERRIDES = {
    CHE: ['chem', 'engineering'],
    ECON: ['social', 'business'],
    AAE: ['agri', 'business'],
    ABME: ['agri', 'business'],
    ABE: ['agri', 'engineering'],
    MATE: ['engineering', 'chem'],
    DEVC: ['media', 'social'],
    HNF: ['humanEcology', 'food'],
    MST: ['education', 'compute', 'bio', 'physical'],
  };

  // Support prefixes expand directly only; they should not pull their whole
  // discipline family into an unrelated degree.
  const GENERIC_CLUSTER_SEEDS = new Set([
    'MATH', 'STAT', 'PHYS', 'CHEM', 'BIO', 'ENG', 'ECON', 'MGT', 'ARTS', 'ETHICS',
    'KAS', 'STS', 'PI', 'COMM', 'WIKA',
  ]);

  function primaryClusterGroups(prefix) {
    if (PRIMARY_CLUSTER_OVERRIDES[prefix]) return PRIMARY_CLUSTER_OVERRIDES[prefix];
    return SECONDARY_CLUSTER_GROUPS[prefix] || [];
  }

  function programCluster(database) {
    const cluster = new Set();
    const add = prefix => { if (prefix) cluster.add(prefix); };
    add(database.primary);
    for (const prefix of database.strong) add(prefix);
    for (const prefix of database.allowPrefixes) add(prefix);
    for (const prefix of database.specPrefixes) add(prefix);
    for (const code of database.exact) add(code.split(' ')[0]);

    const groups = new Set();
    for (const key of primaryClusterGroups(database.primary)) groups.add(key);
    const seeds = [...database.strong, ...database.allowPrefixes];
    for (const prefix of seeds) {
      if (prefix === database.primary || GENERIC_CLUSTER_SEEDS.has(prefix)) continue;
      for (const key of SECONDARY_CLUSTER_GROUPS[prefix] || []) groups.add(key);
    }
    for (const key of groups) {
      for (const prefix of CLUSTER_GROUPS[key] || []) add(prefix);
    }
    return cluster;
  }

  function freeElectiveCandidates({ classes, catalog, passed, required }) {
    const pool = new Set();
    for (const row of classes || []) {
      const code = normalize(row.course?.course_code || row.course_code);
      if (!code || required.has(code) || isPlaceholderCode(code) || isBlockedElective(code, row, catalog)) continue;
      if (!prereqMet(code, catalog, passed)) continue;
      pool.add(code);
    }
    return [...pool];
  }

  function restrictionSets(slot) {
    const exact = new Set();
    const prefixes = new Set();
    for (const value of [...(slot?.allow || []), ...(slot?.options || [])]) {
      addMajorCode({ exact, prefixes }, value);
    }
    const denyExact = new Set();
    const denyPrefixes = new Set();
    for (const value of slot?.deny || []) {
      addMajorCode({ exact: denyExact, prefixes: denyPrefixes }, value);
    }
    return {
      exact, prefixes, denyExact, denyPrefixes,
      active: exact.size + prefixes.size + denyExact.size + denyPrefixes.size > 0,
    };
  }

  function codePassesRestrictions(code, sets) {
    if (sets.denyExact.has(code)) return false;
    if ([...sets.denyPrefixes].some(prefix => hasCoursePrefix(code, prefix))) return false;
    if (!sets.exact.size && !sets.prefixes.size) return true;
    return sets.exact.has(code)
      || [...sets.prefixes].some(prefix => hasCoursePrefix(code, prefix));
  }

  function restrictedFreeElectiveCandidates(slot, { classes, catalog, passed, required }) {
    const sets = restrictionSets(slot);
    if (!sets.active) return [];
    const pool = [];
    const seen = new Set();
    for (const row of classes || []) {
      const code = normalize(row.course?.course_code || row.course_code);
      if (!code || seen.has(code)) continue;
      if (required.has(code) || isPlaceholderCode(code) || isBlockedElective(code, row, catalog)) continue;
      if (!codePassesRestrictions(code, sets)) continue;
      if (!prereqMet(code, catalog, passed)) continue;
      seen.add(code);
      pool.push(code);
    }
    return pool;
  }

  function majorCandidatesFor(slot, { classes, catalog, passed, required, database, livePrefixes, clusterPrefixes = new Set() }) {
    const primary = database.primary;
    const restrictions = [...(slot.allow || []), ...(slot.options || [])];
    const sets = restrictionSets(slot);
    const languageOnly = restrictions.length > 0
      && restrictions.every(value => LANGUAGE_PREFIX.test(normalize(value)));
    const categorySpecific = sets.active || languageOnly
      || /\bSTAT(?:ISTICS)?\b/i.test(String(slot.title || ''));
    const titlePrefixes = titleCategoryPrefixes(slot.title, livePrefixes);

    const collect = (accept) => {
      const pool = [];
      const seen = new Set();
      for (const row of classes || []) {
        const code = normalize(row.course?.course_code || row.course_code);
        if (!code || seen.has(code)) continue;
        if (required.has(code) || isPlaceholderCode(code) || isBlockedElective(code, row, catalog)) continue;
        if (!codePassesRestrictions(code, sets)) continue;
        if (!accept(code)) continue;
        if (!prereqMet(code, catalog, passed)) continue;
        seen.add(code);
        pool.push(code);
      }
      return pool;
    };

    // Explicit allow/options (elective lists, cognates, track courses) restrict
    // the slot to exactly those subjects or prefixes.
    if (sets.active) {
      const codes = collect(() => true);
      const result = categoryWeightMap([{ key: 'restricted', codes, share: 1 }]);
      return { ...result, categorySpecific: true };
    }

    // A language or statistics slot is its own category and keeps its allow
    // list instead of being replaced by the degree prefix.
    if (languageOnly || /\bSTAT(?:ISTICS)?\b/i.test(String(slot.title || ''))) {
      const exact = new Set();
      const prefixes = new Set();
      for (const value of slot.allow || []) addMajorCode({ exact, prefixes }, value);
      for (const value of slot.options || []) addMajorCode({ exact, prefixes }, value);
      for (const prefix of titlePrefixes) prefixes.add(prefix);
      const allowed = code => exact.has(code)
        || [...prefixes].some(prefix => hasCoursePrefix(code, prefix));
      const codes = collect(allowed);
      const result = categoryWeightMap([{ key: 'specific', codes, share: 1 }]);
      return { ...result, categorySpecific: true };
    }

    // General MAJ slots stay inside the degree programme's own prefix and
    // related programme cluster; the primary prefix keeps the majority share so
    // specialisation courses from related departments are still reachable.
    const primaryCodes = primary ? collect(code => hasCoursePrefix(code, primary)) : [];
    const clusterCodes = collect(code => clusterPrefixes.has(code.split(' ')[0])
      && !(primary && hasCoursePrefix(code, primary)));

    if (primaryCodes.length && clusterCodes.length) {
      return {
        ...categoryWeightMap([
          { key: 'primary', codes: primaryCodes, share: 0.7 },
          { key: 'cluster', codes: clusterCodes, share: 0.3 },
        ]),
        categorySpecific: false,
      };
    }

    if (primaryCodes.length) {
      return {
        ...categoryWeightMap([{ key: 'primary', codes: primaryCodes, share: 1 }]),
        categorySpecific: false,
      };
    }

    return {
      ...categoryWeightMap([{ key: 'cluster', codes: clusterCodes, share: 1 }]),
      categorySpecific: false,
    };
  }

  function expandSlots(entry) {
    const slots = [];
    const info = entry?.slotInfo && typeof entry.slotInfo.get === 'function'
      ? entry.slotInfo
      : new Map();
    for (const token of entry.codes) {
      const key = baseCode(token);
      const alternatives = alternativesFor(token);
      if (alternatives.length) { slots.push({ kind: 'one', options: alternatives.map(baseCode) }); continue; }
      if (isGeToken(key)) { slots.push({ kind: 'ge' }); continue; }
      if (key === ELECTIVE_TOKEN) { slots.push({ kind: 'elective' }); continue; }
      if (FE_TOKEN.test(key)) {
        const meta = info.get(key) || {};
        slots.push({
          kind: 'freeElective',
          token: key,
          title: String(meta.title || ''),
          allow: Array.isArray(meta.allow) ? meta.allow.map(normalize) : [],
          options: Array.isArray(meta.options) ? meta.options.map(normalize) : [],
          deny: Array.isArray(meta.deny) ? meta.deny.map(normalize) : [],
        });
        continue;
      }
      if (MAJ_TOKEN.test(key)) {
        const meta = info.get(key) || {};
        slots.push({
          kind: 'majorElective',
          token: key,
          title: String(meta.title || ''),
          allow: Array.isArray(meta.allow) ? meta.allow.map(normalize) : [],
          options: Array.isArray(meta.options) ? meta.options.map(normalize) : [],
          deny: Array.isArray(meta.deny) ? meta.deny.map(normalize) : [],
        });
        continue;
      }
      slots.push({ kind: 'one', options: [baseCode(key)] });
    }
    return slots;
  }

  const unitOfSection = value => {
    const section = normalize(value);
    const parent = parentOfSection(section);
    // Keep the parent's digits: CD11C belongs to CD1, not to CD. The known-set
    // resolver in sectionChoices handles WX1R -> WX when WX is the lecture.
    return parent || section;
  };

  const sameUnitPair = (a, b) => {
    const left = normalize(a);
    const right = normalize(b);
    if (left === right) return true;
    const squash = value => normalize(value).replace(/[^A-Z0-9]/g, '');
    // Room TBA's dashed live aliases (B-1C, UV1-1R) are the same sections.
    if (squash(left) === squash(right)) return true;
    const chainA = [left, ...parentCandidatesOf(left)];
    const chainB = [right, ...parentCandidatesOf(right)];
    // One section is parent/ancestor of the other; two sibling alternatives
    // that only share a lecture are not one unit.
    if (chainA.includes(right) || chainB.includes(left)) return true;
    // Activity-letter suffix or reversed placeholder pair:
    // CHEM 192 EF1/EF1L, VMED 311 TBA/TBAL, VEPI 226 TB/TBA, BMS 302 TBA1L/TBA.
    const related = (shortSection, longSection) => longSection.startsWith(shortSection)
      && /^(?:\d+[A-Z]+|[A-Z]+)$/.test(longSection.slice(shortSection.length));
    return related(left, right) || related(right, left);
  };

  // The deterministically meaningful part of a schedule, used to compare runs
  // and to detect overlaps in tests.
  function conflicts(sections) {
    const found = [];
    for (let i = 0; i < sections.length; i++) {
      for (let j = i + 1; j < sections.length; j++) {
        const a = sections[i], b = sections[j];
        // A lecture and its own lab/recit are one unit, not two subjects. Two
        // different HK 12 activities are different units and can conflict.
        if (a.courseCode === b.courseCode && sameUnitPair(a.section, b.section)) continue;
        for (const left of a.meetings) {
          for (const right of b.meetings) {
            if (overlaps(left, right)) found.push([a.courseCode, b.courseCode]);
          }
        }
      }
    }
    return found;
  }

  // ---- Hybrid constraint solver (CSP + weighted optimisation) --------------
  // Hard constraints: no overlapping class, every meeting inside the school
  // window (Mon–Sat, 7:00 AM–7:00 PM), and one complete section group per
  // subject. Soft constraints are ranked with the weighted objective
  // Z = w1·V + w2·B + w3·I + w4·W.
  const DAY_START = 7 * 60;
  const DAY_END = 19 * 60;
  const WEIGHTS = { vacant: 1, imbalance: 2, idle: 1.5, preference: 4 };
  const REPAIR_OPTION_CAP = 48;

  const withinWindow = meetings => meetings.every(meeting => meeting.start >= DAY_START && meeting.end <= DAY_END);

  // ---- Blocked-slot preferences (Mon-Sat, 7 AM-7 PM, 15-minute slots) -----
  // UI slots are 15-minute blocks inside [7:00 AM, 7:00 PM). They are
  // preferences, not hard constraints: a schedule with zero blocked hits always
  // ranks above one with a hit, but every subject is still placed when the
  // blocked times make a full clean schedule impossible.
  const BLOCKED_DAYS = ['M', 'T', 'W', 'TH', 'F', 'S'];
  const BLOCKED_START_MIN = 7 * 60;
  const BLOCKED_END_MIN = 19 * 60;
  const BLOCKED_STEP_MIN = 15;
  const BLOCKED_WEIGHT = 10000;

  function normalizeBlockedDay(value) {
    const raw = String(value ?? '').trim().toUpperCase();
    if (raw === 'M' || raw === 'MON' || raw === 'MONDAY') return 'M';
    if (raw === 'T' || raw === 'TU' || raw === 'TUE' || raw === 'TUES' || raw === 'TUESDAY') return 'T';
    if (raw === 'W' || raw === 'WED' || raw === 'WEDNESDAY') return 'W';
    if (raw === 'TH' || raw === 'THU' || raw === 'THUR' || raw === 'THURS' || raw === 'THURSDAY') return 'TH';
    if (raw === 'F' || raw === 'FRI' || raw === 'FRIDAY') return 'F';
    if (raw === 'S' || raw === 'SA' || raw === 'SAT' || raw === 'SATURDAY') return 'S';
    return '';
  }

  const blockedClock = minutes => {
    const hour = Math.floor(minutes / 60);
    const minute = minutes % 60;
    return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  };
  const blockedSlotKey = (day, minutes) => `${day}-${blockedClock(minutes)}`;

  function blockedSlotInfo(key) {
    const match = String(key || '').trim().match(/^([A-Za-z]+)-(\d{2}):(\d{2})$/);
    if (!match) return null;
    const day = normalizeBlockedDay(match[1]);
    const start = Number(match[2]) * 60 + Number(match[3]);
    if (!day || !Number.isInteger(start) || start < BLOCKED_START_MIN || start + BLOCKED_STEP_MIN > BLOCKED_END_MIN
        || start % BLOCKED_STEP_MIN !== 0) return null;
    return { day, start, end: start + BLOCKED_STEP_MIN, key: blockedSlotKey(day, start) };
  }

  function blockedMinutesForParts(hoursRaw, minutesRaw, meridiemRaw) {
    let hours = Number(hoursRaw);
    const mins = Number(minutesRaw || 0);
    if (!Number.isFinite(hours) || !Number.isFinite(mins) || mins < 0 || mins > 59) return null;
    const meridiem = String(meridiemRaw || '').toUpperCase();
    if (meridiem) {
      if (hours < 1 || hours > 12) return null;
      hours %= 12;
      if (meridiem === 'PM') hours += 12;
    }
    if (hours < 0 || hours > 23) return null;
    return hours * 60 + mins;
  }

  function blockedTimeValueMinutes(value, bareHourIsClock = false) {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    const text = String(value ?? '').trim();
    if (!text) return null;
    const match = text.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?$/i);
    if (!match) return null;
    if (bareHourIsClock && !match[2] && !match[3]) {
      const hour = Number(match[1]);
      return hour >= 0 && hour <= 23 ? hour * 60 : null;
    }
    return blockedMinutesForParts(match[1], match[2], match[3]);
  }

  function blockedRangeSlotKeys(dayValue, startValue, endValue) {
    const day = normalizeBlockedDay(dayValue);
    const startInput = Number(blockedTimeValueMinutes(startValue, true));
    const endInput = Number(blockedTimeValueMinutes(endValue, true));
    if (!day || !Number.isFinite(startInput) || !Number.isFinite(endInput)) return [];
    const start = Math.max(
      BLOCKED_START_MIN,
      Math.floor(startInput / BLOCKED_STEP_MIN) * BLOCKED_STEP_MIN,
    );
    const end = Math.min(
      BLOCKED_END_MIN,
      Math.ceil(endInput / BLOCKED_STEP_MIN) * BLOCKED_STEP_MIN,
    );
    const keys = [];
    for (let minute = start; minute < end; minute += BLOCKED_STEP_MIN) {
      if (minute < BLOCKED_START_MIN || minute + BLOCKED_STEP_MIN > BLOCKED_END_MIN) continue;
      keys.push(blockedSlotKey(day, minute));
    }
    return keys;
  }

  function normalizeBlockedSlots(value) {
    const source = value == null || typeof value === 'string'
      ? []
      : Array.isArray(value)
        ? value
        : typeof value[Symbol.iterator] === 'function' ? [...value] : [];
    const selected = new Set();
    const addSlot = (day, minute) => {
      if (!day || !Number.isInteger(minute) || minute < BLOCKED_START_MIN || minute >= BLOCKED_END_MIN
          || minute % BLOCKED_STEP_MIN !== 0) return;
      selected.add(blockedSlotKey(day, minute));
    };
    for (const item of source) {
      if (typeof item === 'string') {
        const match = item.trim().match(/^([A-Za-z]+)\s*[-_: ]\s*(\d{1,4})(?::(\d{2}))?\s*(AM|PM)?$/i);
        if (!match) continue;
        const day = normalizeBlockedDay(match[1]);
        if (!day) continue;
        const hoursRaw = match[2];
        const minutesRaw = match[3];
        const meridiem = String(match[4] || '').toUpperCase();
        // Compact minute form: M-420 or M-615.
        if (!minutesRaw && !meridiem && Number(hoursRaw) >= 420) {
          const minute = Number(hoursRaw);
          if (minute < BLOCKED_END_MIN) addSlot(day, minute);
          continue;
        }
        // Legacy hourly key: M-7 expanded to four 15-minute slots.
        if (!minutesRaw && !meridiem && Number(hoursRaw) < 100) {
          const hour = Number(hoursRaw);
          if (hour >= 7 && hour <= 18) {
            for (let minute = hour * 60; minute < hour * 60 + 60; minute += BLOCKED_STEP_MIN) {
              addSlot(day, minute);
            }
          }
          continue;
        }
        const minute = blockedMinutesForParts(hoursRaw, minutesRaw, meridiem);
        if (minute == null) continue;
        addSlot(day, minute);
      } else if (item && typeof item === 'object') {
        const day = normalizeBlockedDay(item.day ?? item.d ?? item.weekday);
        if (!day) continue;
        if (item.start != null && item.end != null) {
          for (const key of blockedRangeSlotKeys(day, item.start, item.end)) selected.add(key);
          continue;
        }
        const hour = Number(item.hour ?? item.h ?? item.startHour);
        const period = String(item.period || '').toUpperCase();
        const minute = blockedMinutesForParts(hour, item.minute ?? 0, period);
        if (minute == null) continue;
        if (!item.minute && !period && hour >= 7 && hour <= 18) {
          for (let slot = hour * 60; slot < hour * 60 + 60; slot += BLOCKED_STEP_MIN) addSlot(day, slot);
        } else {
          addSlot(day, minute);
        }
      }
    }
    const order = new Map(BLOCKED_DAYS.map((day, index) => [day, index]));
    return [...selected].sort((left, right) => {
      const a = blockedSlotInfo(left);
      const b = blockedSlotInfo(right);
      if (a && b) return (order.get(a.day) - order.get(b.day)) || (a.start - b.start);
      return left.localeCompare(right);
    });
  }

  const blockedSetOf = value => {
    if (value && value instanceof Set) return value;
    if (value && typeof value === 'object' && typeof value.has === 'function'
        && typeof value[Symbol.iterator] === 'function') {
      return new Set(normalizeBlockedSlots([...value]));
    }
    return new Set(normalizeBlockedSlots(value));
  };

  function blockedHitsForMeetings(meetings, blockedSlots) {
    const blocked = blockedSetOf(blockedSlots);
    const cells = [];
    let count = 0;
    if (!blocked.size) return { count, cells };
    const parsed = [...blocked].map(blockedSlotInfo).filter(Boolean);
    const seen = new Set();
    for (const meeting of meetings || []) {
      const meetingDays = new Set((meeting?.days || []).map(normalizeBlockedDay).filter(Boolean));
      if (!meetingDays.size) continue;
      for (const slot of parsed) {
        if (!meetingDays.has(slot.day)) continue;
        if (meeting.start < slot.end && meeting.end > slot.start) {
          count += 1;
          if (!seen.has(slot.key)) {
            seen.add(slot.key);
            cells.push(slot.key);
          }
        }
      }
    }
    return { count, cells };
  }

  function blockedAssessment(sections, blockedSlots) {
    const blocked = blockedSetOf(blockedSlots);
    const misses = [];
    const cells = new Set();
    let count = 0;
    if (!blocked.size) return { count, cells: [], misses };
    for (const section of sections || []) {
      const hits = blockedHitsForMeetings(section?.meetings || [], blocked);
      if (!hits.count) continue;
      count += hits.count;
      for (const cell of hits.cells) cells.add(cell);
      misses.push({
        courseCode: normalize(section?.courseCode || section?.code),
        section: normalize(section?.section),
        type: normalize(section?.type || 'LEC'),
        slots: hits.cells,
        count: hits.count,
      });
    }
    return { count, cells: [...cells], misses };
  }

  function scheduleMetrics(sections, blockedSlots = null) {
    const byDay = new Map();
    for (const section of sections) {
      for (const meeting of section.meetings) {
        for (const day of meeting.days) {
          if (!byDay.has(day)) byDay.set(day, []);
          byDay.get(day).push(meeting);
        }
      }
    }
    let vacant = 0;
    let idle = 0;
    let preference = 0;
    const loads = [];
    for (const blocks of byDay.values()) {
      blocks.sort((a, b) => a.start - b.start);
      let minutes = 0;
      for (let index = 0; index < blocks.length; index++) {
        minutes += blocks[index].end - blocks[index].start;
        if (index) {
          const gap = blocks[index].start - blocks[index - 1].end;
          if (gap > 0) {
            vacant += gap;
            if (gap > 120) idle += gap - 120;
          }
        }
        if (blocks[index].start < 8 * 60) preference += 1;   // unusually early
        if (blocks[index].end > 18 * 60) preference += 2;    // unusually late
      }
      loads.push(minutes);
    }
    const imbalance = loads.length ? Math.max(...loads) - Math.min(...loads) : 0;
    const blocked = blockedSlots ? blockedAssessment(sections, blockedSlots) : { count: 0, cells: [], misses: [] };
    const score = WEIGHTS.vacant * vacant + WEIGHTS.imbalance * imbalance
      + WEIGHTS.idle * idle + WEIGHTS.preference * preference + BLOCKED_WEIGHT * blocked.count;
    return {
      vacant, imbalance, idle, preference, blocked: blocked.count,
      blockedSlotsHit: blocked.cells, score, days: byDay.size,
    };
  }

  const signatureOf = sections => sections
    .map(item => `${item.courseCode}|${item.section}|${item.type}`).sort().join(',');

  function candidateAssessment(candidate) {
    let violations = 0;
    const involved = new Set();
    const usedCodes = new Map();
    const sections = [];

    for (let index = 0; index < candidate.length; index++) {
      const placement = candidate[index];
      if (!placement) {
        violations += 1;
        involved.add(index);
        continue;
      }
      if (!withinWindow(placement.meetings)) {
        violations += 1;
        involved.add(index);
      }
      const previous = usedCodes.get(placement.code);
      if (previous != null) {
        violations += 1;
        involved.add(index);
        involved.add(previous);
      } else {
        usedCodes.set(placement.code, index);
      }
      sections.push(...placement.entries);
    }

    for (let left = 0; left < candidate.length; left++) {
      const a = candidate[left];
      if (!a) continue;
      for (let right = left + 1; right < candidate.length; right++) {
        const b = candidate[right];
        if (!b || a.code === b.code) continue;
        if (a.meetings.some(first => b.meetings.some(second => overlaps(first, second)))) {
          violations += 1;
          involved.add(left);
          involved.add(right);
        }
      }
    }
    return { violations, involved, sections };
  }

  // Final gate is deliberately separate from the search penalty: a schedule
  // is never presented as valid unless every hard constraint passes here.
  function strictlyValidCandidate(candidate, expectedSubjects) {
    if (!Array.isArray(candidate) || candidate.length !== expectedSubjects) return false;
    if (candidate.some(place => !place || !Array.isArray(place.entries) || !place.entries.length
        || !withinWindow(place.meetings))) return false;
    const codes = candidate.map(place => place.code);
    if (new Set(codes).size !== codes.length) return false;
    const assessment = candidateAssessment(candidate);
    return assessment.violations === 0 && conflicts(assessment.sections).length === 0;
  }

  function candidateFitness(candidate, blockedSlots = null) {
    const assessment = candidateAssessment(candidate);
    const quality = scheduleMetrics(assessment.sections, blockedSlots);
    return { ...assessment, quality, fitness: assessment.violations * 100000 + quality.score };
  }

  function candidateKey(candidate) {
    return candidate.map(place => place ? `${place.code}|${place.section}` : '-').join(',');
  }

  function candidateDistance(first, second) {
    let distance = 0;
    const size = Math.max(first.length, second.length);
    for (let index = 0; index < size; index++) {
      if (candidateKey([first[index]]) !== candidateKey([second[index]])) distance++;
    }
    return distance;
  }

  // Diversity selection: prefer finalists that differ by more than a fraction of
  // the subjects, then relax the rule if there are not enough distinct results.
  function rankDiverse(feasible, subjectCount, topK) {
    feasible.sort((a, b) => a.metrics.score - b.metrics.score);
    const diverse = [];
    const threshold = Math.max(1, Math.ceil(subjectCount * 0.2));
    for (const item of feasible) {
      if (diverse.length >= topK) break;
      const farEnough = diverse.every(other => !item.candidate || !other.candidate
        || candidateDistance(item.candidate, other.candidate) >= threshold);
      if (farEnough) diverse.push(item);
    }
    if (diverse.length < topK) {
      for (const item of feasible) {
        if (diverse.length >= topK) break;
        if (!diverse.includes(item)) diverse.push(item);
      }
    }
    return diverse;
  }

  // Random-restart generation deliberately permits overlaps. Local repair then
  // moves/swaps assignments, and only zero-violation candidates survive.
  function randomizedRepairSearch({
    subjects,
    placementsBySubject,
    rng = Math.random,
    maxCandidates = 240,
    maxRepairSteps = 90,
    timeBudgetMs = 900,
    topK = 5,
    blockedSlots = [],
  } = {}) {
    const started = Date.now();
    const blocked = blockedSetOf(blockedSlots);
    const deadline = started + timeBudgetMs;
    const feasible = [];
    const seen = new Set();
    let generated = 0;
    let repaired = 0;
    let repairAttempts = 0;
    let totalInitialViolations = 0;
    let firstFeasibleMs = null;
    let bestHardViolations = Infinity;

    const generate = () => subjects.map(subject => {
      const options = shuffle(placementsBySubject.get(subject) || [], rng);
      return options.length ? options[Math.floor(rng() * options.length)] : null;
    });

    const repair = candidate => {
      let current = candidate.slice();
      let currentFitness = candidateFitness(current, blocked);
      let best = current;
      let bestFitness = currentFitness;

      for (let step = 0; step < maxRepairSteps && Date.now() < deadline; step++) {
        if (currentFitness.violations === 0) return current;

        const implicated = [...currentFitness.involved];
        const candidatesToMove = implicated
          .filter(index => (placementsBySubject.get(subjects[index]) || []).length > 1);
        const moveIndex = candidatesToMove.length
          ? candidatesToMove[Math.floor(rng() * candidatesToMove.length)]
          : implicated.length
            ? implicated[Math.floor(rng() * implicated.length)]
            : current.findIndex((place, index) => !place && (placementsBySubject.get(subjects[index]) || []).length);
        if (moveIndex < 0) break;

        const options = shuffle(placementsBySubject.get(subjects[moveIndex]) || [], rng);
        let next = null;
        let nextFitness = null;
        for (const option of options) {
          if (current[moveIndex] && option.code === current[moveIndex].code
              && option.section === current[moveIndex].section) continue;
          const trial = current.slice();
          trial[moveIndex] = option;
          const fitness = candidateFitness(trial, blocked);
          if (!nextFitness || fitness.fitness < nextFitness.fitness) {
            next = trial;
            nextFitness = fitness;
          }
          if (fitness.violations === 0) break;
        }

        // A random swap is another repair move when a single reassignment stalls.
        if ((!nextFitness || nextFitness.violations >= currentFitness.violations)
            && current.length > 1 && rng() < 0.5) {
          const swapTargets = implicated.filter(index => index !== moveIndex && current[index]);
          const otherIndex = swapTargets.length
            ? swapTargets[Math.floor(rng() * swapTargets.length)]
            : Math.floor(rng() * current.length);
          const aOptions = placementsBySubject.get(subjects[moveIndex]) || [];
          const bOptions = placementsBySubject.get(subjects[otherIndex]) || [];
          const swapAllowed = current[otherIndex]
            && aOptions.some(option => option.code === current[otherIndex].code && option.section === current[otherIndex].section)
            && current[moveIndex]
            && bOptions.some(option => option.code === current[moveIndex].code && option.section === current[moveIndex].section);
          if (otherIndex !== moveIndex && swapAllowed) {
            const swap = current.slice();
            [swap[moveIndex], swap[otherIndex]] = [swap[otherIndex], swap[moveIndex]];
            const swappedFitness = candidateFitness(swap, blocked);
            if (!nextFitness || swappedFitness.fitness < nextFitness.fitness) {
              next = swap;
              nextFitness = swappedFitness;
            }
          }
        }

        if (!nextFitness) break;
        const delta = nextFitness.fitness - currentFitness.fitness;
        const temperature = Math.max(0.05, 2 * (1 - step / maxRepairSteps));
        const accept = delta <= 0 || rng() < Math.exp(-delta / temperature);
        if (accept) {
          current = next;
          currentFitness = nextFitness;
        }
        if (nextFitness.fitness < bestFitness.fitness) {
          best = next;
          bestFitness = nextFitness;
        }
      }
      return best;
    };

    for (let index = 0; index < maxCandidates && Date.now() < deadline; index++) {
      generated += 1;
      let candidate = generate();
      let assessment = candidateAssessment(candidate);
      totalInitialViolations += assessment.violations;
      bestHardViolations = Math.min(bestHardViolations, assessment.violations);
      if (assessment.violations) {
        repairAttempts += 1;
        candidate = repair(candidate);
        assessment = candidateAssessment(candidate);
        if (assessment.violations === 0) repaired += 1;
      }
      // Strict validation: no candidate with hard violations is presented.
      if (assessment.violations !== 0 || !strictlyValidCandidate(candidate, subjects.length)) continue;
      if (firstFeasibleMs === null) firstFeasibleMs = Date.now() - started;
      const key = candidateKey(candidate);
      if (seen.has(key)) continue;
      seen.add(key);
      feasible.push({
        candidate, sections: assessment.sections,
        metrics: scheduleMetrics(assessment.sections, blocked),
        blockedCount: blockedAssessment(assessment.sections, blocked).count,
      });
    }

    const diverse = rankDiverse(feasible, subjects.length, topK);

    return {
      solutions: diverse.map(solution => ({
        ...solution,
        signature: signatureOf(solution.sections),
      })),
      stats: {
        generated,
        feasible: feasible.length,
        repaired,
        repairAttempts,
        averageInitialViolations: generated ? totalInitialViolations / generated : 0,
        bestHardViolations: Number.isFinite(bestHardViolations) ? bestHardViolations : 0,
        firstFeasibleMs,
        elapsedMs: Date.now() - started,
      },
    };
  }

  // Depth-first search with MRV (fewest feasible sections first), a node budget,
  // and collection of the top K distinct complete schedules by objective score.
  function collectSchedules({ subjects, placementsBySubject, rng = Math.random, nodeBudget = 40000, topK = 5, blockedSlots = [] }) {
    const solutions = [];
    const blocked = blockedSetOf(blockedSlots);
    const assigned = new Map();
    const usedCodes = new Set();
    let nodes = 0;

    const search = busy => {
      nodes += 1;
      if (nodes > nodeBudget * 4) return;
      if (assigned.size === subjects.length) {
        const sections = [...assigned.values()].flatMap(place => place.entries);
        const blockedInfo = blockedAssessment(sections, blocked);
        solutions.push({
          sections, metrics: scheduleMetrics(sections, blocked),
          blockedCount: blockedInfo.count,
        });
        return;
      }
      let pick = null;
      let options = null;
      for (const key of subjects) {
        if (assigned.has(key)) continue;
        const viable = (placementsBySubject.get(key) || []).filter(place =>
          !usedCodes.has(place.code) && withinWindow(place.meetings) && fits(place.meetings, busy));
        if (!viable.length) return;                      // hard-constraint dead end
        if (!options || viable.length < options.length) { pick = key; options = viable; }
      }
      if (!pick) return;
      for (const place of shuffle(options, rng).slice(0, 8)) {
        assigned.set(pick, place);
        usedCodes.add(place.code);
        busy.push(...place.meetings);
        search(busy);
        busy.length -= place.meetings.length;
        usedCodes.delete(place.code);
        assigned.delete(pick);
        if (nodes > nodeBudget * 4) return;
      }
    };

    search([]);
    const seen = new Set();
    return solutions
      .filter(solution => {
        const key = signatureOf(solution.sections);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      // Equal-scoring schedules keep a random order, so every press can differ.
      .map(solution => ({ ...solution, tie: rng() }))
      .sort((a, b) => (a.metrics.score - b.metrics.score) || (a.tie - b.tie))
      .slice(0, topK);
  }

  // Best-effort placement when no complete assignment exists.
  function greedyFill(resolved, placementsBySubject, rng, blockedSlots = []) {
    const blocked = blockedSetOf(blockedSlots);
    const busy = [];
    const used = new Set();
    const sections = [];
    for (let index = 0; index < resolved.length; index++) {
      const options = shuffle(placementsBySubject.get(`${index}`) || [], rng);
      const fitting = options.filter(option => !used.has(option.code)
        && withinWindow(option.meetings) && fits(option.meetings, busy));
      if (!fitting.length) continue;
      let place = fitting[0];
      if (blocked.size) {
        let bestHits = Infinity;
        for (const option of fitting) {
          const hits = blockedHitsForMeetings(option.meetings, blocked).count;
          if (hits < bestHits) {
            bestHits = hits;
            place = option;
            if (!hits) break;
          }
        }
      }
      used.add(place.code);
      busy.push(...place.meetings);
      sections.push(...place.entries);
    }
    return { sections, codes: [...used] };
  }

  // FINAL FALLBACK: exhaustive brute force over the full section cartesian
  // product, pruned by the busy set. It walks every combination unless the
  // iteration/time cap is hit, so a valid schedule is found whenever one
  // exists within the cap, and the best-scoring one is known exactly when the
  // walk completes.
  function bruteForceSchedules({
    subjects,
    placementsBySubject,
    rng = Math.random,
    maxCombinations = 400000,
    timeBudgetMs = 2500,
    topK = 5,
    blockedSlots = [],
  } = {}) {
    const started = Date.now();
    const blocked = blockedSetOf(blockedSlots);
    const order = subjects
      .map((key, index) => ({ key, index, options: placementsBySubject.get(key) || [] }))
      .sort((a, b) => a.options.length - b.options.length);
    const product = order.reduce((total, slot) => Math.min(total, 1e12) * Math.max(1, slot.options.length), 1);

    const chosen = new Array(subjects.length);
    const busy = [];
    const used = new Set();
    const feasible = [];
    const seen = new Set();
    let tried = 0;
    let placedMost = 0;
    let bestPartial = null;
    let stopped = false;
    let exhaustive = true;

    const walk = depth => {
      if (stopped) return;
      if (tried >= maxCombinations || Date.now() - started > timeBudgetMs) {
        stopped = true;
        exhaustive = false;
        return;
      }
      if (depth === order.length) {
        const sections = chosen.flatMap(place => place.entries);
        if (conflicts(sections).length) return;
        const candidate = chosen.slice();
        const key = candidateKey(candidate);
        if (seen.has(key)) return;
        seen.add(key);
        const blockedInfo = blockedAssessment(sections, blocked);
        feasible.push({
          candidate, sections, metrics: scheduleMetrics(sections, blocked),
          blockedCount: blockedInfo.count,
        });
        return;
      }
      const slot = order[depth];
      if (!slot.options.length) return;
      for (const place of slot.options) {
        tried += 1;
        if (used.has(place.code)) continue;
        if (!withinWindow(place.meetings)) continue;
        if (!fits(place.meetings, busy)) continue;
        chosen[slot.index] = place;
        used.add(place.code);
        busy.push(...place.meetings);
        const placedNow = used.size;
        if (placedNow > placedMost) {
          placedMost = placedNow;
          bestPartial = { candidate: chosen.slice(), sections: chosen.filter(Boolean).flatMap(p => p.entries) };
        }
        walk(depth + 1);
        busy.length -= place.meetings.length;
        used.delete(place.code);
        chosen[slot.index] = undefined;
        if (stopped) return;
      }
    };

    walk(0);
    const diverse = rankDiverse(feasible, subjects.length, topK);
    return {
      solutions: diverse.map(solution => ({ ...solution, signature: signatureOf(solution.sections) })),
      stats: {
        method: 'exhaustive brute force',
        generated: tried,
        feasible: feasible.length,
        repaired: 0,
        product,
        exhaustive,
        elapsedMs: Date.now() - started,
        bestPartial: bestPartial ? { sections: bestPartial.sections, placed: placedMost } : null,
      },
    };
  }

  // Placement priority: majors first, then GE electives, then HK/NSTP.
  const SUPPORT_PREFIX = /^(HK|NSTP|PE)\b/i;
  function priorityOf(code) {
    const value = normalize(code);
    if (SUPPORT_PREFIX.test(value)) return 3;
    if (GE_SET.has(value)) return 2;
    return 1;
  }

  // Randomized BFS/DFS over a search tree whose root order and child order are
  // reshuffled on every press. This replaces the earlier solver ladder.
  function randomizedTreeSearch({
    subjects,
    placementsBySubject,
    rng = Math.random,
    strategy = 'both',
    maxNodes = 12000,
    timeBudgetMs = 3000,
    topK = 5,
    solutionCap = 300,
    allowOverlaps = true,
    ordering = 'random',
    blockedSlots = [],
  } = {}) {
    const started = Date.now();
    const solutions = [];
    const seen = new Set();
    const blocked = blockedSetOf(blockedSlots);
    let nodes = 0;

    const rootOrder = ordering === 'mrv'
      ? shuffle(subjects.slice(), rng).sort((a, b) =>
        (placementsBySubject.get(a) || []).length - (placementsBySubject.get(b) || []).length)
      : shuffle(subjects.slice(), rng);
    const children = new Map();
    for (const key of subjects) {
      const options = shuffle((placementsBySubject.get(key) || []).slice(), rng);
      // Blocked slots are a strong preference, so try sections that avoid them
      // first while keeping the randomized order among equal choices.
      if (blocked.size) {
        options.sort((left, right) =>
          blockedHitsForMeetings(left.meetings, blocked).count
          - blockedHitsForMeetings(right.meetings, blocked).count);
      }
      children.set(key, options);
    }

    const pushSolution = assigned => {
      const sections = assigned.flatMap(place => place.entries);
      const overlaps = conflicts(sections);
      // Overlaps are a fallback, not a rejection, when the caller allows them.
      if (overlaps.length && !allowOverlaps) return;
      // `assigned` follows rootOrder, not subject order. Every downstream
      // consumer (finalist weighting, rotation, repair) indexes by subject, so
      // restore that order before storing the candidate.
      const candidate = new Array(subjects.length);
      assigned.forEach((place, index) => {
        const subject = Number(rootOrder[index]);
        if (Number.isInteger(subject)) candidate[subject] = place;
      });
      const key = candidateKey(candidate);
      if (seen.has(key)) return;
      seen.add(key);
      const blockedInfo = blockedAssessment(sections, blocked);
      solutions.push({
        candidate, sections, metrics: scheduleMetrics(sections, blocked),
        overlapCount: overlaps.length, blockedCount: blockedInfo.count,
      });
    };

    const goalReached = () => solutions.length >= solutionCap
      && (!blocked.size || solutions.some(item => !item.blockedCount));

    const explore = useStack => {
      const frontier = [{ depth: 0, assigned: [], busy: [], used: new Set() }];
      while (frontier.length && nodes < maxNodes
          && Date.now() - started < timeBudgetMs && !goalReached()) {
        const state = useStack ? frontier.pop() : frontier.shift();
        nodes += 1;
        if (state.depth >= rootOrder.length) { pushSolution(state.assigned); continue; }
        const key = rootOrder[state.depth];
        for (const place of children.get(key) || []) {
          if (state.used.has(place.code)) continue;
          if (!withinWindow(place.meetings)) continue;
          // Overlaps are allowed: a subject is placed even if it shares a slot.
          if (!allowOverlaps && !fits(place.meetings, state.busy)) continue;
          const used = new Set(state.used);
          used.add(place.code);
          frontier.push({
            depth: state.depth + 1,
            assigned: state.assigned.concat(place),
            busy: state.busy.concat(place.meetings),
            used,
          });
        }
      }
    };

    if (strategy === 'bfs' || strategy === 'both') explore(false);
    if ((strategy === 'dfs' || strategy === 'both') && !goalReached()) explore(true);

    // Rank conflict-free leaves first; overlapping leaves exist only when no
    // clean arrangement was found (or allowOverlaps is false, making them moot).
    const clean = solutions.filter(item => !item.overlapCount);
    const pool = clean.length ? clean : solutions;
    return {
      solutions: rankDiverse(pool, subjects.length, topK),
      stats: {
        method: `randomized ${strategy === 'both' ? 'BFS+DFS' : strategy.toUpperCase()} tree search`,
        generated: nodes,
        feasible: solutions.length,
        blockedFeasible: solutions.filter(item => !item.blockedCount).length,
        rootOrder: rootOrder.slice(),
        elapsedMs: Date.now() - started,
        strategy,
      },
    };
  }

  // ---- Pairwise lookahead search with a persistent comparison cache ---------
  // Every candidate is compared with the other subjects' candidates. A pair's
  // result is cached under a stable key, so repeated presses reuse earlier
  // comparisons. The page persists the cache in chrome.storage.local.
  const pairCache = new Map();
  const placementSignature = place => `${place.code}#${place.section}#${place.meetings
    .map(meeting => `${meeting.days.join('')}${meeting.start}-${meeting.end}`).join(';')}`;

  function comparePlacements(first, second) {
    const a = placementSignature(first);
    const b = placementSignature(second);
    const key = a < b ? `${a}~${b}` : `${b}~${a}`;
    if (pairCache.has(key)) return pairCache.get(key);
    const compatible = first.code !== second.code
      && !first.meetings.some(left => second.meetings.some(right => overlaps(left, right)));
    pairCache.set(key, compatible);
    return compatible;
  }

  function exportPairCache(limit = 20000) {
    return [...pairCache.entries()].slice(-limit);
  }

  function importPairCache(entries) {
    for (const [key, value] of entries || []) {
      if (typeof key === 'string' && typeof value === 'boolean' && !pairCache.has(key)) pairCache.set(key, value);
    }
    return pairCache.size;
  }

  // Greedy restarts with lookahead. Each step picks the most-constrained
  // unplaced subject (ties random), then scores its options against everything
  // already placed plus a random sample of the other subjects (randomized
  // comparison instances). Overlap-free schedules are preferred.
  function randomizedLookaheadSearch({
    subjects,
    placementsBySubject,
    rng = Math.random,
    budgetMs = 3000,
    restarts = 600,
    sampleSize = 6,
    topK = 5,
    blockedSlots = [],
  } = {}) {
    const started = Date.now();
    const solutions = [];
    const seen = new Set();
    const blocked = blockedSetOf(blockedSlots);
    let restartsRun = 0;
    let comparisons = 0;

    while (restartsRun < restarts && Date.now() - started < budgetMs) {
      restartsRun += 1;
      const remaining = new Set(subjects);
      const chosen = [];
      const pickedBySubject = new Map();
      const usedCodes = new Set();
      let dead = false;

      while (remaining.size && !dead) {
        const keys = shuffle([...remaining], rng);
        let subject = keys[0];
        let fewest = Infinity;
        for (const key of keys) {
          const count = (placementsBySubject.get(key) || []).filter(p => !usedCodes.has(p.code)).length;
          if (count < fewest) { fewest = count; subject = key; }
        }
        const options = shuffle((placementsBySubject.get(subject) || []).filter(p => !usedCodes.has(p.code)), rng);
        if (!options.length) { dead = true; break; }

        const others = shuffle([...remaining].filter(key => key !== subject), rng).slice(0, sampleSize);
        let best = null;
        let bestScore = -Infinity;
        for (const option of options.slice(0, sampleSize * 2)) {
          let score = 0;
          for (const placed of chosen) {
            comparisons += 1;
            if (comparePlacements(option, placed)) score += 2;
          }
          for (const key of others) {
            const candidates = (placementsBySubject.get(key) || []).filter(p => !usedCodes.has(p.code));
            if (candidates.some(other => { comparisons += 1; return comparePlacements(option, other); })) score += 1;
          }
          if (blocked.size) score -= blockedHitsForMeetings(option.meetings, blocked).count * 1000;
          score += rng() * 0.5;
          if (score > bestScore) { bestScore = score; best = option; }
        }
        chosen.push(best);
        pickedBySubject.set(subject, best);
        usedCodes.add(best.code);
        remaining.delete(subject);
      }

      if (dead || chosen.length !== subjects.length) continue;
      const candidate = subjects.map(key => pickedBySubject.get(key));
      const sections = chosen.flatMap(place => place.entries);
      const key = signatureOf(sections);
      if (seen.has(key)) continue;
      seen.add(key);
      const overlapCount = conflicts(sections).length;
      const blockedCount = blockedAssessment(sections, blocked).count;
      solutions.push({
        candidate,
        sections,
        metrics: scheduleMetrics(sections, blocked),
        overlapCount,
        blockedCount,
        signature: key,
      });
    }

    const clean = solutions.filter(item => item.overlapCount === 0);
    const pool = clean.length ? clean : solutions;
    return {
      solutions: rankDiverse(pool, subjects.length, topK),
      stats: {
        method: 'pairwise lookahead (cached comparisons)',
        generated: restartsRun,
        feasible: solutions.length,
        cleanFeasible: clean.length,
        comparisons,
        cacheSize: pairCache.size,
        rootOrder: [],
        elapsedMs: Date.now() - started,
        strategy: 'pairwise',
      },
    };
  }

  function hasDuplicateCodes(candidate) {
    if (!Array.isArray(candidate)) return false;
    const seen = new Set();
    for (const place of candidate) {
      if (!place?.code) continue;
      if (seen.has(place.code)) return true;
      seen.add(place.code);
    }
    return false;
  }

  // Local repair: replace a duplicate elective pick or an avoidable overlap
  // with another section/alternative that fits everything else.
  function repairCandidate(candidate, placementsBySubject, rng = Math.random, maxSteps = 24, blockedSlots = []) {
    if (!Array.isArray(candidate) || !candidate.length) return candidate;
    const blocked = blockedSetOf(blockedSlots);
    const current = candidate.slice();
    const bestReplacement = (options, others, usedCodes, predicate = null) => {
      let best = null;
      let bestHits = Infinity;
      for (const place of shuffle(options.slice(), rng)) {
        if (usedCodes.has(place.code) || !fits(place.meetings, others)) continue;
        if (predicate && !predicate(place)) continue;
        if (!blocked.size) return place;
        const hits = blockedHitsForMeetings(place.meetings, blocked).count;
        if (hits < bestHits) {
          best = place;
          bestHits = hits;
          if (!hits) break;
        }
      }
      return best;
    };
    const subjectByCode = new Map();
    for (const [key, options] of placementsBySubject) {
      for (const place of options) {
        if (place?.code && !subjectByCode.has(place.code)) subjectByCode.set(place.code, key);
      }
    }
    for (let step = 0; step < maxSteps; step++) {
      // Flexible slots can independently choose the same course. Try a
      // different candidate for one of them before looking at overlaps.
      const byCode = new Map();
      current.forEach((place, index) => {
        if (!place?.code) return;
        if (!byCode.has(place.code)) byCode.set(place.code, []);
        byCode.get(place.code).push(index);
      });
      const duplicate = [...byCode.entries()].find(([, indexes]) => indexes.length > 1);
      if (duplicate) {
        let changed = false;
        for (const index of duplicate[1]) {
          const others = current.filter((place, i) => i !== index && place).flatMap(place => place.meetings);
          const used = new Set(current.filter((place, i) => i !== index && place).map(place => place.code));
          const options = placementsBySubject.get(String(index)) || [];
          const replacement = bestReplacement(options, others, used);
          if (replacement) {
            current[index] = replacement;
            changed = true;
            break;
          }
        }
        if (changed) continue;
      }
      const clashes = conflicts(current.filter(Boolean).flatMap(place => place.entries)).slice(0, 12);
      if (!clashes.length) {
        if (!blocked.size) return current;
        // No hard conflict left; now look for a blocked-slot miss that can move
        // to another section with fewer blocked hits.
        const assessment = blockedAssessment(
          current.filter(Boolean).flatMap(place => place.entries), blocked,
        );
        if (!assessment.count) return current;
        let moved = false;
        for (const miss of assessment.misses) {
          for (let index = 0; index < current.length; index++) {
            const place = current[index];
            if (!place || place.code !== miss.courseCode) continue;
            const currentHits = blockedHitsForMeetings(place.meetings, blocked).count;
            if (!currentHits) continue;
            const others = current.filter((item, i) => i !== index && item).flatMap(item => item.meetings);
            const usedCodes = new Set(current.filter((item, i) => i !== index && item).map(item => item.code));
            const options = placementsBySubject.get(String(index)) || [];
            const replacement = bestReplacement(options, others, usedCodes,
              option => blockedHitsForMeetings(option.meetings, blocked).count < currentHits);
            if (replacement) {
              current[index] = replacement;
              moved = true;
              break;
            }
          }
          if (moved) break;
        }
        if (!moved) return current;
        continue;
      }
      let changed = false;
      for (const [first, second] of clashes) {
        for (const code of [second, first]) {
          const key = subjectByCode.get(code);
          if (key == null) continue;
          const index = current.findIndex(place => place?.code === code);
          if (index < 0) continue;
          const others = current.filter((place, i) => i !== index && place).flatMap(place => place.meetings);
          const usedCodes = new Set(current.filter((place, i) => i !== index && place).map(place => place.code));
          const options = placementsBySubject.get(key) || [];
          const replacement = bestReplacement(options, others, usedCodes);
          if (replacement) {
            current[index] = replacement;
            changed = true;
            break;
          }
        }
        if (changed) break;
      }
      if (!changed) return current;
    }
    return current;
  }

  // ---- Cross-generation MAJ/FE rotation ------------------------------------
  // Every Create press used to be an independent draw, so one convenient
  // section (STAT 166 for BS Statistics) could win over and over. The page
  // passes a small per-programme history; flexible slots prefer codes that have
  // not been used yet and fall back to a recent code only when the fresh pool
  // cannot be placed.
  const ROTATION_HISTORY_LIMIT = 24;
  const ROTATION_FRESH_WEIGHT = 100;

  function rotationRecentFor(rotation, key) {
    const list = rotation?.recent && typeof rotation.recent === 'object' && !Array.isArray(rotation.recent)
      ? rotation.recent[key]
      : null;
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    const recent = [];
    for (const value of list) {
      const code = normalize(value);
      if (!code || seen.has(code)) continue;
      seen.add(code);
      recent.push(code);
    }
    return recent.slice(-ROTATION_HISTORY_LIMIT);
  }

  function rotationKeyFor(entry, slot, database, categorySpecific = false) {
    const program = normalize(entry?.programCode) || 'DEFAULT';
    if (slot?.kind === 'freeElective') {
      const scope = [...(slot.allow || []), ...(slot.options || []), ...(slot.deny || [])]
        .map(normalize).sort().join('|');
      return scope ? `FE/${program}/${scope}` : `FE/${program}`;
    }
    if (slot?.kind !== 'majorElective') return '';
    if (categorySpecific) {
      const scope = [...(slot.allow || []), ...(slot.options || []), ...(slot.deny || [])]
        .map(normalize).sort().join('|');
      return `MAJ/${program}/${scope || slot.token || 'specific'}`;
    }
    return `MAJ/${program}/${normalize(database?.primary) || 'CLUSTER'}`;
  }

  // Fresh codes come first. `strict` drops the recent fallback entirely while
  // fresh codes exist; the builder retries without it when that pool cannot be
  // placed. When a whole pool has been used, the least-recently-used code gets
  // the strongest finalist weight so the next cycle still rotates instead of
  // resetting to an arbitrary pick.
  function rotationCandidateCodes(codes, recent, strict = false) {
    const list = Array.isArray(codes) ? codes : [];
    if (!list.length) return { codes: [], weights: new Map() };
    const age = new Map((recent || []).map((code, index) => [code, index]));
    const fresh = list.filter(code => !age.has(code));
    const used = list
      .filter(code => age.has(code))
      .sort((a, b) => age.get(a) - age.get(b));
    const weights = new Map();
    let ordered;
    if (fresh.length) {
      ordered = [...fresh, ...used];
      for (const code of fresh) weights.set(code, ROTATION_FRESH_WEIGHT);
    } else {
      ordered = used;
      used.forEach((code, index) => weights.set(
        code,
        Math.max(1, ROTATION_FRESH_WEIGHT / (2 ** index)),
      ));
    }
    return {
      codes: strict && fresh.length ? fresh : ordered,
      weights,
    };
  }

  function recordRotation(rotation, picks) {
    if (!rotation || typeof rotation !== 'object' || !Array.isArray(picks)) return rotation;
    if (!rotation.recent || typeof rotation.recent !== 'object' || Array.isArray(rotation.recent)) {
      rotation.recent = {};
    }
    for (const pick of picks) {
      const key = String(pick?.key || '');
      const code = normalize(pick?.code);
      if (!key || !code) continue;
      const list = (Array.isArray(rotation.recent[key]) ? rotation.recent[key] : [])
        .map(normalize)
        .filter(value => value && value !== code);
      list.push(code);
      rotation.recent[key] = list.slice(-ROTATION_HISTORY_LIMIT);
    }
    return rotation;
  }

  function buildYearSchedule({
    yearKey, groups, excludeCodes, classes = [], catalog = {}, rng = Math.random, track = 'sp', fast = false,
    allowOverlaps = true, strategy = 'both', timeBudgetMs = null, ordering = 'random', engine = 'tree', term = null,
    rotation = null, rotationFallback = false, blockedSlots = [],
  } = {}) {
    const blockedSet = blockedSetOf(blockedSlots);
    const blockedSlotsNormalized = normalizeBlockedSlots(blockedSet);
    const list = Array.isArray(groups) && groups.length ? groups : BSCS_YEARS;
    const entry = list.find(item => item.key === yearKey);
    if (!entry) return { ok: false, reason: 'unknown-year', message: 'Choose a year and semester first.' };
    if (!Array.isArray(classes) || !classes.length) {
      return { ok: false, reason: 'no-classes', message: 'Refresh classes from AMIS before creating a schedule.' };
    }
    // Never mix another semester's rows into this plan.
    const scoped = term == null || term === ''
      ? classes
      : classes.filter(row => row?.term_id == null || String(row.term_id) === String(term));
    if (!scoped.length) {
      return { ok: false, reason: 'no-classes-term', message: 'AMIS has no classes for this planner term. Open AMIS on that term and refresh.' };
    }
    const excluded = excludeCodes instanceof Set ? excludeCodes : CURRICULUM_CODES;

    // Rows are indexed by course so a slot only considers live courses.
    const byCourse = new Map();
    for (const row of scoped) {
      const code = normalize(row.course?.course_code || row.course_code);
      if (!code) continue;
      if (!byCourse.has(code)) byCourse.set(code, []);
      byCourse.get(code).push(row);
    }
    const catalogSafe = catalog || {};
    const required = requiredCodesFor(list);
    const passed = priorCodesFor(entry, list);
    const program = programForEntry(entry);
    const database = majorDatabase(program);
    const clusterPrefixes = programCluster(database);
    const pool = electivePool({ classes: scoped, catalog: catalogSafe, passed, excluded: required });
    const electiveCodes = pool.map(item => item.code);
    const gePool = [...new Set([
      ...GE_ELECTIVES.map(normalize),
      ...[...byCourse.keys()].filter(code => isGeneralEducation(code, catalogSafe, '')),
    ])].filter(code => byCourse.has(code) && !required.has(code));
    const fePool = freeElectiveCandidates({ classes: scoped, catalog: catalogSafe, passed, required });
    const livePrefixes = livePrefixesFor(scoped);
    const electiveSelection = feWeightsFor(electiveCodes, catalogSafe, database.primary, clusterPrefixes);
    const feSelection = feWeightsFor(fePool, catalogSafe, database.primary, clusterPrefixes);
    const slots = expandSlots(entry);
    const electiveCount = slots.filter(slot => slot.kind === 'elective').length;
    const geCount = slots.filter(slot => slot.kind === 'ge').length;

    if (!gePool.length && geCount) {
      return { ok: false, reason: 'no-ge', message: 'AMIS has no live section for any GE elective this term.' };
    }
    if (electiveCodes.length < electiveCount) {
      return { ok: false, reason: 'no-electives', message: 'AMIS has too few elective sections this term.' };
    }

    // Resolve each slot into candidate course codes. FE and ELECTIVE use the
    // degree-prefix/language/no-prerequisite priority order; MAJ uses the
    // same-prefix major pool first but keeps related categories in play. The
    // final selection is de-duplicated later. Rotation history only reorders
    // the pool; the category fill and weighting rules are unchanged.
    const feRotationKey = rotationKeyFor(entry, { kind: 'freeElective' }, database);
    const strictRotation = Boolean(rotation) && !rotationFallback;
    // Strict MAJ rotation reserves one prioritized code per slot, so two MAJ
    // slots in one schedule cannot both chase the same "best" subject. The
    // reserved set is local to this build; the caller records the actual picks.
    const rotationReserved = new Map();
    const rotationSelectionFor = (key, candidateCodes, strict) => {
      const selection = rotationCandidateCodes(
        candidateCodes,
        rotationRecentFor(rotation, key),
      );
      if (!strict || !key) return selection;
      const reserved = rotationReserved.get(key) || new Set();
      const choice = selection.codes.find(code => !reserved.has(code)) || selection.codes[0] || '';
      if (choice) {
        reserved.add(choice);
        rotationReserved.set(key, reserved);
      }
      return {
        codes: choice ? [choice] : [],
        weights: choice ? new Map([[choice, ROTATION_FRESH_WEIGHT]]) : new Map(),
      };
    };
    const resolved = slots.map(slot => {
      if (slot.kind === 'ge') {
        return { slot, codes: shuffle(gePool, rng).slice(0, 6), weights: null, groups: null };
      }
      if (slot.kind === 'elective') {
        const rotated = rotationSelectionFor(
          feRotationKey, stratifiedCodes(electiveSelection, rng), false,
        );
        return {
          slot, codes: rotated.codes,
          weights: electiveSelection.weights, groups: electiveSelection.groups,
          rotationKey: feRotationKey, rotationWeights: rotated.weights, rotationStrict: false,
        };
      }
      if (slot.kind === 'freeElective') {
        let selection = feSelection;
        const restricted = Boolean(slot.allow?.length || slot.options?.length || slot.deny?.length);
        if (restricted) {
          const restrictedCodes = restrictedFreeElectiveCandidates(slot, {
            classes: scoped, catalog: catalogSafe, passed, required,
          });
          // A restricted elective never falls back to the unrestricted pool:
          // when the term offers no allowed subject the slot stays unplaced.
          selection = categoryWeightMap([{ key: 'restricted', codes: restrictedCodes, share: 1 }]);
        }
        const slotRotationKey = rotationKeyFor(entry, slot, database, restricted);
        const rotated = rotationSelectionFor(
          slotRotationKey, stratifiedCodes(selection, rng), false,
        );
        return {
          slot, codes: rotated.codes,
          weights: selection.weights, groups: selection.groups,
          rotationKey: slotRotationKey, rotationWeights: rotated.weights, rotationStrict: false,
        };
      }
      if (slot.kind === 'majorElective') {
        const major = majorCandidatesFor(slot, {
          classes: scoped, catalog: catalogSafe, passed, required, database,
          livePrefixes, clusterPrefixes,
        });
        if (major.weights.size) {
          const majorKey = rotationKeyFor(entry, slot, database, major.categorySpecific);
          const rotated = rotationSelectionFor(
            majorKey, stratifiedCodes(major, rng), strictRotation,
          );
          return {
            slot, codes: rotated.codes, weights: major.weights, groups: major.groups,
            rotationKey: majorKey, rotationWeights: rotated.weights, rotationStrict: strictRotation,
          };
        }
        if (major.categorySpecific) {
          // Explicit allow/options matched no live subject this term; keep the
          // slot empty instead of silently substituting an unrelated elective.
          return {
            slot, codes: [], weights: new Map(), groups: [],
            rotationKey: null, rotationWeights: new Map(), rotationStrict: false,
          };
        }
        const rotated = rotationSelectionFor(
          feRotationKey, stratifiedCodes(feSelection, rng), false,
        );
        return {
          slot, codes: rotated.codes,
          weights: feSelection.weights, groups: feSelection.groups,
          rotationKey: feRotationKey, rotationWeights: rotated.weights, rotationStrict: false,
        };
      }
      return { slot, codes: shuffle(slot.options, rng), weights: null, groups: null };
    });
    for (const item of resolved) item.slot.candidates = item.codes;
    // Majors claim slots first, then GE, then HK/NSTP: the restrictive subjects
    // get their pick before the flexible support courses fill the week.
    resolved.sort((a, b) => {
      const first = Math.min(...a.codes.map(priorityOf), 9);
      const second = Math.min(...b.codes.map(priorityOf), 9);
      return first - second;
    });

    const subjects = resolved.map((item, index) => String(index));
    const categoryInfoBySubject = new Map();
    resolved.forEach((item, index) => {
      if (!item.groups?.length) return;
      const shareByKey = new Map(item.groups.map(group => [group.key, group.share]));
      const codeToKey = new Map();
      for (const group of item.groups) {
        for (const code of group.codes) codeToKey.set(code, group.key);
      }
      categoryInfoBySubject.set(index, {
        shareByKey, codeToKey, rotationWeights: item.rotationWeights || null,
      });
    });
    const placementsBySubject = new Map();
    resolved.forEach((item, index) => {
      const options = [];
      for (const code of item.codes) {
        for (const choice of sectionChoices(byCourse.get(code) || [])) {
          if (!withinWindow(choice.meetings)) continue;   // hard constraint
          options.push({
            code,
            section: choice.section,
            entries: choice.entries,
            meetings: choice.meetings,
          });
        }
      }
      // Bound the local-repair neighbourhood for large catalogs.
      placementsBySubject.set(String(index), shuffle(options, rng).slice(0, REPAIR_OPTION_CAP));
    });

    // Randomized BFS + DFS over a reshuffled search tree. Every press builds a
    // new tree (random root and child order) and keeps the diverse best leaves.
    const searchResult = engine === 'pairwise'
      ? randomizedLookaheadSearch({
        subjects, placementsBySubject, rng, budgetMs: timeBudgetMs || 3000, topK: 30,
        blockedSlots: blockedSet,
      })
      : randomizedTreeSearch({
      subjects,
      placementsBySubject,
      rng,
      strategy,
      maxNodes: fast ? 4000 : 14000,
      timeBudgetMs: timeBudgetMs || (fast ? 400 : 3000),
      topK: 30,
      allowOverlaps,
      ordering,
      blockedSlots: blockedSet,
    });
    const ranked = searchResult.solutions;
    const method = searchResult.stats.method;

    const cleanRanked = ranked.filter(item => !item.overlapCount && item.sections?.length);
    const uniqueClean = cleanRanked.filter(item => !hasDuplicateCodes(item.candidate));
    const candidatePool = uniqueClean.length ? uniqueClean : (cleanRanked.length ? cleanRanked : ranked);

    // Category-weighted choice among the diverse clean finalists. The share is
    // applied per category and divided by how many finalists actually offer
    // that category, so a tiny high-priority pool cannot become the only
    // option just because its per-code weight is large.
    const categoryCounts = new Map();
    for (const item of candidatePool) {
      for (const [index, info] of categoryInfoBySubject) {
        const place = item.candidate?.[index];
        if (!place) continue;
        const key = info.codeToKey.get(place.code);
        if (!key) continue;
        if (!categoryCounts.has(index)) categoryCounts.set(index, new Map());
        const counts = categoryCounts.get(index);
        counts.set(key, (counts.get(key) || 0) + 1);
      }
    }
    const candidateWeight = item => {
      let total = 0;
      let counted = 0;
      for (const [index, info] of categoryInfoBySubject) {
        const place = item.candidate?.[index];
        if (!place) continue;
        const key = info.codeToKey.get(place.code);
        if (!key) continue;
        const share = info.shareByKey.get(key) || 0;
        const count = categoryCounts.get(index)?.get(key) || 1;
        const rotation = info.rotationWeights?.get(place.code) || 1;
        total += (share / count) * rotation;
        counted += 1;
      }
      return counted ? total / counted : 1;
    };
    const pickFinalist = items => {
      const weights = items.map(candidateWeight);
      const total = weights.reduce((sum, weight) => sum + weight, 0);
      if (!(total > 0)) return items[Math.floor(rng() * items.length)];
      let target = rng() * total;
      for (let index = 0; index < items.length; index++) {
        target -= weights[index];
        if (target < 0) return items[index];
      }
      return items[items.length - 1];
    };
    // Hard overlap wins over blocked slots, then blocked slots dominate the soft
    // objective. If a clean blocked-free finalist exists it is the only pool the
    // weighted pick may choose from; when blocked times are unavoidable, only the
    // finalists with the fewest blocked-slot hits remain.
    const violationTier = item => {
      const sections = item.sections || [];
      const overlaps = item.overlapCount != null ? item.overlapCount : conflicts(sections).length;
      const blockedHits = blockedSet.size ? blockedAssessment(sections, blockedSet).count : 0;
      return overlaps * 100000 + blockedHits;
    };
    const finalistPool = candidatePool.length ? candidatePool : ranked;
    const minTier = finalistPool.length ? Math.min(...finalistPool.map(violationTier)) : 0;
    const preferredPool = finalistPool.filter(item => violationTier(item) === minTier);
    const chosen = preferredPool.length
      ? pickFinalist(preferredPool)
      : greedyFill(resolved, placementsBySubject, rng, blockedSet);
    if (chosen?.candidate?.length) {
      const repaired = repairCandidate(chosen.candidate, placementsBySubject, rng, 24, blockedSet);
      if (repaired && repaired !== chosen.candidate) {
        chosen.candidate = repaired;
        chosen.sections = repaired.filter(Boolean).flatMap(place => place.entries);
        chosen.metrics = scheduleMetrics(chosen.sections, blockedSet);
        chosen.blockedCount = blockedAssessment(chosen.sections, blockedSet).count;
      }
    }
    const bestSections = chosen.sections;
    if (!chosen.metrics) chosen.metrics = scheduleMetrics(bestSections, blockedSet);

    if (!bestSections.length) {
      return { ok: false, reason: 'no-fit', message: `AMIS has no conflict-free ${entry.label} schedule this term.` };
    }
    const clashes = conflicts(bestSections);
    const overlapCount = clashes.length;
    const blocked = blockedAssessment(bestSections, blockedSet);
    const blockedViolationCount = blocked.count;
    const blockedSlotsHit = blocked.cells;
    const blockedMisses = blocked.misses;
    // Overlaps no longer reject a schedule; they are recorded for the log only.
    const bestCodes = [...new Set(bestSections.map(item => item.courseCode))];
    const bestGe = bestCodes.filter(code => isGeneralEducation(code, catalogSafe, ''));
    const bestElectives = bestCodes.filter(code => !excluded.has(code) && !isGeneralEducation(code, catalogSafe, ''));
    const unplaced = [];
    for (const slot of slots) {
      if (slot.kind === 'one') {
        if (!slot.options.some(code => bestCodes.includes(code))) unplaced.push(slot.options.join(' / '));
      } else if (slot.kind === 'ge') {
        if (slots.filter(item => item.kind === 'ge').length > bestGe.length && !unplaced.includes('GE')) unplaced.push('GE');
      } else if (slot.kind === 'elective') {
        if (!unplaced.includes('ELECTIVE')
          && slots.filter(item => item.kind === 'elective').length > bestElectives.length) {
          unplaced.push('ELECTIVE');
        }
      } else if (slot.kind === 'freeElective' || slot.kind === 'majorElective') {
        if (!unplaced.includes(slot.token)
          && !(slot.candidates || []).some(code => bestCodes.includes(code))) {
          unplaced.push(slot.token);
        }
      }
    }
    const rotationPicks = [];
    resolved.forEach((item, index) => {
      if (!item.rotationKey) return;
      const place = chosen?.candidate?.[index];
      if (place?.code) rotationPicks.push({ key: item.rotationKey, code: place.code });
    });
    // Strict MAJ rotation is best-effort: when a fresh-only prefix pool cannot
    // fill its slots, rebuild once with the recent codes back in play. The
    // fallback still prefers fresh codes; it just does not drop the schedule.
    if (rotation && !rotationFallback) {
      const missed = resolved.some(item => item.rotationStrict
        && (item.slot.candidates || []).length
        && !(item.slot.candidates || []).some(code => bestCodes.includes(code)));
      if (missed) {
        return buildYearSchedule({
          yearKey, groups, excludeCodes, classes, catalog: catalogSafe, rng, track, fast,
          allowOverlaps, strategy, timeBudgetMs, ordering, engine, term,
          rotation, rotationFallback: true, blockedSlots: blockedSlotsNormalized,
        });
      }
    }
    return {
      ok: true,
      label: entry.label,
      yearKey: entry.key,
      track,
      partial: unplaced.length > 0,
      unplaced,
      sections: bestSections.map(({ courseCode, section, type, schedule, roomCode, courseTitle }) => ({
        courseCode, section, type, schedule: schedule || '', roomCode: roomCode || '', courseTitle: courseTitle || '',
      })),
      codes: bestCodes,
      ge: [...new Set(bestGe)],
      electives: [...new Set(bestElectives)],
      alternatives: ranked.length,
      metrics: chosen.metrics || scheduleMetrics(bestSections, blockedSet),
      overlapCount,
      blockedSlots: blockedSlotsNormalized,
      blockedViolationCount,
      blockedSlotsHit,
      blockedMisses,
      rotationPicks,
      search: {
        method,
        generated: searchResult.stats?.generated || 0,
        feasible: searchResult.stats?.feasible || 0,
        rootOrder: searchResult.stats?.rootOrder || [],
        elapsedMs: searchResult.stats?.elapsedMs,
        finalistCount: ranked.length,
      },
    };
  }

  // One random section for a single subject that fits the supplied meetings.
  // With `strict`, returns null when every live section clashes instead of
  // falling back to an overlapping one.
  function pickFittingSection(code, classes, busy, rng = Math.random, { strict = false, blockedSlots = [] } = {}) {
    const wanted = baseCode(code);
    const rows = (classes || []).filter(row =>
      baseCode(row.course?.course_code || row.course_code) === wanted);
    if (!rows.length) return null;
    const blocked = blockedSetOf(blockedSlots);
    const choices = shuffle(sectionChoices(rows), rng);
    if (!choices.length) return null;
    const meetingList = (busy || []).filter(Boolean);
    const fitting = choices.filter(choice => fits(choice.meetings, meetingList));
    const pool = fitting.length ? fitting : (strict ? [] : choices);
    let chosen = pool[0] || null;
    if (chosen && blocked.size) {
      let bestHits = blockedHitsForMeetings(chosen.meetings, blocked).count;
      for (const option of pool) {
        const hits = blockedHitsForMeetings(option.meetings, blocked).count;
        if (hits < bestHits) {
          bestHits = hits;
          chosen = option;
          if (!hits) break;
        }
      }
    }
    if (!chosen) return null;
    return chosen.entries.map(({ courseCode, section, type, schedule, roomCode, courseTitle }) => ({
      courseCode, section, type, schedule: schedule || '', roomCode: roomCode || '', courseTitle: courseTitle || '',
    }));
  }

  function allCurriculumCodes() {
    return [...CURRICULUM_CODES].sort();
  }

  const SEM_LABEL = { 1: '1st Sem', 2: '2nd Sem', midyear: 'Midyear', m: 'Midyear' };

  // Curriculum groups for any degree programme in the UPLB programme database.
  // BSCS keeps the curated 2018 sheet (GE / ELECTIVE / Thesis / SP), every other
  // programme is grouped from its own majorCourse year/sem data.
  function groupsForProgram(programCode) {
    const code = normalize(programCode);
    if (!code) return [];
    if (code === 'BSCS') return BSCS_YEARS;
    const programs = globalThis.UPLB_PROGRAMS;
    const program = programs?.[code]
      || Object.values(programs || {}).find(item => normalize(item?.code) === code)
      || Object.values(programs || {}).find(item => normalize(item?.name) === code);
    const courses = Array.isArray(program?.majorCourses) ? program.majorCourses : [];
    if (!courses.length) return [];
    const groups = new Map();
    for (const course of courses) {
      const courseCode = baseCode(course?.code);
      if (!courseCode || /^\d+$/.test(courseCode) || INVALID_CODES.has(courseCode)) continue;
      const year = Number(course.year) || 0;
      const sem = String(course.sem || '').toLowerCase();
      const key = `${year}-${sem}`;
      if (!groups.has(key)) {
        groups.set(key, {
          key, year, sem, programCode: code,
          label: `${year}${year === 1 ? 'st' : year === 2 ? 'nd' : year === 3 ? 'rd' : 'th'} Year — ${SEM_LABEL[sem] || 'Sem'}`,
          codes: [],
          slotInfo: new Map(),
        });
      }
      const entry = groups.get(key);
      entry.codes.push(courseCode);
      if (!entry.slotInfo.has(courseCode)) {
        entry.slotInfo.set(courseCode, {
          title: String(course.title || ''),
          allow: Array.isArray(course.allow) ? course.allow : null,
          options: Array.isArray(course.options) ? course.options : null,
          deny: Array.isArray(course.deny) ? course.deny : null,
        });
      }
    }
    return [...groups.values()].sort((a, b) => (a.year - b.year) || String(a.sem).localeCompare(String(b.sem)));
  }

  function programName(programCode) {
    const programs = globalThis.UPLB_PROGRAMS;
    const program = programs?.[normalize(programCode)]
      || Object.values(programs || {}).find(item => normalize(item?.name) === normalize(programCode));
    return program?.name || '';
  }

  function programClusterFor(programCode) {
    const program = programForEntry({ programCode });
    return [...programCluster(majorDatabase(program))].sort();
  }

  globalThis.GradeSimPlannerSchedule = {
    BSCS_YEARS,
    GE_ELECTIVES,
    CURRICULUM_CODES,
    allCurriculumCodes,
    groupsForProgram,
    programName,
    programClusterFor,
    priorityOf,
    buildYearSchedule,
    recordRotation,
    pickFittingSection,
    randomizedTreeSearch,
    randomizedLookaheadSearch,
    exportPairCache,
    importPairCache,
    collectSchedules,
    randomizedRepairSearch,
    candidateAssessment,
    strictlyValidCandidate,
    bruteForceSchedules,
    rankDiverse,
    scheduleMetrics,
    withinWindow,
    WEIGHTS,
    conflicts,
    sectionChoices,
    meetingsOf,
    repairCandidate,
    normalizeBlockedSlots,
    blockedSlotInfo,
    blockedRangeSlotKeys,
    blockedHitsForMeetings,
    blockedAssessment,
  };
})();
