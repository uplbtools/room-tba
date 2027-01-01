<script lang="ts" module>
  let leftForRoom: { id: number; tab: string } | null = null;
</script>

<script lang="ts">
  import { suggest } from "@lib/suggest";
  import { contributeStore } from "@lib/store.svelte";
  import EntityActionScroll from "./EntityActionScroll.svelte";
  import PlaceSheetTabs from "./PlaceSheetTabs.svelte";
  import EntitySkeleton from "@ui/EntitySkeleton.svelte";
  import {
    adminAuthStore,
    mapEditStore,
    mapProposalStore,
    queryStore,
    sidePanelStore,
    building3DStore,
    toastStore,
    termStore,
  } from "@lib/store.svelte";
  import { getAppActions, getAppData } from "@lib/context";
  import MapChromeActionChip from "@ui/map-chrome/MapChromeActionChip.svelte";
  import type { BuildingData, RoomData } from "@lib/types";
  import BuildingRooms from "./BuildingRooms.svelte";
  import BuildingPhoto from "./BuildingPhoto.svelte";
  import EntityShareButton from "./EntityShareButton.svelte";
  import EntitySaveButton from "./EntitySaveButton.svelte";
  import PlaceSheetHeader from "./PlaceSheetHeader.svelte";
  import EntityGoogleMapsLink from "./EntityGoogleMapsLink.svelte";
  import EntityStreetAddress from "./EntityStreetAddress.svelte";
  import EntityDirectionsChip from "./EntityDirectionsChip.svelte";
  import EntityLastUpdated from "../EntityLastUpdated.svelte";
  import EntityEditorToggle from "@ui/editor/EntityEditorToggle.svelte";
  import EntityEditorPanel from "@ui/editor/EntityEditorPanel.svelte";
  import EntityEditorField from "@ui/editor/EntityEditorField.svelte";
  import EntityEditorPinRow from "@ui/editor/EntityEditorPinRow.svelte";
  import ImageUpload from "@ui/editor/ImageUpload.svelte";
  import { fieldSaveActionLabel } from "@lib/editor/field-action-label";
  import { entityEditorSavedMessage } from "@lib/editor/field-action-label";
  import { tick, untrack } from "svelte";
  import {
    getBuildingRooms,
    fetchRoomClassCounts,
    fetchEntityRoomsRemote,
    fetchBuildingClasses,
    type BuildingClass,
  } from "@lib/local/data/utils";
  import { isDateWithinTerm } from "@lib/term-calendar";
  import {
    buildingFactsLine,
    countClassesNow,
    expandCampusAbbreviations,
  } from "@lib/place-facts";
  import {
    checkLocalBuildingRoom,
    getLocalBuildingRooms,
    getSyncKey,
    syncBuildingRooms,
  } from "@lib/local/data/sync";
  import { getBuildingShareUrl } from "@lib/share-links";
  import { campusSpots, nearestSpots, type Spot } from "@lib/nearby";
  import { getTransitMapPath } from "@lib/route-links";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import Button from "@ui/ui/Button.svelte";
  import PhotoCard from "@ui/ui/PhotoCard.svelte";
  import PhotoRow from "@ui/ui/PhotoRow.svelte";
  import Row from "@ui/ui/Row.svelte";
  import { editorToggleLabel } from "@lib/editor/field-action-label";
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
  import {
    CR_FACILITIES,
    crFacilityLabel,
    sanitizeCrFacilities,
  } from "@constants/cr-facilities";

  type BuildingEditableField =
    | "buildingName"
    | "directions"
    | "buildingType"
    | "imageUrl"
    | "crFacilities";

  const appData = getAppData();
  const appActions = getAppActions();
  const { buildings, organizations, loaded } = $derived(appData());

  let pinnedBuildingId = $state<number | null>(null);

  const building = $derived.by(() => {
    if (!loaded) return null;
    const byName = buildings.find(
      (b) => b.buildingName === queryStore.queryValue,
    );
    if (byName) return byName;
    if (queryStore.category === "building" && pinnedBuildingId !== null) {
      return buildings.find((b) => b.id === pinnedBuildingId) ?? null;
    }
    return null;
  });

  $effect(() => {
    if (building?.id) pinnedBuildingId = building.id;
  });

  // Reverse-lookup: orgs and offices housed in this building.
  const buildingOrgs = $derived(
    building && organizations
      ? organizations.filter((o) => o.buildingId === building.id)
      : [],
  );

  function openOrg(name: string) {
    queryStore.updateQuery({
      category: "organization",
      type: "result",
      value: name,
    });
    queryStore.inputValue = name;
  }
  const buildingShareUrl = $derived(
    building ? getBuildingShareUrl(building.buildingName) : "",
  );
  const hasMapPin = $derived(Boolean(building?.lat && building?.lon));
  const pinProposalActive = $derived(
    building ? mapProposalStore.allowsKey(`building:${building.id}`) : false,
  );

  const PLACE_TABS = [
    { id: "overview", label: "Overview" },
    { id: "rooms", label: "Rooms" },
    { id: "photos", label: "Photos" },
  ];
  let activeTab = $state("overview");
  let tabsEl = $state<HTMLElement | null>(null);
  const buildingId = $derived(building?.id);
  // A building opens on its overview; Back from one of its rooms returns to
  // the tab that led there.
  $effect(() => {
    const id = buildingId;
    if (id === undefined) return;
    if (leftForRoom?.id !== id) leftForRoom = null;
    activeTab = leftForRoom?.tab ?? "overview";
    return () => {
      const left = { id, tab: untrack(() => activeTab) };
      // A moment later: while it goes, the store still reads as it was.
      queueMicrotask(() => {
        if (queryStore.category === "room") leftForRoom = left;
        // The sheet can remount on the way back; only leaving forgets.
        else if (queryStore.category !== "building") leftForRoom = null;
      });
    };
  });

  // The tabs stick under the sticky place header, which shrinks once the
  // sheet scrolls, so its height is measured.
  $effect(() => {
    const header = tabsEl?.previousElementSibling;
    if (!header || typeof ResizeObserver === "undefined") return;
    const sync = () =>
      tabsEl?.style.setProperty(
        "--place-header-h",
        `${header.getBoundingClientRect().height}px`,
      );
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(header);
    return () => ro.disconnect();
  });

  function selectTab(id: string) {
    activeTab = id;
    // Rooms and photos need the height; at peek only the top would show.
    if (id !== "overview") sidePanelStore.requestSheetSnap("expanded");
    tabsEl
      ?.closest<HTMLElement>(".bottom-sheet__body, .side-panel-details")
      ?.scrollTo({ top: 0 });
  }

  /** A few pinned places around this one, closest first. */
  const nearby = $derived(
    building?.lat != null && building.lon != null
      ? nearestSpots(
          campusSpots(appData()).filter(
            (spot) =>
              spot.category !== "building" ||
              spot.name !== building.buildingName,
          ),
          { lat: building.lat, lon: building.lon },
          6,
        )
      : [],
  );

  function openSpot(spot: Spot) {
    queryStore.updateQuery({
      category: spot.category,
      type: "result",
      value: spot.name,
    });
    queryStore.inputValue = spot.name;
  }

  // Floors with a placed room; one floor is not worth announcing.
  const floorCount = $derived(
    new Set(
      (buildingRooms ?? []).flatMap((room) =>
        room.floor == null ? [] : [room.floor],
      ),
    ).size,
  );

  let buildingRooms = $state<RoomData[] | null>(null);
  let classCounts = $state<Map<number, number> | null>(null);

  // A building can be both: the stored admin flag AND a class venue (it has
  // rooms hosting classes this term). Surface both roles in the badge.
  const hostsClasses = $derived.by(() => {
    if (!classCounts) return false;
    for (const count of classCounts.values()) if (count > 0) return true;
    return false;
  });
  const buildingTypeLabel = $derived.by(() => {
    const isAdmin = building?.buildingType === "admin";
    if (isAdmin && hostsClasses) return "Administrative and class venue";
    return isAdmin ? "Administrative" : "Class building";
  });

  // "42 rooms, 3 classes now": the at-a-glance line under the name. The
  // schedule comes from the local copy (null until classes were synced), and
  // the minute tick keeps "now" honest while the sheet stays open.
  let classes = $state.raw<BuildingClass[] | null>(null);
  let nowTick = $state(Date.now());
  $effect(() => {
    const timer = setInterval(() => (nowTick = Date.now()), 60_000);
    return () => clearInterval(timer);
  });
  $effect(() => {
    const id = building?.id;
    const termId = termStore.activeTermId;
    classes = null;
    if (id == null) return;
    let live = true;
    void fetchBuildingClasses(id, termId ?? undefined).then((rows) => {
      if (live) classes = rows;
    });
    return () => {
      live = false;
    };
  });
  const termInSession = $derived.by(() => {
    const term = termStore.activeTerm;
    return term ? isDateWithinTerm(term, new Date(nowTick)) : false;
  });
  const buildingFacts = $derived(
    buildingFactsLine({
      roomCount: buildingRooms?.length ?? null,
      // Only while the term is in session: on a break nothing is "on now".
      classesNow:
        classes && classes.length > 0 && termInSession
          ? countClassesNow(
              classes.map((row) => row.schedule),
              new Date(nowTick),
            )
          : null,
      classesThisTerm: classCounts
        ? [...classCounts.values()].reduce((sum, n) => sum + n, 0)
        : null,
    }),
  );

  let editing = $state(false);
  $effect(() => {
    if (building && contributeStore.takeFix()) editing = true;
  });
  const suggestPhoto = () => suggestFor("photo");
  function suggestFor(kind: "photo" | "comfort") {
    if (!building) return;
    suggest({
      kind,
      entityType: "building",
      id: building.id,
      version: building.version,
      name: building.buildingName,
      imageUrl: building.imageUrl,
    });
  }
  let draftBuildingId = $state<number | null>(null);
  let draftVersion = $state<number | null>(null);
  let nameDraft = $state("");
  let directionsDraft = $state("");
  let typeDraft = $state<BuildingData["buildingType"]>("non-admin");
  let imageDraft = $state<string | null>(null);
  let crFacilitiesDraft = $state<string[]>([]);
  let savingField = $state<BuildingEditableField | null>(null);
  let savedField = $state<BuildingEditableField | null>(null);
  let fieldError = $state<string | null>(null);
  let submitterNameDraft = $state("");
  let proposalStatus = $state<string | null>(null);
  let activeProposalId = $state<number | null>(null);
  let mergePrompt = $state<{
    candidate: BuildingData;
    attemptedName: string;
    sourceVersion: number;
  } | null>(null);
  let mergingEntity = $state(false);

  const canPublish = $derived(adminAuthStore.canPublish);

  const fieldLabels: Record<BuildingEditableField, string> = {
    buildingName: "Building name",
    directions: "Building directions",
    buildingType: "Building type",
    imageUrl: "Building photo",
    crFacilities: "CR facilities",
  };

  // Room list must reload when the selected building changes (search result,
  // pin, breadcrumb). BuildingResult is not remounted on switch, so onMount
  // would only fire once and leave a stale list. Key the load on building id
  // and discard in-flight fetches from a previous selection (#340).
  let roomLoadGeneration = 0;
  let lastRoomLoadId: number | null = null;

  $effect(() => {
    const id = building?.id;
    if (id == null) {
      buildingRooms = null;
      lastRoomLoadId = null;
      return;
    }
    if (id !== lastRoomLoadId) {
      buildingRooms = null;
      lastRoomLoadId = id;
    }
    const gen = ++roomLoadGeneration;
    void (async () => {
      const local = (await getLocalBuildingRooms(id)) ?? [];
      if (gen === roomLoadGeneration && local.length > 0) {
        buildingRooms = local;
      }

      const roomsKey = await getSyncKey("rooms");
      const buildingChecker = await checkLocalBuildingRoom(id, roomsKey);
      if (local.length === 0) {
        const rooms = await getBuildingRooms(buildingChecker, id, roomsKey);
        if (gen !== roomLoadGeneration) return;
        buildingRooms = rooms;
        if (!buildingChecker && rooms.length > 0) {
          await syncBuildingRooms(false, id, rooms, roomsKey);
        }
      } else if (!buildingChecker) {
        try {
          const remote = await fetchEntityRoomsRemote("building", id, roomsKey);
          if (gen !== roomLoadGeneration || remote.length === 0) return;
          buildingRooms = remote;
          await syncBuildingRooms(false, id, remote, roomsKey);
        } catch {
          // Keep cached rows when background refresh fails.
        }
      }
    })();
  });

  // Class counts per room for the active term, batched in one request so the
  // room list preview doesn't fire N+1 /api/classes calls (#342). Re-fetches
  // when the building or the active term changes; null while loading/offline.
  let classCountGeneration = 0;
  let lastClassCountKey: string | null = null;

  $effect(() => {
    const id = building?.id;
    const termId = termStore.activeTermId;
    if (id == null) {
      classCounts = null;
      lastClassCountKey = null;
      return;
    }
    // Stale counts from the previous building (or term) would drive the
    // hostsClasses badge and per-room chips until the new fetch lands —
    // reset so they fall back to their no-data states in the meantime.
    const key = `${id}:${termId ?? ""}`;
    if (key !== lastClassCountKey) {
      classCounts = null;
      lastClassCountKey = key;
    }
    const gen = ++classCountGeneration;
    void (async () => {
      const counts = await fetchRoomClassCounts(
        "building",
        id,
        termId ?? undefined,
      );
      if (gen !== classCountGeneration) return;
      classCounts = counts;
    })();
  });

  function applyAutoEditIntent() {
    const raw = sessionStorage.getItem("room-tba:auto-edit");
    if (!raw || !building) return;
    try {
      const intent = JSON.parse(raw) as {
        entity?: string;
        field?: string;
        buildingName?: string;
      };
      if (
        intent.entity !== "building" ||
        intent.field !== "directions" ||
        intent.buildingName !== building.buildingName
      ) {
        return;
      }
      sessionStorage.removeItem("room-tba:auto-edit");
      editing = true;
      void tick().then(() =>
        document.getElementById("building-directions-editor")?.focus(),
      );
    } catch {
      sessionStorage.removeItem("room-tba:auto-edit");
    }
  }

  $effect(() => {
    if (building) applyAutoEditIntent();
  });

  $effect(() => {
    const current = building;
    if (!current) return;
    if (draftBuildingId === current.id && draftVersion === current.version) {
      return;
    }

    draftBuildingId = current.id;
    draftVersion = current.version;
    nameDraft = current.buildingName;
    directionsDraft = current.directions ?? "";
    typeDraft = current.buildingType;
    imageDraft = current.imageUrl ?? null;
    crFacilitiesDraft = sanitizeCrFacilities(current.crFacilities);
    savedField = null;
    fieldError = null;
    mergePrompt = null;
    proposalStatus = null;
    const stored = getStoredProposalForEntity("building", current.id);
    activeProposalId = stored?.id ?? null;
    if (stored) proposalStatus = stored.status;

    if (!canPublish) {
      const saved = readEntityContributorDraft("building", current.id);
      if (saved) {
        if (typeof saved.fields.nameDraft === "string") {
          nameDraft = saved.fields.nameDraft;
        }
        if (typeof saved.fields.directionsDraft === "string") {
          directionsDraft = saved.fields.directionsDraft;
        }
        if (
          saved.fields.typeDraft === "admin" ||
          saved.fields.typeDraft === "non-admin"
        ) {
          typeDraft = saved.fields.typeDraft;
        }
      }
    }
  });

  $effect(() => {
    if (canPublish || !editing || !building) return;
    scheduleEntityContributorDraftSave("building", building.id, () => ({
      editing: true,
      fields: { nameDraft, directionsDraft, typeDraft },
    }));
  });

  function fieldLabel(field: BuildingEditableField) {
    return fieldLabels[field];
  }

  function enablePinProposal() {
    const current = building;
    if (!current?.lat || !current.lon) return;
    mapProposalStore.enable(
      {
        type: "building",
        id: current.id,
        label: current.buildingName,
        version: current.version,
      },
      submitterNameDraft,
      activeProposalId,
    );
    toastStore.show(
      `Drag the ${current.buildingName} pin on the map, then release to submit.`,
      "info",
    );
  }

  function syncBuildingFromServer(updated: BuildingData) {
    appActions.upsertBuilding(updated);
    queryStore.hydrateQuery({
      type: "result",
      category: "building",
      value: updated.buildingName,
    });
  }

  async function saveField(field: BuildingEditableField) {
    const current = building;
    if (!current) return;

    const body: {
      version: number;
      buildingName?: string;
      directions?: string;
      buildingType?: BuildingData["buildingType"];
      imageUrl?: string | null;
      crFacilities?: string[];
    } = { version: current.version };

    if (field === "buildingName") {
      const trimmedName = nameDraft.trim();
      if (trimmedName.length === 0) {
        fieldError = `${current.buildingName} name can't be empty.`;
        return;
      }
      body.buildingName = trimmedName;
    } else if (field === "directions") {
      body.directions = directionsDraft.trim();
    } else if (field === "buildingType") {
      body.buildingType = typeDraft;
    } else if (field === "imageUrl") {
      body.imageUrl = imageDraft || null;
    } else if (field === "crFacilities") {
      body.crFacilities = sanitizeCrFacilities(crFacilitiesDraft);
    }

    savingField = field;
    savedField = null;
    fieldError = null;

    try {
      const { version: _version, ...patch } = body;
      const result = await persistEntityChange({
        entityType: "building",
        entityId: current.id,
        baseVersion: current.version,
        patch,
        entityLabel: current.buildingName,
        canPublish,
        submitterName:
          adminAuthStore.displayName ??
          adminAuthStore.username ??
          submitterNameDraft,
        proposalId: activeProposalId,
      });

      const outcome = handlePersistEntityResult<BuildingData>(result, {
        syncFromServer: syncBuildingFromServer,
        fallbackError: `${current.buildingName} ${fieldLabel(field)} couldn't be saved.`,
      });

      if (outcome.error) {
        if (outcome.mergeCandidate && field === "buildingName") {
          mergePrompt = {
            candidate: outcome.mergeCandidate as BuildingData,
            attemptedName: outcome.attemptedName ?? nameDraft.trim(),
            sourceVersion: current.version,
          };
          fieldError = null;
          return;
        }
        fieldError = outcome.error;
        return;
      }

      if (outcome.published) {
        savedField = field;
        setTimeout(() => {
          if (savedField === field) savedField = null;
        }, 1800);
        return;
      }

      if (outcome.proposal) {
        activeProposalId = outcome.proposal.id;
        proposalStatus = outcome.proposal.status;
        clearEntityContributorDraft("building", current.id);
        savedField = field;
        toastStore.show(
          `Suggestion for ${current.buildingName} submitted for review.`,
          "success",
        );
      }
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Network error";
      fieldError = `${current.buildingName} ${fieldLabel(field)} failed to save (${reason}).`;
    } finally {
      savingField = null;
    }
  }

  function dismissMergePrompt() {
    mergePrompt = null;
    const current = building;
    if (current) nameDraft = current.buildingName;
  }

  async function confirmBuildingMerge() {
    const current = building;
    if (!current || !mergePrompt) return;

    mergingEntity = true;
    fieldError = null;

    try {
      const result = await mergeEntityRecord({
        entityType: "building",
        sourceId: current.id,
        targetId: mergePrompt.candidate.id,
        sourceVersion: mergePrompt.sourceVersion,
        preferredName: mergePrompt.attemptedName,
      });

      if (!result.ok) {
        if (result.latest)
          syncBuildingFromServer(result.latest as BuildingData);
        fieldError =
          result.error ??
          `${current.buildingName} couldn't be merged into ${mergePrompt.candidate.buildingName}.`;
        return;
      }

      if (result.entity) {
        syncBuildingFromServer(result.entity as BuildingData);
        toastStore.show(
          `Merged ${current.buildingName} into ${mergePrompt.candidate.buildingName}.`,
          "success",
        );
      }
      mergePrompt = null;
      editing = false;
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Network error";
      fieldError = `${current.buildingName} merge failed (${reason}).`;
    } finally {
      mergingEntity = false;
    }
  }

  const crFacilitiesChanged = $derived.by(() => {
    const current = building;
    if (!current) return false;
    return (
      sanitizeCrFacilities(crFacilitiesDraft).join("|") !==
      sanitizeCrFacilities(current.crFacilities).join("|")
    );
  });

  function toggleCrFacility(slug: string) {
    crFacilitiesDraft = crFacilitiesDraft.includes(slug)
      ? crFacilitiesDraft.filter((item) => item !== slug)
      : [...crFacilitiesDraft, slug];
  }

  const allFieldsUnchanged = $derived.by(() => {
    const current = building;
    if (!current) return true;
    return (
      nameDraft.trim() === current.buildingName &&
      directionsDraft.trim() === (current.directions ?? "") &&
      typeDraft === current.buildingType &&
      !crFacilitiesChanged
    );
  });

  async function submitAllChanges() {
    const current = building;
    if (!current || allFieldsUnchanged) return;

    const patch: Record<string, unknown> = {};
    if (nameDraft.trim() !== current.buildingName) {
      const trimmedName = nameDraft.trim();
      if (trimmedName.length === 0) {
        fieldError = `${current.buildingName} name can't be empty.`;
        return;
      }
      patch.buildingName = trimmedName;
    }
    if (directionsDraft.trim() !== (current.directions ?? "")) {
      patch.directions = directionsDraft.trim();
    }
    if (typeDraft !== current.buildingType) {
      patch.buildingType = typeDraft;
    }
    if (crFacilitiesChanged) {
      patch.crFacilities = sanitizeCrFacilities(crFacilitiesDraft);
    }

    savingField = "buildingName" as BuildingEditableField;
    savedField = null;
    fieldError = null;

    try {
      const result = await persistEntityChange({
        entityType: "building",
        entityId: current.id,
        baseVersion: current.version,
        patch,
        entityLabel: current.buildingName,
        canPublish,
        submitterName:
          adminAuthStore.displayName ??
          adminAuthStore.username ??
          submitterNameDraft,
        proposalId: activeProposalId,
      });

      const outcome = handlePersistEntityResult<BuildingData>(result, {
        syncFromServer: syncBuildingFromServer,
        fallbackError: `${current.buildingName} couldn't be saved.`,
      });

      if (outcome.error) {
        fieldError = outcome.error;
        return;
      }

      if (outcome.published) {
        savedField = "buildingName" as BuildingEditableField;
        setTimeout(() => {
          if (savedField === "buildingName") savedField = null;
        }, 1800);
        return;
      }

      if (outcome.proposal) {
        activeProposalId = outcome.proposal.id;
        proposalStatus = outcome.proposal.status;
        clearEntityContributorDraft("building", current.id);
        savedField = "buildingName" as BuildingEditableField;
        toastStore.show(
          `Suggestion for ${current.buildingName} submitted for review.`,
          "success",
        );
      }
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Network error";
      fieldError = `${current.buildingName} failed to save (${reason}).`;
    } finally {
      savingField = null;
    }
  }
