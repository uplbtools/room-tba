<script lang="ts">
  import { contributeStore } from "@lib/store.svelte";
  import Button from "@ui/ui/Button.svelte";
  import Row from "@ui/ui/Row.svelte";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import EntityActionScroll from "./EntityActionScroll.svelte";
  import {
    adminAuthStore,
    mapEditStore,
    mapProposalStore,
    queryStore,
    toastStore,
  } from "@lib/store.svelte";
  import { getAppActions, getAppData } from "@lib/context";
  import EntityGoogleMapsLink from "./EntityGoogleMapsLink.svelte";
  import EntityPrintableMapLink from "./EntityPrintableMapLink.svelte";
  import EntityStreetAddress from "./EntityStreetAddress.svelte";
  import EntityDirectionsChip from "./EntityDirectionsChip.svelte";
  import Maximize2 from "@lucide/svelte/icons/maximize-2";
  import X from "@lucide/svelte/icons/x";
  import { CAMPUS_CURFEW } from "@constants/campus-curfew";
  import type { DormData } from "@lib/types";
  import {
    getStoredProposalForEntity,
    mergeEntityRecord,
    persistEntityChange,
  } from "@lib/proposals/client";
  import { handlePersistEntityResult } from "@lib/editor/handle-persist-result";
  import MergeEntityPrompt from "@ui/editor/MergeEntityPrompt.svelte";
  import {
    clearEntityContributorDraft,
    readEntityContributorDraft,
    scheduleEntityContributorDraftSave,
  } from "@lib/contributor-drafts";
  import EntityEditorToggle from "@ui/editor/EntityEditorToggle.svelte";
  import DormEditorPanel from "@ui/controls/DormEditorPanel.svelte";
  import EntityLastUpdated from "../EntityLastUpdated.svelte";
  import EntityShareButton from "./EntityShareButton.svelte";
  import EntitySaveButton from "./EntitySaveButton.svelte";
  import PlaceSheetHeader from "./PlaceSheetHeader.svelte";
  import { expandCampusAbbreviations } from "@lib/place-facts";
  import EntityExternalLink from "./EntityExternalLink.svelte";
  import BuildingPhoto from "./BuildingPhoto.svelte";
  import { getDormShareUrl } from "@lib/share-links";
  import {
    getKuboDormCta,
    kuboDormDirectory,
    loadKuboDormDirectory,
  } from "@lib/kubo-dorms";
  type DormEditableField =
    | "dormName"
    | "shortName"
    | "description"
    | "gender"
    | "isUpManaged"
    | "capacity"
    | "priceRange"
    | "managingOffice"
    | "contactEmail"
    | "contactPhone"
    | "amenities"
    | "facebookLink"
    | "osmLink"
    | "imageUrl";

  type DormPatchResponse = {
    success?: boolean;
    dorm?: DormData;
    latest?: DormData | null;
    error?: string;
  };

  const appData = getAppData();
  const appActions = getAppActions();
  const { dorms } = $derived(appData());

  const dorm = $derived(
    dorms?.find((d) => d.dormName === queryStore.queryValue),
  );

  let editing = $state(false);
  $effect(() => {
    if (dorm && contributeStore.takeFix()) editing = true;
  });
  let draftDormId = $state<number | null>(null);
  let draftVersion = $state<number | null>(null);
  let nameDraft = $state("");
  let shortNameDraft = $state("");
  let descriptionDraft = $state("");
  let genderDraft = $state("");
  let isUpManagedDraft = $state(true);
  let capacityDraft = $state("");
  let priceRangeDraft = $state("");
  let managingOfficeDraft = $state("");
  let contactEmailDraft = $state("");
  let contactPhoneDraft = $state("");
  let amenitiesDraft = $state("");
  let facebookLinkDraft = $state("");
  let osmLinkDraft = $state("");
  let imageDraft = $state<string | null>(null);
  let savingField = $state<DormEditableField | null>(null);
  let savedField = $state<DormEditableField | null>(null);
  let fieldError = $state<string | null>(null);
  let submitterNameDraft = $state("");
  let proposalStatus = $state<string | null>(null);
  let activeProposalId = $state<number | null>(null);
  let mergePrompt = $state<{
    candidate: DormData;
    attemptedName: string;
    sourceVersion: number;
  } | null>(null);
  let mergingEntity = $state(false);
  const canPublish = $derived(adminAuthStore.canPublish);
  const dormShareUrl = $derived(dorm ? getDormShareUrl(dorm) : "");
  const kuboDormCta = $derived(
    dorm ? getKuboDormCta($kuboDormDirectory, dorm.id, dorm.dormName) : null,
  );
  const dormImageUrl = $derived(
    dorm?.imageUrl ? getDormImageUrl(dorm.imageUrl) : null,
  );
  let imageViewer = $state<HTMLDialogElement>();

  function getDormImageUrl(imageUrl: string) {
    try {
      const url = new URL(imageUrl);
      if (url.hostname === "media.kubo.community") {
        url.pathname = url.pathname.replace(/\.thumb(?=\.webp$)/i, "");
      }
      return url.toString();
    } catch {
      return imageUrl;
    }
  }

  $effect(() => {
    if (dorm) void loadKuboDormDirectory();
  });

  const fieldLabels: Record<DormEditableField, string> = {
    dormName: "Dorm name",
    shortName: "Short name",
    description: "Description",
    gender: "Gender policy",
    isUpManaged: "UP-managed status",
    capacity: "Capacity",
    priceRange: "Price range",
    managingOffice: "Managing office",
    contactEmail: "Contact email",
    contactPhone: "Contact phones",
    amenities: "Amenities",
    facebookLink: "Facebook link",
    osmLink: "OpenStreetMap link",
    imageUrl: "Dorm photo",
  };

  const amenities = $derived(dorm?.amenities ?? []);
  const contactPhones = $derived(dorm?.contactPhone ?? []);
  const showDormDetails = $derived(
    Boolean(
      dorm &&
      (dorm.managingOffice ||
        dorm.contactEmail ||
        contactPhones.length > 0 ||
        amenities.length > 0 ||
        dorm.isUpManaged ||
        dorm.facebookLink ||
        kuboDormCta ||
        (!dorm.isUpManaged && dorm.priceRange)),
    ),
  );

  // A missing gender is not a co-ed policy, it is an unknown one. The old
  // fallback claimed "Co-ed" for anything that was not male or female, so a
  // dorm nobody had recorded a policy for advertised one it might not have.
  const genderLabel = $derived(
    dorm?.gender === "male"
      ? "men only"
      : dorm?.gender === "female"
        ? "women only"
        : dorm?.gender === "coed"
          ? "co-ed"
          : null,
  );

  /** Only show shortName when it's a real abbreviation, not just the first word */
  const showShortName = $derived.by(() => {
    if (!dorm?.shortName) return false;
    const first = dorm.dormName.split(/\s+/)[0].toLowerCase();
    return dorm.shortName.toLowerCase() !== first;
  });

  /** "Co-ed, 120 beds, PHP 3,000 a month": the dorm's facts in one line. */
  const dormFacts = $derived.by(() => {
    if (!dorm) return null;
    const bits = [
      genderLabel,
      dorm.capacity ? `${dorm.capacity} beds` : null,
      // "~P1,250/night solo, inquire for monthly" keeps its first clause.
      dorm.priceRange?.split(" — ")[0]?.trim() || null,
    ].filter(Boolean);
    return bits.length > 0 ? bits.join(", ") : null;
  });

  function linesToList(text: string) {
    return text
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
  }

  function listToLines(items: string[] | null | undefined) {
    return (items ?? []).join("\n");
  }

  function arraysEqual(a: string[], b: string[]) {
    if (a.length !== b.length) return false;
    return a.every((value, index) => value === b[index]);
  }

  $effect(() => {
    const current = dorm;
    if (!current) return;
    if (draftDormId === current.id && draftVersion === current.version) {
      return;
    }

    draftDormId = current.id;
    draftVersion = current.version;
    nameDraft = current.dormName;
    shortNameDraft = current.shortName ?? "";
    descriptionDraft = current.description ?? "";
    // Null policy binds to the select's "Not recorded" option, which is "".
    genderDraft = current.gender ?? "";
    isUpManagedDraft = current.isUpManaged ?? true;
    capacityDraft =
      current.capacity === null || current.capacity === undefined
        ? ""
        : String(current.capacity);
    priceRangeDraft = current.priceRange ?? "";
    managingOfficeDraft = current.managingOffice ?? "";
    contactEmailDraft = current.contactEmail ?? "";
    contactPhoneDraft = listToLines(current.contactPhone);
    amenitiesDraft = listToLines(current.amenities);
    facebookLinkDraft = current.facebookLink ?? "";
    osmLinkDraft = current.osmLink ?? "";
    imageDraft = current.imageUrl ?? null;
    savedField = null;
    fieldError = null;
    mergePrompt = null;
    proposalStatus = null;
    const stored = getStoredProposalForEntity("dorm", current.id);
    activeProposalId = stored?.id ?? null;
    if (stored) proposalStatus = stored.status;

    if (!canPublish) {
      const saved = readEntityContributorDraft("dorm", current.id);
      if (saved) {
        // if (saved.editing) editing = true;
        const { fields } = saved;
        if (typeof fields.nameDraft === "string") nameDraft = fields.nameDraft;
        if (typeof fields.shortNameDraft === "string") {
          shortNameDraft = fields.shortNameDraft;
        }
        if (typeof fields.descriptionDraft === "string") {
          descriptionDraft = fields.descriptionDraft;
        }
        if (typeof fields.genderDraft === "string") {
          genderDraft = fields.genderDraft;
        }
        if (typeof fields.isUpManagedDraft === "boolean") {
          isUpManagedDraft = fields.isUpManagedDraft;
        }
        if (typeof fields.capacityDraft === "string") {
          capacityDraft = fields.capacityDraft;
        }
        if (typeof fields.priceRangeDraft === "string") {
          priceRangeDraft = fields.priceRangeDraft;
        }
        if (typeof fields.managingOfficeDraft === "string") {
          managingOfficeDraft = fields.managingOfficeDraft;
        }
        if (typeof fields.contactEmailDraft === "string") {
          contactEmailDraft = fields.contactEmailDraft;
        }
        if (typeof fields.contactPhoneDraft === "string") {
          contactPhoneDraft = fields.contactPhoneDraft;
        }
        if (typeof fields.amenitiesDraft === "string") {
          amenitiesDraft = fields.amenitiesDraft;
        }
        if (typeof fields.facebookLinkDraft === "string") {
          facebookLinkDraft = fields.facebookLinkDraft;
        }
        if (typeof fields.osmLinkDraft === "string") {
          osmLinkDraft = fields.osmLinkDraft;
        }
      }
    }
  });

  $effect(() => {
    if (canPublish || !editing || !dorm) return;
    scheduleEntityContributorDraftSave("dorm", dorm.id, () => ({
      editing: true,
      fields: {
        nameDraft,
        shortNameDraft,
        descriptionDraft,
        genderDraft,
        isUpManagedDraft,
        capacityDraft,
        priceRangeDraft,
        managingOfficeDraft,
        contactEmailDraft,
        contactPhoneDraft,
        amenitiesDraft,
        facebookLinkDraft,
        osmLinkDraft,
      },
    }));
  });

  function enablePinProposal() {
    const current = dorm;
    if (!current?.lat || !current.lon) return;
    mapProposalStore.enable(
      {
        type: "dorm",
        id: current.id,
        label: current.dormName,
        version: current.version,
      },
      submitterNameDraft,
      activeProposalId,
    );
    toastStore.show(
      `Drag the ${current.dormName} pin on the map, then release to submit.`,
      "info",
    );
  }

  function fieldLabel(field: DormEditableField) {
    return fieldLabels[field];
  }

  function syncDormFromServer(updated: DormData) {
    appActions.upsertDorm(updated);
    queryStore.hydrateQuery({
      type: "result",
      category: "dorm",
      value: updated.dormName,
    });
  }

  function fieldIsUnchanged(field: DormEditableField, current: DormData) {
    switch (field) {
      case "dormName":
        return nameDraft.trim() === current.dormName;
      case "shortName":
        return shortNameDraft.trim() === (current.shortName ?? "");
      case "description":
        return descriptionDraft.trim() === (current.description ?? "");
      case "gender":
        // Both spellings of "not recorded" are the same value to the user, so
        // an untouched null must not read as an edit.
        return genderDraft === (current.gender ?? "");
      case "isUpManaged":
        return isUpManagedDraft === (current.isUpManaged ?? true);
      case "capacity": {
        const parsed =
          capacityDraft.trim() === "" ? null : Number(capacityDraft);
        return parsed === current.capacity;
      }
      case "priceRange":
        return priceRangeDraft.trim() === (current.priceRange ?? "");
      case "managingOffice":
        return managingOfficeDraft.trim() === (current.managingOffice ?? "");
      case "contactEmail":
        return contactEmailDraft.trim() === (current.contactEmail ?? "");
      case "contactPhone":
        return arraysEqual(
          linesToList(contactPhoneDraft),
          current.contactPhone ?? [],
        );
      case "amenities":
        return arraysEqual(
          linesToList(amenitiesDraft),
          current.amenities ?? [],
        );
      case "facebookLink":
        return facebookLinkDraft.trim() === (current.facebookLink ?? "");
      case "osmLink":
        return osmLinkDraft.trim() === (current.osmLink ?? "");
      case "imageUrl":
        return (imageDraft ?? null) === (current.imageUrl ?? null);
    }
  }

  async function saveField(field: DormEditableField) {
    const current = dorm;
    if (!current) return;

    const body: {
      version: number;
      dormName?: string;
      shortName?: string | null;
      description?: string | null;
      gender?: string;
      isUpManaged?: boolean;
      capacity?: number | null;
      priceRange?: string | null;
      managingOffice?: string | null;
      contactEmail?: string | null;
      contactPhone?: string[];
      amenities?: string[];
      facebookLink?: string | null;
      osmLink?: string | null;
      imageUrl?: string | null;
    } = { version: current.version };

    if (field === "dormName") {
      const trimmedName = nameDraft.trim();
      if (trimmedName.length === 0) {
        fieldError = `${current.dormName} name can't be empty.`;
        return;
      }
      body.dormName = trimmedName;
    } else if (field === "shortName") {
      body.shortName = shortNameDraft.trim() || null;
    } else if (field === "description") {
      body.description = descriptionDraft.trim() || null;
    } else if (field === "gender") {
      body.gender = genderDraft;
    } else if (field === "isUpManaged") {
      body.isUpManaged = isUpManagedDraft;
    } else if (field === "capacity") {
      if (capacityDraft.trim() === "") {
        body.capacity = null;
      } else {
        const parsed = Number(capacityDraft);
        if (!Number.isFinite(parsed) || parsed < 0) {
          fieldError = `${current.dormName} capacity must be a non-negative number.`;
          return;
        }
        body.capacity = parsed;
      }
    } else if (field === "priceRange") {
      body.priceRange = priceRangeDraft.trim() || null;
    } else if (field === "managingOffice") {
      body.managingOffice = managingOfficeDraft.trim() || null;
    } else if (field === "contactEmail") {
      body.contactEmail = contactEmailDraft.trim() || null;
    } else if (field === "contactPhone") {
      body.contactPhone = linesToList(contactPhoneDraft);
    } else if (field === "amenities") {
      body.amenities = linesToList(amenitiesDraft);
    } else if (field === "facebookLink") {
      body.facebookLink = facebookLinkDraft.trim() || null;
    } else if (field === "osmLink") {
      body.osmLink = osmLinkDraft.trim() || null;
    } else if (field === "imageUrl") {
      body.imageUrl = imageDraft || null;
    }

    savingField = field;
    savedField = null;
    fieldError = null;

    try {
      const { version, ...patch } = body;
      const result = await persistEntityChange({
        entityType: "dorm",
        entityId: current.id,
        baseVersion: current.version,
        patch,
        entityLabel: current.dormName,
        canPublish,
        submitterName:
          adminAuthStore.displayName ??
          adminAuthStore.username ??
          submitterNameDraft,
        proposalId: activeProposalId,
      });

      const outcome = handlePersistEntityResult<DormData>(result, {
        syncFromServer: syncDormFromServer,
        fallbackError: `${current.dormName} ${fieldLabel(field)} couldn't be saved.`,
      });

      if (outcome.error) {
        if (outcome.mergeCandidate && field === "dormName") {
          mergePrompt = {
            candidate: outcome.mergeCandidate as DormData,
            attemptedName: body.dormName ?? nameDraft.trim(),
            sourceVersion: current.version,
          };
          fieldError = null;
          return;
        }
        fieldError = outcome.error;
        return;
      }

      if (outcome.proposal) {
        activeProposalId = outcome.proposal.id;
        proposalStatus = outcome.proposal.status;
        clearEntityContributorDraft("dorm", current.id);
        toastStore.show(
          `Suggestion for ${current.dormName} submitted for review.`,
          "success",
        );
      }
      savedField = field;
      setTimeout(() => {
        if (savedField === field) savedField = null;
      }, 1800);
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Network error";
      fieldError = `${current.dormName} ${fieldLabel(field)} failed to save (${reason}).`;
    } finally {
      savingField = null;
    }
  }

  function dismissMergePrompt() {
    mergePrompt = null;
    const current = dorm;
    if (current) nameDraft = current.dormName;
  }

  async function confirmDormMerge() {
    const current = dorm;
    if (!current || !mergePrompt) return;

    mergingEntity = true;
    fieldError = null;

    try {
      const result = await mergeEntityRecord({
        entityType: "dorm",
        sourceId: current.id,
        targetId: mergePrompt.candidate.id,
        sourceVersion: mergePrompt.sourceVersion,
        preferredName: mergePrompt.attemptedName,
      });

      if (!result.ok) {
        if (result.latest) syncDormFromServer(result.latest as DormData);
        fieldError =
          result.error ??
          `${current.dormName} couldn't be merged into ${mergePrompt.candidate.dormName}.`;
        return;
      }

      if (result.entity) {
        syncDormFromServer(result.entity as DormData);
        toastStore.show(
          `Merged ${current.dormName} into ${mergePrompt.candidate.dormName}.`,
          "success",
        );
      }
      mergePrompt = null;
      editing = false;
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Network error";
      fieldError = `Merge failed (${reason}).`;
    } finally {
      mergingEntity = false;
    }
  }

  const ALL_DORM_FIELDS: DormEditableField[] = [
    "dormName",
    "shortName",
    "description",
    "gender",
    "isUpManaged",
    "capacity",
    "priceRange",
    "managingOffice",
    "contactEmail",
    "contactPhone",
    "amenities",
    "facebookLink",
    "osmLink",
  ];

  const allFieldsUnchanged = $derived.by(() => {
    const current = dorm;
    if (!current) return true;
    return ALL_DORM_FIELDS.every((field) => fieldIsUnchanged(field, current));
  });

  async function submitAllChanges() {
    const current = dorm;
    if (!current || allFieldsUnchanged) return;

    const patch: Record<string, unknown> = {};

    if (!fieldIsUnchanged("dormName", current)) {
      const trimmedName = nameDraft.trim();
      if (trimmedName.length === 0) {
        fieldError = `${current.dormName} name can't be empty.`;
        return;
      }
      patch.dormName = trimmedName;
    }
    if (!fieldIsUnchanged("shortName", current))
      patch.shortName = shortNameDraft.trim() || null;
    if (!fieldIsUnchanged("description", current))
      patch.description = descriptionDraft.trim() || null;
    if (!fieldIsUnchanged("gender", current)) patch.gender = genderDraft;
    if (!fieldIsUnchanged("isUpManaged", current))
      patch.isUpManaged = isUpManagedDraft;
    if (!fieldIsUnchanged("capacity", current)) {
      patch.capacity =
        capacityDraft.trim() === "" ? null : Number(capacityDraft);
    }
    if (!fieldIsUnchanged("priceRange", current))
      patch.priceRange = priceRangeDraft.trim() || null;
    if (!fieldIsUnchanged("managingOffice", current))
      patch.managingOffice = managingOfficeDraft.trim() || null;
    if (!fieldIsUnchanged("contactEmail", current))
      patch.contactEmail = contactEmailDraft.trim() || null;
    if (!fieldIsUnchanged("contactPhone", current))
      patch.contactPhone = linesToList(contactPhoneDraft);
    if (!fieldIsUnchanged("amenities", current))
      patch.amenities = linesToList(amenitiesDraft);
    if (!fieldIsUnchanged("facebookLink", current))
      patch.facebookLink = facebookLinkDraft.trim() || null;
    if (!fieldIsUnchanged("osmLink", current))
      patch.osmLink = osmLinkDraft.trim() || null;

    savingField = "dormName" as DormEditableField;
    savedField = null;
    fieldError = null;

    try {
      const result = await persistEntityChange({
        entityType: "dorm",
        entityId: current.id,
        baseVersion: current.version,
        patch,
        entityLabel: current.dormName,
        canPublish,
        submitterName:
          adminAuthStore.displayName ??
          adminAuthStore.username ??
          submitterNameDraft,
        proposalId: activeProposalId,
      });

      const outcome = handlePersistEntityResult<DormData>(result, {
        syncFromServer: syncDormFromServer,
        fallbackError: `${current.dormName} couldn't be saved.`,
      });

      if (outcome.error) {
        fieldError = outcome.error;
        return;
      }

      if (outcome.proposal) {
        activeProposalId = outcome.proposal.id;
        proposalStatus = outcome.proposal.status;
        clearEntityContributorDraft("dorm", current.id);
        toastStore.show(
          `Suggestion for ${current.dormName} submitted for review.`,
          "success",
        );
      }
      savedField = "dormName" as DormEditableField;
      setTimeout(() => {
        if (savedField === "dormName") savedField = null;
      }, 1800);
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Network error";
      fieldError = `${current.dormName} failed to save (${reason}).`;
    } finally {
      savingField = null;
    }
  }
