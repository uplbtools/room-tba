<script lang="ts">
  import {
    adminAuthStore,
    additionProposalStore,
    mapToolsStore,
    toastStore,
  } from "@lib/store.svelte";
  import { getAppData } from "@lib/context";
  import SubmitterNameField from "./SubmitterNameField.svelte";
  import {
    resolveSubmitterName,
    publishEntityCreate,
    submitCreateProposal,
    getStoredPendingCreateProposal,
    fetchPublicProposalSummary,
    type ProposalCreateType,
  } from "@lib/proposals/client";
  import {
    ANONYMOUS_SUBMITTER_NAME,
    MAX_SUBMITTER_NOTE_LENGTH,
    validateSubmitterName,
  } from "@constants/proposals";
  import { instantToCampusWallString } from "@lib/event-time";
  import { slugifySegment } from "@lib/site";
  import {
    clearSuggestAdditionDraft,
    readSuggestAdditionDraft,
    scheduleSuggestAdditionDraftSave,
  } from "@lib/contributor-drafts";
  import EntityEditorFormField from "@ui/editor/EntityEditorFormField.svelte";
  import EntityEditorSubmitButton from "@ui/editor/EntityEditorSubmitButton.svelte";
  import ProposalLicenseNote from "@ui/editor/ProposalLicenseNote.svelte";
  import EntityEditorPinRow from "@ui/editor/EntityEditorPinRow.svelte";
  import EntityEditorMessage from "@ui/editor/EntityEditorMessage.svelte";
  import ImageUpload from "@ui/editor/ImageUpload.svelte";
  import Chip from "@ui/ui/Chip.svelte";
  import type { BundledRoomDraft } from "@lib/proposals/create-proposal-validation";
  import {
    parseBundledRooms,
    ProposalValidationError,
    validateBundledRooms,
  } from "@lib/proposals/create-proposal-validation";
  import { PLACE_CATEGORIES, type PlaceCategory } from "@constants/place-categories";
  import {
    ORG_CATEGORIES,
    type OrgCategory,
    orgCategoryLabel,
  } from "@constants/org-categories";
  import { onMount } from "svelte";
  import {
    buildDraftPinPreview,
    draftPinRowLabel,
  } from "@lib/editor/draft-pin-preview";

  type AdditionOption = {
    value: ProposalCreateType;
    label: string;
  };

  let {
    mode = "proposal",
    kindWanted = null,
    onDismiss,
    onRestore,
  }: {
    mode?: "proposal" | "publish";
    /** Already chosen on the way here. */
    kindWanted?: ProposalCreateType | null;
    onDismiss?: () => void;
    onRestore?: () => void;
  } = $props();

  const PROPOSAL_OPTIONS: AdditionOption[] = [
    { value: "create_building", label: "Building" },
    { value: "create_event", label: "Campus event" },
    { value: "create_dorm", label: "Dorm" },
    { value: "create_place", label: "Landmark or establishment" },
    { value: "create_organization", label: "Organization, office, or unit" },
    { value: "create_room", label: "Room" },
    { value: "create_college", label: "College" },
    { value: "create_division", label: "Division" },
  ];

  const PUBLISH_OPTIONS: AdditionOption[] = [
    { value: "create_building", label: "Building" },
    { value: "create_dorm", label: "Dorm" },
    { value: "create_place", label: "Landmark or establishment" },
    { value: "create_organization", label: "Organization, office, or unit" },
    { value: "create_room", label: "Room" },
    { value: "create_college", label: "College" },
    { value: "create_division", label: "Division" },
  ];

  const options = $derived(
    mode === "publish" ? PUBLISH_OPTIONS : PROPOSAL_OPTIONS,
  );
  const isPublish = $derived(mode === "publish");
  /** "Add your org": only the kinds students run. */
  const studentOrg = $derived(kindWanted === "create_organization");
  const STUDENT_KINDS: [OrgCategory, string][] = [
    ["student-org", "Org"],
    ["college-org", "College org"],
    ["student-council", "Council"],
    ["publication", "Publication"],
  ];

  let kind = $state<ProposalCreateType>("create_building");
  let submitterName = $state("");
  let submitterNote = $state("");
  let buildingName = $state("");
  let buildingDirections = $state("");
  let buildingType = $state<"admin" | "non-admin">("non-admin");
  let eventTitle = $state("");
  let eventStartsAt = $state("");
  let eventEndsAt = $state("");
  let eventCategory = $state<
    "tradition" | "fair" | "ceremony" | "sports" | "other"
  >("other");
  let eventImageUrl = $state<string | null>(null);
  let dormName = $state("");
  let dormGender = $state("");
  let placeName = $state("");
  let placeCategory = $state<PlaceCategory>("landmark");
  let placeDescription = $state("");
  let placeHours = $state("");
  let organizationName = $state("");
  let organizationCategory = $state<OrgCategory>("student-org");
  let organizationDescription = $state("");
  let organizationBuildingDraft = $state("");
  let organizationLink = $state("");
  let roomCode = $state("");
  let roomDirections = $state("");
  let roomBuildingDraft = $state("");
  let collegeName = $state("");
  let divisionCollegeDraft = $state("");
  let divisionName = $state("");
  let submitting = $state(false);
  let error = $state<string | null>(null);
  let draftReady = $state(false);
  let pendingBuildingLabel = $state<string | null>(null);
  let bundledRooms = $state<BundledRoomDraft[]>([]);

  const appData = getAppData();
  const colleges = $derived(appData().loaded ? appData().colleges : []);
  const buildings = $derived(
    appData().loaded
      ? [...appData().buildings].sort((a, b) =>
          a.buildingName.localeCompare(b.buildingName),
        )
      : [],
  );

  const roomBuildingNotice = $derived.by(() => {
    if (kind !== "create_room" || isPublish) return null;
    if (pendingBuildingLabel) {
      return `Your building suggestion "${pendingBuildingLabel}" is still waiting for editor review. You can add rooms in that building after it's approved and appears on the map.`;
    }
    if (buildings.length === 0) {
      return "Rooms must belong to a building that's already on the map. Suggest a building first, then come back to add rooms after editors approve it.";
    }
    return "Rooms must belong to a building that's already on the map. Pick one below, or open a building in the side panel and use Suggest a fix on an existing room.";
  });

  const needsPin = $derived(
    kind === "create_building" ||
      kind === "create_dorm" ||
      kind === "create_place" ||
      kind === "create_organization" ||
      kind === "create_event",
  );

  const draftPin = $derived(additionProposalStore.draftPin);
  const draftPinPreview = $derived(additionProposalStore.draftPinPreview);
  const draftPinRowText = $derived(
    draftPinRowLabel(draftPinPreview, Boolean(draftPin)),
  );

  function resetFields(clearPin = true) {
    buildingName = "";
    buildingDirections = "";
    buildingType = "non-admin";
    if (clearPin) additionProposalStore.clearDraftPin();
    eventTitle = "";
    eventStartsAt = "";
    eventEndsAt = "";
    eventCategory = "other";
    eventImageUrl = null;
    dormName = "";
    dormGender = "";
    placeName = "";
    placeCategory = "landmark";
    placeDescription = "";
    placeHours = "";
    organizationName = "";
    organizationCategory = "student-org";
    organizationDescription = "";
    organizationBuildingDraft = "";
    organizationLink = "";
    roomCode = "";
    roomDirections = "";
    roomBuildingDraft = "";
    collegeName = "";
    divisionCollegeDraft = "";
    divisionName = "";
    bundledRooms = [];
    error = null;
  }

  function addBundledRoom() {
    bundledRooms = [...bundledRooms, { roomCode: "", directions: "" }];
  }

  function removeBundledRoom(index: number) {
    bundledRooms = bundledRooms.filter((_, i) => i !== index);
  }

  function snapshotAdditionDraft() {
    return {
      kind,
      buildingName,
      buildingDirections,
      buildingType,
      eventTitle,
      eventStartsAt,
      eventEndsAt,
      eventCategory,
      eventImageUrl,
      dormName,
      dormGender,
      placeName,
      placeCategory,
      placeDescription,
      placeHours,
      organizationName,
      organizationCategory,
      organizationDescription,
      organizationBuildingDraft,
      roomCode,
      roomDirections,
      roomBuildingDraft,
      collegeName,
      divisionCollegeDraft,
      divisionName,
      bundledRooms,
      draftPin: additionProposalStore.draftPin,
    };
  }

  function restoreAdditionDraft() {
    const saved = readSuggestAdditionDraft();
    if (!saved) return;
    kind = saved.kind;
    buildingName = saved.buildingName;
    buildingDirections = saved.buildingDirections;
    buildingType = saved.buildingType;
    eventTitle = saved.eventTitle;
    eventStartsAt = saved.eventStartsAt;
    eventEndsAt = saved.eventEndsAt;
    eventCategory = saved.eventCategory;
    eventImageUrl = saved.eventImageUrl;
    dormName = saved.dormName;
    dormGender = saved.dormGender;
    placeName = saved.placeName ?? "";
    placeCategory = saved.placeCategory ?? "landmark";
    placeDescription = saved.placeDescription ?? "";
    placeHours = saved.placeHours ?? "";
    organizationName = saved.organizationName ?? "";
    organizationCategory = saved.organizationCategory ?? "student-org";
    organizationDescription = saved.organizationDescription ?? "";
    organizationBuildingDraft = saved.organizationBuildingDraft ?? "";
    roomCode = saved.roomCode;
    roomDirections = saved.roomDirections;
    roomBuildingDraft = saved.roomBuildingDraft ?? "";
    collegeName = saved.collegeName;
    divisionCollegeDraft = saved.divisionCollegeDraft;
    divisionName = saved.divisionName;
    bundledRooms = saved.bundledRooms ?? [];
    if (saved.draftPin) {
      additionProposalStore.setDraftPin(saved.draftPin);
    }
  }

  async function refreshPendingCreateProposal() {
    pendingBuildingLabel = null;

    if (isPublish) return;

    if (kind === "create_room") {
      const pendingBuilding = getStoredPendingCreateProposal("create_building");
      if (!pendingBuilding) return;
      const summary = await fetchPublicProposalSummary(pendingBuilding.id);
      pendingBuildingLabel = summary?.entityLabel ?? "New building";
    }
  }

  onMount(() => {
    if (!isPublish) restoreAdditionDraft();
    // A place draft can also be a building or dorm, picked in the form.
    if (
      kindWanted &&
      !(kindWanted === "create_place" && buildingName + dormName)
    ) {
      kind = kindWanted;
    }
    draftReady = true;
    void refreshPendingCreateProposal();
  });

  $effect(() => {
    if (isPublish || !draftReady) return;
    kind;
    void refreshPendingCreateProposal();
  });

  $effect(() => {
    if (isPublish || !draftReady || typeof localStorage === "undefined") return;
    kind;
    buildingName;
    buildingDirections;
    buildingType;
    eventTitle;
    eventStartsAt;
    eventEndsAt;
    eventCategory;
    eventImageUrl;
    dormName;
    dormGender;
    placeName;
    placeCategory;
    placeDescription;
    placeHours;
    organizationName;
    organizationCategory;
    organizationDescription;
    organizationBuildingDraft;
    roomCode;
    roomDirections;
    roomBuildingDraft;
    collegeName;
    divisionCollegeDraft;
    divisionName;
    bundledRooms;
    additionProposalStore.draftPin;
    scheduleSuggestAdditionDraftSave(snapshotAdditionDraft);
  });

  $effect(() => {
    if (!draftReady) return;
    if (!needsPin) {
      additionProposalStore.setDraftPinPreview(null);
      return;
    }
    additionProposalStore.setDraftPinPreview(
      buildDraftPinPreview({
        kind,
        buildingName,
        dormName,
        placeName,
        placeCategory,
        organizationName,
        organizationCategory,
        eventTitle,
        eventStartsAt,
        eventImageUrl,
      }),
    );
  });

  function dismissHost() {
    onDismiss?.();
  }

  function restoreHost() {
    onRestore?.();
  }

  const pickPinBlockedMessage =
    "Add a name first, then pick its spot on the map.";

  function blockPickOnMap(message = pickPinBlockedMessage) {
    error = message;
    toastStore.show(message, "error");
  }

  async function pickOnMap() {
    error = null;
    // Require basic identity before dropping a pin so the map interaction has
    // context and the user doesn't place a pin for an empty form (#283).
    if (kind === "create_building" && !buildingName.trim()) {
      blockPickOnMap();
      return;
    }
    if (kind === "create_event" && !eventTitle.trim()) {
      blockPickOnMap();
      return;
    }
    if (kind === "create_dorm" && !dormName.trim()) {
      blockPickOnMap();
      return;
    }
    if (kind === "create_place" && !placeName.trim()) {
      blockPickOnMap();
      return;
    }
    if (kind === "create_organization" && !organizationName.trim()) {
      blockPickOnMap();
      return;
    }
    dismissHost();
    try {
      await additionProposalStore.requestMapPin();
    } catch {
      // cancelled
    } finally {
      restoreHost();
    }
  }

  function campusTimestamp(value: string) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return instantToCampusWallString(date);
  }

  function buildPatch(): Record<string, unknown> {
    switch (kind) {
      case "create_building": {
        const rooms = bundledRooms
          .map((room) => ({
            roomCode: room.roomCode.trim(),
            directions: room.directions.trim() || null,
          }))
          .filter((room) => room.roomCode);
        return {
          buildingName: buildingName.trim(),
          directions: buildingDirections.trim(),
          buildingType,
          lat: draftPin?.lat,
          lon: draftPin?.lon,
          ...(rooms.length > 0 ? { rooms } : {}),
        };
      }
      case "create_event": {
        const title = eventTitle.trim();
        return {
          slug: `${slugifySegment(title || "event")}-${Date.now()}`,
          title,
          startsAt: campusTimestamp(eventStartsAt),
          endsAt: campusTimestamp(eventEndsAt),
          category: eventCategory,
          recurrence: "none",
          isActive: true,
          includeInSeo: true,
          imageUrl: eventImageUrl,
          locations: draftPin
            ? [
                {
                  anchorType: "custom",
                  buildingId: null,
                  dormId: null,
                  label: "Event marker",
                  lat: draftPin.lat,
                  lon: draftPin.lon,
                  isPrimary: true,
                  sortOrder: 0,
                },
              ]
            : [],
          routes: [],
        };
      }
      case "create_dorm":
        return {
          dormName: dormName.trim(),
          // Blank stays null: an unknown policy is not a co-ed one.
          gender: dormGender.trim() || null,
          lat: draftPin?.lat ?? null,
          lon: draftPin?.lon ?? null,
        };
      case "create_place":
        return {
          name: placeName.trim(),
          category: placeCategory,
          description: placeDescription.trim() || null,
          hours: placeHours.trim() || null,
          lat: draftPin?.lat ?? null,
          lon: draftPin?.lon ?? null,
        };
      case "create_organization":
        return {
          name: organizationName.trim(),
          category: organizationCategory,
          description: organizationDescription.trim() || null,
          buildingId:
            organizationBuildingDraft === ""
              ? null
              : Number(organizationBuildingDraft),
          ...(organizationLink.trim()
            ? {
                [/facebook\.com|fb\.com/i.test(organizationLink)
                  ? "facebookLink"
                  : "websiteLink"]: organizationLink.trim(),
              }
            : {}),
          lat: draftPin?.lat ?? null,
          lon: draftPin?.lon ?? null,
        };
      case "create_room":
        return {
          roomCode: roomCode.trim(),
          directions: roomDirections.trim() || null,
          buildingId: Number(roomBuildingDraft),
        };
      case "create_college":
        return { collegeName: collegeName.trim() };
      case "create_division":
        return {
          divisionName: divisionName.trim(),
          collegeId:
            divisionCollegeDraft === "" ? null : Number(divisionCollegeDraft),
        };
    }
  }

  // The contributor name is optional and asked last (Jakob audit, micro 15):
  // blank submits as Anonymous; a typed name still has to be a usable credit.
  function contributorName() {
    return (
      resolveSubmitterName({
        displayName: adminAuthStore.displayName,
        username: adminAuthStore.username,
        draftName: submitterName,
      }) || ANONYMOUS_SUBMITTER_NAME
    );
  }

  async function submit() {
    error = null;
    if (!isPublish) {
      const validation = validateSubmitterName(contributorName());
      if (!validation.ok) {
        error = validation.error;
        return;
      }
    }
    const inBuilding =
      kind === "create_organization" && organizationBuildingDraft !== "";
    if (needsPin && !draftPin && !inBuilding) {
      error = "Pick a map location first.";
      return;
    }
    if (kind === "create_building" && !buildingName.trim()) {
      error = "Building name is required.";
      return;
    }
    if (kind === "create_room" && !roomCode.trim()) {
      error = "Room code is required.";
      return;
    }
    if (kind === "create_room") {
      const buildingId = Number(roomBuildingDraft);
      if (!Number.isInteger(buildingId) || buildingId < 1) {
        error = "Pick the building this room belongs to.";
        return;
      }
    }
    if (kind === "create_dorm" && !dormName.trim()) {
      error = "Dorm name is required.";
      return;
    }
    if (kind === "create_place" && !placeName.trim()) {
      error = "Place name is required.";
      return;
    }
    if (kind === "create_organization" && !organizationName.trim()) {
      error = "Organization, office, or unit name is required.";
      return;
    }
    if (kind === "create_college" && !collegeName.trim()) {
      error = "College name is required.";
      return;
    }
    if (kind === "create_division" && !divisionName.trim()) {
      error = "Division name is required.";
      return;
    }

    submitting = true;
    try {
      const patch = buildPatch();
      if (kind === "create_building" && !isPublish) {
        try {
          validateBundledRooms(parseBundledRooms(patch));
        } catch (err) {
          error =
            err instanceof ProposalValidationError
              ? err.message
              : "Check the room list and try again.";
          return;
        }
      }
      if (isPublish) {
        const result = await publishEntityCreate(kind, patch);
        if (!result.ok) {
          error = result.error ?? "Couldn't create entry.";
          return;
        }
        toastStore.show(
          `${options.find((o) => o.value === kind)?.label ?? "Entry"} created.`,
          "success",
        );
        clearSuggestAdditionDraft();
        resetFields();
        dismissHost();
        return;
      }

      const name = contributorName();
      const pendingCreate = getStoredPendingCreateProposal(kind);
      const result = await submitCreateProposal({
        entityType: kind,
        patch,
        submitterName: name,
        submitterNote,
        proposalId:
          pendingCreate?.status === "needs_changes" ? pendingCreate.id : null,
      });
      if (!result.ok) {
        error = result.error ?? "Couldn't submit proposal.";
        return;
      }
      clearSuggestAdditionDraft();
      resetFields();
      dismissHost();
      mapToolsStore.show("sent");
    } finally {
      submitting = false;
    }
  }
