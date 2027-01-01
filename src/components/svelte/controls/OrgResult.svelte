<script lang="ts">
  import DesignIcon from "@ui/DesignIcon.svelte";
  import Button from "@ui/ui/Button.svelte";
  import Row from "@ui/ui/Row.svelte";
  import {
    adminAuthStore,
    additionProposalStore,
    modalStore,
    queryStore,
    sidePanelStore,
    toastStore,
  } from "@lib/store.svelte";
  import { getAppActions, getAppData } from "@lib/context";
  import Info from "@lucide/svelte/icons/info";
  import EntityActionScroll from "./EntityActionScroll.svelte";
  import EntityGoogleMapsLink from "./EntityGoogleMapsLink.svelte";
  import EntityPrintableMapLink from "./EntityPrintableMapLink.svelte";
  import EntityStreetAddress from "./EntityStreetAddress.svelte";
  import EntityDirectionsChip from "./EntityDirectionsChip.svelte";
  import EntityLastUpdated from "../EntityLastUpdated.svelte";
  import EntityShareButton from "./EntityShareButton.svelte";
  import PlaceSheetHeader from "./PlaceSheetHeader.svelte";
  import BuildingPhoto from "./BuildingPhoto.svelte";
  import EntityEditorToggle from "@ui/editor/EntityEditorToggle.svelte";
  import EntityEditorPinRow from "@ui/editor/EntityEditorPinRow.svelte";
  import MapChromeActionChip from "@ui/map-chrome/MapChromeActionChip.svelte";
  import type { OrgData } from "@lib/types";
  import {
    isStudentOrganization,
    orgCategoryLabel,
    ORG_CATEGORIES,
  } from "@constants/org-categories";
  import { persistEntityChange } from "@lib/proposals/client";
  import { handlePersistEntityResult } from "@lib/editor/handle-persist-result";
  import { getOrganizationShareUrl } from "@lib/share-links";

  const appData = getAppData();
  const appActions = getAppActions();
  const { organizations, buildings } = $derived(appData());

  const org = $derived(
    organizations?.find((o) => o.name === queryStore.queryValue),
  );

  const categoryLabel = $derived(org ? orgCategoryLabel(org.category) : null);
  const isStudentOrg = $derived(isStudentOrganization(org?.category));

  // Resolve the host building (for the "located in" link and coord fallback).
  const hostBuilding = $derived(
    org?.buildingId != null
      ? (buildings?.find((b) => b.id === org.buildingId) ?? null)
      : null,
  );
  const resolvedLat = $derived(org?.lat ?? hostBuilding?.lat ?? null);
  const resolvedLon = $derived(org?.lon ?? hostBuilding?.lon ?? null);
  const metaFacts = $derived.by(() => {
    if (!org) return null;
    const parts = [
      org.orgType && org.orgType !== categoryLabel ? org.orgType : null,
      org.establishedYear ? `Est. ${org.establishedYear}` : null,
      org.memberCount ? `${org.memberCount} members` : null,
    ].filter((part): part is string => Boolean(part));
    return parts.length > 0 ? parts.join(", ") : null;
  });

  const canPublish = $derived(adminAuthStore.canPublish);
  const organizationShareUrl = $derived(
    org ? getOrganizationShareUrl(org) : "",
  );
  const draftPin = $derived(additionProposalStore.draftPin);

  let editing = $state(false);
  let draftId = $state<number | null>(null);
  let draftVersion = $state<number | null>(null);
  let nameDraft = $state("");
  let categoryDraft = $state("");
  let descriptionDraft = $state("");
  let websiteDraft = $state("");
  let facebookDraft = $state("");
  let emailDraft = $state("");
  let submitterNameDraft = $state("");
  let saving = $state(false);
  let fieldError = $state<string | null>(null);

  $effect(() => {
    const current = org;
    if (!current) return;
    if (draftId === current.id && draftVersion === current.version) return;
    draftId = current.id;
    draftVersion = current.version;
    nameDraft = current.name;
    categoryDraft = current.category;
    descriptionDraft = current.description ?? "";
    websiteDraft = current.websiteLink ?? "";
    facebookDraft = current.facebookLink ?? "";
    emailDraft = current.email ?? "";
    fieldError = null;
  });

  $effect(() => {
    if (!editing || !org) return;
    additionProposalStore.setDraftPin(
      org.lat !== null && org.lon !== null
        ? { lat: org.lat, lon: org.lon }
        : null,
    );
  });

  function syncFromServer(updated: OrgData) {
    appActions.upsertOrganization(updated);
    queryStore.hydrateQuery({
      type: "result",
      category: "organization",
      value: updated.name,
    });
  }

  function openHostBuilding() {
    if (!hostBuilding) return;
    queryStore.updateQuery({
      category: "building",
      type: "result",
      value: hostBuilding.buildingName,
    });
    queryStore.inputValue = hostBuilding.buildingName;
  }

  function buildPatch(current: OrgData): Record<string, unknown> | null {
    const patch: Record<string, unknown> = {};
    const name = nameDraft.trim();
    if (name !== current.name) {
      if (!name) {
        fieldError = "Name can't be empty.";
        return null;
      }
      patch.name = name;
    }
    if (categoryDraft !== current.category) patch.category = categoryDraft;
    if (descriptionDraft.trim() !== (current.description ?? "")) {
      patch.description = descriptionDraft.trim() || null;
    }
    if (websiteDraft.trim() !== (current.websiteLink ?? "")) {
      patch.websiteLink = websiteDraft.trim() || null;
    }
    if (facebookDraft.trim() !== (current.facebookLink ?? "")) {
      patch.facebookLink = facebookDraft.trim() || null;
    }
    if (emailDraft.trim() !== (current.email ?? "")) {
      patch.email = emailDraft.trim() || null;
    }
    if (draftPin?.lat !== current.lat || draftPin?.lon !== current.lon) {
      patch.lat = draftPin?.lat ?? null;
      patch.lon = draftPin?.lon ?? null;
    }
    return patch;
  }

  async function pickOnMap() {
    sidePanelStore.collapse();
    try {
      await additionProposalStore.requestMapPin();
    } catch {
      // The map picker was cancelled.
    } finally {
      sidePanelStore.expand();
    }
  }

  async function submitChanges() {
    const current = org;
    if (!current) return;
    fieldError = null;
    const patch = buildPatch(current);
    if (!patch) return;
    if (Object.keys(patch).length === 0) {
      editing = false;
      additionProposalStore.clearDraftPin();
      return;
    }

    saving = true;
    try {
      const result = await persistEntityChange({
        entityType: "organization",
        entityId: current.id,
        baseVersion: current.version,
        patch,
        entityLabel: current.name,
        canPublish,
        submitterName:
          adminAuthStore.displayName ??
          adminAuthStore.username ??
          submitterNameDraft,
      });

      const outcome = handlePersistEntityResult<OrgData>(result, {
        syncFromServer,
        fallbackError: `${current.name} couldn't be saved.`,
      });

      if (outcome.error) {
        fieldError = outcome.error;
        return;
      }
      if (outcome.proposal) {
        toastStore.show(
          `Suggestion for ${current.name} submitted for review.`,
          "success",
        );
      } else {
        toastStore.show(`${current.name} updated.`, "success");
      }
      editing = false;
      additionProposalStore.clearDraftPin();
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Network error";
      fieldError = `${current.name} failed to save (${reason}).`;
    } finally {
      saving = false;
    }
  }