</script>

<div class="entity-detail">
  {#if dorm}
    <PlaceSheetHeader
      title={dorm.dormName}
      label={dorm.isUpManaged ? "UP dorm" : "Private dorm"}
      facts={dormFacts}
      closeLabel="Close dorm details"
    >
      {#snippet titleSuffix()}
        {#if showShortName}
          <span class="entity-header__abbrev">{dorm.shortName}</span>
        {/if}
      {/snippet}
      {#if dorm.lon && dorm.lat}
        <EntityDirectionsChip
          primary
          lat={dorm.lat}
          lon={dorm.lon}
          destinationLabel={dorm.dormName}
        />
      {/if}
      <EntitySaveButton
        place={{
          category: "dorm",
          value: dorm.dormName,
          label: dorm.dormName,
          subtitle: dorm.isUpManaged ? "UP dorm" : "Private dorm",
          lat: dorm.lat,
          lon: dorm.lon,
        }}
      />
      <EntityActionScroll>
        <EntityShareButton url={dormShareUrl} entityLabel={dorm.dormName} />
        {#if kuboDormCta}
          <EntityExternalLink
            href={kuboDormCta.href}
            label={kuboDormCta.label}
            ariaLabel={kuboDormCta.ariaLabel}
            class="entity-footer__link--button entity-footer__link--kubo"
            iconSrc="/kubo-logo.png"
          />
        {/if}
        {#if dorm.lon && dorm.lat}
          <EntityGoogleMapsLink
            lat={dorm.lat}
            lon={dorm.lon}
            name={dorm.dormName}
            ariaLabel={`Open ${dorm.dormName} in Google Maps`}
          />
        {/if}
        <EntityEditorToggle
          expanded={editing}
          {canPublish}
          publishOpenLabel="Edit dorm"
          closeLabel={canPublish ? "Close editor" : "Close"}
          variant="toolbar"
          onclick={() => (editing = !editing)}
        />
      </EntityActionScroll>
    </PlaceSheetHeader>

    {#if !editing}
      <div class="entity-body entity-body--compact">
        {#if dorm.lat && dorm.lon}
          <EntityStreetAddress lat={dorm.lat} lon={dorm.lon} />
        {/if}
        {#if dorm.description}
          <p class="entity-directions__text">
            {expandCampusAbbreviations(dorm.description)}
          </p>
        {/if}
        <EntityLastUpdated
          updatedAt={dorm.updatedAt}
          entityType="dorm"
          entityId={dorm.id}
          entityName={dorm.dormName}
        />
      </div>
    {/if}

    {#if !editing && dormImageUrl}
      <button
        type="button"
        class="entity-image-viewer-trigger"
        aria-label="View full photo of {dorm.dormName}"
        onclick={() => imageViewer?.showModal()}
      >
        <img
          class="entity-image"
          src={dormImageUrl}
          alt={dorm.dormName}
          width="800"
          height="450"
          loading="lazy"
          decoding="async"
        />
        <span class="entity-image-viewer-trigger__label">
          <Maximize2 size={16} /> View full photo
        </span>
      </button>

      <dialog bind:this={imageViewer} class="entity-image-dialog">
        <button
          type="button"
          class="entity-image-dialog__close"
          aria-label="Close full photo"
          onclick={() => imageViewer?.close()}
        >
          <X size={20} />
        </button>
        <img src={dormImageUrl} alt={dorm.dormName} />
      </dialog>
    {:else if !editing}
      <!-- ponytail: the dorm's own photo keeps its full-size viewer; the
           Street View / Commons gallery covers dorms without one. -->
      <BuildingPhoto
        kind="dorm"
        name={dorm.dormName}
        lat={dorm.lat}
        lon={dorm.lon}
      />
    {/if}

    {#if editing}
      <section
        class="entity-editor"
        aria-label={canPublish ? "Edit dorm details" : "Suggest dorm edits"}
      >
        <DormEditorPanel
          {dorm}
          {canPublish}
          {savingField}
          {savedField}
          {fieldError}
          {proposalStatus}
          {activeProposalId}
          onWithdrawn={() => {
            activeProposalId = null;
            proposalStatus = null;
          }}
          onsubmit={submitAllChanges}
          submitting={savingField !== null}
          submitDisabled={allFieldsUnchanged}
          bind:submitterNameDraft
          bind:nameDraft
          bind:shortNameDraft
          bind:descriptionDraft
          bind:genderDraft
          bind:isUpManagedDraft
          bind:capacityDraft
          bind:priceRangeDraft
          bind:managingOfficeDraft
          bind:contactEmailDraft
          bind:contactPhoneDraft
          bind:amenitiesDraft
          bind:facebookLinkDraft
          bind:osmLinkDraft
          bind:imageDraft
          {fieldLabel}
          {fieldIsUnchanged}
          {saveField}
          {enablePinProposal}
        />

        {#if mergePrompt}
          <MergeEntityPrompt
            entityKind="dorm"
            sourceLabel={dorm.dormName}
            candidateLabel={mergePrompt.candidate.dormName}
            detail="Event links and metadata move to the kept dorm. Merge"
            merging={mergingEntity}
            disabled={savingField !== null}
            onconfirm={confirmDormMerge}
            ondismiss={dismissMergePrompt}
          />
        {/if}
      </section>
    {/if}

    {#if !editing && showDormDetails}
      {#if dorm.isUpManaged}
        <section class="curfew" aria-labelledby="dorm-curfew-heading">
          <h3 id="dorm-curfew-heading">Curfew and permits</h3>
          <div>
            <strong>{CAMPUS_CURFEW.hours.replace("–", " to ")}</strong>
            <p>No loitering on campus during these hours.</p>
          </div>
          <ul>
            <Row title="Back by 12 midnight" detail="You need a late permit">
              {#snippet icon()}<DesignIcon name="clock" size={22} />{/snippet}
            </Row>
            <Row
              title="Back after 12 midnight"
              detail="You need an overnight permit"
            >
              {#snippet icon()}<DesignIcon name="clock" size={22} />{/snippet}
            </Row>
            <Row
              title="Leaving during curfew"
              detail="Only with an authorized guardian"
            >
              {#snippet icon()}<DesignIcon name="info" size={22} />{/snippet}
            </Row>
          </ul>
          <Button kind="secondary" href="/wiki/campus-curfew">
            {#snippet icon()}<DesignIcon name="external" />{/snippet}
            Read the full policy
          </Button>
        </section>
      {/if}
      <section class="curfew" aria-labelledby="dorm-contact-heading">
        <h3 id="dorm-contact-heading">Contact and details</h3>
        <ul>
          {#if dorm.managingOffice}
            <Row title={dorm.managingOffice} detail="Managing office">
              {#snippet icon()}<DesignIcon name="office" size={22} />{/snippet}
            </Row>
          {/if}
          {#each contactPhones as phone (phone)}
            <Row title={phone} detail="Phone">
              {#snippet icon()}<DesignIcon name="info" size={22} />{/snippet}
              {#snippet trailing()}
                <Button
                  kind="soft"
                  size="small"
                  href={`tel:${phone.replace(/[^+\d]/g, "")}`}
                  aria-label={`Call ${phone}`}
                >
                  Call
                </Button>
              {/snippet}
            </Row>
          {/each}
          {#if dorm.contactEmail}
            <Row title={dorm.contactEmail} detail="Email">
              {#snippet icon()}<DesignIcon name="share" size={22} />{/snippet}
              {#snippet trailing()}
                <Button
                  kind="soft"
                  size="small"
                  href={`mailto:${dorm.contactEmail}`}
                  aria-label={`Email ${dorm.contactEmail}`}
                >
                  Write
                </Button>
              {/snippet}
            </Row>
          {/if}
          {#if dorm.facebookLink}
            <Row title="Facebook page">
              {#snippet icon()}<DesignIcon name="external" size={22} />{/snippet}
              {#snippet trailing()}
                <Button
                  kind="soft"
                  size="small"
                  href={dorm.facebookLink ?? ""}
                  target="_blank"
                  aria-label={`Open the ${dorm.dormName} Facebook page`}
                >
                  Open
                </Button>
              {/snippet}
            </Row>
          {/if}
          {#if dorm.isUpManaged}
            <Row title="UPLB OSA website" detail="Applications and housing">
              {#snippet icon()}<DesignIcon name="external" size={22} />{/snippet}
              {#snippet trailing()}
                <Button
                  kind="soft"
                  size="small"
                  href="https://uplbosa.org"
                  target="_blank"
                  aria-label="Open the UPLB OSA website"
                >
                  Open
                </Button>
              {/snippet}
            </Row>
          {:else if dorm.priceRange}
            <Row title={dorm.priceRange} detail="Check the price with the owner">
              {#snippet icon()}<DesignIcon name="info" size={22} />{/snippet}
            </Row>
          {/if}
          {#if amenities.length > 0}
            <Row title={amenities.join(", ")} detail="What it has">
              {#snippet icon()}<DesignIcon name="check" size={22} />{/snippet}
            </Row>
          {/if}
        </ul>
      </section>
    {/if}
    {#if !editing && dorm.lat && dorm.lon}
      <div class="entity-footer">
        <EntityPrintableMapLink
          lat={dorm.lat}
          lon={dorm.lon}
          name={dorm.dormName}
          inline
        />
      </div>
    {/if}
  {:else}
    <div class="no-results">Dorm not found.</div>
  {/if}
</div>

<style>
  @import "./entity-detail.css";
  @import "../editor/entity-editor.css";
  @import "../map-chrome/map-chrome.css";

  .curfew {
    display: grid;
    gap: 0.75rem;
  }

  .curfew h3 {
    font-weight: 600;
    line-height: 1.3;
  }

  .curfew div {
    padding: 0.625rem 0.75rem;
    border-radius: var(--radius-xl);
    background: var(--theme-soft);
  }

  .curfew strong {
    font-size: 1.25rem;
    font-weight: 700;
    line-height: 1.25;
  }

  .curfew p {
    font-size: 0.875rem;
    line-height: 1.4;
  }


  .price-disclaimer {
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    font-size: 0.6875rem;
    color: var(--theme-amber-text, hsl(35, 80%, 45%));
    font-weight: 500;
  }

  .entity-curfew {
    display: grid;
    gap: 0.25rem;
  }

  .entity-curfew p {
    margin: 0;
    font-size: 0.8125rem;
    line-height: 1.45;
  }

  .entity-curfew a {
    color: var(--theme-accent-text, hsl(5, 53%, 32%));
    font-weight: 600;
  }

  .no-results {
    color: var(--theme-text-2, #666);
    font-size: 0.875rem;
    text-align: center;
    padding: 1rem 0;
  }
</style>
