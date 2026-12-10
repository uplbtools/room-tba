<script lang="ts">
	import { browser } from '$app/env';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { createGroup, joinGroup } from '#lib/functions/planner-groups.remote.js';
	import { getFriendsStore, getPlannerStore } from '#lib/utils/context.js';

	type Props = { termId: number; code?: string; groupName?: string; onDone?: () => void };
	const { termId, code, groupName: joiningName = '', onDone }: Props = $props();

	const plannerStore = getPlannerStore();
	const friends = getFriendsStore();
	if (browser) plannerStore.init();
	const remote = $derived(code ? joinGroup : createGroup);
	const fields = $derived(remote.fields);

	const plans = $derived(plannerStore.plans.filter((p) => p.termId === termId));
	const token = friends.newToken();
	let planId = $state('');
	let name = $state(plannerStore.myName);
	let groupName = $state('');
	let visibility = $state<'busy' | 'classes'>('busy');
	let error = $state('');

	const plan = $derived(
		plans.find((p) => p.id === planId) ??
			(plannerStore.activePlan?.termId === termId ? plannerStore.activePlan : undefined) ??
			plans.find((p) => p.sections.length > 0) ??
			plans[0]
	);
	const refs = $derived(
		JSON.stringify((plan?.sections ?? []).map((s) => [s.courseCode, s.section, s.type]))
	);
	const planLabel = (p: (typeof plans)[number]) =>
		`Plan ${p.label}, ${p.sections.length} ${p.sections.length === 1 ? 'class' : 'classes'}`;
</script>

<form
	class="flex flex-col gap-4"
	{...remote.enhance(async ({ submit }) => {
		error = '';
		try {
			await submit();
			const result = remote.result;
			if (!result) return;
			const membership = {
				code: result.code,
				groupName: code ? joiningName : groupName.trim(),
				token,
				termId,
				name: name.trim(),
				planId: plan?.id ?? '',
				showClasses: visibility === 'classes'
			};
			friends.add(membership);
			friends.markSent(membership);
			plannerStore.setMyName(name);
			if (onDone) onDone();
			else await goto(resolve(`map/planner/friends/${result.code}`));
		} catch (e) {
			const http = e as { status?: number; message?: string; body?: { message?: string } };
			error =
				http.body?.message ??
				(http.status ? http.message : undefined) ??
				"Couldn't save. Check your connection and try again.";
		}
	})}
>
	{#if code}<input {...joinGroup.fields.code.as('hidden', code)} />{/if}
	<input {...fields.token.as('hidden', token)} />
	<input {...fields.refs.as('hidden', refs)} />

	{#if !code}
		<input {...createGroup.fields.termId.as('number', termId)} type="hidden" />
		<label class="flex flex-col gap-1 text-sm font-semibold text-ink">
			Group name
			<input
				{...createGroup.fields.groupName.as('text')}
				bind:value={groupName}
				class="field"
				placeholder="CMSC 21 barkada"
				maxlength="40"
				required
			/>
		</label>
	{/if}

	<label class="flex flex-col gap-1 text-sm font-semibold text-ink">
		Your name
		<input
			{...fields.name.as('text')}
			bind:value={name}
			class="field"
			autocomplete="given-name"
			maxlength="30"
			required
		/>
	</label>

	<fieldset class="flex flex-col gap-1 border-0 p-0">
		<legend class="mb-1 text-sm font-semibold text-ink">What friends see</legend>
		{#each [{ value: 'busy', title: 'Only when I am busy', hint: 'No class names or rooms' }, { value: 'classes', title: 'My classes too', hint: 'Course, section and room' }] as option (option.value)}
			<label class="radio">
				<input
					{...fields.visibility.as('radio', option.value)}
					checked={visibility === option.value}
					onchange={() => (visibility = option.value as 'busy' | 'classes')}
				/>
				<span class="flex flex-col">
					<span class="text-[0.9375rem] text-ink">{option.title}</span>
					<span class="text-[0.8125rem] text-muted">{option.hint}</span>
				</span>
			</label>
		{/each}
	</fieldset>

	{#if plans.length > 1}
		<label class="flex flex-col gap-1 text-sm font-semibold text-ink">
			Share which plan
			<select class="field" value={plan?.id} onchange={(e) => (planId = e.currentTarget.value)}>
				{#each plans as p (p.id)}<option value={p.id}>{planLabel(p)}</option>{/each}
			</select>
		</label>
	{:else if plan && plan.sections.length === 0}
		<p class="text-sm text-muted">
			Your plan is empty. Add classes in the planner and they show up here.
		</p>
	{/if}

	{#if error}<p class="text-sm text-bad" role="alert">{error}</p>{/if}

	<button type="submit" class="primary" disabled={!!remote.pending}>
		{code ? 'Join group' : 'Start group'}
	</button>
</form>

<style>
	.field {
		min-height: 2.75rem;
		padding: 0 0.75rem;
		border: 1px solid var(--color-border-input);
		border-radius: 0.5rem;
		background: var(--color-elevated);
		color: var(--color-ink);
		font-size: 1rem;
		font-weight: 400;
	}

	.radio {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-height: 3rem;
		cursor: pointer;
	}

	.radio input {
		width: 1.25rem;
		height: 1.25rem;
		accent-color: var(--theme-accent-fill, #7b1113);
	}

	.primary {
		min-height: 2.75rem;
		border: 0;
		border-radius: 999px;
		background: var(--theme-accent-fill, #7b1113);
		color: #fff;
		font-size: 1rem;
		font-weight: 600;
		cursor: pointer;
	}

	.primary:disabled {
		opacity: 0.6;
	}
</style>
