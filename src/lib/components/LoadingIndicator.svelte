<script lang="ts">
	// Shared loading state: a small spinner + label, sized by the parent's font.
	// `block` renders the splash-style badge + progress track centered in the
	// parent instead of the inline spinner (side-panel room loading).
	let { label = 'Loading…', block = false }: { label?: string; block?: boolean } = $props();
</script>

{#if block}
	<span
		class="mx-0 my-auto box-border flex min-h-48 w-full flex-auto flex-col items-center justify-center gap-3 px-4 py-8 text-center"
		role="status"
	>
		<span
			class="loading-block__badge grid h-12 w-12 place-items-center rounded-[0.875rem]"
			aria-hidden="true"
		>
			<img
				class="block h-7 w-7 object-contain"
				src="/logo.png"
				alt=""
				width="28"
				height="28"
				decoding="async"
			/>
		</span>
		<span
			class="loading-block__track relative h-0.75 w-28 overflow-hidden rounded-full"
			aria-hidden="true"
		>
			<span class="loading-block__fill absolute top-0 h-full w-[40%] rounded-full"></span>
		</span>
		<span class="loading-block__label text-[0.8125rem] font-semibold">{label}</span>
	</span>
{:else}
	<span class="inline-flex min-w-0 items-center gap-2" role="status">
		<span
			class="loading-indicator__spinner h-[0.875em] w-[0.875em] flex-none rounded-full"
			aria-hidden="true"
		></span>
		<span class="min-w-0">{label}</span>
	</span>
{/if}

<style>
	.loading-indicator__spinner {
		border: 2px solid var(--theme-accent-border, hsl(5, 30%, 85%));
		border-top-color: var(--theme-accent-text, hsl(5, 53%, 32%));
		animation: loading-indicator-spin 0.8s linear infinite;
	}

	.loading-block__badge {
		background: linear-gradient(
			160deg,
			var(--theme-accent-fill, hsl(5, 58%, 40%)),
			hsl(5, 55%, 27%)
		);
		box-shadow:
			0 1px 0 hsla(0, 0%, 100%, 0.25) inset,
			0 6px 16px hsla(5, 60%, 25%, 0.3);
	}

	.loading-block__track {
		background: hsla(5, 40%, 40%, 0.18);
	}

	.loading-block__fill {
		/* Resting position of the slide animation (also the reduced-motion state). */
		left: -40%;
		background: var(--theme-accent-fill, hsl(5, 53%, 32%));
		animation: loading-indicator-slide 1.1s ease-in-out infinite;
	}

	.loading-block__label {
		color: var(--theme-accent-text, hsl(5, 12%, 42%));
	}

	@keyframes loading-indicator-spin {
		to {
			rotate: 360deg;
		}
	}

	@keyframes loading-indicator-slide {
		0% {
			left: -40%;
		}
		100% {
			left: 100%;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.loading-indicator__spinner,
		.loading-block__fill {
			animation: none;
		}
	}
</style>
