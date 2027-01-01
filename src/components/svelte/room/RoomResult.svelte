<script lang="ts">
  import { suggest } from "@lib/suggest";
  import EntityActionScroll from "@ui/controls/EntityActionScroll.svelte";
  import EntitySkeleton from "@ui/EntitySkeleton.svelte";
  import { onMount } from "svelte";
  import {
    adminAuthStore,
    building3DStore,
    currentRoom,
    modalStore,
    queryStore,
    roomClassesStore,
    sidePanelStore,
    termStore,
    toastStore,
  } from "@lib/store.svelte";
  import {
    getStoredProposalForEntity,
    mergeEntityRooms,
    persistEntityChange,
  } from "@lib/proposals/client";
  import { handlePersistEntityResult } from "@lib/editor/handle-persist-result";
  import {
    clearEntityContributorDraft,
    readEntityContributorDraft,
    scheduleEntityContributorDraftSave,
  } from "@lib/contributor-drafts";
  import { getAppData } from "@lib/context";
  import EntityGoogleMapsLink from "../controls/EntityGoogleMapsLink.svelte";
  import EntityPrintableMapLink from "../controls/EntityPrintableMapLink.svelte";
  import EntityDirectionsChip from "../controls/EntityDirectionsChip.svelte";
  import EntityEditorToggle from "@ui/editor/EntityEditorToggle.svelte";
  import EntityEditorPanel from "@ui/editor/EntityEditorPanel.svelte";
  import EntityEditorField from "@ui/editor/EntityEditorField.svelte";
  import ImageUpload from "@ui/editor/ImageUpload.svelte";
  import { fieldSaveActionLabel } from "@lib/editor/field-action-label";
  import { entityEditorSavedMessage } from "@lib/editor/field-action-label";
  import EntityShareButton from "../controls/EntityShareButton.svelte";
  import EntitySaveButton from "../controls/EntitySaveButton.svelte";
  import PlaceSheetHeader from "../controls/PlaceSheetHeader.svelte";
  import { expandCampusAbbreviations } from "@lib/place-facts";
  import EntityLastUpdated from "../EntityLastUpdated.svelte";
  import MapChromeActionChip from "../map-chrome/MapChromeActionChip.svelte";
  import { getRoomShareUrl } from "@lib/share-links";
  import { fetchFinalExams, FINALS_SCOPE_NOTE } from "@lib/final-exams";
  import {
    ROOM_CATEGORIES,
    ROOM_CATEGORY_LABELS,
    roomCategoryLabel,
  } from "@constants/room-categories";
  import type { FinalExamRow, RoomData } from "@lib/types";
  import RoomSchedule from "./RoomSchedule.svelte";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import Button from "@ui/ui/Button.svelte";
  import Notice from "@ui/ui/Notice.svelte";
  import { floorName, roomStatus } from "@lib/room-day";
  import { isDateWithinTerm } from "@lib/term-calendar";
  import FinalExamsList from "./FinalExamsList.svelte";
  import FollowPrompt from "@ui/community/FollowPrompt.svelte";
  import TermSelector from "@ui/TermSelector.svelte";
  import BuildingResult from "@ui/controls/BuildingResult.svelte";

  type RoomEditableField =
    | "roomCode"
    | "directions"
    | "buildingId"
    | "collegeId"
    | "divisionId"
    | "imageUrl"
    | "category";

  const appData = getAppData();
  const app = $derived(appData());
  const buildings = $derived(app.loaded ? app.buildings : []);
  const colleges = $derived(app.loaded ? app.colleges : []);
  const divisions = $derived(app.loaded ? app.divisions : []);

  const fieldLabels: Record<RoomEditableField, string> = {
    roomCode: "Room code",
    directions: "Room directions",
    buildingId: "Building",
    collegeId: "College",
    divisionId: "Division",
    imageUrl: "Room photo",
    category: "Room category",
  };

  let draftRoomId = $state<number | null>(null);
  let draftVersion = $state<number | null>(null);
  let codeDraft = $state("");
  let directionsDraft = $state("");
  let buildingDraft = $state("");
  let collegeDraft = $state("");
  let divisionDraft = $state("");
  let imageDraft = $state<string | null>(null);
  let categoryDraft = $state("");
  let savingField = $state<RoomEditableField | null>(null);
  let savedField = $state<RoomEditableField | null>(null);
  let fieldError = $state<string | null>(null);
  let editing = $state(false);
  let submitterNameDraft = $state("");
  let submitterNoteDraft = $state("");
  let proposalStatus = $state<string | null>(null);
  let activeProposalId = $state<number | null>(null);
  let mergePrompt = $state<{
    candidate: RoomData;
    attemptedName: string;
    sourceVersion: number;
  } | null>(null);
  let mergingRooms = $state(false);
  const canPublish = $derived(adminAuthStore.canPublish);
  const roomShareUrl = $derived(
    currentRoom.value ? getRoomShareUrl(currentRoom.value) : "",
  );
  const activeTermLabel = $derived(termStore.activeTerm?.label ?? null);

  let finalExams = $state<FinalExamRow[]>([]);
  let finalExamsLoading = $state(false);
  let finalExamsRequestKey = $state<string | null>(null);

  onMount(() => {
    termStore.init();
  });

  $effect(() => {
    const code = currentRoom.value?.code;
    const termId = termStore.activeTermId;
    if (!code) {
      roomClassesStore.clear();
      return;
    }
    void roomClassesStore.load(code, termId);
  });

  $effect(() => {
    const code = currentRoom.value?.code;
    const termId = termStore.activeTermId;
    if (!code || termId == null) {
      finalExams = [];
      finalExamsLoading = false;
      return;
    }

    const key = `${code}::${termId}`;
    finalExamsRequestKey = key;
    finalExamsLoading = true;

    void fetchFinalExams({ roomCode: code, termId }).then((rows) => {
      if (finalExamsRequestKey !== key) return;
      finalExams = rows;
      finalExamsLoading = false;
    });
  });

  $effect(() => {
    const room = currentRoom.value;
    if (!room) return;
    if (draftRoomId === room.id && draftVersion === room.version) return;

    draftRoomId = room.id;
    draftVersion = room.version;
    codeDraft = room.code;
    directionsDraft = room.directions ?? "";
    buildingDraft = room.buildingId === null ? "" : String(room.buildingId);
    collegeDraft = room.collegeId === null ? "" : String(room.collegeId);
    divisionDraft = room.divisionId === null ? "" : String(room.divisionId);
    imageDraft = room.imageUrl ?? null;
    categoryDraft = room.category ?? "";
    savedField = null;
    fieldError = null;
    mergePrompt = null;
    proposalStatus = null;
    const stored = getStoredProposalForEntity("room", room.id);
    activeProposalId = stored?.id ?? null;
    if (stored) proposalStatus = stored.status;

    if (!canPublish) {
      const saved = readEntityContributorDraft("room", room.id);
      if (saved) {
        // if (saved.editing) editing = true;
        if (typeof saved.fields.codeDraft === "string") {
          codeDraft = saved.fields.codeDraft;
        }
        if (typeof saved.fields.directionsDraft === "string") {
          directionsDraft = saved.fields.directionsDraft;
        }
        if (typeof saved.fields.buildingDraft === "string") {
          buildingDraft = saved.fields.buildingDraft;
        }
        if (typeof saved.fields.collegeDraft === "string") {
          collegeDraft = saved.fields.collegeDraft;
        }
        if (typeof saved.fields.divisionDraft === "string") {
          divisionDraft = saved.fields.divisionDraft;
        }
      }
    }
  });

  $effect(() => {
    const room = currentRoom.value;
    if (canPublish || !editing || !room) return;
    scheduleEntityContributorDraftSave("room", room.id, () => ({
      editing: true,
      fields: {
        codeDraft,
        directionsDraft,
        buildingDraft,
        collegeDraft,
        divisionDraft,
      },
    }));
  });

  function fieldLabel(field: RoomEditableField) {
    return fieldLabels[field];
  }

  function selectValueToId(value: string) {
    return value === "" ? null : Number(value);
  }

  function syncRoomFromServer(room: RoomData) {
    currentRoom.setRoom(room);
    queryStore.hydrateQuery({
      type: "result",
      category: "room",
      value: room.code,
    });
  }

  async function saveField(field: RoomEditableField) {
    const room = currentRoom.value;
    if (!room) return;

    const body: {
      version: number;
      roomCode?: string;
      directions?: string | null;
      buildingId?: number | null;
      collegeId?: number | null;
      divisionId?: number | null;
      imageUrl?: string | null;
      category?: string | null;
    } = { version: room.version };

    if (field === "roomCode") {
      const trimmedCode = codeDraft.trim();
      if (trimmedCode.length === 0) {
        fieldError = `${room.code} room code can't be empty.`;
        return;
      }
      body.roomCode = trimmedCode;
    } else if (field === "directions") {
      body.directions = directionsDraft.trim() || null;
    } else if (field === "buildingId") {
      body.buildingId = selectValueToId(buildingDraft);
    } else if (field === "collegeId") {
      body.collegeId = selectValueToId(collegeDraft);
    } else if (field === "divisionId") {
      body.divisionId = selectValueToId(divisionDraft);
    } else if (field === "imageUrl") {
      body.imageUrl = imageDraft || null;
    } else if (field === "category") {
      body.category = categoryDraft || null;
    }

    savingField = field;
    savedField = null;
    fieldError = null;
    mergePrompt = null;

    try {
      const { version: _version, ...patch } = body;
      const result = await persistEntityChange({
        entityType: "room",
        entityId: room.id,
        baseVersion: room.version,
        patch,
        entityLabel: room.code,
        canPublish,
        submitterName:
          adminAuthStore.displayName ??
          adminAuthStore.username ??
          submitterNameDraft,
        submitterNote: submitterNoteDraft,
        proposalId: activeProposalId,
      });

      const outcome = handlePersistEntityResult<RoomData>(result, {
        syncFromServer: syncRoomFromServer,
        fallbackError: `${room.code} ${fieldLabel(field)} couldn't be saved.`,
      });

      if (outcome.error) {
        if (outcome.mergeCandidate && field === "roomCode") {
          mergePrompt = {
            candidate: outcome.mergeCandidate as RoomData,
            attemptedName: outcome.attemptedName ?? codeDraft.trim(),
            sourceVersion: room.version,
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
        clearEntityContributorDraft("room", room.id);
        toastStore.show(
          `Suggestion for ${room.code} submitted for review.`,
          "success",
        );
      }
      savedField = field;
      setTimeout(() => {
        if (savedField === field) savedField = null;
      }, 1800);
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Network error";
      fieldError = `${room.code} ${fieldLabel(field)} failed to save (${reason}).`;
    } finally {
      savingField = null;
    }
  }

  function dismissMergePrompt() {
    mergePrompt = null;
    const room = currentRoom.value;
    if (room) codeDraft = room.code;
  }

  async function confirmRoomMerge() {
    const room = currentRoom.value;
    if (!room || !mergePrompt) return;

    mergingRooms = true;
    fieldError = null;

    try {
      const result = await mergeEntityRooms({
        sourceRoomId: room.id,
        targetRoomId: mergePrompt.candidate.id,
        sourceVersion: mergePrompt.sourceVersion,
        preferredRoomCode: mergePrompt.attemptedName,
      });

      if (!result.ok) {
        if (result.latest) syncRoomFromServer(result.latest);
        fieldError =
          result.error ??
          `${room.code} couldn't be merged into ${mergePrompt.candidate.code}.`;
        return;
      }

      if (result.room) {
        syncRoomFromServer(result.room);
        toastStore.show(
          `Merged ${room.code} into ${result.room.code}.`,
          "success",
        );
      }
      mergePrompt = null;
      editing = false;
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Network error";
      fieldError = `${room.code} merge failed (${reason}).`;
    } finally {
      mergingRooms = false;
    }
  }

  function mergeCandidateLabel(candidate: RoomData) {
    const building = candidate.building?.name;
    return building ? `${candidate.code} (${building})` : candidate.code;
  }

  const parentBuilding = $derived.by(() => {
    const room = currentRoom.value;
    if (!room) return null;

    if (room.building?.name) {
      return room.building;
    }

    if (room.buildingId === null) return null;

    const building = buildings.find((item) => item.id === room.buildingId);
    if (!building) return null;

    return {
      name: building.buildingName,
      lat: building.lat,
      lon: building.lon,
      directions: building.directions,
    };
  });

  function openBuildingResult() {
    const buildingName = parentBuilding?.name;
    if (!buildingName) return;
    queryStore.updateQuery({
      type: "result",
      category: "building",
      value: buildingName,
    });
    sidePanelStore.openPanel({
      type: "search-result",
      component: BuildingResult,
    });
  }

  const allFieldsUnchanged = $derived.by(() => {
    const room = currentRoom.value;
    if (!room) return true;
    return (
      codeDraft.trim() === room.code &&
      directionsDraft.trim() === (room.directions ?? "") &&
      buildingDraft === String(room.buildingId ?? "") &&
      collegeDraft === String(room.collegeId ?? "") &&
      divisionDraft === String(room.divisionId ?? "") &&
      categoryDraft === (room.category ?? "")
    );
  });

  async function submitAllChanges() {
    const room = currentRoom.value;
    if (!room || allFieldsUnchanged) return;

    const patch: Record<string, unknown> = {};
    if (codeDraft.trim() !== room.code) {
      const trimmedCode = codeDraft.trim();
      if (trimmedCode.length === 0) {
        fieldError = `${room.code} room code can't be empty.`;
        return;
      }
      patch.roomCode = trimmedCode;
    }
    if (directionsDraft.trim() !== (room.directions ?? "")) {
      patch.directions = directionsDraft.trim() || null;
    }
    if (buildingDraft !== String(room.buildingId ?? "")) {
      patch.buildingId = selectValueToId(buildingDraft);
    }
    if (collegeDraft !== String(room.collegeId ?? "")) {
      patch.collegeId = selectValueToId(collegeDraft);
    }
    if (divisionDraft !== String(room.divisionId ?? "")) {
      patch.divisionId = selectValueToId(divisionDraft);
    }
    if (categoryDraft !== (room.category ?? "")) {
      patch.category = categoryDraft || null;
    }

    savingField = "roomCode" as RoomEditableField;
    savedField = null;
    fieldError = null;
    mergePrompt = null;

    try {
      const result = await persistEntityChange({
        entityType: "room",
        entityId: room.id,
        baseVersion: room.version,
        patch,
        entityLabel: room.code,
        canPublish,
        submitterName:
          adminAuthStore.displayName ??
          adminAuthStore.username ??
          submitterNameDraft,
        submitterNote: submitterNoteDraft,
        proposalId: activeProposalId,
      });

      const outcome = handlePersistEntityResult<RoomData>(result, {
        syncFromServer: syncRoomFromServer,
        fallbackError: `${room.code} couldn't be saved.`,
      });

      if (outcome.error) {
        fieldError = outcome.error;
        return;
      }

      if (outcome.proposal) {
        activeProposalId = outcome.proposal.id;
        proposalStatus = outcome.proposal.status;
        clearEntityContributorDraft("room", room.id);
        toastStore.show(
          `Suggestion for ${room.code} submitted for review.`,
          "success",
        );
      }
      savedField = "roomCode" as RoomEditableField;
      setTimeout(() => {
        if (savedField === "roomCode") savedField = null;
      }, 1800);
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Network error";
      fieldError = `${room.code} failed to save (${reason}).`;
    } finally {
      savingField = null;
    }
  }

  /** "Floor 2, College of Human Ecology": the room's facts in one line. */
  const roomFacts = $derived(
    [
      currentRoom.value?.fullName,
      floorName(currentRoom.value?.floor),
    ]
      .filter(Boolean)
      .join(", ") || null,
  );
  /** The room's own note first, then how to reach the building. */
  const findingNotes = $derived(
    [
      currentRoom.value?.description,
      currentRoom.value?.directions,
      parentBuilding?.directions,
    ]
      .filter((note): note is string => Boolean(note?.trim()))
      .map(expandCampusAbbreviations),
  );

  let nowTick = $state(Date.now());
  $effect(() => {
    const timer = setInterval(() => (nowTick = Date.now()), 30_000);
    return () => clearInterval(timer);
  });
  const inSession = $derived.by(() => {
    const term = termStore.activeTerm;
    return term ? isDateWithinTerm(term, new Date(nowTick)) : false;
  });
  const status = $derived(
    inSession && !roomClassesStore.loading && roomClassesStore.classes.length > 0
      ? roomStatus(roomClassesStore.classes, new Date(nowTick))
      : null,
  );
</script>

<div class="entity-detail">
  {#if currentRoom.value}
    <PlaceSheetHeader
      title={currentRoom.value.code}
      label={roomCategoryLabel(currentRoom.value.category) || null}
      facts={roomFacts}
      closeLabel="Close room details"
      back={parentBuilding && {
        label: parentBuilding.name,
        onclick: openBuildingResult,
      }}
    >
      {#if parentBuilding?.lat && parentBuilding.lon}
        <EntityDirectionsChip
          primary
          lat={parentBuilding.lat}
          lon={parentBuilding.lon}
          destinationLabel={currentRoom.value.code}
          roomCode={currentRoom.value.code}
        />
      {/if}
      <EntitySaveButton
        place={{
          category: "room",
          value: currentRoom.value.code,
          label: currentRoom.value.code,
          subtitle:
            currentRoom.value.fullName ?? parentBuilding?.name ?? null,
          lat: parentBuilding?.lat ?? null,
          lon: parentBuilding?.lon ?? null,
        }}
      />
      <EntityActionScroll>
        <EntityShareButton
          url={roomShareUrl}
          entityLabel={currentRoom.value.code}
        />
        {#if parentBuilding?.lat && parentBuilding.lon}
          <MapChromeActionChip
            toolbar
            ariaLabel="Move in 3D"
            onclick={() =>
              building3DStore.open(parentBuilding.name, {
                roomCode: currentRoom.value?.code,
                editMode: canPublish,
              })}
          >
            <DesignIcon name="3d" size={18} />
            Move in 3D
          </MapChromeActionChip>
          <EntityGoogleMapsLink
            lat={parentBuilding.lat}
            lon={parentBuilding.lon}
            name={parentBuilding.name}
            ariaLabel={`Open ${parentBuilding.name} in Google Maps`}
          />
        {/if}
        <EntityEditorToggle
          expanded={editing}
          {canPublish}
          publishOpenLabel="Edit room"
          variant="toolbar"
          onclick={() => (editing = !editing)}
        />
      </EntityActionScroll>
    </PlaceSheetHeader>

    {#if editing}
      <section class="entity-editor" aria-label="Edit room details">
        <EntityEditorPanel
          {canPublish}
          showSubmitterName={!canPublish && !adminAuthStore.isLoggedIn}
          submitterNameId="room-submitter-name"
          historyEntity={currentRoom.value ? { entityType: "room", entityId: currentRoom.value.id, version: currentRoom.value.version } : null}
          bind:submitterName={submitterNameDraft}
          showSubmitterNote={!canPublish}
          bind:submitterNote={submitterNoteDraft}
          {proposalStatus}
          activeProposalId={activeProposalId}
          onWithdrawn={() => {
            activeProposalId = null;
            proposalStatus = null;
          }}
          onsubmit={submitAllChanges}
          submitting={savingField !== null}
          submitDisabled={allFieldsUnchanged}
          successMessage={savedField
            ? entityEditorSavedMessage({
                canPublish,
                savedFieldLabel: fieldLabel(savedField),
              })
            : null}
          errorMessage={fieldError}
        >
          <EntityEditorField
            label="Room code"
            inputId="room-code-editor"
            {canPublish}
            disabled={savingField !== null}
            fieldSaving={savingField === "roomCode"}
            unchanged={codeDraft.trim() === currentRoom.value.code}
            onsave={() => saveField("roomCode")}
          >
            {#snippet control()}
              <input
                id="room-code-editor"
                bind:value={codeDraft}
                disabled={savingField !== null}
                autocomplete="off"
              />
            {/snippet}
          </EntityEditorField>

          <EntityEditorField
            label="Room directions"
            inputId="room-directions-editor"
            {canPublish}
            disabled={savingField !== null}
            fieldSaving={savingField === "directions"}
            stacked
            unchanged={directionsDraft.trim() ===
              (currentRoom.value.directions ?? "")}
            onsave={() => saveField("directions")}
          >
            {#snippet control()}
              <textarea
                id="room-directions-editor"
                bind:value={directionsDraft}
                disabled={savingField !== null}
                rows="3"></textarea>
            {/snippet}
          </EntityEditorField>

          <EntityEditorField
            label="Room category"
            inputId="room-category-editor"
            {canPublish}
            disabled={savingField !== null}
            fieldSaving={savingField === "category"}
            unchanged={categoryDraft === (currentRoom.value.category ?? "")}
            onsave={() => saveField("category")}
          >
            {#snippet control()}
              <select
                id="room-category-editor"
                bind:value={categoryDraft}
                disabled={savingField !== null}
              >
                <option value="">Untagged (classroom)</option>
                {#each ROOM_CATEGORIES as cat (cat)}
                  <option value={cat}>{ROOM_CATEGORY_LABELS[cat]}</option>
                {/each}
              </select>
            {/snippet}
          </EntityEditorField>

          <div class="editor-grid">
            <EntityEditorField
              label="Building"
              inputId="room-building-editor"
              {canPublish}
              disabled={savingField !== null}
              fieldSaving={savingField === "buildingId"}
              unchanged={buildingDraft ===
                String(currentRoom.value.buildingId ?? "")}
              onsave={() => saveField("buildingId")}
            >
              {#snippet control()}
                <select
                  id="room-building-editor"
                  bind:value={buildingDraft}
                  disabled={savingField !== null}
                >
                  <option value="">No building</option>
                  {#each buildings as building (building.id)}
                    <option value={String(building.id)}
                      >{building.buildingName}</option
                    >
                  {/each}
                </select>
              {/snippet}
            </EntityEditorField>

            <EntityEditorField
              label="College"
              inputId="room-college-editor"
              {canPublish}
              disabled={savingField !== null}
              fieldSaving={savingField === "collegeId"}
              unchanged={collegeDraft ===
                String(currentRoom.value.collegeId ?? "")}
              onsave={() => saveField("collegeId")}
            >
              {#snippet control()}
                <select
                  id="room-college-editor"
                  bind:value={collegeDraft}
                  disabled={savingField !== null}
                >
                  <option value="">No college</option>
                  {#each colleges as college (college.id)}
                    <option value={String(college.id)}
                      >{college.collegeName}</option
                    >
                  {/each}
                </select>
              {/snippet}
            </EntityEditorField>

            <EntityEditorField
              label="Division"
              inputId="room-division-editor"
              {canPublish}
              disabled={savingField !== null}
              fieldSaving={savingField === "divisionId"}
              unchanged={divisionDraft ===
                String(currentRoom.value.divisionId ?? "")}
              onsave={() => saveField("divisionId")}
            >
              {#snippet control()}
                <select
                  id="room-division-editor"
                  bind:value={divisionDraft}
                  disabled={savingField !== null}
                >
                  <option value="">No division</option>
                  {#each divisions as division (division.id)}
                    <option value={String(division.id)}
                      >{division.divisionName}</option
                    >
                  {/each}
                </select>
              {/snippet}
            </EntityEditorField>

            {#if adminAuthStore.isLoggedIn}
              <div class="editor-image-row">
                <ImageUpload
                  label="Room photo"
                  inputId="room-image-editor"
                  prefix="rooms"
                  bind:value={imageDraft}
                  disabled={savingField !== null}
                  proposalId={activeProposalId}
                />
                <button
                  type="button"
                  class="field-save-btn"
                  disabled={savingField !== null ||
                    (imageDraft ?? null) ===
                      (currentRoom.value.imageUrl ?? null)}
                  onclick={() => saveField("imageUrl")}
                >
                  {fieldSaveActionLabel({
                    canPublish,
                    isSaving: savingField === "imageUrl",
                  })}
                </button>
              </div>
            {/if}
          </div>

          {#if mergePrompt}
            <div class="merge-prompt" role="status">
              <p>
                A room named <strong>{mergePrompt.candidate.code}</strong>
                already exists{#if mergePrompt.candidate.building?.name}
                  in {mergePrompt.candidate.building.name}{/if}. Merge
                <strong>{currentRoom.value.code}</strong> into it? Classes and map
                pins move to the kept room. Empty fields are filled from the merged
                room.
              </p>
              <div class="merge-actions">
                <button
                  type="button"
                  class="merge-btn merge-btn-primary"
                  disabled={mergingRooms || savingField !== null}
                  onclick={confirmRoomMerge}
                >
                  {mergingRooms
                    ? "Merging..."
                    : `Merge into ${mergeCandidateLabel(mergePrompt.candidate)}`}
                </button>
                <button
                  type="button"
                  class="merge-btn"
                  disabled={mergingRooms}
                  onclick={dismissMergePrompt}
                >
                  Keep separate
                </button>
              </div>
            </div>
          {/if}
        </EntityEditorPanel>
      </section>
    {/if}

    {#if status}
      <Notice icon="clock" title={status.title} detail={status.detail} />
    {/if}

    {#if currentRoom.value.imageUrl}
      <img
        class="photo"
        src={currentRoom.value.imageUrl}
        alt={currentRoom.value.code}
        width="800"
        height="450"
        loading="lazy"
        decoding="async"
      />
    {/if}

    <section class="info" aria-labelledby="room-how-to-find" data-sheet-peek-end>
      <h3 id="room-how-to-find">How to find it</h3>
      {#each findingNotes as note (note)}
        <p>{note}</p>
      {:else}
        <p>No directions yet.</p>
      {/each}
      {#if !currentRoom.value.directions}
        <Button
          kind="secondary"
          onclick={() => {
            const room = currentRoom.value;
            if (!room) return;
            suggest({
              kind: "directions",
              entityType: "room",
              id: room.id,
              version: room.version,
              name: room.code,
              detail: [room.code, room.building?.name]
                .filter(Boolean)
                .join(", "),
            });
          }}
        >
          {#snippet icon()}<DesignIcon name="stairs" />{/snippet}
          Help others find it
        </Button>
      {/if}
    </section>
    <div class="peek-only">
      <Button
        kind="secondary"
        onclick={() => sidePanelStore.requestSheetSnap("expanded")}
      >
        {#snippet icon()}<DesignIcon name="list" />{/snippet}
        See all classes here
      </Button>
    </div>

    <section class="info classes" aria-labelledby="room-classes">
      <div class="heading">
        <h3 id="room-classes">Classes in this room</h3>
        {#if roomClassesStore.classes.length > 0}
          <button
            type="button"
            class="link"
            onclick={() => modalStore.openModal("schedule-expand")}
          >
            See the week
          </button>
        {/if}
      </div>
      {#if roomClassesStore.loading}
        <EntitySkeleton variant="classes" label="Loading classes…" />
      {:else if roomClassesStore.classes.length > 0}
        <RoomSchedule
          classes={roomClassesStore.classes}
          now={new Date(nowTick)}
          {inSession}
        />
      {:else}
        <p>
          No classes listed for this room{activeTermLabel
            ? ` in ${activeTermLabel}`
            : ""}.
        </p>
      {/if}
      <TermSelector />
      <p>
        From class schedules only. A room may still be used for other things.
      </p>
    </section>

    {#if finalExamsLoading || finalExams.length > 0}
      <section
        class="entity-list-section entity-schedule"
        aria-label="Final exams in this room"
      >
        <div class="entity-schedule__header">
          <h3 class="entity-section-heading">
            Final exams in this room
            {#if !finalExamsLoading}
              <span class="entity-schedule__count">({finalExams.length})</span>
            {/if}
          </h3>
        </div>
        {#if activeTermLabel}
          <p class="entity-schedule__term">{activeTermLabel}</p>
        {/if}
        <p class="entity-schedule__scope">{FINALS_SCOPE_NOTE}</p>
        {#if finalExamsLoading}
          <EntitySkeleton variant="exams" label="Loading final exams…" />
        {:else}
          <FinalExamsList exams={finalExams} />
        {/if}
      </section>
    {/if}

    <EntityLastUpdated
      updatedAt={currentRoom.value.updatedAt}
      entityType="room"
      entityId={currentRoom.value.id}
      entityName={currentRoom.value.code}
    />

    {#if parentBuilding?.lat && parentBuilding.lon}
      <div class="entity-footer">
        <EntityPrintableMapLink
          lat={parentBuilding.lat}
          lon={parentBuilding.lon}
          name={parentBuilding.name}
          inline
        />
      </div>
    {/if}

    <!-- Last child of the panel, and only once the schedule has actually
         landed: the reader has their answer, and nothing above this can be
         pushed around by it appearing. Asks at most once, ever. -->
    {#if !roomClassesStore.loading}
      <FollowPrompt
        note="Room and class data changes through the term. Fixes, new features, and each term's schedule drop get posted on Facebook and Instagram."
      />
    {/if}
  {:else if currentRoom.notFound}
    <p>Room not found.</p>
  {:else}
    <EntitySkeleton variant="room-detail" label="Loading room…" />
  {/if}
</div>

<style>
  @import "../controls/entity-detail.css";
  @import "../editor/entity-editor.css";
  @import "../map-chrome/map-chrome.css";

  .info {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .classes {
    gap: 0.75rem;
  }

  .heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }

  h3 {
    font-size: 1rem;
    font-weight: 600;
    line-height: 1.3;
  }

  .info > p {
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    line-height: 1.4;
  }

  .link {
    margin-block: -0.75rem;
    padding-block: 0.75rem;
    color: var(--theme-accent-text);
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.3;
    cursor: pointer;
  }

  .link:hover {
    text-decoration: underline;
  }

  .link:focus-visible {
    outline: 3px solid var(--theme-focus);
  }

  .photo {
    width: 100%;
    height: 10rem;
    border-radius: var(--radius-xl);
    object-fit: cover;
  }

  .peek-only {
    display: none;
  }

  :global(.bottom-sheet-root--preview) .peek-only {
    display: grid;
  }

  /* The unabbreviated name (#875) reads as the room's real name, so it sits
     a shade darker than the college affiliation line below it. */
  .room-full-name {
    color: var(--theme-text, #27272a);
    font-weight: 600;
  }

  .merge-prompt {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding: 0.75rem;
    border: 1px solid var(--theme-amber-border, hsl(35, 80%, 70%));
    border-radius: 0.5rem;
    background-color: var(--theme-amber-soft, hsl(45, 100%, 97%));
  }

  .merge-prompt p {
    margin: 0;
    font-size: 0.8125rem;
    line-height: 1.45;
    color: var(--theme-text, #333);
  }

  .merge-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .merge-btn {
    border: 1px solid var(--theme-accent-border, #d8b9ba);
    border-radius: 0.375rem;
    padding: 0.5rem 0.75rem;
    background: var(--theme-surface, white);
    color: var(--theme-accent-text, #7b1113);
    font-size: 0.75rem;
    font-weight: 700;
    cursor: pointer;
  }

  .merge-btn-primary {
    border-color: var(--theme-accent-text, hsl(5, 53%, 32%));
    background-color: var(--theme-accent-fill, hsl(5, 53%, 32%));
    color: white;
  }

  .merge-btn:hover:not(:disabled) {
    border-color: var(--theme-accent-border, #c58f91);
    background: var(--theme-accent-soft, #fdf3f3);
  }

  .merge-btn-primary:hover:not(:disabled) {
    border-color: var(--theme-accent-text, hsl(5, 53%, 32%));
    background-color: var(--theme-accent-fill, hsl(5, 53%, 38%));
  }

  .merge-btn:disabled {
    cursor: not-allowed;
    opacity: 0.45;
  }

  .entity-schedule {
    gap: 0.5rem;
  }

  .entity-schedule__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .entity-schedule__count {
    color: var(--theme-text-2, #71717a);
    font-weight: 600;
    letter-spacing: normal;
    text-transform: none;
  }

  .entity-schedule__term {
    margin: 0;
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--theme-accent-text, #7b1113);
  }

  .entity-schedule__scope {
    margin: 0;
    font-size: 0.6875rem;
    line-height: 1.4;
    color: var(--theme-text-2, #71717a);
    background-color: var(--theme-surface-2, #f4f4f5);
    padding: 0.5rem 0.75rem;
    border-radius: 0.25rem;
  }

  .entity-schedule__empty {
    margin: 0;
    font-size: 0.8125rem;
    color: var(--theme-text-2, #71717a);
  }
</style>
