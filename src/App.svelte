<script lang="ts">
  import { onMount } from "svelte";
  import ClinicianNotesWizard from "./lib/components/ClinicianNotesWizard.svelte";
  import DataStorageModal from "./lib/components/DataStorageModal.svelte";
  import DemoBanner from "./lib/components/DemoBanner.svelte";
  import { EXAMPLE_OWNER_NAME } from "./lib/exampleData";
  import Diagram from "./lib/components/Diagram.svelte";
  import ExportPdfScopeModal from "./lib/components/ExportPdfScopeModal.svelte";
  import type { ExportPdfScope } from "./lib/components/ExportPdfScopeModal.svelte";
  import Toast from "./lib/components/Toast.svelte";
  import ExportProgressModal from "./lib/components/ExportProgressModal.svelte";
  import GroupModal from "./lib/components/GroupModal.svelte";
  import { groupsForPart, nextGroupColor } from "./lib/layout";
  import Legend from "./lib/components/Legend.svelte";
  import PartDetailPanel from "./lib/components/PartDetailPanel.svelte";
  import PartModal from "./lib/components/PartModal.svelte";
  import StartFreshModal from "./lib/components/StartFreshModal.svelte";
  import Toolbar from "./lib/components/Toolbar.svelte";
  import TourOverlay from "./lib/components/TourOverlay.svelte";
  import { downloadMap } from "./lib/backup";
  import { exportMapPng } from "./lib/export";
  import { exportPartsPdf } from "./lib/pdfExport";
  import { autosaveMap, snapshotState } from "./lib/autosave.svelte";
  import { isDemoRoute, parseMap, saveState } from "./lib/persistence";
  import { store } from "./lib/store.svelte";
  import MobileNoticeModal from "./lib/components/MobileNoticeModal.svelte";
  import { hasSeenMobileNotice, markMobileNoticeSeen } from "./lib/mobileNotice";
  import { phone } from "./lib/phone.svelte";
  import { loadBlendedStyle, saveBlendedStyle } from "./lib/blendedStyle";
  import type { BlendedStyle } from "./lib/layout";
  import { hasSeenTour, tourSteps } from "./lib/tour";
  import { TourState } from "./lib/tourState.svelte";

  /**
   * The store owns the data; this component reads it and hands the diagram
   * plain props, so `Diagram.svelte` stays a pure function of its inputs
   * rather than reaching into module state of its own.
   */
  /**
   * The heading claims the map for whoever it belongs to, the sample included —
   * it reads "Parts Map for Demo User" rather than switching to a different
   * phrasing only the sample uses, so the shape of the title never changes
   * under someone as they take the map over.
   *
   * Owner is read off `showingExample` rather than seeded into the store, so
   * there is one source of truth for "is this the sample" and no demo name to
   * clear later. The generic title survives for the one case with no name at
   * all: a map started fresh by someone who left the field blank. "Parts Map
   * for" with nothing after it would be worse than not having asked.
   */
  const owner = $derived(
    store.showingExample ? EXAMPLE_OWNER_NAME : store.ownerName,
  );

  /**
   * `demo/index.html` builds to `dist/demo/index.html` (see
   * `vite.config.ts`), one directory deeper than the root entry it shares
   * this bundle with. `import.meta.env.BASE_URL` is the literal "./" on
   * every deploy (see `persistence.ts`), so using it unadjusted here points
   * the logo at `/demo/logo-96.png`, which doesn't exist — the real files
   * sit one level up, alongside the root `index.html`.
   */
  const logoBase = isDemoRoute()
    ? `${import.meta.env.BASE_URL}../`
    : import.meta.env.BASE_URL;
  const activeCount = $derived(
    store.parts.filter((part) => part.active).length,
  );

  /**
   * Write the map back to localStorage whenever it settles, except while the
   * untouched sample is on screen — see `autosave.svelte.ts`.
   */
  autosaveMap();

  /**
   * What the last map-file action did, shown as a toast that dismisses itself
   * and is replaced by the next one. A restore that quietly does nothing is indistinguishable
   * from a restore that worked on an empty map, and a rejected file needs to
   * say so — there is no other signal that the pick went nowhere.
   */
  let fileNotice = $state<{ tone: "ok" | "bad"; text: string } | null>(null);

  $effect(() => {
    if (fileNotice === null) return;
    const timer = setTimeout(
      () => (fileNotice = null),
      fileNotice.tone === "bad" ? 8000 : 4000,
    );
    return () => clearTimeout(timer);
  });

  /** The diagram's live `<svg>`, bound out of `Diagram` so it can be exported. */
  let diagramSvg = $state<SVGSVGElement | null>(null);

  /**
   * The live workspace (diagram + detail panel), bound out so the PDF export
   * can screenshot it as it actually appears on screen — a detached clone
   * would never show the panel `store.select` opens.
   */
  let workspaceEl = $state<HTMLElement | null>(null);

  /**
   * Drives `ExportProgressModal`, which doubles as a click shield: the
   * export loop drives the real `store.select` through every part in turn,
   * so a click landing on the diagram or panel mid-export would race it.
   * `showModal` makes the rest of the page inert for the pointer, and
   * `handleWindowKey` below separately guards Escape/Delete, which are
   * window-level listeners a modal's inertness doesn't reach. Non-null for
   * the exact duration of an export, so it doubles as that boolean too — the
   * whole toolbar disables while it's set, since adding, editing or deleting
   * a part mid-walk could select an id the export has already passed or one
   * it hasn't reached yet.
   */
  let exportProgress = $state<{ current: number; total: number } | null>(null);
  const exportingPdf = $derived(exportProgress !== null);

  async function handleExport(): Promise<void> {
    if (!diagramSvg) return;
    // Only when a part is actually selected — `store.selectedPart` and the
    // panel `workspaceEl` renders are the same condition, so this is never
    // null while the other is truthy.
    const panel = store.selectedPart
      ? (workspaceEl?.querySelector<HTMLElement>("aside") ?? null)
      : null;
    try {
      await exportMapPng(diagramSvg, panel);
      fileNotice = { tone: "ok", text: "Saved a PNG to your downloads." };
    } catch {
      // Rasterising is the browser's to do and can fail for reasons this app
      // can't see. Saying so beats a click that appears to do nothing.
      fileNotice = { tone: "bad", text: "Couldn't render the map as a PNG." };
    }
  }

  /**
   * Whether `ExportPdfScopeModal` is open, asking all parts vs. only the
   * filtered ones. Only reachable when `store.hasActiveFilter` — with
   * nothing filtered, "all" and "filtered" are the same list, and asking
   * would be a click in the way of a choice that doesn't exist yet.
   */
  let showingExportPdfScope = $state(false);

  function handleExportPdf(): void {
    if (!workspaceEl || store.parts.length === 0) return;
    if (store.hasActiveFilter) {
      showingExportPdfScope = true;
      return;
    }
    runExportPdf("all");
  }

  async function runExportPdf(scope: ExportPdfScope): Promise<void> {
    if (!workspaceEl) return;

    const partIds =
      scope === "filtered"
        ? store.visiblePartIds
        : store.parts.map((part) => part.id);

    // A filter narrow enough to exclude everything is a real, if unlikely,
    // choice — nothing for `exportPartsPdf` to walk, so say so rather than
    // claiming a download that never happened.
    if (partIds.length === 0) {
      fileNotice = { tone: "bad", text: "No parts match the current filters." };
      return;
    }

    // Snapshotted so the user's own filter and selection come back exactly
    // as they left them, regardless of what the export itself selects.
    const priorSelection = store.selectedPartId;
    const priorFilters = store.filterSnapshot();

    // "Every part" clears the filters, so a page never shows its own part
    // dimmed by a filter this scope is deliberately overriding. "Only the
    // parts shown" leaves them on instead: `partIds` above already excludes
    // anything that wouldn't survive them, so a page's own part is never the
    // one greyed out, and the rest of each page's diagram renders exactly as
    // filtered on screen — which is the point of choosing that scope.
    if (scope === "all") store.clearFilters();

    exportProgress = { current: 1, total: partIds.length };
    try {
      await exportPartsPdf(
        workspaceEl,
        partIds,
        (id) => store.select(id),
        (done, total) => {
          exportProgress = { current: done, total };
        },
      );
      fileNotice = {
        tone: "ok",
        text: `Saved a ${partIds.length}-page PDF to your downloads.`,
      };
    } catch {
      // Screenshotting and PDF assembly both happen in the browser and can
      // fail for reasons this app can't see. Saying so beats a click that
      // appears to do nothing.
      fileNotice = { tone: "bad", text: "Couldn't build the PDF." };
    } finally {
      if (priorSelection !== null) store.select(priorSelection);
      else store.clearSelection();
      store.restoreFilters(priorFilters);
      exportProgress = null;
    }
  }

  function handleExportPdfScope(scope: ExportPdfScope): void {
    showingExportPdfScope = false;
    runExportPdf(scope);
  }

  function handleBackUp(): void {
    downloadMap(snapshotState());
    fileNotice = { tone: "ok", text: "Saved a copy to your downloads." };
  }

  async function handleRestore(file: File): Promise<void> {
    let text: string;
    try {
      text = await file.text();
    } catch {
      fileNotice = { tone: "bad", text: `Couldn't read ${file.name}.` };
      return;
    }

    const restoredMap = parseMap(text);
    if (!restoredMap) {
      // Deliberately does not touch the store: a map already on screen is
      // worth more than a file that failed to parse, so a bad pick is a no-op
      // rather than a wipe.
      fileNotice = {
        tone: "bad",
        text: `${file.name} isn't a Cairn map file. Nothing was changed.`,
      };
      return;
    }

    store.replaceAll(
      restoredMap.parts,
      restoredMap.connections,
      restoredMap.ownerName ?? "",
      restoredMap.groups ?? [],
    );
    saveState(snapshotState());
    const count = restoredMap.parts.length;
    fileNotice = {
      tone: "ok",
      text: `Restored ${count} ${count === 1 ? "part" : "parts"} from ${file.name}.`,
    };
  }

  /** The part whose "get to know" wizard is open, or null. */
  let notesPartId = $state<string | null>(null);
  const notesPart = $derived(
    notesPartId === null ? null : (store.parts.find((part) => part.id === notesPartId) ?? null),
  );
  /**
   * The group modal's target: a new group (with any members to start
   * ticked), an existing one, or null when closed. Local to App rather than
   * in the store, like `startingFresh`: it's which dialog is open, not
   * anything about the map.
   */
  let editingGroup = $state<
    { kind: "new"; memberIds: string[] } | { kind: "existing"; id: string } | null
  >(null);

  const editingGroupTarget = $derived.by(() => {
    const target = editingGroup;
    if (target?.kind !== "existing") return null;
    return store.groups.find((group) => group.id === target.id) ?? null;
  });

  /** The group the legend's list is pointing at, lit up on the map. */
  let legendHighlightGroupId = $state<string | null>(null);

  let startingFresh = $state(false);
  let showingDataInfo = $state(false);

  function handleStartFresh(ownerName: string): void {
    store.startFresh(ownerName);
    /**
     * Written now rather than left to the debounced `$effect`. Replacing the
     * whole map is a single deliberate act, not the tail of a stream of edits,
     * and someone who clears the sample and immediately reloads would
     * otherwise be met by the sample again — the write never fired, so the
     * blob is still absent and `showingExample` comes back true. Restoring a
     * backup has the same shape and does the same.
     */
    saveState(snapshotState());
    startingFresh = false;
    fileNotice = {
      tone: "ok",
      text:
        ownerName.trim() === ""
          ? "Cleared. This map is yours now."
          : `Cleared. This map is yours now, ${ownerName.trim()}.`,
    };
  }

  /** The guided tour's own state — see `tourState.svelte.ts`. */
  const tour = new TourState();

  // The demo page is a second static entry for looking at the seed map
  // alongside a real one (see `isDemoRoute` in persistence.ts) — it isn't a
  // first visit to the real app, so it shouldn't offer the tour either.
  function startTour(): void {
    tour.start(tourSteps(phone.matches));
  }

  /**
   * The one-time "best on a computer" notice. On a first visit from a phone it
   * comes before the tour, which starts when it is dismissed — two overlays at
   * once would each be fighting for the screen.
   */
  let showingMobileNotice = $state(false);

  /** The reader's choice of how blended ratings show on the map. */
  let blendedStyle = $state<BlendedStyle>(loadBlendedStyle());

  function chooseBlendedStyle(style: BlendedStyle): void {
    blendedStyle = style;
    saveBlendedStyle(style);
  }

  function handleMobileNoticeClose(): void {
    markMobileNoticeSeen();
    showingMobileNotice = false;
    if (!hasSeenTour()) startTour();
  }

  onMount(() => {
    if (isDemoRoute()) return;
    if (phone.matches && !hasSeenMobileNotice()) {
      showingMobileNotice = true;
      return;
    }
    if (!hasSeenTour()) startTour();
  });

  /**
   * Keeps a part selected for the steps that point at the detail panel, and
   * puts the user's own selection back for the rest.
   */
  tour.trackSelection();

  /**
   * Escape is the keyboard equivalent of clicking the canvas to deselect —
   * except while the modal is open, where the dialog owns Escape and closing
   * the form should not also drop the selection behind it.
   */
  /**
   * True when the keystroke belongs to something the user is typing into.
   * Without this, Backspace while correcting a connection's label would delete
   * the connection out from under the cursor.
   */
  function isTyping(target: EventTarget | null): boolean {
    return (
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement
    );
  }

  function handleWindowKey(event: KeyboardEvent): void {
    // `DataStorageModal` can be open on top of the tour (the last step
    // links to it) as well as on its own from the map menu. Either way its
    // own Escape should just close it — falling through to the tour branch
    // below would end the tour behind it as a side effect of dismissing an
    // informational dialog.
    if (showingDataInfo) return;

    // The tour's own Escape-to-skip, rather than falling through to
    // deselect-the-part below — `.shell` is `inert` while it's open (see
    // the markup), so nothing there could hold focus for Escape to reach
    // anyway.
    if (tour.active) {
      if (event.key === "Escape") tour.end();
      return;
    }

    // `ExportProgressModal`'s own inertness stops pointer interaction, but a
    // window-level keydown listener isn't scoped to it — Escape clearing the
    // export loop's own selection out from under it is exactly the race the
    // modal exists to prevent.
    if (exportingPdf) return;

    // The modal owns Escape while it is open; closing the form should not
    // also drop whatever is selected behind it.
    if (store.editing) return;

    if (event.key === "Escape") {
      store.clearSelection();
      return;
    }

    if (event.key !== "Delete" && event.key !== "Backspace") return;
    if (isTyping(event.target)) return;
    if (store.selectedConnectionId === null) return;
    // Backspace still navigates back in some browsers when nothing has focus.
    event.preventDefault();
    store.deleteConnection(store.selectedConnectionId);
  }
