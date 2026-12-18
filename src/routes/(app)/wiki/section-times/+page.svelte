<script lang="ts">
	import WikiProvenance from '../WikiProvenance.svelte';
	import type { PageData } from './$types';

	const { data }: { data: PageData } = $props();

	const timeBlocks = [
		{
			wf: 'A',
			tth: 'S',
			time: '7:00',
			windows: '7:00–8:00 or 7:00–8:30',
			wfMatch: 78.4,
			tthMatch: 86.8
		},
		{
			wf: 'B',
			tth: 'T',
			time: '8:30 / 9:00',
			windows: '8:30–10:00 or 9:00–10:00',
			wfMatch: 81.0,
			tthMatch: 90.9
		},
		{
			wf: 'C',
			tth: 'U',
			time: '10:00',
			windows: '10:00–11:00 or 10:00–11:30',
			wfMatch: 86.8,
			tthMatch: 95.5
		},
		{
			wf: 'D',
			tth: 'V',
			time: '11:30 / 12:00',
			windows: '11:30–1:00 or 12:00–1:00',
			wfMatch: 87.3,
			tthMatch: 93.1
		},
		{
			wf: 'E',
			tth: 'W',
			time: '1:00',
			windows: '1:00–2:00 or 1:00–2:30',
			wfMatch: 88.5,
			tthMatch: 93.1
		},
		{
			wf: 'F',
			tth: 'X',
			time: '2:30 / 3:00',
			windows: '2:30–4:00 or 3:00–4:00',
			wfMatch: 91.9,
			tthMatch: 92.5
		},
		{
			wf: 'G',
			tth: 'Y',
			time: '4:00',
			windows: '4:00–5:00 or 4:00–5:30',
			wfMatch: 73.9,
			tthMatch: 90.3
		},
		{
			wf: 'H',
			tth: 'Z',
			time: '5:30 / 6:00',
			windows: '5:30–7:00 or 6:00–7:00',
			wfMatch: 71.7,
			tthMatch: 83.2
		}
	] as const;

	const singleLetters = [
		{ code: 'A', family: 'WF', meaning: 'First morning WF block (~7:00)', rows: 320 },
		{ code: 'B', family: 'WF', meaning: 'Second WF block (~8:30 / 9:00)', rows: 941 },
		{ code: 'C', family: 'WF', meaning: 'Mid-morning WF block (~10:00)', rows: 841 },
		{ code: 'D', family: 'WF', meaning: 'Late-morning WF block (~11:30 / 12:00)', rows: 448 },
		{ code: 'E', family: 'WF', meaning: 'Early-afternoon WF block (~1:00)', rows: 618 },
		{ code: 'F', family: 'WF', meaning: 'Mid-afternoon WF block (~2:30 / 3:00)', rows: 499 },
		{ code: 'G', family: 'WF', meaning: 'Late-afternoon WF block (~4:00)', rows: 668 },
		{ code: 'H', family: 'WF', meaning: 'Evening WF block (~5:30 / 6:00)', rows: 232 },
		{
			code: 'I',
			family: 'rare',
			meaning: 'Almost unused as a standalone lecture code (1 row in the archive)',
			rows: 1
		},
		{ code: 'S', family: 'TTh', meaning: 'First morning TTh block (~7:00)', rows: 327 },
		{ code: 'T', family: 'TTh', meaning: 'Second TTh block (~8:30 / 9:00)', rows: 888 },
		{ code: 'U', family: 'TTh', meaning: 'Mid-morning TTh block (~10:00)', rows: 865 },
		{ code: 'V', family: 'TTh', meaning: 'Late-morning TTh block (~11:30 / 12:00)', rows: 457 },
		{ code: 'W', family: 'TTh', meaning: 'Early-afternoon TTh block (~1:00)', rows: 617 },
		{ code: 'X', family: 'TTh', meaning: 'Mid-afternoon TTh block (~2:30 / 3:00)', rows: 555 },
		{ code: 'Y', family: 'TTh', meaning: 'Late-afternoon TTh block (~4:00)', rows: 653 },
		{ code: 'Z', family: 'TTh', meaning: 'Evening TTh block (~5:30 / 6:00)', rows: 260 }
	] as const;

	const missingLetters = 'J, K, L, M, N, O, P, Q, R';

	const activityTypes = [
		{
			code: 'LEC',
			meaning: 'Lecture',
			rows: 22547,
			note: 'Primary class meeting. The section letter often encodes day + start.'
		},
		{
			code: 'LAB',
			meaning: 'Laboratory',
			rows: 12679,
			note: 'Usually ends in L (B3L, G-1L). Letter echoes parent lecture, and time is independent.'
		},
		{
			code: 'THE',
			meaning: 'Thesis',
			rows: 9651,
			note: 'Usually no fixed room/schedule in AMIS. Section often advisor initials + number.'
		},
		{
			code: 'SPR',
			meaning: 'Special problem',
			rows: 2509,
			note: 'Usually roomless. Section often initials + number.'
		},
		{
			code: 'PRA',
			meaning: 'Practicum',
			rows: 2372,
			note: 'May meet off-campus and rarely has a campus room code.'
		},
		{
			code: 'DSR',
			meaning: 'Dissertation',
			rows: 700,
			note: 'Graduate thesis-level, almost never scheduled on the map.'
		},
		{
			code: 'RCT',
			meaning: 'Recitation',
			rows: 203,
			note: 'Usually ends in R (AB2R, UV-1R). Bundled with its parent lecture in the planner.'
		},
		{
			code: 'SEM',
			meaning: 'Seminar',
			rows: 78,
			note: 'Small discussion section that may reuse a single letter or a numbered code.'
		},
		{
			code: 'IND',
			meaning: 'Independent study',
			rows: 69,
			note: 'No fixed room. The section is often faculty initials.'
		},
		{
			code: 'CPT',
			meaning: 'Computational / computer laboratory',
			rows: 55,
			note: 'Often ends in C (AB-1C, UV-2C). Same parent-letter idea as labs.'
		},
		{
			code: 'STO',
			meaning: 'Special topics',
			rows: 45,
			note: 'Department-defined topics, and the letter ladder rarely applies.'
		},
		{
			code: 'FLD',
			meaning: 'Fieldwork',
			rows: 13,
			note: 'Off-site or field meetings. The schedule may be empty or atypical.'
		}
	] as const;

	const twoLetterCodes = [
		{
			code: 'AB',
			family: 'WF pair',
			meaning: 'Early WF-family double section (often WF 8–9 or M/W/F 8–10)',
			rows: 504
		},
		{ code: 'AC', family: 'WF span', meaning: 'Spans A–C WF blocks, uncommon', rows: 6 },
		{ code: 'AD', family: 'WF span', meaning: 'Spans A–D, uncommon', rows: 4 },
		{
			code: 'AR',
			family: 'special',
			meaning: 'Often graduate / HUME-style codes, and many rows have empty schedules',
			rows: 76
		},
		{ code: 'AS', family: 'cross', meaning: 'Mixes WF A with TTh S, rare', rows: 6 },
		{ code: 'AV', family: 'cross', meaning: 'Rare cross-family code', rows: 1 },
		{ code: 'BC', family: 'WF pair', meaning: 'Adjacent WF B–C pair', rows: 68 },
		{
			code: 'BD',
			family: 'WF span / 3h',
			meaning: 'Often a single weekday 9:00–12:00 (3 h) under a B–D label',
			rows: 136
		},
		{ code: 'BT', family: 'cross', meaning: 'Rare', rows: 5 },
		{ code: 'BU', family: 'cross', meaning: 'Rare', rows: 1 },
		{
			code: 'CD',
			family: 'WF pair',
			meaning: 'Mid-morning WF-family double (often WF 11–12 or W/F 10–12)',
			rows: 392
		},
		{ code: 'CE', family: 'WF span', meaning: 'Uncommon', rows: 2 },
		{ code: 'CT', family: 'cross', meaning: 'Rare', rows: 1 },
		{ code: 'CU', family: 'cross', meaning: 'Uncommon cross-family', rows: 13 },
		{ code: 'DE', family: 'WF pair', meaning: 'Adjacent WF D–E', rows: 9 },
		{ code: 'DV', family: 'cross', meaning: 'Uncommon', rows: 13 },
		{
			code: 'EF',
			family: 'WF pair / 3h',
			meaning: 'Afternoon WF-family, often single-day 1:00–4:00',
			rows: 435
		},
		{ code: 'EG', family: 'WF span', meaning: 'Uncommon', rows: 12 },
		{
			code: 'EW',
			family: 'cross',
			meaning: 'Uncommon (also appears on midyear-style grids)',
			rows: 11
		},
		{ code: 'FC', family: 'cross', meaning: 'Rare', rows: 1 },
		{ code: 'FG', family: 'WF pair', meaning: 'Adjacent WF F–G', rows: 42 },
		{ code: 'FH', family: 'WF span', meaning: 'Rare', rows: 1 },
		{ code: 'FT', family: 'cross', meaning: 'Rare', rows: 1 },
		{ code: 'FX', family: 'cross', meaning: 'Uncommon', rows: 5 },
		{
			code: 'GH',
			family: 'WF pair / 3h',
			meaning: 'Late WF-family, often M/W/F 4:00–7:00',
			rows: 298
		},
		{ code: 'GY', family: 'cross', meaning: 'Uncommon', rows: 12 },
		{ code: 'HI', family: 'WF edge', meaning: 'H with rare I, uncommon', rows: 7 },
		{ code: 'HZ', family: 'cross', meaning: 'Rare', rows: 2 },
		{ code: 'SB', family: 'cross', meaning: 'Rare', rows: 3 },
		{ code: 'SE', family: 'cross', meaning: 'Rare', rows: 1 },
		{
			code: 'ST',
			family: 'TTh pair',
			meaning: 'Early TTh-family double (often TTh 8–9)',
			rows: 428
		},
		{ code: 'SU', family: 'TTh span', meaning: 'S–U span', rows: 31 },
		{ code: 'SV', family: 'TTh span', meaning: 'Uncommon', rows: 5 },
		{ code: 'SY', family: 'TTh span', meaning: 'Uncommon', rows: 3 },
		{ code: 'SZ', family: 'TTh span', meaning: 'Uncommon', rows: 4 },
		{ code: 'TB', family: 'cross', meaning: 'Rare', rows: 3 },
		{ code: 'TU', family: 'TTh pair', meaning: 'Adjacent TTh T–U', rows: 40 },
		{
			code: 'TV',
			family: 'TTh span / 3h',
			meaning: 'Often Saturday or single-day 9:00–12:00',
			rows: 149
		},
		{ code: 'TX', family: 'TTh span', meaning: 'Uncommon', rows: 11 },
		{ code: 'UC', family: 'cross', meaning: 'Rare', rows: 1 },
		{
			code: 'UV',
			family: 'TTh pair',
			meaning: 'Mid-morning TTh-family double (often TTh 11–12)',
			rows: 284
		},
		{ code: 'UW', family: 'TTh span', meaning: 'U–W span', rows: 23 },
		{ code: 'UX', family: 'TTh span', meaning: 'Rare', rows: 1 },
		{ code: 'UZ', family: 'TTh span', meaning: 'Rare', rows: 1 },
		{ code: 'VW', family: 'TTh pair', meaning: 'Adjacent TTh V–W', rows: 11 },
		{
			code: 'WX',
			family: 'TTh pair / 3h',
			meaning: 'Afternoon TTh-family, often T/Th/S 1:00–4:00',
			rows: 402
		},
		{
			code: 'WY',
			family: 'TTh span / 3h',
			meaning: 'Often a long single-day afternoon block',
			rows: 48
		},
		{ code: 'WZ', family: 'TTh span', meaning: 'Rare', rows: 1 },
		{ code: 'XY', family: 'TTh pair', meaning: 'Adjacent TTh X–Y', rows: 31 },
		{
			code: 'YZ',
			family: 'TTh pair / 3h',
			meaning: 'Late TTh-family, often T/Th 4:00–7:00',
			rows: 256
		}
	] as const;

	const morphology = [
		{
			pattern: 'X',
			example: 'B, U',
			meaning: 'Single letter = one lecture section on the WF (A–H) or TTh (S–Z) ladder.'
		},
		{
			pattern: 'XY',
			example: 'AB, ST, UV',
			meaning:
				'Two-letter code = larger or multi-hour offering that still sits near those letter blocks.'
		},
		{
			pattern: 'Xn / XYn',
			example: 'B1, AB2, ST3',
			meaning: 'Digits distinguish parallel lecture sections that share the same letter family.'
		},
		{
			pattern: 'XnL / XYnL',
			example: 'B3L, AB1L, ST11L',
			meaning: 'Compact lab, built from parent lecture + group number + L.'
		},
		{
			pattern: 'X-nL / XY-nL',
			example: 'G-1L, UV-2L, A2-7L',
			meaning: 'Dashed lab form (same meaning as compact L).'
		},
		{
			pattern: 'XnR / XYnR',
			example: 'AB2R, ST1R',
			meaning: 'Compact recitation (RCT), built from parent lecture + number + R.'
		},
		{
			pattern: 'X-nR / XY-nR',
			example: 'UV-1R, B-2R',
			meaning: 'Dashed recitation form.'
		},
		{
			pattern: '…C',
			example: 'AB-1C, UV-2C',
			meaning: 'Computational lab (CPT) slot under the parent letter.'
		},
		{
			pattern: 'nL',
			example: '1L, 3L',
			meaning: 'Lab numbered without a parent letter (common in CHEM / PHYS / ENSC).'
		},
		{
			pattern: 'TBA',
			example: 'TBA',
			meaning: 'To be announced. A section code, not a time block.'
		},
		{
			pattern: 'Initials+n',
			example: 'AAB1, DRD3',
			meaning:
				'Thesis / SP / dissertation / independent study keyed to faculty initials, not the clock ladder.'
		}
	] as const;

	const dayShare1252 = [
		{ label: 'TTh', pct: 37.3, n: 990 },
		{ label: 'WF', pct: 32.4, n: 860 },
		{ label: 'Single day', pct: 29.6, n: 786 },
		{ label: 'Other', pct: 0.6, n: 17 }
	] as const;

	const dayShare1253 = [
		{ label: 'MTWThFS', pct: 68.9, n: 91 },
		{ label: 'Other multi-day', pct: 26.5, n: 35 },
		{ label: 'Single day', pct: 3.0, n: 4 },
		{ label: 'TTh', pct: 1.5, n: 2 }
	] as const;

	const midyearQuartet = ['8:45–10:30', '10:30–12:15', '1:00–2:45', '2:45–4:30'] as const;

	const midyearSectionPatterns = [
		{
			pattern: 'A–H (single letter)',
			example: 'C, B, H, G',
			meaning:
				'Most common midyear LEC labels, but they almost always meet MTWThFS (or MTWThF), not WF. Don’t read C as “WF 10:00.”'
		},
		{
			pattern: 'S–Z (single letter)',
			example: 'W, X, Z',
			meaning:
				'Rare in midyear LEC. When present, still usually on the dense daily grid, not the regular TTh ladder.'
		},
		{
			pattern: 'Two-letter pairs',
			example: 'AB, BC, FG, CU',
			meaning:
				'Same strings as regular-sem doubles, but schedules are midyear blocks (often MTWTh / MTWThFS).'
		},
		{
			pattern: 'Cross-ladder compounds',
			example: 'BCTU, FGXY, CDUV, GHYZ, ABST, DEVW',
			meaning:
				'Midyear-specific. It stitches a WF-family pair with a TTh-family pair into one section name for a long daily lecture (e.g. B+C with T+U).'
		},
		{
			pattern: 'Letter + digits',
			example: 'B1, E2, G1',
			meaning:
				'Parallel midyear lecture groups under the same letter label, still dense daily meetings.'
		},
		{
			pattern: 'Labs',
			example: '1L, 2L, AB1L, BC-1L, U-2L',
			meaning:
				'Bare nL is common in midyear CHEM/PHYS-style labs. Parent-letter labs still don’t inherit the lecture’s MTWThFS clock.'
		}
	] as const;

	const midyearCompounds = [
		{ code: 'ABST', bridge: 'AB + ST', note: 'Early WF pair + early TTh pair' },
		{ code: 'BCTU', bridge: 'BC + TU', note: 'Common on CHEM midyear lectures' },
		{ code: 'CDUV', bridge: 'CD + UV', note: 'Mid-morning bridge' },
		{ code: 'DEVW', bridge: 'DE + VW', note: 'Late-morning / noon bridge' },
		{ code: 'FGXY', bridge: 'FG + XY', note: 'Afternoon bridge (e.g. CHEM 32/40)' },
		{ code: 'GHYZ', bridge: 'GH + YZ', note: 'Late-afternoon bridge' }
	] as const;

	const gradCourseBands = [
		{
			band: 'Below 200',
			level: 'Undergraduate coursework',
			rows: 'LEC ~16k, LAB ~12k',
			sectionNote: 'A–H / S–Z clock letters apply most often here.'
		},
		{
			band: '200–299',
			level:
				'Mixed, with many Undergraduate Thesis / Major Practice rows and some MS coursework LEC',
			rows: 'THE ~4.5k, LEC ~5.2k, PRA ~2.1k',
			sectionNote:
				'Thesis/practicum sections are usually advisor initials + digits (AAB1, MCR3), not clock letters. Coursework LEC may still use AB/ST-style labels.'
		},
		{
			band: '300–399',
			level: 'Mostly Master’s Thesis, with some MS/PhD coursework',
			rows: 'THE ~3.6k, LEC ~0.8k',
			sectionNote:
				'Titles are usually “Master’s Thesis.” Section codes are faculty-style (FOR 300 AAB1). Letter ladder doesn’t apply.'
		},
		{
			band: '400+',
			level: 'Doctoral dissertation',
			rows: 'THE ~1.7k, DSR ~0.7k',
			sectionNote:
				'Almost all Dissertation / Doctoral Dissertation. Type THE or DSR. Empty schedules are normal.'
		}
	] as const;

	const gradSectionPatterns = [
		{
			pattern: 'Initials + digits',
			example: 'AAB1, MCR3, RPG1, ALA1',
			meaning: 'Thesis / SP / dissertation advisor or panel code. Dominates 200+ THE/SPR/DSR rows.'
		},
		{
			pattern: 'Letter pairs on grad LEC',
			example: 'AENG 201 B, DEVC 311 YZ, CED 210 TV',
			meaning:
				'Graduate coursework can still reuse campus letter labels. Meetings are often single-day, Saturday, or 3-hour blocks, so the mapping is weaker than undergrad WF/TTh.'
		},
		{
			pattern: 'TBA section',
			example: 'VPAR 236 TBA',
			meaning: 'Common on graduate LEC when the meeting isn’t fixed in AMIS.'
		}
	] as const;

	const letterUseful = [
		{
			mode: 'Regular paired LEC',
			days: 'TTh / WF',
			block: '90 min',
			useful: 'Yes (~88% in the letter test)'
		},
		{
			mode: 'Regular single-day LEC',
			days: 'One weekday',
			block: 'Often 180 min',
			useful: 'Weak'
		},
		{
			mode: 'Midyear LEC',
			days: 'Usually MTWThFS',
			block: '105 min',
			useful: 'No (letters label groups, compounds like BCTU are midyear-only)'
		},
		{
			mode: 'Midyear LAB',
			days: 'MWF / TThS / TWThF',
			block: '105–450 min',
			useful: 'Label only'
		},
		{
			mode: 'HK 11 / HK 12',
			days: 'Often single day or dense midyear',
			block: '2–3.5 h activity',
			useful: 'Soft (the letter hints the block and the title has the sport)'
		},
		{
			mode: 'NSTP / ROTC / GI / Residency',
			days: 'Varies / none',
			block: '3–4 h or empty',
			useful: 'No (college/component codes, not clock letters)'
		},
		{
			mode: 'MS / PhD research (200+/300+/400+)',
			days: 'Usually none',
			block: 'Empty / TBA',
			useful: 'No (advisor initials, not clock letters)'
		}
	] as const;

	const specialCourses = [
		{
			code: 'NSTP 1 / NSTP 2',
			title: 'National Service Training Program I / II',
			rows: 617,
			type: 'LEC',
			sectionMeaning:
				'College + component + group number. Prefix is the offering unit (AS, EN, AG, HE, EM, FR, VM, …). Trailing C vs L usually marks CWTS vs LTS (e.g. ASC3, ASL7, ENC1). RO1x / RO2x are ROTC platoon-style codes (often Saturday 8:00–12:00).',
			letterUseful: 'No (not the A–H / S–Z clock ladder)'
		},
		{
			code: 'HK 12',
			title: 'Human Kinetics Activities (activity in parentheses)',
			rows: 952,
			type: 'LAB + LEC',
			sectionMeaning:
				'Usually two-letter + digits (BC2, UV5, WX3). Letter pair still sits near the campus time blocks, but the real identity is the activity title (Badminton, Chess, Walking for Fitness, …). Planner splits HK 12 by title for that reason.',
			letterUseful: 'Soft preview only'
		},
		{
			code: 'HK 11',
			title: 'Wellness and Basic Injury Management',
			rows: 340,
			type: 'LEC',
			sectionMeaning:
				'Same two-letter + digits pattern as HK 12 (AB1, ST2, WX1). Often 2-hour single-day or midyear TWThF blocks.',
			letterUseful: 'Soft preview only'
		},
		{
			code: 'GI .',
			title: 'Guidance Instructions',
			rows: 327,
			type: 'LEC',
			sectionMeaning:
				'AMIS course code is literally "GI .". Sections look like F2, W1, ST1, CD3 (letter+number groups for 1-hour advising slots). Don’t read F as the WF F-block. GI meetings are mostly single-day hour slots.',
			letterUseful: 'No'
		},
		{
			code: 'RESIDENCY (UGRD) / RESIDENCY (GRD)',
			title: 'Residency / Residency (Graduate)',
			rows: 2,
			type: 'IND',
			sectionMeaning:
				'Sections are UGRD and GRAD. They have no schedule and no room. These are enrollment placeholders, not classes on the map. Unrelated to RES 201–205 (Resilience Studies), which are normal academic LEC rows.',
			letterUseful: 'N/A'
		},
		{
			code: 'MS 31–42',
			title: 'Advance ROTC',
			rows: 13,
			type: 'LEC',
			sectionMeaning:
				'Section often repeats the course code (MS31, MS42). Meets Saturday morning/afternoon blocks (e.g. S 8:00–12:00).',
			letterUseful: 'No'
		}
	] as const;

	const nstpPrefixes = [
		{ prefix: 'AS / ASC / ASL', unit: 'Arts and Sciences (CAS)', rows: 147 },
		{ prefix: 'EN / ENC / ENL', unit: 'Engineering (CEAT)', rows: 101 },
		{ prefix: 'AG / AGC / AGL', unit: 'Agriculture / CAFS family', rows: 87 },
		{ prefix: 'HEC / HEL', unit: 'Human Ecology (CHE)', rows: 56 },
		{ prefix: 'EMC / EML', unit: 'Economics and Management (CEM)', rows: 56 },
		{ prefix: 'FRC / FRL / FLR', unit: 'Forestry (CFNR)', rows: 54 },
		{ prefix: 'AC / AL', unit: 'Arts & Sciences variants', rows: 50 },
		{ prefix: 'DCC / DCL', unit: 'Development Communication / related', rows: 28 },
		{ prefix: 'VMC / VML', unit: 'Veterinary Medicine (CVM)', rows: 18 },
		{ prefix: 'RO1x / RO2x', unit: 'ROTC component platoons', rows: 36 }
	] as const;

	const termTrends = [
		{
			term: '1231',
			label: 'AY 23–24 1st',
			db: 5096,
			lecSched: 2729,
			tth: 35.4,
			wf: 31.1,
			single: 30.9,
			dense: 0,
			d90: 1387,
			note: 'DB has LEC+LAB only'
		},
		{
			term: '1232',
			label: 'AY 23–24 2nd',
			db: 4875,
			lecSched: 2600,
			tth: 37.2,
			wf: 32.3,
			single: 28.5,
			dense: 0,
			d90: 1371,
			note: 'DB has LEC+LAB only'
		},
		{
			term: '1241',
			label: 'AY 24–25 1st',
			db: 5117,
			lecSched: 2800,
			tth: 36.2,
			wf: 31.2,
			single: 30.1,
			dense: 0,
			d90: 1474,
			note: 'DB has LEC+LAB only'
		},
		{
			term: '1242',
			label: 'AY 24–25 2nd',
			db: 4824,
			lecSched: 2596,
			tth: 38.3,
			wf: 33.4,
			single: 26.4,
			dense: 0,
			d90: 1462,
			note: 'DB has LEC+LAB only'
		},
		{
			term: '1243',
			label: 'AY 24–25 Mid',
			db: 231,
			lecSched: 122,
			tth: 1.6,
			wf: 0,
			single: 0.8,
			dense: 73.0,
			d90: 0,
			note: '105-min dense grid'
		},
		{
			term: '1251',
			label: 'AY 25–26 1st',
			db: 5596,
			lecSched: 2669,
			tth: 35.7,
			wf: 32.3,
			single: 29.8,
			dense: 0,
			d90: 1456,
			note: 'RCT + trickle of THE/SPR'
		},
		{
			term: '1252',
			label: 'AY 25–26 2nd',
			db: 12613,
			lecSched: 2651,
			tth: 37.3,
			wf: 32.4,
			single: 27.9,
			dense: 0,
			d90: 1473,
			note: 'DB adds ~7.5k THE/SPR/PRA/DSR'
		},
		{
			term: '1253',
			label: 'AY 25–26 Mid',
			db: 229,
			lecSched: 130,
			tth: 1.5,
			wf: 0,
			single: 0.8,
			dense: 71.2,
			d90: 1,
			note: 'Same midyear shape as 1243'
		},
		{
			term: '1261',
			label: 'AY 26–27 1st',
			db: 12876,
			lecSched: 2466,
			tth: 36.9,
			wf: 32.3,
			single: 28.4,
			dense: 0,
			d90: 1364,
			note: 'DB still full roomless import'
		}
	] as const;
