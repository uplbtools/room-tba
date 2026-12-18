<script lang="ts">
	import { page } from '$app/state';

	const AMOUNTS = [50, 100, 200];

	let selected = $state(0);
	let custom = $state<number | null>(null);
	let message = $state('');
	let submitting = $state(false);
	let status = $state<{ text: string; kind: 'info' | 'error' | 'success' } | null>(
		page.url.searchParams.has('success')
			? { text: 'Salamat! Your donation went through.', kind: 'success' }
			: page.url.searchParams.has('cancelled')
				? { text: 'Checkout was cancelled. No charge was made.', kind: 'info' }
				: null
	);

	async function donate() {
		const amount = selected || Math.floor(custom ?? 0);
		if (!amount || amount < 10 || amount > 50000) {
			status = { text: 'Pick an amount between ₱10 and ₱50,000.', kind: 'error' };
			return;
		}
		submitting = true;
		try {
			const res = await fetch('/api/donate', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ amount, message })
			});
			const data = (await res.json()) as { checkout_url?: string; error?: string };
			if (!res.ok || !data.checkout_url) {
				status = { text: data.error ?? 'Something went wrong. Try again.', kind: 'error' };
				return;
			}
			location.href = data.checkout_url;
		} catch {
			status = { text: 'Network error. Check your connection and retry.', kind: 'error' };
		} finally {
			submitting = false;
		}
	}
</script>

<h1>Buy the volunteers a kape</h1>
<p>
	Room TBA and the rest of UPLB Tools are free, open-source and run by student volunteers. One-time
	donations cover operational costs first (hosting, database, domain), then contributor payouts,
	same as <a href="/sponsors">sponsorships</a>. Every peso is tracked in the
	<a href="https://www.uplb.tools/transparency">transparency report</a>.
</p>

<section class="donate-card mt-8 flex flex-col gap-4 rounded-xl p-5" aria-label="Donation form">
	{#if status}
		<p
			class="status rounded-lg px-3.5 py-2.5 text-[0.9375rem] font-semibold"
			data-kind={status.kind}
			role="status"
		>
			{status.text}
		</p>
	{/if}
	<div class="flex flex-wrap items-stretch gap-2" role="group" aria-label="Choose an amount">
		{#each AMOUNTS as amount (amount)}
			<button
				type="button"
				class="amount flex-[1_1_4.5rem] cursor-pointer rounded-[0.625rem] px-4 py-3 text-[1.0625rem] font-bold"
				class:selected={selected === amount}
				onclick={() => {
					selected = amount;
					custom = null;
				}}
			>
				₱{amount}
			</button>
		{/each}
		<label
			class="custom flex flex-[1.5_1_7rem] items-center gap-2 rounded-[0.625rem] px-3 text-[0.8125rem] font-semibold"
		>
			<span>Custom</span>
			<input
				type="number"
				class="w-full min-w-0 border-none px-0 py-3 text-[1.0625rem] font-bold outline-none"
				min="10"
				max="50000"
				placeholder="₱"
				inputmode="numeric"
				bind:value={custom}
				oninput={() => (selected = 0)}
			/>
		</label>
	</div>
	<label class="message flex flex-col gap-1.5 text-[0.8125rem] font-semibold">
		<span>
			Message (optional). Donations are anonymous by default. Add a message if you want a dedication
			or to be acknowledged by name.
		</span>
		<input
			type="text"
			class="rounded-[0.625rem] px-3 py-2.5 text-[0.9375rem]"
			maxlength="200"
			placeholder="Salamat sa Room TBA!"
			bind:value={message}
		/>
	</label>
	<button
		type="button"
		class="submit cursor-pointer rounded-[0.625rem] border-none px-4 py-3.5 text-[1.0625rem] font-bold disabled:cursor-wait disabled:opacity-70"
		disabled={submitting}
		onclick={donate}
	>
		{submitting ? 'Opening checkout…' : 'Donate'}
	</button>
	<p class="fineprint text-[0.8125rem]/[1.55]">
		Payments are processed by
		<a href="https://www.paymongo.com" target="_blank" rel="noopener noreferrer">PayMongo</a>
		via QR Ph, which works with GCash, Maya and bank apps. We never see your payment details. The minimum
		is ₱10. See our <a href="/terms">Terms</a> and <a href="/privacy">Privacy Policy</a>.
	</p>
</section>

<style>
	.donate-card {
		border: 1px solid hsl(5 30% 88%);
		background: var(--theme-surface, hsl(5 20% 98%));
	}

	/* margin stays here: the (legal) layout's [&_p]:mt-3 utility would beat an m-0 utility. */
	.status {
		margin: 0;
	}

	.status[data-kind='success'] {
		background: hsl(145 50% 94%);
		color: hsl(145, 63%, 22%);
	}

	.status[data-kind='error'] {
		background: var(--theme-accent-soft, hsl(0 70% 96%));
		color: var(--theme-accent-text, hsl(0, 72%, 35%));
	}

	.status[data-kind='info'] {
		background: hsl(208 50% 95%);
		color: hsl(208, 52%, 30%);
	}

	.amount {
		border: 1px solid var(--theme-accent-border, hsl(5 30% 80%));
		background: var(--theme-surface, white);
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
	}

	.amount:hover {
		background: var(--theme-accent-soft, hsl(5 30% 96%));
	}

	.amount.selected {
		background: var(--theme-accent-fill, hsl(5, 53%, 32%));
		border-color: var(--theme-accent-text, hsl(5, 53%, 32%));
		color: white;
	}

	.custom {
		border: 1px solid var(--theme-accent-border, hsl(5 30% 80%));
		background: var(--theme-surface, white);
		color: var(--theme-text-muted, hsl(0, 0%, 40%));
	}

	.custom input {
		color: var(--theme-accent-text, hsl(5, 53%, 32%));
		background: transparent;
	}

	.message {
		color: var(--theme-text-muted, hsl(0, 0%, 40%));
	}

	.message input {
		border: 1px solid var(--theme-accent-border, hsl(5 30% 80%));
	}

	.submit {
		background: var(--theme-accent-fill, hsl(5, 53%, 32%));
		color: white;
	}

	.submit:hover:not(:disabled) {
		background: var(--theme-accent-fill, hsl(5, 53%, 40%));
	}

	.fineprint {
		margin: 0;
		color: var(--theme-text-muted, hsl(0, 0%, 40%));
	}
</style>
