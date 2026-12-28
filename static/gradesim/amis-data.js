(function () {
  'use strict';
  const normalize = value => String(value || '').trim().replace(/\s+/g, ' ').toUpperCase();
  const termText = value => value == null ? '' : String(value).trim();
  const sectionSquash = value => normalize(value).replace(/[^A-Z0-9]/g, '');
  const key = (term, course, section, type) => JSON.stringify([String(term), normalize(course), normalize(section), normalize(type)]);

  function instructors(rows, term) {
    const names = Object.create(null);
    for (const row of rows) {
      const course = row.course?.course_code || row.course_code;
      for (let c = row; c && course; c = c.parent) {
        if (!c.section || !c.type || c.hide_faculty || (c.term_id != null && String(c.term_id) !== String(term))) continue;
        const id = key(term, course, c.section, c.type);
        const users = (c.class_dates || []).map(date => date.faculty?.user);
        for (const entry of c.faculties || []) users.push(entry.faculty?.user);
        if (c.faculty?.user) users.push(c.faculty.user);
        for (const user of users) {
          if (!user) continue;
          const name = user.formatted_name || [user.first_name, user.middle_name, user.last_name].filter(Boolean).join(' ');
          if (typeof name !== 'string' || !name.trim()) continue;
          names[id] ||= [];
          if (!names[id].includes(name.trim())) names[id].push(name.trim());
        }
      }
    }
    return names;
  }

  const dates = row => (row?.class_dates || []).map(({ date, start_time, end_time }) => ({ date, start_time, end_time }));
  const offering = row => {
    const compact = {
      course: { course_code: row.course?.course_code || row.course_code, title: row.course?.title },
      id: row.id, section: row.section, type: row.type, term_id: row.term_id, facility_id: row.facility_id,
      class_dates: dates(row),
    };
    if (row.activity) compact.activity = row.activity;
    if (row.parent) {
      compact.parent = { id: row.parent.id, section: row.parent.section, type: row.parent.type,
        term_id: row.parent.term_id, facility_id: row.parent.facility_id, class_dates: dates(row.parent) };
    }
    return compact;
  };

  // Room TBA's deployed parentLectureSection only recognises hyphenated
  // "B-1C", compact lab "ST11L", and trailing recit "AB1R". It misses compact
  // CPT names (ABE 52 B1C/B2C) and multi-digit lecture recits (DEVC 30 UV11R
  // under UV1). Mirror its exact rule so the adapter can add a dash only where
  // Room TBA would otherwise leave a conjoined child as a standalone offering.
  const rtbParentSection = value => {
    const section = normalize(value);
    // Numeric-only lab names (CHEM 18.1 10L..16L) are standalone section
    // names, not children of lecture "1"; section codes start with a letter.
    const hyphenated = section.match(/^(.+)-\d+[A-Z]+$/);
    if (hyphenated?.[1] && /[A-Z]/.test(hyphenated[1])) return hyphenated[1];
    const compactLab = section.match(/^(.+)\dL$/);
    if (compactLab?.[1] && /[A-Z]/.test(compactLab[1])) return compactLab[1];
    if (section.endsWith('R') && /[A-Z]/.test(section.slice(0, -1))) return section.slice(0, -1);
    return null;
  };
  const rtbParentCandidates = section => {
    const first = rtbParentSection(section);
    if (!first) return [];
    const stripped = first.replace(/\d+$/, '');
    return stripped && stripped !== first ? [first, stripped] : [first];
  };
  const aliasKey = (term, code, section) =>
    `${termText(term)}|${normalize(code)}|${sectionSquash(section)}`;

  // Build the dashed section names Room TBA needs to group conjoined AMIS
  // children with their lecture (ABE 52 B1C -> B-1C, FPPS 183 CD11C -> CD1-1C,
  // DEVC 30 UV11R -> UV1-1R). Keys are term|course|squashed section and the
  // value keeps the same squash as the original section, so plan/Apply logic
  // can compare either spelling. LEC rows and already-recognised children are
  // never renamed, and a collision with an existing section is left untouched.
  function roomTbaSectionAliases(rows, fallbackTerm = null) {
    const list = Array.isArray(rows) ? rows : [];
    const courses = new Map();
    const descriptors = [];
    for (const row of list) {
      if (!row || typeof row !== 'object') continue;
      const course = row.course && typeof row.course === 'object' ? row.course : null;
      const code = normalize(course?.course_code || row.course_code || row.courseCode || row.course);
      const section = normalize(row.section);
      if (!code || !section) continue;
      const type = normalize(row.type || 'LEC');
      const term = termText(row.term_id ?? row.termId ?? fallbackTerm);
      const parent = row.parent && typeof row.parent === 'object' ? row.parent : null;
      const parentSection = parent ? normalize(parent.section) : '';
      const parentTerm = parent ? termText(parent.term_id ?? parent.termId ?? term) : '';
      const parentType = parent ? normalize(parent.type || 'LEC') : '';
      const parentValid = Boolean(parentSection && parentSection !== section
        && parentType === 'LEC' && (!term || !parentTerm || parentTerm === term));
      const key = `${term}|${code}`;
      let entry = courses.get(key);
      if (!entry) {
        entry = { lectures: new Set(), sections: new Set(), squashes: new Set(), aliases: new Map() };
        courses.set(key, entry);
      }
      entry.sections.add(section);
      entry.squashes.add(sectionSquash(section));
      if (type === 'LEC') entry.lectures.add(section);
      if (parentValid) {
        entry.sections.add(parentSection);
        entry.squashes.add(sectionSquash(parentSection));
        entry.lectures.add(parentSection);
      }
      descriptors.push({
        code, section, type, term, key,
        parentSection: parentValid ? parentSection : '',
      });
    }
    const aliases = new Map();
    const originals = new Map();
    const componentTypes = new Set(['LAB', 'CPT', 'RCT', 'REC', 'RECIT', 'IND']);
    const aliasTypeLetter = type => {
      const t = normalize(type);
      if (t === 'LAB') return 'L';
      if (t === 'CPT') return 'C';
      if (t === 'RCT' || t === 'REC' || t === 'RECIT') return 'R';
      return (t.match(/[A-Z]/) || ['X'])[0];
    };
    for (const desc of descriptors) {
      if (desc.type === 'LEC') continue;
      const entry = courses.get(desc.key);
      if (!entry) continue;
      let actualParent = desc.parentSection;
      if (!actualParent) {
        actualParent = sectionParentCandidates(desc.section)
          .find(candidate => entry.lectures.has(candidate)) || '';
      }
      if (!actualParent && componentTypes.has(desc.type)) {
        // Digits-only child names such as FBS 240 TBA1 (LAB under TBA) have
        // no letter suffix for Room TBA's compact-lab regex; still resolve
        // their parent lecture by the longest prefix.
        actualParent = [...entry.lectures]
          .filter(lecture => lecture && desc.section.startsWith(lecture)
            && /^\d+$/.test(desc.section.slice(lecture.length)))
          .sort((a, b) => b.length - a.length)[0] || '';
      }
      if (!actualParent && componentTypes.has(desc.type)) {
        // Child names that append only activity letters to the lecture
        // section: CHEM 192 EF1 + EF1L, VMED 311/312 TBA + TBAL, VEPI 226
        // TB + TBA. Longest lecture prefix wins.
        actualParent = [...entry.lectures]
          .filter(lecture => lecture && desc.section.startsWith(lecture)
            && /^[A-Z]+$/.test(desc.section.slice(lecture.length)))
          .sort((a, b) => b.length - a.length)[0] || '';
      }
      if (!actualParent && componentTypes.has(desc.type)) {
        // Reversed lab names: VPHY 243 lists its lab as TBA under lecture
        // TBA1; BMS 302 lists TBA under lecture TBA1L. Attach only when
        // exactly one lecture has that prefix.
        const reversed = [...entry.lectures].filter(lecture =>
          lecture && lecture.startsWith(desc.section)
          && /^(?:\d+[A-Z]*|[A-Z]+)$/.test(lecture.slice(desc.section.length)));
        if (reversed.length === 1) actualParent = reversed[0];
      }
      if (!actualParent) continue;
      const selectedParent = rtbParentCandidates(desc.section)
        .find(candidate => entry.lectures.has(candidate)) || null;
      if (selectedParent === actualParent) continue;
      const prefixParent = desc.section.startsWith(actualParent);
      let remainder = prefixParent ? desc.section.slice(actualParent.length) : '';
      if (remainder.startsWith('-')) remainder = remainder.slice(1);
      let synthetic = false;
      if (prefixParent && /^\d+[A-Z]+$/.test(remainder)) {
        // Dash-preserving compact child: ABE 52 B1C -> B-1C,
        // FPPS 183 CD11C -> CD1-1C, DEVC 30 UV11R -> UV1-1R.
      } else if (prefixParent && /^\d+$/.test(remainder)) {
        if (!componentTypes.has(desc.type)) continue;
        // Room TBA's hyphenated regex needs digits + letters after the dash.
        // Append the AMIS component type letter (FBS 240 TBA1 -> TBA-1L).
        remainder = `${remainder}${aliasTypeLetter(desc.type)}`;
        synthetic = true;
      } else if (prefixParent && /^[A-Z]+$/.test(remainder)) {
        if (!componentTypes.has(desc.type)) continue;
        // Activity-letter suffix: EF1L under EF1 -> EF1-1L, TBAL under TBA,
        // TBA under TB. The inverse table maps back to the real section.
        remainder = `1${aliasTypeLetter(desc.type)}`;
        synthetic = true;
      } else {
        if (!componentTypes.has(desc.type)) continue;
        // Non-prefix explicit parent or reversed placeholder lab: VPHY 243
        // TBA under TBA1 -> TBA1-1L; BMS 302 TBA under TBA1L -> TBA1L-1L.
        const parentDigits = actualParent.match(/(\d+)$/)?.[1] || '1';
        remainder = `${parentDigits}${aliasTypeLetter(desc.type)}`;
        synthetic = true;
      }
      if (!/^\d+[A-Z]+$/.test(remainder)) continue;
      const alias = `${actualParent}-${remainder}`;
      if (alias === desc.section || !/^(.+)-\d+[A-Z]+$/.test(alias)) continue;
      const squashPreserved = sectionSquash(alias) === sectionSquash(desc.section);
      if (!squashPreserved && !synthetic) continue;
      if (entry.sections.has(alias) || (!squashPreserved && entry.squashes.has(sectionSquash(alias)))) continue;
      if (entry.aliases.has(alias) && entry.aliases.get(alias) !== desc.section) continue;
      entry.aliases.set(alias, desc.section);
      aliases.set(aliasKey(desc.term, desc.code, desc.section), alias);
      originals.set(aliasKey(desc.term, desc.code, alias), desc.section);
    }
    Object.defineProperty(aliases, 'originals', { value: originals, enumerable: false });
    return aliases;
  }

  // Room TBA's live-overlay normalizer reads raw AMIS field names at the top
  // level (`course_code`, `course_title`, `parent.course_code`, ...). The
  // compact cache keeps the code inside `course`, so posting cache rows
  // directly made Room TBA reject every live row and fall back to its stale
  // class database. Adapt to the raw shape while keeping the payload free of
  // faculty data. The output is what ROOM_TBA_LIVE_CLASSES expects.
  function roomTbaLiveRow(row, fallbackTerm = null, aliasMap = null) {
    if (!row || typeof row !== 'object') return null;
    const course = row.course && typeof row.course === 'object' ? row.course : null;
    const code = normalize(course?.course_code || row.course_code || row.courseCode || row.course);
    const rawSection = normalize(row.section);
    if (!code || !rawSection) return null;
    const title = String(course?.title || row.course_title || row.title || '').trim();
    const termId = row.term_id ?? row.termId ?? fallbackTerm;
    const aliases = aliasMap || roomTbaSectionAliases([row], fallbackTerm);
    const section = aliases.get(aliasKey(termId ?? fallbackTerm, code, rawSection)) || rawSection;
    const classDates = Array.isArray(row.class_dates)
      ? row.class_dates.map(entry => ({
        date: entry?.date,
        start_time: entry?.start_time,
        end_time: entry?.end_time,
      }))
      : [];
    const out = {
      id: row.id,
      course_code: code,
      courseCode: code,
      course: { course_code: code, title: title || code },
      course_title: title,
      section,
      type: row.type || 'LEC',
      term_id: termId,
      facility_id: row.facility_id ?? row.facility_code ?? row.room_code ?? null,
      class_dates: classDates,
    };
    if (row.activity) out.activity = row.activity;
    if (row.acad_group) out.acad_group = row.acad_group;
    if (row.acad_org) out.acad_org = row.acad_org;
    if (!classDates.length && row.schedule) out.schedule = row.schedule;
    if (row.parent && typeof row.parent === 'object' && row.parent.section) {
      const parent = row.parent;
      const parentDates = Array.isArray(parent.class_dates)
        ? parent.class_dates.map(entry => ({
          date: entry?.date,
          start_time: entry?.start_time,
          end_time: entry?.end_time,
        }))
        : [];
      out.parent = {
        id: parent.id ?? `gradesim-parent-${code}-${normalize(parent.section)}-${normalize(parent.type || 'LEC')}`,
        course_code: code,
        courseCode: code,
        course: { course_code: code, title: title || code },
        course_title: title,
        section: normalize(parent.section),
        type: parent.type || 'LEC',
        term_id: parent.term_id ?? parent.termId ?? termId,
        facility_id: parent.facility_id ?? parent.facility_code ?? parent.room_code ?? null,
        class_dates: parentDates,
      };
    }
    return out;
  }

  function roomTbaLiveRows(rows, fallbackTerm = null) {
    const list = Array.isArray(rows) ? rows : [];
    const aliases = roomTbaSectionAliases(list, fallbackTerm);
    return list
      .map(row => roomTbaLiveRow(row, fallbackTerm, aliases))
      .filter(Boolean);
  }

  function meetingDays(value) {
    let text = normalize(value)
      .replace(/\bMONDAY\b|\bMON\b/g, 'M')
      .replace(/\bTUESDAY\b|\bTUES?\b|\bTU\b/g, 'T')
      .replace(/\bWEDNESDAY\b|\bWED\b/g, 'W')
      .replace(/\bTHURSDAY\b|\bTHU(?:R|RS)?\b/g, 'TH')
      .replace(/\bFRIDAY\b|\bFRI\b/g, 'F')
      .replace(/\bSATURDAY\b|\bSAT\b/g, 'S')
      .replace(/\bSUNDAY\b|\bSUN\b/g, 'SU');
    text = text.replace(/[^A-Z]/g, '');
    const days = new Set();
    for (let i = 0; i < text.length;) {
      const pair = text.slice(i, i + 2);
      if (pair === 'TH') { days.add('TH'); i += 2; }
      else if (pair === 'SU') { days.add('SU'); i += 2; }
      else if ('MTWFS'.includes(text[i])) { days.add(text[i]); i += 1; }
      else return [];
    }
    return [...days];
  }

  function minutes(value) {
    const match = String(value || '').trim().match(/^(\d{1,2})(?::(\d{2}))?(?::\d{2})?\s*(AM|PM)?$/i);
    if (!match) return null;
    let hours = Number(match[1]);
    const mins = Number(match[2] || 0);
    if (mins > 59) return null;
    const meridiem = match[3]?.toUpperCase();
    if (meridiem) {
      if (hours < 1 || hours > 12) return null;
      hours %= 12;
      if (meridiem === 'PM') hours += 12;
    } else if (hours > 23) return null;
    return hours * 60 + mins;
  }

  function meetingsFromText(value) {
    const day = '(?:MONDAY|MON|TUESDAY|TUES|TUE|TU|THURSDAY|THURS|THUR|THU|TH|WEDNESDAY|WED|W|FRIDAY|FRI|SATURDAY|SAT|SUNDAY|SUN|SU|M|T|F|S)';
    const time = '(?:(?:0?[1-9]|1[0-2])(?::[0-5]\\d)?\\s*[AP]M|(?:[01]?\\d|2[0-3]):[0-5]\\d)';
    const expression = new RegExp(`\\b((?:${day})(?:\\s*[,/&+]?\\s*${day})*)\\s+(${time})\\s*(?:-|–|—|TO)\\s*(${time})\\b`, 'gi');
    const meetings = [];
    for (const match of String(value || '').matchAll(expression)) {
      meetings.push({ date: match[1], start_time: match[2], end_time: match[3] });
    }
    return meetings;
  }

  // All plausible parent section names, most specific first. Remove ONE
  // trailing digit at a time: DEVC 30's UV11R is a recit under UV1 (not UV),
  // while AB1R still tries AB1 before AB, and B2C / CD11C try B / CD1 first.
  const sectionParentCandidates = value => {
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
    // Greedy so CD11C belongs to CD1, and wide enough for CPT components
    // such as ABE 52 B2C -> B. Require a letter first: numeric-only lab
    // sections such as CHEM 18.1 10L..16L are standalone.
    const compactChild = section.match(/^(.+)\d+[A-Z]+$/);
    if (compactChild?.[1]) addChain(compactChild[1]);
    return out;
  };
  const sectionParent = value => sectionParentCandidates(value)[0] || null;

  const sectionUnit = value => {
    const section = normalize(value);
    const parent = sectionParent(section);
    // Keep the parent's digits: CD11C belongs to CD1, not to CD. A recit such
    // as WX1R is still paired with WX by the candidate chain.
    return parent || section;
  };

  const sectionChain = value => {
    const section = normalize(value);
    return [section, ...sectionParentCandidates(section)];
  };
  const sameUnitPair = (a, b) => {
    const left = normalize(a);
    const right = normalize(b);
    if (left === right || sectionSquash(left) === sectionSquash(right)) return true;
    const chainA = sectionChain(left);
    const chainB = sectionChain(right);
    // One section is the parent/ancestor of the other. Two sibling
    // alternatives that only share a lecture are not one unit.
    if (chainA.includes(right) || chainB.includes(left)) return true;
    // Activity-letter suffix or reversed placeholder pair:
    // CHEM 192 EF1/EF1L, VMED 311 TBA/TBAL, VEPI 226 TB/TBA, BMS 302 TBA1L/TBA.
    const related = (shortSection, longSection) => longSection.startsWith(shortSection)
      && /^(?:\d+[A-Z]+|[A-Z]+)$/.test(longSection.slice(shortSection.length));
    return related(left, right) || related(right, left);
  };

  function scheduleConflicts(courses, offerings, term) {
    const sessions = [];
    const missing = [];
    // Explicit parent links are more reliable than section-name patterns for
    // CPT/recit components with unusual names.
    const explicitParent = new Map();
    for (const row of offerings || []) {
      const rowCode = normalize(row?.course?.course_code || row?.course_code);
      const section = normalize(row?.section);
      const parent = normalize(row?.parent?.section);
      if (!rowCode || !section || !parent || sectionSquash(parent) === sectionSquash(section)) continue;
      if (term != null && row?.parent?.term_id != null && String(row.parent.term_id) !== String(term)) continue;
      explicitParent.set(`${rowCode}|${sectionSquash(section)}`, sectionSquash(parent));
    }
    for (const course of courses || []) {
      const code = normalize(course?.courseCode || course?.course || course?.code);
      for (const rawSection of course?.sections || []) {
        const section = normalize(rawSection);
        if (!code || !section) continue;
        const dates = [];
        let matchedRow = false;
        for (const row of offerings || []) {
          const rowCode = normalize(row?.course?.course_code || row?.course_code);
          if (rowCode !== code || (term != null && row?.term_id != null && String(row.term_id) !== String(term))) continue;
          if (sectionSquash(row.section) === sectionSquash(section)) {
            matchedRow = true;
            dates.push(...(row.class_dates || []));
          }
          if (sectionSquash(row.parent?.section) === sectionSquash(section) &&
              (term == null || row.parent?.term_id == null || String(row.parent.term_id) === String(term))) {
            matchedRow = true;
            dates.push(...(row.parent.class_dates || []));
          }
        }
        const found = [];
        const seen = new Set();
        for (const date of dates) {
          const days = meetingDays(date?.date);
          const start = minutes(date?.start_time);
          const end = minutes(date?.end_time);
          if (!days.length || start == null || end == null || end <= start) continue;
          const key = `${days.slice().sort().join(',')}|${start}|${end}`;
          if (seen.has(key)) continue;
          seen.add(key);
          found.push({ courseCode: code, section, days, start, end });
        }
        // A TBA row exists but has no usable time: that is not missing AMIS data,
        // so it must not trigger the visual-overlap fallback.
        if (!found.length && !matchedRow) missing.push({ courseCode: code, section });
        sessions.push(...found);
      }
    }

    const conflicts = [];
    for (let i = 0; i < sessions.length; i++) {
      for (let j = i + 1; j < sessions.length; j++) {
        const a = sessions[i], b = sessions[j];
        const explicitSameUnit = explicitParent.get(`${a.courseCode}|${sectionSquash(a.section)}`) === sectionSquash(b.section)
          || explicitParent.get(`${b.courseCode}|${sectionSquash(b.section)}`) === sectionSquash(a.section);
        if (a.courseCode === b.courseCode && (sameUnitPair(a.section, b.section) || explicitSameUnit)) continue;
        const days = a.days.filter(day => b.days.includes(day));
        if (days.length && a.start < b.end && b.start < a.end) {
          conflicts.push({ first: a, second: b, days, start: Math.max(a.start, b.start), end: Math.min(a.end, b.end) });
        }
      }
    }
    return { conflicts, missing };
  }

  globalThis.GradeSimAmis = {
    key, instructors, offering, roomTbaSectionAliases, roomTbaLiveRow, roomTbaLiveRows,
    meetingsFromText, scheduleConflicts, meetingDays, minutes,
    sectionUnit,
    maxAge: 60 * 60 * 1000,
  };
})();