</script>

<article class="wiki-article">
	<header class="article-hero">
		<h1 class="wiki-title">What times do UPLB section names correspond to?</h1>
		<p class="wiki-lede">
			Every class row in Room TBA has an AMIS <strong>activity type</strong>
			(LEC, LAB, RCT, …) and a <strong>section code</strong> (B, ST, AB2R, G-1L, …). This page lists every
			type and every section-code pattern observed in the archive, then shows which letters preview WF
			vs TTh lecture times.
		</p>
		<p class="article-meta">
			The glossary census was taken on July 16, 2026 across all terms in prod. The letter-ladder
			match test ran on July 14, 2026 against 8,917 single-letter regular-semester lectures (87.5%).
			The term-trend pass ran on July 16, 2026 using AMIS caches 1231→1261 plus prod row counts.
		</p>
		<WikiProvenance {data} />
	</header>

	<section aria-labelledby="short-answer">
		<h2 id="short-answer">The short answer</h2>
		<p>
			For regular-semester lectures, treat the letter as a time-block code.
			<strong>A–H</strong> mostly mean WF, and <strong>S–Z</strong> mean the same clock starts on
			TTh. Digits and trailing <strong>L</strong> /
			<strong>R</strong> / <strong>C</strong> mark parallel groups, labs, recitations, and computational
			labs. Thesis and special-problem sections use faculty-style codes, not the clock ladder.
		</p>
		<p>
			<strong>NSTP</strong>, <strong>HK</strong>, <strong>GI</strong>,
			<strong>residency</strong>, and <strong>ROTC / MS</strong> use different section grammars,
			namely college/component codes, activity titles or enrollment placeholders. See
			<a href="#special-courses">NSTP, HK, GI, residency, ROTC</a>. Graduate research uses course
			numbers
			<a href="#grad-courses">200+ / 300+ / 400+</a> with advisor-style section codes.
		</p>
		<p>
			The AMIS schedule row remains the source of truth. Codes below are a preview built from Room
			TBA’s imported rows.
		</p>
	</section>

	<section aria-labelledby="activity-types">
		<h2 id="activity-types">Activity type codes</h2>
		<p>
			These are the twelve <code>type</code> values present in Room TBA’s
			<code>classes</code> table. Row counts are across all imported terms.
		</p>
		<p class="table-hint">Scroll sideways for the full table.</p>
		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						<th scope="col">Code</th>
						<th scope="col">Meaning</th>
						<th scope="col">Rows</th>
						<th scope="col">Notes</th>
					</tr>
				</thead>
				<tbody>
					{#each activityTypes as row}
						<tr>
							<td><code>{row.code}</code></td>
							<td>{row.meaning}</td>
							<td class="num">{row.rows.toLocaleString('en-US')}</td>
							<td>{row.note}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</section>

	<section aria-labelledby="morphology">
		<h2 id="morphology">How a section label is built</h2>
		<p>
			A section string is usually <em>parent letter(s)</em> + optional
			<em>group number</em> + optional <em>activity suffix</em>. Read left to right.
		</p>
		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						<th scope="col">Pattern</th>
						<th scope="col">Examples</th>
						<th scope="col">Meaning</th>
					</tr>
				</thead>
				<tbody>
					{#each morphology as row}
						<tr>
							<td><code>{row.pattern}</code></td>
							<td><code>{row.example}</code></td>
							<td>{row.meaning}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</section>

	<section aria-labelledby="single-letters">
		<h2 id="single-letters">Every single-letter code</h2>
		<p>
			These are the letters that appear as standalone section codes in Room TBA. Letters <strong
				>{missingLetters}</strong
			>
			don’t appear as single-letter sections in the archive. <strong>L</strong> and
			<strong>R</strong> show up as lab/recit suffixes instead.
		</p>
		<p class="table-hint">Scroll sideways for the full table.</p>
		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						<th scope="col">Code</th>
						<th scope="col">Day family</th>
						<th scope="col">Usual meaning</th>
						<th scope="col">Rows</th>
					</tr>
				</thead>
				<tbody>
					{#each singleLetters as row}
						<tr>
							<td>
								<span
									class={[
										'section-letter inline-grid h-[1.85rem] w-[1.85rem] place-items-center font-bold',
										row.family === 'WF' && 'section-letter--wf',
										row.family === 'TTh' && 'section-letter--tth',
										row.family === 'rare' && 'section-letter--rare'
									]}
								>
									{row.code}
								</span>
							</td>
							<td>{row.family}</td>
							<td>{row.meaning}</td>
							<td class="num">{row.rows.toLocaleString('en-US')}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</section>

	<figure class="time-code" id="paired-blocks">
		<figcaption>Paired WF / TTh lecture blocks</figcaption>
		<p class="table-hint">Scroll sideways for the full table.</p>
		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						<th scope="col">WF section</th>
						<th scope="col">TTh section</th>
						<th scope="col">Usual start</th>
						<th scope="col">Common observed windows</th>
						<th scope="col">Pattern match</th>
					</tr>
				</thead>
				<tbody>
					{#each timeBlocks as block}
						<tr>
							<td
								><span
									class="section-letter section-letter--wf inline-grid h-[1.85rem] w-[1.85rem] place-items-center font-bold"
									>{block.wf}</span
								></td
							>
							<td
								><span
									class="section-letter section-letter--tth inline-grid h-[1.85rem] w-[1.85rem] place-items-center font-bold"
									>{block.tth}</span
								></td
							>
							<td class="font-bold whitespace-nowrap">{block.time}</td>
							<td>{block.windows}</td>
							<td>
								<span class="match-pair flex flex-col gap-[0.1rem] whitespace-nowrap tabular-nums">
									<span>WF {block.wfMatch}%</span>
									<span>TTh {block.tthMatch}%</span>
								</span>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		<p class="figure-note">
			“Pattern match” is the share of comparable lecture meetings that use the expected day pair and
			one of the common starts shown here.
		</p>
	</figure>

	<section aria-labelledby="two-letters">
		<h2 id="two-letters">Every two-letter LEC code</h2>
		<p>
			All distinct two-letter lecture section codes in the archive, sorted A→Z. High-count pairs are
			usually adjacent letters from the same day family (AB, CD, ST, UV). Codes such as BD, EF, TV,
			WX, YZ often mark three-hour single-day meetings that still sit near those letter blocks.
		</p>
		<p class="table-hint">Scroll sideways for the full table.</p>
		<div class="table-wrap">
			<table class="dense">
				<thead>
					<tr>
						<th scope="col">Code</th>
						<th scope="col">Family</th>
						<th scope="col">Meaning in practice</th>
						<th scope="col">LEC rows</th>
					</tr>
				</thead>
				<tbody>
					{#each twoLetterCodes as row}
						<tr>
							<td><code>{row.code}</code></td>
							<td>{row.family}</td>
							<td>{row.meaning}</td>
							<td class="num">{row.rows.toLocaleString('en-US')}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		<p class="figure-note">
			The archive has {twoLetterCodes.length} distinct two-letter LEC codes. Counts are LEC rows only,
			and the same string can appear again as a lab parent or with digits (AB1, ST2).
		</p>
	</section>

	<section aria-labelledby="numbers-suffixes">
		<h2 id="numbers-suffixes">Numbers and L / R / C suffixes</h2>
		<ul class="break-list">
			<li>
				<strong>Digits</strong> (<code>AB1</code>, <code>ST3</code>,
				<code>B2</code>) mark parallel lecture sections in the same letter family. About 5,600
				one-letter+digit and 1,800 two-letter+digit LEC rows in the archive.
			</li>
			<li>
				<strong>L</strong> marks a laboratory, written compact (<code>B3L</code>,
				<code>ST11L</code>) or dashed (<code>G-1L</code>,
				<code>UV-2L</code>). ~11,900 LAB rows end in L. The parent lecture is the letter run before
				the number, and the lab clock is independent.
			</li>
			<li>
				<strong>R</strong> marks a recitation (<code>RCT</code>), written compact (<code>AB2R</code
				>) or dashed (<code>UV-1R</code>). All 203 RCT rows in Room TBA use an R suffix. Planner
				offerings bundle the parent LEC with its RCT.
			</li>
			<li>
				<strong>C</strong> marks a computational lab (<code>CPT</code>), for example
				<code>AB-1C</code> and <code>UV-2C</code>.
			</li>
			<li>
				<strong>Bare <code>nL</code></strong> means a lab without a parent letter (CHEM, PHYS, ENSC).
				It’s still type LAB, and a letter gives no WF/TTh preview.
			</li>
		</ul>
	</section>

	<section aria-labelledby="special-courses">
		<h2 id="special-courses">NSTP, HK, GI, residency, and ROTC</h2>
		<p>
			These courses show up often in student schedules but don’t follow the undergrad lecture letter
			ladder the same way. Counts are all imported terms in Room TBA (July 16, 2026 census).
		</p>
		<p class="table-hint">Scroll sideways for the full table.</p>
		<div class="table-wrap">
			<table class="dense">
				<thead>
					<tr>
						<th scope="col">Course</th>
						<th scope="col">Title</th>
						<th scope="col">Rows</th>
						<th scope="col">Type</th>
						<th scope="col">What the section code means</th>
						<th scope="col">Letter useful?</th>
					</tr>
				</thead>
				<tbody>
					{#each specialCourses as row}
						<tr>
							<td><code>{row.code}</code></td>
							<td>{row.title}</td>
							<td class="num">{row.rows.toLocaleString('en-US')}</td>
							<td>{row.type}</td>
							<td>{row.sectionMeaning}</td>
							<td>{row.letterUseful}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>

		<h3 id="nstp-prefixes">NSTP section prefixes</h3>
		<p>
			NSTP 1 and NSTP 2 sections are almost all LEC. The letter run before the digits is a <strong
				>college / unit offering code</strong
			>, not a clock letter. A trailing <strong>C</strong> or <strong>L</strong> before the number
			usually marks <strong>CWTS</strong> vs <strong>LTS</strong>
			(civilian components). <strong>RO1*</strong> / <strong>RO2*</strong>
			mark ROTC platoons.
		</p>
		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						<th scope="col">Prefix pattern</th>
						<th scope="col">Unit (inferred from campus usage)</th>
						<th scope="col">Rows</th>
					</tr>
				</thead>
				<tbody>
					{#each nstpPrefixes as row}
						<tr>
							<td><code>{row.prefix}</code></td>
							<td>{row.unit}</td>
							<td class="num">{row.rows.toLocaleString('en-US')}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		<p class="figure-note">
			Examples include <code>ASC3</code> (AS + CWTS + group 3),
			<code>ASL7</code> (AS + LTS + group 7), <code>EN4</code>
			(Engineering group 4) and <code>RO1A</code> (ROTC). A typical NSTP meeting is a single weekday 3-hour
			block (often Monday).
		</p>

		<h3 id="hk-notes">HK 11 and HK 12</h3>
		<p>
			<strong>HK 12</strong> is the PE activity course. Room TBA stores the activity inside
			<code>course_title</code>
			(for example “Human Kinetics Activities (Badminton)”). Section codes reuse AB/ST/UV-style pairs
			with digits, and many rows are typed LAB even when the meeting is the main activity.
			<strong>HK 11</strong> is the wellness lecture. It has the same section shape and is usually type
			LEC.
		</p>

		<h3 id="gi-residency">GI and residency</h3>
		<p>
			<strong>GI .</strong> (Guidance Instructions) is a required advising course with 1-hour slots. Section
			codes look like academic letters but don’t track the WF/TTh ladder reliably.
		</p>
		<p>
			<strong>RESIDENCY (UGRD)</strong> and <strong>RESIDENCY (GRD)</strong>
			are type <code>IND</code> with sections <code>UGRD</code> /
			<code>GRAD</code> and empty schedules. They keep a student enrolled without a meeting time.
			Don’t confuse them with <code>RES 201</code>–
			<code>RES 205</code> (Resilience Studies), which are ordinary academic lectures.
		</p>
		<p>
			No separate PATHFIT / PE / CWTS / LTS course codes appear in Room TBA beyond NSTP and HK.
			Those components live inside NSTP section prefixes or HK activity titles.
		</p>
	</section>

	<section aria-labelledby="grad-courses">
		<h2 id="grad-courses">MS / PhD course numbers (200+, 300+, 400+)</h2>
		<p>
			UPLB course numbers encode level. In campus talk, people often say
			<strong>200+</strong> for master’s work and <strong>300+</strong> for doctoral work. Room TBA’s
			imported rows are a bit finer-grained, so read the title and type, not only the number.
		</p>
		<div class="table-wrap">
			<table class="dense">
				<thead>
					<tr>
						<th scope="col">Number band</th>
						<th scope="col">What it usually is in Room TBA</th>
						<th scope="col">Approx. row mix</th>
						<th scope="col">Section codes</th>
					</tr>
				</thead>
				<tbody>
					{#each gradCourseBands as row}
						<tr>
							<td><code>{row.band}</code></td>
							<td>{row.level}</td>
							<td>{row.rows}</td>
							<td>{row.sectionNote}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		<p>In practice, decode them like this.</p>
		<ul class="break-list">
			<li>
				<strong>200</strong> titled “Undergraduate Thesis” / “Major Practice” → senior undergrad research
				(type THE / PRA), not an MS class.
			</li>
			<li>
				<strong>200–299 LEC</strong> with a real subject title (e.g. AENG 201 Advanced Engineering Mathematics)
				→ graduate coursework that may still show a letter section.
			</li>
			<li>
				<strong>300</strong> titled “Master’s Thesis” → MS research (type THE).
			</li>
			<li>
				<strong>400+</strong> titled “Dissertation” / “Doctoral Dissertation” → PhD research (type THE
				or DSR).
			</li>
		</ul>
		<h3 id="grad-section-codes">Section codes on research courses</h3>
		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						<th scope="col">Pattern</th>
						<th scope="col">Examples</th>
						<th scope="col">Meaning</th>
					</tr>
				</thead>
				<tbody>
					{#each gradSectionPatterns as row}
						<tr>
							<td>{row.pattern}</td>
							<td><code>{row.example}</code></td>
							<td>{row.meaning}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		<p class="figure-note">
			This is a census from prod <code>classes</code> (all terms). Don’t use A–H / S–Z time inference
			on THE / SPR / DSR / IND rows.
		</p>
	</section>

	<section aria-labelledby="term-trends">
		<h2 id="term-trends">What changed across terms</h2>
		<p>
			Oldest archive term is CRS <strong>1231</strong> (AY 2023–2024 1st semester), and the newest
			is <strong>1261</strong> (AY 2026–2027 1st). Reading AMIS exports through the same normalizer,
			the <em>calendar</em> barely moved. What jumped in Room TBA’s table is mostly
			<em>import scope</em>.
		</p>
		<h3 id="term-trends-schedule">Schedule shape (stable)</h3>
		<ul class="break-list">
			<li>
				Regular-semester scheduled LEC slots stay on the same mix of
				<strong>~35–38% TTh</strong>, <strong>~31–33% WF</strong> and
				<strong>~26–31% single-day</strong>. That band holds from 1231 through 1261.
			</li>
			<li>
				<strong>90-minute</strong> blocks remain the modal length (~1,300–1,500 LEC slots per regular
				term). Three-hour (180 min) single-day lectures stay a minority (~300–390 slots).
			</li>
			<li>
				Peak starts stay <strong>1:00 PM</strong>, <strong>10:00 AM</strong>,
				<strong>4:00 PM</strong>, then 8:30 / 9:00 AM. Those are the letter-ladder clocks.
			</li>
			<li>
				Midyear (1243, 1253) is a different calendar every year, with
				<strong>~71–73% dense MTWThFS</strong>, almost no WF and
				<strong>105-minute</strong> blocks (not 90). That’s semester type, not a multi-year drift.
			</li>
		</ul>
		<h3 id="term-trends-import">Room TBA row counts (import policy)</h3>
		<ul class="break-list">
			<li>
				Terms <strong>1231–1243</strong> and midyear <strong>1253</strong> in prod are still mostly
				<strong>LEC + LAB</strong> (~4.8k–5.1k regular and ~230 midyear). AMIS itself already had ~4k
				THE rows each term, and Room TBA didn’t import them yet.
			</li>
			<li>
				<strong>1251</strong> adds RCT (~100) and a small THE/SPR/PRA/DSR trickle (~300). Scheduled LEC
				count is unchanged in shape.
			</li>
			<li>
				<strong>1252</strong> and <strong>1261</strong> jump to ~12.6k–12.9k DB rows because the importer
				started keeping thesis / SP / practicum / dissertation with null rooms (~7.5k roomless rows).
				AMIS LEC/LAB volume didn’t double. Room TBA’s catalog got wider.
			</li>
		</ul>
		<p class="table-hint">Scroll sideways for the full table.</p>
		<div class="table-wrap">
			<table class="dense">
				<thead>
					<tr>
						<th scope="col">Term</th>
						<th scope="col">DB rows</th>
						<th scope="col">Sched. LEC</th>
						<th scope="col">TTh%</th>
						<th scope="col">WF%</th>
						<th scope="col">Single%</th>
						<th scope="col">Dense%</th>
						<th scope="col">90-min LEC slots</th>
						<th scope="col">What changed</th>
					</tr>
				</thead>
				<tbody>
					{#each termTrends as row}
						<tr>
							<td>
								<code>{row.term}</code>
								{row.label}
							</td>
							<td class="num">{row.db.toLocaleString('en-US')}</td>
							<td class="num">{row.lecSched.toLocaleString('en-US')}</td>
							<td class="num">{row.tth}</td>
							<td class="num">{row.wf}</td>
							<td class="num">{row.single}</td>
							<td class="num">{row.dense}</td>
							<td class="num">{row.d90.toLocaleString('en-US')}</td>
							<td>{row.note}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		<h3 id="term-trends-why">Likely reasons</h3>
		<ul class="break-list">
			<li>
				<strong>The cause is import policy, not campus growth.</strong> AMIS regular-term dumps stay
				~11k–13k rows across the archive. The DB doubling at 1252/1261 matches turning on NON_ROOM
				types (THE/SPR/PRA/DSR/IND) in the importer, plus RCT for the planner. See
				<code>room-scheduled-types.ts</code>.
			</li>
			<li>
				<strong>Letter ladder still maps the same grid.</strong> Stable TTh/WF shares mean A–H / S–Z time
				inference didn’t rot between AY 2023–2024 and AY 2026–2027.
			</li>
			<li>
				<strong>Midyear is a fixed alternate calendar.</strong> Dense daily meetings and 105-minute offsets
				appear in both 1243 and 1253. Don’t read them as a trend away from WF/TTh.
			</li>
			<li>
				<strong>1261 scheduled LEC is a bit lower</strong> (2,466 vs ~2,600–2,800 earlier). Early-term
				/ incomplete offering data is the boring explanation, so re-check after COM if the gap remains.
			</li>
		</ul>
		<p class="figure-note">
			Day % are shares of normalized LEC schedule slots from local AMIS JSON caches (not raw mon–sat
			flags). DB row counts are prod
			<code>classes</code> as of July 16, 2026.
		</p>
	</section>

	<section aria-labelledby="regular-sem">
		<h2 id="regular-sem">Regular semester day structure</h2>
		<p>
			Among <strong>2,653</strong> lecture slots in term 1252 (AY 2025–2026 2nd semester), about
			<strong>70%</strong> sit on the TTh/WF ladder that the letter code assumes. The rest are mostly
			single-day blocks.
		</p>
		<p>
			About <strong>55%</strong> of those LEC slots are 90 minutes long (1,472 of 2,653). On the
			TTh+WF pairs alone, 90-minute meetings make up about <strong>78%</strong> of the slots. Peaks land
			on the wiki starts of 8:30, 10:00, 1:00, 2:30 and 4:00, plus the early and late edges at 7:00 and
			5:30. Single-day lectures are often three hours (for example 1:00–4:00 PM or 9:00–12:00) on one
			weekday.
		</p>
		<figure class="mx-0 mt-8 mb-0">
			<figcaption>LEC day patterns, term 1252 (2,653 slots)</figcaption>
			<ul class="share-bars flex flex-col gap-[0.6rem]">
				{#each dayShare1252 as row}
					<li
						class="grid grid-cols-[7.5rem_1fr_5.5rem] items-center gap-3 [@media(max-width:36rem)]:grid-cols-[1fr] [@media(max-width:36rem)]:gap-[0.2rem]"
					>
						<span class="share-bars__label text-[length:var(--wiki-text-sm)] font-semibold"
							>{row.label}</span
						>
						<span class="share-bars__track block h-[0.6rem]" aria-hidden="true">
							<span class="share-bars__fill--reg block h-full" style={`width: ${row.pct}%`}></span>
						</span>
						<span
							class="share-bars__value text-right text-[length:var(--wiki-text-sm)] tabular-nums [@media(max-width:36rem)]:text-left"
						>
							{row.pct}% <span class="share-bars__n">({row.n})</span>
						</span>
					</li>
				{/each}
			</ul>
		</figure>
	</section>

	<section aria-labelledby="midyear">
		<h2 id="midyear">Midyear is a different calendar</h2>
		<p>
			Term 1253 (AY 2025–2026 midyear) had <strong>132</strong> scheduled lecture slots in Room TBA.
			About <strong>69%</strong> meet
			<strong>MTWThFS</strong> (six days a week). About
			<strong>86%</strong> are <strong>105-minute</strong> blocks that start on :45 or :15 offsets, not
			the regular :00/:30 ladder.
		</p>
		<p>Four windows hold most midyear lectures (~61% of LEC slots).</p>
		<ul
			class="quartet grid grid-cols-[repeat(2,minmax(0,1fr))] gap-[0.4rem] [@media(max-width:36rem)]:grid-cols-[1fr]"
		>
			{#each midyearQuartet as window}
				<li class="px-[0.7rem] py-2 text-center"><code>{window}</code></li>
			{/each}
		</ul>
		<p>
			Weekly contact for a typical midyear LEC is about
			<strong>10.5 hours</strong> (6 × 105 min), versus roughly
			<strong>3 hours</strong> for a regular TTh or WF paired lecture (2 × 90 min). The course
			credit is the same but the calendar is denser. Don’t use A–H / S–Z inference for midyear or
			for <code>*L</code> labs.
		</p>
		<figure class="mx-0 mt-8 mb-0">
			<figcaption>LEC day patterns, term 1253 (132 slots)</figcaption>
			<ul class="share-bars flex flex-col gap-[0.6rem]">
				{#each dayShare1253 as row}
					<li
						class="grid grid-cols-[7.5rem_1fr_5.5rem] items-center gap-3 [@media(max-width:36rem)]:grid-cols-[1fr] [@media(max-width:36rem)]:gap-[0.2rem]"
					>
						<span class="share-bars__label text-[length:var(--wiki-text-sm)] font-semibold"
							>{row.label}</span
						>
						<span class="share-bars__track block h-[0.6rem]" aria-hidden="true">
							<span class="share-bars__fill--mid block h-full" style={`width: ${row.pct}%`}></span>
						</span>
						<span
							class="share-bars__value text-right text-[length:var(--wiki-text-sm)] tabular-nums [@media(max-width:36rem)]:text-left"
						>
							{row.pct}% <span class="share-bars__n">({row.n})</span>
						</span>
					</li>
				{/each}
			</ul>
		</figure>
		<p>
			Midyear labs lean on MWF, TThS, or TWThF rather than daily MTWThFS. Lengths cluster around 210
			minutes, with occasional multi-hour marathons.
		</p>

		<h3 id="midyear-names">Midyear section names</h3>
		<p>
			Midyear reuses the same alphabet soup as regular semesters, then bends it. Single letters <strong
				>A–H</strong
			>
			still dominate lecture labels (C, B, H, G are the busiest in the CRS 1253 AMIS export), but those
			rows meet <strong>MTWThFS</strong>, so the regular “A–H = WF” rule is false for midyear. S–Z
			singles are rare.
		</p>
		<p>
			Departments also invent <strong>cross-ladder compounds</strong>, which are one section string
			that concatenates a WF-family pair with a TTh-family pair so the name covers a long daily
			block.
		</p>
		<div class="table-wrap">
			<table class="dense">
				<thead>
					<tr>
						<th scope="col">Pattern</th>
						<th scope="col">Examples</th>
						<th scope="col">Meaning in midyear</th>
					</tr>
				</thead>
				<tbody>
					{#each midyearSectionPatterns as row}
						<tr>
							<td>{row.pattern}</td>
							<td><code>{row.example}</code></td>
							<td>{row.meaning}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>

		<h3 id="midyear-compounds">Cross-ladder compounds (CRS 1253)</h3>
		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						<th scope="col">Section</th>
						<th scope="col">Letter bridge</th>
						<th scope="col">Note</th>
					</tr>
				</thead>
				<tbody>
					{#each midyearCompounds as row}
						<tr>
							<td><code>{row.code}</code></td>
							<td><code>{row.bridge}</code></td>
							<td>{row.note}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		<p class="figure-note">
			These were observed on midyear AMIS lecture rows (e.g. CHEM 32 <code>BCTU</code> /
			<code>FGXY</code> on MTWThFS). Treat these as midyear labels, not as “take both a BC and a TU regular-sem
			section.”
		</p>
	</section>

	<section aria-labelledby="when-useful">
		<h2 id="when-useful">When the letter is useful</h2>
		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						<th scope="col">Mode</th>
						<th scope="col">Days</th>
						<th scope="col">Typical block</th>
						<th scope="col">Letter useful?</th>
					</tr>
				</thead>
				<tbody>
					{#each letterUseful as row}
						<tr>
							<td>{row.mode}</td>
							<td>{row.days}</td>
							<td>{row.block}</td>
							<td>{row.useful}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</section>

	<aside class="article-callout" aria-labelledby="why-not-perfect">
		<h2 id="why-not-perfect">Why the code isn’t perfect</h2>
		<p>
			The letter test covers 8,917 single-letter regular-semester lectures only. It excludes
			midyear, labs, recitations, and longer codes. In that subset, <strong>87.5%</strong> match A–H/WF
			or S–Z/TTh.
		</p>
		<ul class="break-list">
			<li>
				<strong>Midyear</strong> sections meet MTWThFS in 105-minute offsets, A–H labels no longer
				mean WF, and compounds like <code>BCTU</code> /
				<code>FGXY</code> stitch both letter ladders.
			</li>
			<li>
				<strong>Labs</strong> echo the lecture’s letter, but lab time is independent.
			</li>
			<li>
				<strong>Single-day LEC</strong> makes up about 29% of 1252 LEC slots and is often three hours
				on one weekday.
			</li>
			<li>
				<strong>AM/PM typos</strong> happen, for example SFFG 123 G1 entered as
				<code>WF 04:00AM-05:30AM</code>. Room TBA parses the text literally.
			</li>
			<li>
				<strong>Graduate / special topics</strong> (THE, SPR, DSR, IND, STO) often ignore the undergrad
				grid.
			</li>
		</ul>
		<p>
			Treat the letter as a useful preview for regular paired lectures. The current AMIS or Room TBA
			schedule remains the source for exact days, time, and room.
		</p>
	</aside>

	<section aria-labelledby="method">
		<h2 id="method">How we checked</h2>
		<p>
			Glossary tables enumerate every <code>type</code> value and every single-letter and two-letter
			LEC <code>section</code> observed in the prod <code>classes</code> table as of July 16, 2026.
		</p>
		<p>
			The letter-ladder match scan covered 35,607 class records across nine terms (AY 2023–2024
			through AY 2026–2027). Pattern match used 8,917 scheduled single-letter lectures from seven
			regular semesters: 7,804 matched (<strong>87.5%</strong>).
		</p>
		<p>
			Day-structure figures use CRS terms <strong>1252</strong> and
			<strong>1253</strong> LEC slots only (July 16, 2026 pass). The across-terms table normalizes
			every local <code>data/amis-*.json</code>
			cache from CRS 1231 through 1261 and compares against prod row counts.
		</p>
	</section>
</article>

<style>
	/* min-width / font-size stay here: wiki.css sets both on .wiki-article table. */
	.wiki-article table.dense {
		min-width: 46rem;
		font-size: var(--wiki-text-sm);
	}

	.section-letter {
		color: hsl(0, 0%, 100%);
	}

	.section-letter--wf {
		background: hsl(211, 62%, 32%);
	}

	.section-letter--tth {
		background: hsl(126, 48%, 24%);
	}

	.section-letter--rare {
		background: hsl(20, 6%, 36%);
	}

	.match-pair {
		color: var(--wiki-ink-2);
	}

	/* list-style / margin / padding stay here: wiki.css sets them on .wiki-article ul and li. */
	.share-bars {
		list-style: none;
		margin: 0.75rem 0 0;
		padding: 0.85rem;
		border: 1px solid var(--wiki-rule);
		background: var(--wiki-paper-2);
	}

	.share-bars li {
		margin: 0;
	}

	.share-bars__label {
		color: var(--wiki-ink);
	}

	.share-bars__track {
		background: var(--wiki-rule);
	}

	.share-bars__fill--reg {
		background: hsl(211, 62%, 38%);
	}

	.share-bars__fill--mid {
		background: hsl(5, 53%, 38%);
	}

	.share-bars__value {
		color: var(--wiki-ink);
	}

	.share-bars__n {
		color: var(--wiki-ink-2);
	}

	.quartet {
		margin: 0.85rem 0 0;
		padding: 0;
		list-style: none;
		max-width: 28rem;
	}

	.quartet li {
		margin: 0;
		border: 1px solid var(--wiki-rule);
		background: var(--wiki-paper-2);
	}
</style>
