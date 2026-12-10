import * as v from 'valibot';

export const GroupCodeSchema = v.pipe(v.string(), v.regex(/^[a-z0-9_-]{12}$/));

const TokenSchema = v.pipe(v.string(), v.minLength(20), v.maxLength(64));
const PersonNameSchema = v.pipe(
	v.string(),
	v.trim(),
	v.nonEmpty('Enter your name'),
	v.maxLength(30, 'Keep it to 30 characters')
);
const GroupNameSchema = v.pipe(
	v.string(),
	v.trim(),
	v.nonEmpty('Name the group'),
	v.maxLength(40, 'Keep it to 40 characters')
);
const VisibilitySchema = v.picklist(['busy', 'classes']);

export const GroupRefsSchema = v.pipe(
	v.array(
		v.tuple([
			v.pipe(v.string(), v.maxLength(16)),
			v.pipe(v.string(), v.maxLength(16)),
			v.pipe(v.string(), v.maxLength(12))
		])
	),
	v.maxLength(60)
);

const jsonRefs = v.pipe(v.string(), v.parseJson(), GroupRefsSchema);

export const CreateGroupSchema = v.object({
	groupName: GroupNameSchema,
	name: PersonNameSchema,
	visibility: VisibilitySchema,
	termId: v.pipe(v.number(), v.integer()),
	token: TokenSchema,
	refs: jsonRefs
});

export const JoinGroupSchema = v.object({
	code: GroupCodeSchema,
	name: PersonNameSchema,
	visibility: VisibilitySchema,
	token: TokenSchema,
	refs: jsonRefs
});

export const PublishSchema = v.object({
	code: GroupCodeSchema,
	token: TokenSchema,
	refs: GroupRefsSchema
});

export const UpdateMemberSchema = v.object({
	code: GroupCodeSchema,
	token: TokenSchema,
	name: v.optional(PersonNameSchema),
	visibility: v.optional(VisibilitySchema)
});

export const MemberTokenSchema = v.object({ code: GroupCodeSchema, token: TokenSchema });

export const RemoveMemberSchema = v.object({
	code: GroupCodeSchema,
	token: TokenSchema,
	memberId: v.pipe(v.number(), v.integer())
});

export const RenameGroupSchema = v.object({
	code: GroupCodeSchema,
	token: TokenSchema,
	name: GroupNameSchema
});
