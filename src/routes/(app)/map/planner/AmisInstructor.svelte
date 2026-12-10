<script lang="ts">
	const {
		term,
		course,
		section,
		type,
		initials = null
	}: {
		term: number | null;
		course: string;
		section: string;
		type: string;
		initials?: string | null;
	} = $props();
</script>

<span
	class="amis-instructor block text-[0.8125rem] leading-normal"
	data-amis-instructor
	data-term={term}
	data-course={course}
	data-section={section}
	data-type={type}
	data-dd-privacy="hidden"
></span>
{#if initials}
	<span class="amis-initials block text-[0.8125rem] leading-normal">{initials}</span>
{/if}

<style>
	.amis-instructor:not(:empty) + .amis-initials {
		display: none;
	}
</style>
