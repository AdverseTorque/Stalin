"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { AnimatePresence, MotionConfig } from "framer-motion";
import { GraduationCap } from "lucide-react";
import {
  CATEGORY_LABEL,
  TIME_WINDOW_MS,
  type EventCategory,
  type NavTab,
  type Severity,
  type TimeWindow,
} from "@/lib/types";
import { useEvents } from "@/lib/useEvents";
import { useIsDesktop } from "@/lib/useIsDesktop";
import { useNow } from "@/lib/useNow";
import { TopBar } from "@/components/layout/TopBar";
import { DesktopNav } from "@/components/layout/DesktopNav";
import { BottomNav } from "@/components/layout/BottomNav";
import { FilterPanel } from "@/components/layout/FilterPanel";
import { TIME_WINDOW_KEY, TimeWindowPrompt } from "@/components/layout/TimeWindowPrompt";
import { FeedPanel } from "@/components/feed/FeedPanel";
import { AiPanel } from "@/components/feed/AiPanel";
import { WorldMap } from "@/components/map/WorldMap";
import { EventDetailPanel } from "@/components/panels/EventDetailPanel";
import { AgentsPanel } from "@/components/panels/AgentsPanel";
import { ComingSoonPanel } from "@/components/panels/ComingSoonPanel";
import { GuidePanel } from "@/components/panels/GuidePanel";
import { AboutPanel } from "@/components/panels/AboutPanel";
import { DossierTeaser } from "@/components/layout/DossierTeaser";
import { markDossierSeen } from "@/lib/dossier";
import { Sheet } from "@/components/ui/Sheet";
import { StalinLauncher } from "@/components/assistant/StalinLauncher";
import { StalinChat } from "@/components/assistant/StalinChat";
import { STALIN_ACTIONS, type StalinAction } from "@/lib/stalin/actions";
import { useStalinChat } from "@/lib/stalin/useStalinChat";
import { AI_TAG } from "@/lib/ai/topics";

const ALL_CATEGORIES = Object.keys(CATEGORY_LABEL) as EventCategory[];
const SEVERITY_ORDER_LIST: Severity[] = ["low", "medium", "high", "critical"];
const GUIDE_SEEN_KEY = "sitrep:guide-seen";

