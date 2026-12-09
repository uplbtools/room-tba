<script lang="ts">
	const {
		term,
		course,
		section,
		type
	}: { term: number | null; course: string; section: string; type: string } = $props();
</script>

<span
	class="block text-[0.8125rem] leading-normal"
	data-amis-instructor
	data-term={term}
	data-course={course}
	data-section={section}
	data-type={type}
	data-dd-privacy="hidden"
></span>
