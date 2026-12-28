<script lang="ts">
  import {
    createGroup,
    groupAction,
    GroupRequestError,
  } from "@lib/planner-groups-api";
  import { friendsStore, plannerStore } from "@lib/store.svelte";
  import { planRefs } from "@lib/stores/friends-store.svelte";

  type Props = {
    termId: number;
    code?: string;
    groupName?: string;
    onDone?: () => void;
  };
  const { termId, code, groupName: joiningName = "", onDone }: Props = $props();

  const plans = $derived(plannerStore.plans.filter((p) => p.termId === termId));
  let planId = $state("");
  let name = $state(friendsStore.myName);
  let groupName = $state("");
  let showClasses = $state(false);
  let error = $state("");
  let pending = $state(false);

  const plan = $derived(
    plans.find((p) => p.id === planId) ??
      (plannerStore.activePlan?.termId === termId
        ? plannerStore.activePlan
        : undefined) ??
      plans.find((p) => p.sections.length > 0) ??
      plans[0],
  );
  const planLabel = (p: (typeof plans)[number]) =>
    `${p.label}, ${p.sections.length} ${p.sections.length === 1 ? "class" : "classes"}`;

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    error = "";
    pending = true;
    try {
      const person = {
        token: friendsStore.token,
        name,
        showClasses,
        refs: planRefs(plan),
      };
      let joined = code;
      if (joined) await groupAction("join", joined, person);
      else joined = (await createGroup({ ...person, groupName, termId })).code;
      friendsStore.add({
        code: joined,
        groupName: code ? joiningName : groupName.trim(),
        termId,
        name: name.trim(),
        planId: plan?.id ?? "",
        showClasses,
      });
      if (onDone) onDone();
      else friendsStore.open(joined);
    } catch (e) {
      error =
        e instanceof GroupRequestError
          ? e.message
          : "Couldn't save. Check your connection and try again.";
    } finally {
      pending = false;
    }
  }
</script>

<form class="flex flex-col gap-4" onsubmit={submit}>
  {#if !code}
    <label class="flex flex-col gap-1 text-sm font-semibold text-ink">
      Group name
      <input
        bind:value={groupName}
        class="field"
        placeholder="CMSC 21 group"
        maxlength="40"
        required
      />
    </label>
  {/if}

  <label class="flex flex-col gap-1 text-sm font-semibold text-ink">
    Your name
    <input
      bind:value={name}
      class="field"
      autocomplete="given-name"
      maxlength="30"
      required
    />
  </label>

  <fieldset class="flex flex-col gap-1 border-0 p-0">
    <legend class="mb-1 text-sm font-semibold text-ink">What friends see</legend
    >
    {#each [{ value: false, title: "Only when I am busy", hint: "No class names or rooms" }, { value: true, title: "My classes too", hint: "Course, section and room" }] as option (option.value)}
      <label class="radio">
        <input
          type="radio"
          name="visibility"
          value={option.value}
          bind:group={showClasses}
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
      <select
        class="field"
        value={plan?.id}
        onchange={(e) => (planId = e.currentTarget.value)}
      >
        {#each plans as p (p.id)}<option value={p.id}>{planLabel(p)}</option
          >{/each}
      </select>
    </label>
  {:else if plan && plan.sections.length === 0}
    <p class="text-sm text-muted">
      Your plan is empty. Add classes in the planner and they show up here.
    </p>
  {/if}

  {#if error}<p class="text-sm text-bad" role="alert">{error}</p>{/if}

  <button type="submit" class="primary" disabled={pending}>
    {code ? "Join group" : "Start group"}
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

  .field { min-height:3rem; border-radius:0.75rem; padding-inline:1rem; border-color:var(--theme-border-strong,#81716b); }
  .radio input { width:1.5rem; height:1.5rem; }
  .primary { border-radius:1rem; font-size:0.875rem; }

</style>