</script>

<div class="entity-detail">
  {#if org}
    <PlaceSheetHeader
      title={org.name}
      label={categoryLabel}
      facts={metaFacts}
      closeLabel="Close organization details"
    >
      {#if resolvedLat != null && resolvedLon != null}
        <EntityDirectionsChip
          primary
          lat={resolvedLat}
          lon={resolvedLon}
          destinationLabel={org.name}
        />
      {/if}
      <EntityActionScroll>
        <EntityShareButton url={organizationShareUrl} entityLabel={org.name} />
        {#if resolvedLat != null && resolvedLon != null}
          <EntityGoogleMapsLink
            lat={resolvedLat}
            lon={resolvedLon}
            name={org.name}
            ariaLabel={`Open ${org.name} in Google Maps`}
          />
        {/if}
        {#if isStudentOrg}
          <MapChromeActionChip
            toolbar
            ariaLabel="About student organization listings"
            onclick={() => modalStore.openModal("student-orgs")}
          >
            <Info size={14} aria-hidden="true" />
            About listings
          </MapChromeActionChip>
        {/if}
        <EntityEditorToggle
          expanded={editing}
          {canPublish}
          publishOpenLabel="Edit"
          closeLabel={canPublish ? "Close editor" : "Close"}
          variant="toolbar"
          onclick={() => {
            editing = !editing;
            if (!editing) additionProposalStore.clearDraftPin();
          }}
        />
      </EntityActionScroll>
    </PlaceSheetHeader>

    {#if !editing}
      <div class="entity-body entity-body--compact">
        {#if org.bio}
          <section class="org-about">
            <h3 class="org-about__title">About</h3>
            <p class="entity-directions__text">{org.bio}</p>
          </section>
        {:else if org.description}
          <p class="entity-directions__text">{org.description}</p>
        {/if}
        {#if org.bio && org.description && org.description !== org.bio && !org.description.startsWith("Recognized UPLB student organization")}
          <p class="entity-directions__text">{org.description}</p>
        {/if}

        <BuildingPhoto
          kind="organization"
          name={org.name}
          imageUrl={org.imageUrl}
          lat={resolvedLat}
          lon={resolvedLon}
        />

        <ul>
          {#if hostBuilding}
            <Row
              title={isStudentOrg ? "Tambayan" : "Where"}
              detail={hostBuilding.buildingName}
            >
              {#snippet icon()}<DesignIcon name="pin" size={22} />{/snippet}
              {#snippet trailing()}
                <Button
                  kind="soft"
                  size="small"
                  aria-label={`Show ${hostBuilding.buildingName}`}
                  onclick={openHostBuilding}
                >
                  Show
                </Button>
              {/snippet}
            </Row>
          {/if}
          {#each [{ title: "Website", href: org.websiteLink }, { title: "Facebook", href: org.facebookLink }].filter((link) => link.href) as link (link.title)}
            <Row title={link.title}>
              {#snippet icon()}<DesignIcon name="external" size={22} />{/snippet}
              {#snippet trailing()}
                <Button
                  kind="soft"
                  size="small"
                  href={link.href ?? ""}
                  target="_blank"
                  aria-label={`Open ${org.name} ${link.title}`}
                >
                  Open
                </Button>
              {/snippet}
            </Row>
          {:else}
            <Row title="Facebook or website" detail="Not listed yet">
              {#snippet icon()}<DesignIcon name="external" size={22} />{/snippet}
              {#snippet trailing()}
                <Button
                  kind="soft"
                  size="small"
                  aria-label="Add a Facebook page or website"
                  onclick={() => (editing = true)}
                >
                  Add
                </Button>
              {/snippet}
            </Row>
          {/each}
          {#if org.email}
            <Row title={org.email} detail="Email">
              {#snippet icon()}<DesignIcon name="share" size={22} />{/snippet}
              {#snippet trailing()}
                <Button
                  kind="soft"
                  size="small"
                  href={`mailto:${org.email}`}
                  aria-label={`Email ${org.email}`}
                >
                  Write
                </Button>
              {/snippet}
            </Row>
          {/if}
        </ul>

        {#if resolvedLat != null && resolvedLon != null}
          <EntityStreetAddress lat={resolvedLat} lon={resolvedLon} />
        {/if}

        <EntityLastUpdated
          updatedAt={org.updatedAt}
          entityType="organization"
          entityId={org.id}
          entityName={org.name}
        />

        {#if resolvedLat != null && resolvedLon != null}
          <div class="entity-footer">
            <EntityPrintableMapLink
              lat={resolvedLat}
              lon={resolvedLon}
              name={org.name}
              inline
            />
          </div>
        {/if}
      </div>
    {/if}

    {#if editing}
      <section
        class="entity-editor"
        aria-label={canPublish
          ? "Edit organization"
          : "Suggest organization edits"}
      >
        <label class="org-field">
          <span class="entity-detail-row__label">Name</span>
          <input class="org-input" type="text" bind:value={nameDraft} />
        </label>
        <EntityEditorPinRow
          label={draftPin
            ? `Pin set: ${draftPin.lat.toFixed(5)}, ${draftPin.lon.toFixed(5)}`
            : "Drop a pin on the map"}
          pickLabel={draftPin ? "Move pin" : "Pick on map"}
          disabled={saving}
          onclick={pickOnMap}
        />
        <label class="org-field">
          <span class="entity-detail-row__label">Category</span>
          <select class="org-input" bind:value={categoryDraft}>
            {#each ORG_CATEGORIES as category}
              <option value={category}>{orgCategoryLabel(category)}</option>
            {/each}
          </select>
        </label>
        <label class="org-field">
          <span class="entity-detail-row__label">Description</span>
          <textarea
            class="org-input"
            rows="3"
            bind:value={descriptionDraft}
          ></textarea>
        </label>
        <label class="org-field">
          <span class="entity-detail-row__label">Website</span>
          <input
            class="org-input"
            type="url"
            placeholder="https://…"
            bind:value={websiteDraft}
          />
        </label>
        <label class="org-field">
          <span class="entity-detail-row__label">Facebook</span>
          <input
            class="org-input"
            type="url"
            placeholder="https://facebook.com/…"
            bind:value={facebookDraft}
          />
        </label>
        <label class="org-field">
          <span class="entity-detail-row__label">Email</span>
          <input class="org-input" type="email" bind:value={emailDraft} />
        </label>

        {#if !canPublish}
          <label class="org-field">
            <span class="entity-detail-row__label">Your name (optional)</span>
            <input
              class="org-input"
              type="text"
              bind:value={submitterNameDraft}
            />
          </label>
        {/if}

        {#if fieldError}
          <p class="org-error" role="alert">{fieldError}</p>
        {/if}

        <button
          type="button"
          class="org-submit"
          disabled={saving}
          onclick={submitChanges}
        >
          {saving
            ? "Saving…"
            : canPublish
              ? "Save changes"
              : "Submit suggestion"}
        </button>
      </section>
    {/if}
  {:else}
    <div class="no-results">Organization not found.</div>
  {/if}
</div>

<style>
  @import "./entity-detail.css";
  @import "../editor/entity-editor.css";
  @import "../map-chrome/map-chrome.css";

  .org-location-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.375rem;
  }

  .building-badge {
    color: var(--theme-accent-text, hsl(5, 45%, 34%));
    cursor: pointer;
  }

  .building-badge:hover,
  .building-badge:focus-visible {
    background-color: color-mix(in srgb, currentColor 14%, var(--theme-surface, white));
  }

  .org-about {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .org-about__title {
    margin: 0;
    font-size: 0.8125rem;
    font-weight: 700;
    color: var(--theme-text, #27272a);
  }

  .org-field {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    margin-bottom: 0.6rem;
  }

  .org-input {
    box-sizing: border-box;
    width: 100%;
    min-width: 0;
    padding: 0.4rem 0.55rem;
    border: 1px solid var(--theme-border-strong, hsl(0, 0%, 62%));
    border-radius: 0.375rem;
    font: inherit;
    color: var(--theme-text, #18181b);
    background: var(--theme-surface, white);
  }

  /* Editor labels need real contrast on the warm panel background. */
  .org-field .entity-detail-row__label {
    color: var(--theme-text, #3f3f46);
  }

  .org-error {
    color: var(--theme-accent-text, hsl(0, 65%, 45%));
    font-size: 0.8125rem;
    margin: 0.25rem 0;
  }

  .org-submit {
    margin-top: 0.25rem;
    padding: 0.45rem 0.9rem;
    border: none;
    border-radius: 0.375rem;
    background-color: hsl(265, 45%, 48%);
    color: white;
    font-weight: 600;
    cursor: pointer;
  }

  .org-submit:disabled {
    opacity: 0.6;
    cursor: default;
  }

  .no-results {
    color: var(--theme-text-2, #666);
    font-size: 0.875rem;
    text-align: center;
    padding: 1rem 0;
  }
</style>