</script>

<div class="entity-detail building-query-wrapper">
  {#if building}
    <PlaceSheetHeader
      title={building.buildingName}
      label={buildingTypeLabel}
      facts={buildingFacts}
      closeLabel="Close building details"
    >
      {#if hasMapPin}
        <EntityDirectionsChip
          primary
          lat={building.lat ?? 0}
          lon={building.lon ?? 0}
          destinationLabel={building.buildingName}
        />
      {/if}
      <EntitySaveButton
        place={{
          category: "building",
          value: building.buildingName,
          label: building.buildingName,
          subtitle: buildingTypeLabel,
          lat: building.lat,
          lon: building.lon,
        }}
      />
      <EntityActionScroll>
        {#if hasMapPin}
          <MapChromeActionChip
            toolbar
            ariaLabel="3D view"
            onclick={() => building3DStore.open(building.buildingName)}
          >
            <DesignIcon name="3d" size={18} />
            3D view
          </MapChromeActionChip>
        {/if}
        <EntityShareButton
          url={buildingShareUrl}
          entityLabel={building.buildingName}
        />
        {#if hasMapPin}
          <EntityGoogleMapsLink
            lat={building.lat ?? 0}
            lon={building.lon ?? 0}
            name={building.buildingName}
            ariaLabel={`Open ${building.buildingName} in Google Maps`}
          />
        {/if}
        <!-- Everyone else finds this at the end of the page. -->
        {#if editing || canPublish}
          <EntityEditorToggle
            expanded={editing}
            {canPublish}
            publishOpenLabel="Edit building"
            variant="toolbar"
            onclick={() => (editing = !editing)}
          />
        {/if}
      </EntityActionScroll>
    </PlaceSheetHeader>

    {#if !editing}
      <div class="building-tabs" bind:this={tabsEl}>
        <PlaceSheetTabs
          tabs={PLACE_TABS}
          active={activeTab}
          onselect={selectTab}
        />
      </div>
    {/if}

    {#if editing}
      <section
        class="entity-editor"
        aria-label={canPublish
          ? "Edit building details"
          : "Suggest building edits"}
      >
        <EntityEditorPanel
          {canPublish}
          showSubmitterName={!canPublish && !adminAuthStore.isLoggedIn}
          submitterNameId="building-submitter-name"
          historyEntity={building
            ? {
                entityType: "building",
                entityId: building.id,
                version: building.version,
              }
            : null}
          bind:submitterName={submitterNameDraft}
          {proposalStatus}
          {activeProposalId}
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
            label="Building name"
            inputId="building-name-editor"
            {canPublish}
            disabled={savingField !== null}
            fieldSaving={savingField === "buildingName"}
            unchanged={nameDraft.trim() === building.buildingName}
            onsave={() => saveField("buildingName")}
          >
            {#snippet control()}
              <input
                id="building-name-editor"
                bind:value={nameDraft}
                disabled={savingField !== null}
                autocomplete="off"
              />
            {/snippet}
          </EntityEditorField>

          {#if mergePrompt}
            <MergeEntityPrompt
              entityKind="building"
              sourceLabel={building.buildingName}
              candidateLabel={mergePrompt.candidate.buildingName}
              detail="Rooms and map pins move to the kept building. Merge"
              merging={mergingEntity}
              disabled={savingField !== null}
              onconfirm={confirmBuildingMerge}
              ondismiss={dismissMergePrompt}
            />
          {/if}

          {#if hasMapPin}
            {#if canPublish}
              <EntityEditorPinRow
                label={mapEditStore.enabled
                  ? "Map pin (drag marker on map)"
                  : "Map pin"}
                pickLabel={mapEditStore.enabled ? "Active" : "Enable map edit"}
                disabled={mapEditStore.enabled || savingField !== null}
                onclick={() => mapEditStore.enable()}
              />
            {:else}
              <EntityEditorPinRow
                label={pinProposalActive
                  ? "Pin move (drag marker on map)"
                  : "Map pin"}
                pickLabel={pinProposalActive ? "Active" : "Suggest move"}
                disabled={pinProposalActive || savingField !== null}
                onclick={enablePinProposal}
              />
            {/if}
          {/if}

          <details class="editor-advanced">
            <summary>More fields</summary>
            <div class="editor-advanced-fields">
              <EntityEditorField
                label="Building directions"
                inputId="building-directions-editor"
                {canPublish}
                disabled={savingField !== null}
                fieldSaving={savingField === "directions"}
                stacked
                unchanged={directionsDraft.trim() ===
                  (building.directions ?? "")}
                onsave={() => saveField("directions")}
              >
                {#snippet control()}
                  <textarea
                    id="building-directions-editor"
                    bind:value={directionsDraft}
                    disabled={savingField !== null}
                    rows="3"
                  ></textarea>
                {/snippet}
              </EntityEditorField>

              <EntityEditorField
                label="Building type"
                inputId="building-type-editor"
                {canPublish}
                disabled={savingField !== null}
                fieldSaving={savingField === "buildingType"}
                unchanged={typeDraft === building.buildingType}
                onsave={() => saveField("buildingType")}
              >
                {#snippet control()}
                  <select
                    id="building-type-editor"
                    bind:value={typeDraft}
                    disabled={savingField !== null}
                  >
                    <option value="admin">Administrative building</option>
                    <option value="non-admin">Class / academic building</option>
                  </select>
                {/snippet}
              </EntityEditorField>

              <EntityEditorField
                label="CR facilities"
                inputId="building-cr-facilities-editor"
                {canPublish}
                disabled={savingField !== null}
                fieldSaving={savingField === "crFacilities"}
                stacked
                unchanged={!crFacilitiesChanged}
                onsave={() => saveField("crFacilities")}
              >
                {#snippet control()}
                  <div
                    id="building-cr-facilities-editor"
                    class="cr-facilities-editor"
                    role="group"
                    aria-label="CR facilities"
                  >
                    {#each CR_FACILITIES as facility (facility.slug)}
                      <label class="cr-facilities-editor__option">
                        <input
                          type="checkbox"
                          checked={crFacilitiesDraft.includes(facility.slug)}
                          disabled={savingField !== null}
                          onchange={() => toggleCrFacility(facility.slug)}
                        />
                        {facility.label}
                      </label>
                    {/each}
                  </div>
                {/snippet}
              </EntityEditorField>

              {#if adminAuthStore.isLoggedIn}
                <div class="editor-image-row">
                  <ImageUpload
                    label="Building photo"
                    inputId="building-image-editor"
                    prefix="buildings"
                    bind:value={imageDraft}
                    disabled={savingField !== null}
                    proposalId={activeProposalId}
                  />
                  <button
                    type="button"
                    class="field-save-btn"
                    disabled={savingField !== null ||
                      (imageDraft ?? null) === (building.imageUrl ?? null)}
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
          </details>
        </EntityEditorPanel>
      </section>
    {:else if activeTab === "rooms"}
      {#if buildingRooms}
        <BuildingRooms
          rooms={buildingRooms}
          classes={classes?.length && termInSession ? classes : null}
          now={new Date(nowTick)}
        />
      {:else}
        <EntitySkeleton
          variant="rooms"
          heading="Rooms in the building"
          label="Loading rooms for {building.buildingName}…"
        />
      {/if}
    {:else if activeTab === "photos"}
      {@render photos("grid")}
      <Button kind="secondary" onclick={suggestPhoto}>
        {#snippet icon()}<DesignIcon name="plus" />{/snippet}
        Suggest a photo
      </Button>
    {:else}
      <div data-sheet-peek-end>{@render photos("strip")}</div>
      <section aria-labelledby="building-how-to-find">
        <h3 id="building-how-to-find">How to find it</h3>
        <p>
          {building.directions
            ? expandCampusAbbreviations(building.directions)
            : "No directions yet."}
        </p>
      </section>
      {#if hasMapPin}
        <EntityStreetAddress
          lat={building.lat ?? 0}
          lon={building.lon ?? 0}
        />
        <div class="three-d">
          <svg viewBox="0 0 112 84" aria-hidden="true">
            <!-- Three floors, one drawn above the other. -->
            {#each [0, 1, 2] as floor (floor)}
              <g transform={`translate(0 ${-13 * floor})`}>
                <path class="left" d="M20 50 56 66v10L20 60Z" />
                <path class="right" d="M92 50 56 66v10l36-16Z" />
                <path class="top" d="M56 34 92 50 56 66 20 50Z" />
              </g>
            {/each}
          </svg>
          <div>
            <h3>See it in 3D</h3>
            <p>
              {floorCount > 1 ? `${floorCount} floors. ` : ""}See where each
              room is.
            </p>
          </div>
          <Button
            kind="soft"
            size="small"
            aria-label={`Open ${building.buildingName} in 3D`}
            onclick={() => building3DStore.open(building.buildingName)}
          >
            Open
          </Button>
        </div>
      {/if}
      {#if sanitizeCrFacilities(building.crFacilities).length === 0}
        <ul>
          <Row title="Comfort rooms" detail="Nothing listed yet">
            {#snippet icon()}<DesignIcon name="info" size={22} />{/snippet}
            {#snippet trailing()}
              <Button
                kind="soft"
                size="small"
                aria-label="Add what’s in the comfort rooms"
                onclick={() => suggestFor("comfort")}
              >
                Add
              </Button>
            {/snippet}
          </Row>
        </ul>
      {:else}
        <section aria-label="Comfort rooms">
          <h3>Comfort rooms</h3>
          <ul class="facilities">
            {#each sanitizeCrFacilities(building.crFacilities) as slug (slug)}
              <li>{crFacilityLabel(slug)}</li>
            {/each}
          </ul>
        </section>
      {/if}
      {#if buildingOrgs.length > 0}
        <section aria-label="Offices here">
          <h3>Offices here</h3>
          <ul>
            {#each buildingOrgs as org (org.id)}
              <Row title={org.name} onclick={() => openOrg(org.name)}>
                {#snippet icon()}<DesignIcon name="office" size={22} />{/snippet}
              </Row>
            {/each}
          </ul>
        </section>
      {/if}
      {#if nearby.length > 0}
        <PhotoRow title="Nearby">
          {#each nearby as spot (`${spot.category}:${spot.name}`)}
            <PhotoCard
              title={spot.name}
              detail={spot.meters < 60 ? "Beside it" : spot.kind}
              image={spot.image}
              icon={spot.icon}
              onclick={() => openSpot(spot)}
            />
          {/each}
        </PhotoRow>
      {/if}
      <div class="actions">
        <Button
          kind="secondary"
          aria-expanded={editing}
          onclick={() => (editing = true)}
        >
          {#snippet icon()}<DesignIcon name="edit" />{/snippet}
          {editorToggleLabel({
            expanded: false,
            canPublish,
            publishOpenLabel: "Edit building",
          })}
        </Button>
        {#if hasMapPin}
          <Button
            kind="secondary"
            href={getTransitMapPath({
              lat: building.lat ?? 0,
              lon: building.lon ?? 0,
              name: building.buildingName,
            })}
            aria-label={`Printable map marking ${building.buildingName}`}
          >
            {#snippet icon()}<DesignIcon name="map-line" />{/snippet}
            Printable map
          </Button>
        {/if}
      </div>
      <EntityLastUpdated
        updatedAt={building.updatedAt}
        entityType="building"
        entityId={building.id}
        entityName={building.buildingName}
      />
    {/if}
  {:else}
    <EntitySkeleton variant="detail" label="Loading building…" />
  {/if}
</div>

{#snippet photos(layout: "strip" | "grid")}
  {#if building}
    <BuildingPhoto
      {layout}
      showEmpty
      imageUrl={building.imageUrl}
      name={building.buildingName}
      lat={building.lat}
      lon={building.lon}
      panoId={building.streetViewPanoId}
      captured={building.streetViewCaptured}
      onsuggest={suggestPhoto}
    />
  {/if}
{/snippet}

<style>
  @import "./entity-detail.css";
  @import "../editor/entity-editor.css";
  @import "../map-chrome/map-chrome.css";

  .building-tabs {
    position: sticky;
    top: var(--place-header-h, 6.5rem);
    z-index: 3;
    margin-inline: calc(-1 * var(--sheet-pad, 1rem));
    padding-inline: var(--sheet-pad, 1rem);
    background: var(--theme-surface);
  }

  :global(.bottom-sheet-root--preview) .building-tabs {
    display: none;
  }

  /* Landscape phones leave too little height to pin the tabs. */
  @media (max-height: 480px) {
    .building-tabs {
      position: static;
    }
  }

  section {
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
  }

  h3 {
    font-size: 1rem;
    font-weight: 600;
    line-height: 1.3;
  }

  section > p,
  .three-d p {
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    line-height: 1.4;
  }

  .three-d {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.625rem;
    border: 1px solid var(--theme-line);
    border-radius: var(--radius-xl);
  }

  .three-d svg {
    flex-shrink: 0;
    width: 7rem;
    height: 5.25rem;
    border-radius: 0.5rem;
    background: var(--theme-soft);
  }

  .three-d > div {
    flex: 1;
    min-width: 0;
  }

  .three-d path {
    fill: var(--theme-pin-class);
    stroke: var(--theme-pin-ring);
    stroke-width: 1;
    stroke-linejoin: round;
  }

  .three-d .left {
    fill: color-mix(in srgb, var(--theme-pin-class) 82%, black);
  }

  .three-d .right {
    fill: color-mix(in srgb, var(--theme-pin-class) 68%, black);
  }

  .facilities {
    display: flex;
    flex-wrap: wrap;
    gap: 0.375rem;
  }

  .facilities li {
    padding: 0.8125rem 0.875rem;
    border: 1px solid var(--theme-line);
    border-radius: var(--radius-full);
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.3;
  }

  .actions {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
    gap: 0.5rem;
  }

  .cr-facilities-editor {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem 0.75rem;
  }

  .cr-facilities-editor__option {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.8125rem;
  }

  .editor-advanced {
    border: 1px solid var(--theme-accent-border, hsl(5, 53%, 90%));
    border-radius: 0.5rem;
    background: var(--theme-surface, white);
  }

  .editor-advanced summary {
    cursor: pointer;
    padding: 0.5rem 0.75rem;
    font-size: 0.8125rem;
    font-weight: 700;
    line-height: 1.3;
    color: var(--theme-accent-text, hsl(5, 53%, 32%));
    list-style: none;
  }

  .editor-advanced summary::-webkit-details-marker {
    display: none;
  }

  .editor-advanced summary::after {
    content: "▾";
    float: right;
    color: var(--theme-accent-text, hsl(5, 53%, 45%));
    transition: transform 0.15s ease;
  }

  .editor-advanced[open] summary::after {
    transform: rotate(-180deg);
  }

  .editor-advanced-fields {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    padding: 0.75rem;
    border-top: 1px solid var(--theme-accent-border, hsl(5, 53%, 92%));
  }

  @media (prefers-reduced-motion: reduce) {
    .editor-advanced summary::after {
      transition: none;
    }
  }
</style>