</script>

<svelte:window onkeydown={handleWindowKey} />

<!-- The logo and wordmark, in the header and, compact, in the "Back to map"
     bar over an expanded phone sheet (see `PartDetailPanel.svelte`). -->
{#snippet brand(compact: boolean)}
  <div class="brand" class:compact>
    <img
      class="mark"
      src="{logoBase}logo-96.png"
      srcset="{logoBase}logo-96.png 1x, {logoBase}logo-192.png 2x"
      alt="Cairn"
      width="36"
      height="36"
    />
    <p class="wordmark">Cairn</p>
  </div>
{/snippet}

{#snippet compactBrand()}
  {@render brand(true)}
{/snippet}

<!-- `inert` while the tour is open: it's the simplest way to make the whole
     app un-clickable and un-tabbable behind the overlay at once, matching
     the "purely observational" MVP — no separate full-viewport click
     shield needed in TourOverlay itself. -->
<div class="shell" inert={tour.active}>
  {#if store.showingExample}
    <DemoBanner />
  {/if}

  <main class="app">
    <header class="header">
      {@render brand(false)}
      <h1 class="title">
        {#if owner === ""}
          My Parts Map
        {:else}
          Parts Map for <span class="owner">{owner}</span>
        {/if}
      </h1>
      <p class="counts">
        {store.parts.length}
        {store.parts.length === 1 ? "part" : "parts"} · {activeCount} active this week
      </p>
      <Toolbar
        onAddPart={() => store.startAdding()}
        onExport={handleExport}
        onExportPdf={handleExportPdf}
        onBackUp={handleBackUp}
        onRestore={handleRestore}
        onStartFresh={() => (startingFresh = true)}
        onStartTour={startTour}
        {blendedStyle}
        onBlendedStyle={chooseBlendedStyle}
        exporting={exportingPdf}
        hideExport={phone.matches}
      />
    </header>

    <hr class="rule" />

    <section class="workspace" bind:this={workspaceEl}>
      <div class="canvas">
        <Diagram
          bind:element={diagramSvg}
          parts={store.parts}
          connections={store.connections}
          selectedPartId={store.selectedPartId}
          onselect={(id) => store.select(id)}
          onclear={() => store.clearSelection()}
          onmove={(id, point) => store.movePart(id, point)}
          ontoggleactive={(id) => store.toggleActive(id)}
          onconnectcreate={(sourceId, targetId) =>
            store.addConnection(sourceId, targetId)}
          selectedConnectionId={store.selectedConnectionId}
          onconnectselect={(id) => store.selectConnection(id)}
          onconnectlabel={(id, label) => store.setConnectionLabel(id, label)}
          onconnectdelete={(id) => store.deleteConnection(id)}
          onconnectclose={() => store.clearConnectionSelection()}
          activeFilter={store.activeFilter}
          activeOnlyFilter={store.activeOnlyFilter}
          tagFilter={store.tagFilter}
          groups={store.groups}
          groupFilter={store.groupFilter}
          highlightGroupId={legendHighlightGroupId}
          editable={!phone.matches}
          roleColors={store.showRoleColors}
          {blendedStyle}
        />
        {#if fileNotice}
          <Toast
            tone={fileNotice.tone}
            text={fileNotice.text}
            ondismiss={() => (fileNotice = null)}
          />
        {/if}
      </div>

      {#if store.selectedPart}
        {@const selected = store.selectedPart}
        <PartDetailPanel
          part={selected}
          connections={store.connectionsFor(selected.id)}
          parts={store.parts}
          roleColors={store.showRoleColors}
          onclose={() => store.clearSelection()}
          onedit={(id) => store.startEditing(id)}
          ondelete={(id) => store.deletePart(id)}
          onfeelings={(id, feelings) => store.setFeelings(id, feelings)}
          ontoggleactive={(id) => store.toggleActive(id)}
          oncliniciannotes={(id) => (notesPartId = id)}
          onblended={(id, blended) => store.setBlended(id, blended)}
          memberOf={groupsForPart(selected.id, store.groups)}
          onnewgroup={(id) => (editingGroup = { kind: "new", memberIds: [id] })}
          oneditgroup={(id) => (editingGroup = { kind: "existing", id })}
          brand={compactBrand}
        />
      {/if}
    </section>

    <hr class="rule" />

    <footer class="footer">
      <p class="footer-note">Mark the way through.</p>
      <Legend
        parts={store.parts}
        activeFilter={store.activeFilter}
        onFilter={(filter) => store.setFilter(filter)}
        activeOnlyFilter={store.activeOnlyFilter}
        onToggleActiveOnly={() => store.toggleActiveOnlyFilter()}
        tagFilter={store.tagFilter}
        onTagFilterChange={(tags) => store.setTagFilter(tags)}
        showRoleColors={store.showRoleColors}
        onToggleRoleColors={() => store.setShowRoleColors(!store.showRoleColors)}
        groups={store.groups}
        groupFilter={store.groupFilter}
        onGroupFilter={(groupId) => store.setGroupFilter(groupId)}
        onEditGroup={(id) => (editingGroup = { kind: "existing", id })}
        onCreateGroup={() => (editingGroup = { kind: "new", memberIds: [] })}
        onHighlightGroup={(groupId) => (legendHighlightGroupId = groupId)}
      />
      <!-- Balances `.footer-note`'s width so `Legend` stays centered, the
           same job the old empty spacer did — but the classic bottom-right
           spot for exactly this kind of link means it earns its keep rather
           than sitting there as dead weight. -->
      <p class="footer-data">
        <button type="button" onclick={() => (showingDataInfo = true)}>
          About your data
        </button>
      </p>
    </footer>
  </main>
</div>

{#if startingFresh}
  <!--
    The sample map is nobody's work, so clearing it loses nothing and the
    dialog shouldn't say otherwise — only a map they own earns the
    can't-be-undone warning.
  -->
  <StartFreshModal
    hasContent={!store.showingExample &&
      (store.parts.length > 0 || store.connections.length > 0)}
    onsubmit={handleStartFresh}
    oncancel={() => (startingFresh = false)}
  />
{/if}

{#if store.editing}
  <!-- Keyed so switching between adding and editing rebuilds the form's local
       state instead of carrying the previous part's answers across. -->
  {#key store.editing}
    <PartModal
      part={store.editingPart}
      parts={store.parts}
      oncancel={() => store.stopEditing()}
      onsubmit={(draft) => {
        const target = store.editing;
        if (target?.kind === "existing") store.updatePart(target.id, draft);
        else store.addPart(draft);
      }}
    />
  {/key}
{/if}

{#if notesPart}
  {@const target = notesPart}
  {#key target.id}
    <ClinicianNotesWizard
      part={target}
      oncancel={() => (notesPartId = null)}
      onsave={(notes) => {
        store.setClinicianNotes(target.id, notes);
        notesPartId = null;
      }}
    />
  {/key}
{/if}

{#if editingGroup}
  {#key editingGroup}
    <GroupModal
      group={editingGroupTarget}
      parts={store.parts}
      initialMemberIds={editingGroup.kind === "new" ? editingGroup.memberIds : []}
      defaultColor={nextGroupColor(store.groups)}
      oncancel={() => (editingGroup = null)}
      ondelete={(id) => {
        store.deleteGroup(id);
        editingGroup = null;
      }}
      onsubmit={(draft) => {
        const target = editingGroup;
        if (target?.kind === "existing") store.updateGroup(target.id, draft);
        else store.addGroup(draft.name, draft.color, draft.memberIds);
        editingGroup = null;
      }}
    />
  {/key}
{/if}

{#if showingExportPdfScope}
  <ExportPdfScopeModal
    onsubmit={handleExportPdfScope}
    oncancel={() => (showingExportPdfScope = false)}
  />
{/if}

{#if exportProgress}
  <ExportProgressModal current={exportProgress.current} total={exportProgress.total} />
{/if}

{#if tour.active}
  <TourOverlay
    steps={tour.steps}
    stepIndex={tour.stepIndex}
    onNext={() => tour.next()}
    onBack={() => tour.back()}
    onClose={() => tour.end()}
    onShowDataInfo={() => (showingDataInfo = true)}
  />
{/if}

{#if showingMobileNotice}
  <MobileNoticeModal onclose={handleMobileNoticeClose} />
{/if}

{#if showingDataInfo}
  <DataStorageModal onclose={() => (showingDataInfo = false)} />
{/if}

<style>
  :global(:root) {
    --text-primary: #f1eee7;
    --text-bright: #edeae0;
    --text-muted: #8a8fa8;
    --text-eyebrow: #9aa0c0;
    --text-footer: #c9bfa0;
    --rule: #2c3148;
    --button-border: #4a5170;
    --pill-border: #3a4058;
    --focus-ring: #8fa3e3;
    /* The detail panel's/modal's surface, a step above the darkest background
       stop — also the Legend popovers' surface. */
    --surface-raised: #12141f;
    /* The page itself, the darkest background stop — also the phone
       sheet's "Back to map" bar. */
    --surface-page: #0b0c12;
    --font-display: "Cormorant Garamond", Georgia, "Times New Roman", serif;
    --font-ui: "Manrope", ui-sans-serif, system-ui, -apple-system, sans-serif;
    /* Mirrors `theme.ts`'s `TYPE_SCALE.bodyText` — kept in sync by hand, the
       same as every other token above. This is the size for prose someone
       reads (a dialog's explanation, a screen's intro copy), not compact
       chrome — any new dialog or screen should reach for these two rather
       than picking its own body size. */
    --body-text-size: 14px;
    --body-text-line-height: 1.5;
    /* The "Back to map" bar above an expanded phone sheet, which
       `PartDetailPanel.svelte` stops its top edge under. */
    --sheet-bar-height: 3.5rem;
    /* DERIVED: the phone sheets' motion — the detail sheet's expand and
       `PartModal.svelte`'s rise. A cubic-out like the detail panel's own
       reveal, a touch longer than its 260ms because these moves cover most
       of the screen's height rather than a panel's width. */
    --sheet-duration: 320ms;
    --sheet-easing: cubic-bezier(0.33, 1, 0.68, 1);
  }

  :global(html),
  :global(body) {
    margin: 0;
    height: 100%;
    background: var(--surface-page);
  }

  :global(body) {
    font-family: var(--font-ui);
    -webkit-font-smoothing: antialiased;
  }

  /* Every button in this app is a control, never a place to read or copy
     text from, so a click-drag over one should move the thing it triggers
     (a drag on the canvas, a text selection elsewhere) rather than select
     its own label. */
  :global(button) {
    user-select: none;
  }

  .shell {
    display: flex;
    flex-direction: column;
    height: 100vh;
    /* A phone's `vh` is the viewport with its browser chrome retracted, so
       a `100vh` shell starts taller than the screen it opens on and the
       footer sits under the address bar. `dvh` tracks what is actually
       visible; `vh` above stays as the fallback for browsers without it. */
    height: 100dvh;
  }

  .app {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    flex: 1 1 0;
    min-height: 0;
    overflow: hidden;
    padding: 1rem clamp(1.25rem, 5vw, 3.75rem);
    box-sizing: border-box;
    color: var(--text-primary);
  }

  .header {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.5rem 1.5rem;
  }

  /**
   * The app's only product identity in-page — the original design had no logo,
   * so this is a deliberate addition beside the header rather than a change to
   * it.
   */
  .brand {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  .mark {
    display: block;
    flex-shrink: 0;
    width: 36px;
    height: 36px;
  }

  .wordmark {
    margin: 0;
    color: var(--text-bright);
    font-family: var(--font-display);
    font-size: 26px;
    font-style: italic;
    font-weight: 500;
  }

  .title {
    flex: 1 1 auto;
    min-width: 0;
    margin: 0;
    font-family: var(--font-display);
    font-size: 30px;
    font-style: italic;
    font-weight: 500;
    line-height: 1;
    /* An owner's name is their own words, with no length limit; a single
       long word must break rather than run off a narrow screen. */
    overflow-wrap: anywhere;
  }

  /**
   * The one part of the heading that is somebody's own words, so it is set
   * apart from the fixed label around it: upright against the italic, and in
   * Self's gold rather than the body's off-white. Both changes point the same
   * way — this slot is filled in, not printed — and the gold is already the
   * colour this app uses for the centre of a person's own map.
   */
  .owner {
    color: #e8c98c;
    font-style: normal;
  }

  .counts {
    margin: 0;
    color: var(--text-muted);
    font-size: 13px;
  }

  .rule {
    margin: 0;
    border: none;
    border-top: 1px solid var(--rule);
  }

  .workspace {
    display: flex;
    flex: 1 1 0;
    min-height: 0;
    gap: 1.5rem;
  }

  .canvas {
    position: relative;
    flex: 1 1 0;
    min-width: 0;
    min-height: 0;
    display: flex;
  }

  @media (max-width: 900px) {
    .workspace {
      flex-direction: column;
      gap: 1rem;
    }
  }

  .footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1.5rem;
  }

  .footer-note,
  .footer-data {
    flex: 1 1 0;
    margin: 0;
  }

  .footer-note {
    color: var(--text-footer);
    font-family: var(--font-display);
    font-size: 20px;
    font-style: italic;
  }

  .footer-data {
    text-align: right;
  }

  .footer-data button {
    padding: 0;
    border: none;
    background: none;
    color: var(--text-muted);
    font-family: inherit;
    font-size: 13px;
    cursor: pointer;
    transition: color 160ms ease;
  }

  .footer-data button:hover {
    color: var(--text-primary);
    text-decoration: underline;
    text-underline-offset: 2px;
  }

  .footer-data button:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  @media (max-width: 720px) {
    .footer {
      flex-direction: column;
      align-items: stretch;
    }

    .footer-data {
      text-align: center;
    }
  }

  /*
   * Phones, in either orientation. The desktop shell is a fixed-height,
   * non-scrolling page whose canvas takes whatever the chrome leaves over —
   * on a phone the chrome alone fills most of the screen, and the canvas, the
   * one thing the page is for, is what gets squeezed (to nothing at all in
   * landscape). Here the chrome tightens and the canvas gets a floor. The
   * shell keeps its one-screen height, so the canvas still fills whatever is
   * spare and still gives way when the detail panel opens beneath it; but it
   * stops giving way at the floor, and from there the content overflows the
   * shell and the page scrolls rather than the map shrinking further.
   */
  @media (max-width: 720px), (max-height: 560px) {
    .app {
      overflow: visible;
      padding: 1rem;
    }

    .mark {
      width: 32px;
      height: 32px;
    }

    .wordmark {
      font-size: 22px;
    }

    .title {
      font-size: 26px;
    }

    .counts {
      font-size: 12px;
    }

    .workspace {
      gap: 0.75rem;
      /* Room for the canvas's floor plus the open panel, rather than the
         desktop's zero — with zero the panel and canvas would overflow the
         workspace onto the footer instead of pushing it down. */
      min-height: auto;
    }

    /* `contain: size` stops the `<svg>`'s own aspect ratio counting towards
       the workspace's content height: unchecked, a wide screen's canvas
       claims its full width's worth of height and the floor below is moot. */
    .canvas {
      contain: size;
      min-height: clamp(220px, 40vh, 360px);
      min-height: clamp(220px, 40dvh, 360px);
    }

    /* The tagline is the one piece of the footer with nothing to operate,
       so it is what gives way when the canvas needs the room. */
    .footer-note {
      display: none;
    }
  }

  /* DERIVED: sized to fit the phone sheet's "Back to map" bar. */
  .brand.compact .mark {
    width: 28px;
    height: 28px;
  }

  .brand.compact .wordmark {
    font-size: 20px;
  }

  /* A landscape phone has no height to share: no floor short of the whole
     screen leaves a map worth reading. So the canvas takes the full screen
     and the chrome either side of it scrolls away. */
  @media (max-height: 560px) and (orientation: landscape) {
    .canvas {
      min-height: calc(100vh - 2rem);
      min-height: calc(100dvh - 2rem);
    }

    /* And the detail panel goes back beside the map, where the width is: a
       strip under it would get a few lines of a screen this short. Same
       query as `PartDetailPanel.svelte`'s matching rule. */
    .workspace {
      flex-direction: row;
    }
  }
</style>
