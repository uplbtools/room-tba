<script lang="ts">
  let { term, course, section, type } = $props<{
    term: number | null;
    course: string;
    section: string;
    type: string;
  }>();
</script>

<span
  data-amis-instructor
  data-term={term}
  data-course={course}
  data-section={section}
  data-type={type}
  data-dd-privacy="hidden"
></span>

<style>
  span { display: block; font-size: 0.8125rem; line-height: 1.5; }
</style>