</script>

{#snippet pinRow()}
  <EntityEditorPinRow
    label={draftPinRowText}
    pickLabel={draftPin ? "Move pin" : "Pick on map"}
    disabled={submitting}
    onclick={pickOnMap}
  />
{/snippet}

<section
  class="entity-editor addition-panel"
  class:contributor-form={!isPublish}
  aria-label={isPublish ? "Add to campus map" : "Propose a campus addition"}
>
  {#if !kindWanted || kindWanted === "create_place"}
  <EntityEditorFormField
    label="What are you adding?"
    inputId="addition-kind-select"
  >
    {#snippet control()}
      <select
        id="addition-kind-select"
        bind:value={kind}
        onchange={() => {
          resetFields();
        }}
      >
        {#each options as option (option.value)}
          <option value={option.value}>{option.label}</option>
        {/each}
      </select>
    {/snippet}
  </EntityEditorFormField>
  {/if}

  <div class="field-group">
    {#if kind === "create_building"}
      <EntityEditorFormField
        label="What's it called?"
        inputId="addition-building-name"
        hint="The name people use on campus."
      >
        {#snippet control()}
          <input
            id="addition-building-name"
            bind:value={buildingName}
            maxlength="100"
            placeholder="Like Gonzaga Hall"
          />
        {/snippet}
      </EntityEditorFormField>
      {@render pinRow()}
      <EntityEditorFormField
        label="How do you find it?"
        inputId="addition-building-directions"
        hint="Floor, nearby landmarks, or anything that helps someone get there."
      >
        {#snippet control()}
          <textarea
            id="addition-building-directions"
            bind:value={buildingDirections}
            rows="2"
            placeholder="Near the main entrance, past the lobby…"></textarea>
        {/snippet}
      </EntityEditorFormField>
      <EntityEditorFormField
        label="Who uses this building?"
        inputId="addition-building-type"
      >
        {#snippet control()}
          <select id="addition-building-type" bind:value={buildingType}>
            <option value="non-admin">Student-facing</option>
            <option value="admin">Admin / offices</option>
          </select>
        {/snippet}
      </EntityEditorFormField>
      {#if !isPublish}
        <div class="bundled-rooms">
          <p class="bundled-rooms__lead">
            Rooms in this building (optional). Add them here if the building is
            not on the map yet. They go live when editors approve the building.
          </p>
          {#each bundledRooms as room, index (index)}
            <div class="bundled-rooms__row">
              <EntityEditorFormField
                label="Room code"
                inputId={`addition-bundled-room-code-${index}`}
              >
                {#snippet control()}
                  <input
                    id={`addition-bundled-room-code-${index}`}
                    bind:value={room.roomCode}
                    maxlength="80"
                    placeholder="Like 301"
                  />
                {/snippet}
              </EntityEditorFormField>
              <EntityEditorFormField
                label="Directions"
                inputId={`addition-bundled-room-directions-${index}`}
              >
                {#snippet control()}
                  <input
                    id={`addition-bundled-room-directions-${index}`}
                    bind:value={room.directions}
                    maxlength="200"
                    placeholder="Optional"
                  />
                {/snippet}
              </EntityEditorFormField>
              <button
                type="button"
                class="bundled-rooms__remove"
                onclick={() => removeBundledRoom(index)}
              >
                Remove
              </button>
            </div>
          {/each}
          <button
            type="button"
            class="bundled-rooms__add"
            onclick={addBundledRoom}
          >
            Add room
          </button>
        </div>
      {/if}
    {:else if kind === "create_event"}
      <EntityEditorFormField
        label="What's the event called?"
        inputId="addition-event-title"
      >
        {#snippet control()}
          <input
            id="addition-event-title"
            bind:value={eventTitle}
            maxlength="200"
            placeholder="Like Lantern Parade"
          />
        {/snippet}
      </EntityEditorFormField>
      {@render pinRow()}
      <EntityEditorFormField
        label="When does it start?"
        inputId="addition-event-starts"
      >
        {#snippet control()}
          <input
            id="addition-event-starts"
            type="datetime-local"
            bind:value={eventStartsAt}
          />
        {/snippet}
      </EntityEditorFormField>
      <EntityEditorFormField
        label="When does it wrap up?"
        inputId="addition-event-ends"
      >
        {#snippet control()}
          <input
            id="addition-event-ends"
            type="datetime-local"
            bind:value={eventEndsAt}
          />
        {/snippet}
      </EntityEditorFormField>
      <EntityEditorFormField
        label="What kind of event?"
        inputId="addition-event-category"
      >
        {#snippet control()}
          <select id="addition-event-category" bind:value={eventCategory}>
            <option value="tradition">Tradition</option>
            <option value="fair">Fair</option>
            <option value="ceremony">Ceremony</option>
            <option value="sports">Sports</option>
            <option value="other">Other</option>
          </select>
        {/snippet}
      </EntityEditorFormField>
      {#if adminAuthStore.isLoggedIn}
        <ImageUpload
          inputId="addition-event-image"
          label="Event image (optional)"
          prefix={`events/${slugifySegment(eventTitle.trim() || "event")}`}
          bind:value={eventImageUrl}
          disabled={submitting}
        />
      {/if}
    {:else if kind === "create_dorm"}
      <EntityEditorFormField
        label="What's the dorm called?"
        inputId="addition-dorm-name"
      >
        {#snippet control()}
          <input
            id="addition-dorm-name"
            bind:value={dormName}
            maxlength="120"
            placeholder="Like Eliazo Hall"
          />
        {/snippet}
      </EntityEditorFormField>
      {@render pinRow()}
      <EntityEditorFormField
        label="Who can live here?"
        inputId="addition-dorm-gender"
        hint="Coed, women only, men only. Leave blank if you're not sure."
      >
        {#snippet control()}
          <input
            id="addition-dorm-gender"
            bind:value={dormGender}
            maxlength="40"
            placeholder="Like coed"
          />
        {/snippet}
      </EntityEditorFormField>
    {:else if kind === "create_place"}
      <EntityEditorFormField
        label="What's it called?"
        inputId="addition-place-name"
        hint="Use the name people see on campus."
      >
        {#snippet control()}
          <input
            id="addition-place-name"
            bind:value={placeName}
            maxlength="120"
            placeholder="Like But First Coffee"
          />
        {/snippet}
      </EntityEditorFormField>
      {@render pinRow()}
      <EntityEditorFormField
        label="What kind of place?"
        inputId="addition-place-category"
      >
        {#snippet control()}
          <select id="addition-place-category" bind:value={placeCategory}>
            {#each PLACE_CATEGORIES as category}
              <option value={category}>{category === "food"
                ? "Service / establishment (food)"
                : category === "service"
                  ? "Service / establishment"
                  : category === "transport"
                    ? "Service / establishment (transport)"
                    : category === "tourist-spot"
                      ? "Landmark (tourist spot)"
                      : "Landmark"}</option>
            {/each}
          </select>
        {/snippet}
      </EntityEditorFormField>
      <EntityEditorFormField
        label="What should people know?"
        inputId="addition-place-description"
        hint="Optional details that help someone recognize or find it."
      >
        {#snippet control()}
          <textarea
            id="addition-place-description"
            bind:value={placeDescription}
            rows="2"
            placeholder="Near the main entrance…"></textarea>
        {/snippet}
      </EntityEditorFormField>
      <EntityEditorFormField label="Hours" inputId="addition-place-hours">
        {#snippet control()}
          <input
            id="addition-place-hours"
            bind:value={placeHours}
            maxlength="120"
            placeholder="Optional"
          />
        {/snippet}
      </EntityEditorFormField>
    {:else if kind === "create_organization"}
      <EntityEditorFormField
        label="What's it called?"
        inputId="addition-organization-name"
      >
        {#snippet control()}
          <input
            id="addition-organization-name"
            bind:value={organizationName}
            maxlength="160"
            placeholder={studentOrg
              ? "Your org’s full name"
              : "Like Office of the University Registrar"}
          />
        {/snippet}
      </EntityEditorFormField>
      {#if !studentOrg}{@render pinRow()}{/if}
      {#if studentOrg}
        <fieldset>
          <legend>What kind?</legend>
          <div class="chips">
            {#each STUDENT_KINDS as [category, label] (category)}
              <Chip
                active={organizationCategory === category}
                onclick={() => (organizationCategory = category)}
              >
                {label}
              </Chip>
            {/each}
          </div>
        </fieldset>
      {:else}
      <EntityEditorFormField label="What kind of entry?" inputId="addition-organization-category">
        {#snippet control()}
          <select
            id="addition-organization-category"
            bind:value={organizationCategory}
          >
            {#each ORG_CATEGORIES as category}
              <option value={category}>{orgCategoryLabel(category)}</option>
            {/each}
          </select>
        {/snippet}
      </EntityEditorFormField>
      {/if}
      <EntityEditorFormField
        label={studentOrg ? "Tambayan" : "Host building"}
        inputId="addition-organization-building"
        hint={studentOrg
          ? "Pick its building here, or a spot on the map."
          : "Optional. Choose the building where it's based."}
      >
        {#snippet control()}
          <select
            id="addition-organization-building"
            bind:value={organizationBuildingDraft}
          >
            <option value="">No building selected</option>
            {#each buildings as building (building.id)}
              <option value={String(building.id)}>{building.buildingName}</option>
            {/each}
          </select>
        {/snippet}
      </EntityEditorFormField>
      {#if studentOrg}{@render pinRow()}{/if}
      <EntityEditorFormField
        label="What should people know?"
        inputId="addition-organization-description"
      >
        {#snippet control()}
          <textarea
            id="addition-organization-description"
            bind:value={organizationDescription}
            rows="2"
            placeholder="Optional description or location detail."></textarea>
        {/snippet}
      </EntityEditorFormField>
      <EntityEditorFormField
        label="Link (optional)"
        inputId="addition-organization-link"
      >
        {#snippet control()}
          <input
            id="addition-organization-link"
            type="url"
            bind:value={organizationLink}
            maxlength="300"
            placeholder="Facebook page or website"
          />
        {/snippet}
      </EntityEditorFormField>
    {:else if kind === "create_room"}
      {#if roomBuildingNotice}
        <EntityEditorMessage variant="pending" message={roomBuildingNotice} />
      {/if}
      <EntityEditorFormField
        label="Which building is it in?"
        inputId="addition-room-building"
        hint="Only buildings already on the map appear here."
      >
        {#snippet control()}
          <select
            id="addition-room-building"
            bind:value={roomBuildingDraft}
            disabled={buildings.length === 0}
          >
            <option value="">
              {buildings.length === 0
                ? "No buildings on the map yet"
                : "Select a building"}
            </option>
            {#each buildings as building (building.id)}
              <option value={String(building.id)}>{building.buildingName}</option>
            {/each}
          </select>
        {/snippet}
      </EntityEditorFormField>
      <EntityEditorFormField
        label="Room number or code"
        inputId="addition-room-code"
        hint="As you'd tell a friend where to meet."
      >
        {#snippet control()}
          <input
            id="addition-room-code"
            bind:value={roomCode}
            maxlength="80"
            placeholder="Like 301 or A-12"
          />
        {/snippet}
      </EntityEditorFormField>
      <EntityEditorFormField
        label="How do you get there?"
        inputId="addition-room-directions"
        hint="Optional. Add stairs, wing, or landmarks."
      >
        {#snippet control()}
          <textarea
            id="addition-room-directions"
            bind:value={roomDirections}
            rows="2"
            placeholder="Third floor, left wing…"></textarea>
        {/snippet}
      </EntityEditorFormField>
    {:else if kind === "create_college"}
      <EntityEditorFormField
        label="College name"
        inputId="addition-college-name"
        hint="The official name as students know it."
      >
        {#snippet control()}
          <input
            id="addition-college-name"
            bind:value={collegeName}
            maxlength="100"
            placeholder="Like College of Science"
          />
        {/snippet}
      </EntityEditorFormField>
    {:else if kind === "create_division"}
      <EntityEditorFormField
        label="Division name"
        inputId="addition-division-name"
      >
        {#snippet control()}
          <input
            id="addition-division-name"
            bind:value={divisionName}
            maxlength="100"
            placeholder="Like Department of Physics"
          />
        {/snippet}
      </EntityEditorFormField>
      <EntityEditorFormField
        label="Part of which college?"
        inputId="addition-division-college"
      >
        {#snippet control()}
          <select
            id="addition-division-college"
            bind:value={divisionCollegeDraft}
          >
            <option value="">No college</option>
            {#each colleges as college (college.id)}
              <option value={String(college.id)}>{college.collegeName}</option>
            {/each}
          </select>
        {/snippet}
      </EntityEditorFormField>
    {/if}
  </div>

  {#if !isPublish}
    <EntityEditorFormField
      label="Note to reviewer (optional)"
      inputId="suggest-addition-note"
      hint="Only editors see it. Say how you know, or anything that helps."
    >
      {#snippet control()}
        <textarea
          id="suggest-addition-note"
          rows="2"
          maxlength={MAX_SUBMITTER_NOTE_LENGTH}
          bind:value={submitterNote}
          aria-describedby="suggest-addition-note-hint"
        ></textarea>
      {/snippet}
    </EntityEditorFormField>
  {/if}

  {#if !isPublish && !adminAuthStore.isLoggedIn}
    <SubmitterNameField
      id="suggest-addition-submitter-name"
      bind:value={submitterName}
      optional
    />
  {/if}

  {#if error}
    <EntityEditorMessage variant="error" message={error} />
  {/if}

  <EntityEditorSubmitButton
    label={isPublish ? "Create now" : "Send for review"}
    savingLabel={isPublish ? "Creating…" : "Sending…"}
    saving={submitting}
    variant="primary"
    onclick={submit}
  />
  {#if !isPublish}
    <ProposalLicenseNote />
  {/if}
</section>

<style>
  @import "./editor/entity-editor.css";

  .addition-panel {
    max-height: none;
    overflow: visible;
  }

  legend {
    margin-bottom: 0.5rem;
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.3;
  }

  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .bundled-rooms {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    margin-top: 0.25rem;
  }

  .bundled-rooms__lead {
    margin: 0;
    font-size: 0.85rem;
    line-height: 1.35;
    color: var(--text-muted, var(--theme-text-muted, #64748b));
  }

  .bundled-rooms__row {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    padding: 0.5rem;
    border: 1px dashed var(--border-subtle, var(--theme-border, #e2e8f0));
    border-radius: 0.5rem;
  }

  .bundled-rooms__remove,
  .bundled-rooms__add {
    align-self: flex-start;
    font-size: 0.85rem;
    padding: 0.25rem 0.5rem;
    border-radius: 0.35rem;
    border: 1px solid var(--border-subtle, var(--theme-border, #e2e8f0));
    background: transparent;
    cursor: pointer;
  }

  .bundled-rooms__add {
    font-weight: 600;
  }

  .bundled-rooms__remove:hover,
  .bundled-rooms__add:hover {
    background-color: hsla(0, 0%, 0%, 0.08);
  }
</style>