export function AppShell() {
  const isDesktop = useIsDesktop();
  const now = useNow();
  const { events, loading, error, dataSource, refresh } = useEvents();
  const [activeTab, setActiveTab] = useState<NavTab>("map");
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [activeCategories, setActiveCategories] = useState<Set<EventCategory>>(
    () => new Set(ALL_CATEGORIES),
  );
  const [timeWindow, setTimeWindow] = useState<TimeWindow>("2d");
  const [minSeverity, setMinSeverity] = useState<Severity>("low");
  const [countryFilter, setCountryFilter] = useState<string | null>(null);
  const [stalinOpen, setStalinOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  // Desktop filter sidebar can be hidden to give the map and feed more room.
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [guideOpen, setGuideOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  // Every start opens on the time-frame question; nothing else is usable until answered.
  const [windowChosen, setWindowChosen] = useState(false);
  const stalin = useStalinChat();

  const chooseTimeWindow = useCallback((w: TimeWindow) => {
    setTimeWindow(w);
    setWindowChosen(true);
    try {
      localStorage.setItem(TIME_WINDOW_KEY, w);
    } catch {
      // ignore — the choice just isn't remembered
    }
    // Show the guide once on a first visit, right after the time-frame question.
    // Storage can be unavailable (private mode, blocked site data) — then it
    // simply isn't auto-shown.
    try {
      if (!localStorage.getItem(GUIDE_SEEN_KEY)) {
        localStorage.setItem(GUIDE_SEEN_KEY, "1");
        setGuideOpen(true);
      }
    } catch {
      // ignore
    }
  }, []);
  const openGuide = useCallback(() => setGuideOpen(true), []);
  const closeGuide = useCallback(() => setGuideOpen(false), []);
  const openAbout = useCallback(() => {
    markDossierSeen();
    setAboutOpen(true);
  }, []);
  const closeAbout = useCallback(() => setAboutOpen(false), []);
  const openFilters = useCallback(() => setFiltersOpen(true), []);
  const closeFilters = useCallback(() => setFiltersOpen(false), []);

  const toggleCategory = useCallback((category: EventCategory) => {
    setActiveCategories((prev) => {
      const next = new Set(prev);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });
  }, []);
  const clearCountryFilter = useCallback(() => setCountryFilter(null), []);

  const minSeverityRank = SEVERITY_ORDER_LIST.indexOf(minSeverity);
  const filtersActive =
    activeCategories.size < ALL_CATEGORIES.length ||
    timeWindow !== "2d" ||
    minSeverity !== "low" ||
    countryFilter !== null;

  // Shared by both filtered sets below — category/severity/country are
  // "always on" filters; only the time window differs between the live
  // feed/map and the Timeline view (which always spans the full retention window).
  const passesBaseFilters = (e: (typeof events)[number]) =>
    activeCategories.has(e.category) &&
    SEVERITY_ORDER_LIST.indexOf(e.severity) >= minSeverityRank &&
    (countryFilter ? e.country === countryFilter : true);

  const timelineEvents = useMemo(
    () => events.filter(passesBaseFilters),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- passesBaseFilters is a plain closure over the deps below, not itself a dep
    [events, activeCategories, minSeverityRank, countryFilter],
  );

  const filteredEvents = useMemo(() => {
    if (now === null) return []; // matches the server/first-paint render — time-window filtering only applies once mounted
    const cutoff = now - TIME_WINDOW_MS[timeWindow];
    return timelineEvents.filter((e) => new Date(e.publishedAt).getTime() >= cutoff);
  }, [timelineEvents, timeWindow, now]);

  const aiEvents = useMemo(() => {
    if (now === null) return [];
    const cutoff = now - TIME_WINDOW_MS[timeWindow];
    return events.filter((e) => e.tags.includes(AI_TAG) && new Date(e.publishedAt).getTime() >= cutoff);
  }, [events, timeWindow, now]);

  const selectedEvent = useMemo(
    () => events.find((e) => e.id === selectedEventId) ?? null,
    [events, selectedEventId],
  );

  const closeDetail = () => setSelectedEventId(null);

  // Stable identity matters: WorldMap is memo'd, so an inline arrow here
  // would defeat that and re-render the map on every AppShell render.
  const toggleCountryFilter = useCallback(
    (country: string) => setCountryFilter((prev) => (prev === country ? null : country)),
    [],
  );

  const changeTab = (tab: NavTab) => {
    setActiveTab(tab);
    setSelectedEventId(null);
  };

  // "Ask Stalin" from the event detail panel: send the action with the open
  // event as context, then bring the chat into view — the floating panel on
  // desktop (detail panel stays visible), the Stalin tab on mobile (the
  // bottom sheet would otherwise cover the answer).
  const askStalin = (action: StalinAction) => {
    const def = STALIN_ACTIONS.find((a) => a.id === action);
    if (!def) return;
    stalin.send(def.prompt, { contextEventId: selectedEventId, action });
    if (isDesktop) setStalinOpen(true);
    else changeTab("stalin");
  };

  const map = (
    <WorldMap
      events={filteredEvents}
      selectedEventId={selectedEventId}
      onSelectEvent={setSelectedEventId}
      countryFilter={countryFilter}
      onSelectCountry={toggleCountryFilter}
      loading={loading}
    />
  );

  const feed = (
    <FeedPanel
      events={filteredEvents}
      timelineEvents={timelineEvents}
      now={now}
      selectedEventId={selectedEventId}
      onSelect={setSelectedEventId}
      loading={loading && events.length === 0}
      error={error}
      onRetry={refresh}
    />
  );

  // Left sidebar on desktop; a sheet (with its own title bar) on phones.
  const filterPanel = (showHeader: boolean) => (
    <FilterPanel
      showHeader={showHeader}
      activeCategories={activeCategories}
      onToggleCategory={toggleCategory}
      timeWindow={timeWindow}
      onChangeTimeWindow={setTimeWindow}
      minSeverity={minSeverity}
      onChangeMinSeverity={setMinSeverity}
      countryFilter={countryFilter}
      onClearCountryFilter={clearCountryFilter}
    />
  );

  const aiPanel = (
    <AiPanel
      events={aiEvents}
      selectedEventId={selectedEventId}
      onSelect={setSelectedEventId}
      loading={loading && events.length === 0}
      error={error}
      onRetry={refresh}
    />
  );

  const agentsPanel = <AgentsPanel />;

  const stalinPanel = <StalinChat chat={stalin} contextEvent={selectedEvent} />;

  const upscPanel: ReactNode = (
    <ComingSoonPanel
      icon={GraduationCap}
      label="UPSC Mode"
      title="Syllabus tagging arrives in Phase 7"
      description="Every item will be tagged with GS-1 to GS-4 / Prelims relevance, with a daily auto-generated UPSC Digest and exportable notes."
    />
  );

  // Center stage: desktop always shows the map; mobile shows whichever tab
  // is active (one tree mounted, not two parallel layouts).
  // The desktop right panel shows the feed while the Map tab is active.
  const tabPanels: Record<NavTab, ReactNode> = {
    map: feed,
    feed,
    ai: aiPanel,
    agents: agentsPanel,
    upsc: upscPanel,
    stalin: stalinPanel,
  };
  const centerStage = isDesktop || activeTab === "map" ? map : tabPanels[activeTab];
  const rightPanelContent = tabPanels[activeTab];

  // On desktop the Stalin tab already shows the chat in the right panel;
  // hide the floating launcher then so the same chat isn't shown twice.
  const stalinTabVisible = activeTab === "stalin" && !selectedEvent;

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-dvh flex-col overflow-hidden bg-canvas text-ink">
        <TopBar
          events={filteredEvents}
          dataSource={dataSource}
          filtersActive={filtersActive}
          onOpenFilters={openFilters}
          onOpenGuide={openGuide}
        />
        <DesktopNav active={activeTab} onChange={changeTab} onDossier={openAbout} />

        <div className="flex flex-1 overflow-hidden lg:gap-2 lg:p-2">
          {sidebarOpen && (
            <aside className="panel hidden w-64 shrink-0 overflow-hidden rounded-2xl lg:block">
              {filterPanel(true)}
            </aside>
          )}
          <main className="relative flex-1 overflow-hidden pb-16 lg:rounded-2xl lg:border lg:border-border lg:pb-0 lg:shadow-[0_18px_40px_-24px_rgba(0,0,0,0.85)]">
            <button
              type="button"
              onClick={() => setSidebarOpen((o) => !o)}
              aria-label={sidebarOpen ? "Hide filters" : "Show filters"}
              aria-expanded={sidebarOpen}
              title={sidebarOpen ? "Hide filters" : "Show filters"}
              className="panel absolute top-3 left-3 z-20 hidden items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-[10px] tracking-wide text-ink-muted uppercase transition-colors hover:text-accent lg:flex"
            >
              {sidebarOpen ? <PanelLeftClose className="size-3.5" aria-hidden /> : <PanelLeftOpen className="size-3.5" aria-hidden />}
              {sidebarOpen ? "Hide filters" : "Filters"}
            </button>
            {centerStage}
          </main>

          <aside className="panel hidden w-80 shrink-0 overflow-hidden rounded-2xl lg:block xl:w-96">
            <AnimatePresence mode="wait">
              {selectedEvent ? (
                <EventDetailPanel
                  key="detail"
                  event={selectedEvent}
                  allEvents={events}
                  variant="panel"
                  onClose={closeDetail}
                  onSelectRelated={setSelectedEventId}
                  onFilterCountry={setCountryFilter}
                  onAskStalin={askStalin}
                />
              ) : (
                <div key={activeTab} className="h-full">
                  {rightPanelContent}
                </div>
              )}
            </AnimatePresence>
          </aside>
        </div>

        <BottomNav active={activeTab} onChange={changeTab} onDossier={openAbout} />

        <AnimatePresence>
          {selectedEvent && (
            <EventDetailPanel
              key="sheet"
              event={selectedEvent}
              allEvents={events}
              variant="sheet"
              onClose={closeDetail}
              onSelectRelated={setSelectedEventId}
              onFilterCountry={setCountryFilter}
              onAskStalin={askStalin}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {filtersOpen && !isDesktop && (
            <Sheet key="filters" title="Filters" onClose={closeFilters} className="bg-sidebar">
              <div className="h-[60dvh]">{filterPanel(false)}</div>
            </Sheet>
          )}
          {aboutOpen && (
            <Sheet key="about" title="Analyst Dossier" onClose={closeAbout}>
              <AboutPanel />
            </Sheet>
          )}
          {guideOpen && (
            <Sheet key="guide" title="How to use SITREP" onClose={closeGuide}>
              <GuidePanel />
            </Sheet>
          )}
        </AnimatePresence>

        {windowChosen && <DossierTeaser onOpen={openAbout} />}

        {!windowChosen && (
          <TimeWindowPrompt events={events} now={now} loading={loading} onChoose={chooseTimeWindow} />
        )}

        {!stalinTabVisible && (
          <StalinLauncher
            open={stalinOpen}
            onOpenChange={setStalinOpen}
            chat={stalin}
            contextEvent={selectedEvent}
          />
        )}
      </div>
    </MotionConfig>
  );
}
