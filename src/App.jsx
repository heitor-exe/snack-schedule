import React, { useState, useEffect, useCallback, useMemo, useRef, memo } from 'react';
import MemberSelector from './components/MemberSelector';
import AdminConfigModal from './components/AdminConfigModal';
import AppHeader from './components/AppHeader';
import AppFooter from './components/AppFooter';
import LoadingState from './components/LoadingState';
import SearchModeView from './components/SearchModeView';
import NormalModeView from './components/NormalModeView';
import PwaInstallBanner from './components/PwaInstallBanner';
import PwaUpdateBanner from './components/PwaUpdateBanner';
import { useSchedules } from './hooks/useSchedules';
import { useSeasonConfig } from './hooks/useSeasonConfig';
import { useCurrentSchedule } from './hooks/useCurrentSchedule';
import { useSearchResults } from './hooks/useSearchResults';
import {
  MEMBER_STORAGE_KEY,
  getUniqueMembers,
} from './utils/userUtils';

const adminPassword = import.meta.env.VITE_ADMIN_PASSWORD;

function App({ deferredInstallPrompt }) {
  const { config: seasonConfig, updateConfig: setSeasonConfig } = useSeasonConfig();
  const { schedules, loading, error, retry, regenerateSchedules } = useSchedules(seasonConfig);
  const { today, currentSchedule, pastSchedules, upcomingSchedules } = useCurrentSchedule(schedules);

  const [selectedMember, setSelectedMember] = useState(() => {
    if (typeof window === 'undefined') return '';
    return window.localStorage.getItem(MEMBER_STORAGE_KEY) ?? '';
  });
  const [selectorOpen, setSelectorOpen] = useState(false);
  const [hasAutoPrompted, setHasAutoPrompted] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [showPast, setShowPast] = useState(false);
  const pastSectionRef = useRef(null);

  const {
    searchQuery,
    isSearchActive,
    searchResults,
    searchUpcoming,
    searchPast,
    displayedUpcoming,
    filterCriterion,
    isPending,
    handleSearchChange,
    handleFilterChange,
  } = useSearchResults(schedules, currentSchedule, today);

  const allMembers = useMemo(() => {
    const scheduleMembers = getUniqueMembers(schedules);
    return scheduleMembers.length > 0 ? scheduleMembers : seasonConfig.members;
  }, [schedules, seasonConfig.members]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (selectedMember) {
      window.localStorage.setItem(MEMBER_STORAGE_KEY, selectedMember);
    } else {
      window.localStorage.removeItem(MEMBER_STORAGE_KEY);
    }
  }, [selectedMember]);

  useEffect(() => {
    if (
      !loading &&
      !error &&
      schedules.length > 0 &&
      !selectedMember &&
      allMembers.length > 0 &&
      !hasAutoPrompted
    ) {
      setSelectorOpen(true);
      setHasAutoPrompted(true);
    }
  }, [loading, error, schedules.length, selectedMember, allMembers, hasAutoPrompted]);

  useEffect(() => {
    if (!showPast) return;
    const frameId = requestAnimationFrame(() => {
      pastSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return () => cancelAnimationFrame(frameId);
  }, [showPast]);

  const handleTogglePast = useCallback(() => {
    setShowPast((prev) => !prev);
  }, []);

  const handleMemberSelect = useCallback((name) => {
    setSelectedMember(name);
    setSelectorOpen(false);
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelectedMember('');
    setSelectorOpen(true);
  }, []);

  const handleOpenSelector = useCallback(() => setSelectorOpen(true), []);
  const handleCloseSelector = useCallback(() => setSelectorOpen(false), []);
  const handleOpenAdmin = useCallback(() => setAdminOpen(true), []);
  const handleCloseAdmin = useCallback(() => setAdminOpen(false), []);

  const handleApplyAdminConfig = useCallback(
    async (nextConfig) => {
      setIsRegenerating(true);

      try {
        await regenerateSchedules(nextConfig);
        setSeasonConfig(nextConfig);
        setShowPast(false);

        if (selectedMember && !nextConfig.members.includes(selectedMember)) {
          setSelectedMember('');
        }

        setAdminOpen(false);
      } catch (error) {
        console.error('Erro ao regenerar escala:', error);
        window.alert(
          error?.message ??
          'Não foi possível regenerar a escala. Confira as policies do Supabase e tente novamente.'
        );
      } finally {
        setIsRegenerating(false);
      }
    },
    [selectedMember, regenerateSchedules, setSeasonConfig]
  );

  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-x-hidden hub-grid">
      <AppHeader
        searchQuery={searchQuery}
        onSearchChange={handleSearchChange}
        resultCount={isSearchActive ? searchResults?.length ?? 0 : null}
        onOpenSelector={handleOpenSelector}
        onOpenAdmin={handleOpenAdmin}
        selectedMember={selectedMember}
        onClearSelection={handleClearSelection}
      />

      <main className="flex-1 max-w-7xl mx-auto w-full p-4 sm:p-6 space-y-8">
        {loading ? (
          <LoadingState />
        ) : error ? (
          <section
            className="max-w-xl mx-auto my-12 bg-card-dark border border-red-500/40 p-6 sm:p-8 text-center space-y-4"
            role="alert"
          >
            <span className="material-symbols-outlined text-4xl text-red-400">error</span>
            <h2 className="text-xl font-black uppercase tracking-tighter text-text-main">
              Erro ao carregar escalas
            </h2>
            <p className="text-sm text-text-muted leading-relaxed">{error}</p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={retry}
                className="bg-primary text-background-dark px-5 py-2.5 font-black text-xs uppercase tracking-widest hover:brightness-110 transition-all neon-glow"
              >
                Tentar novamente
              </button>
              <button
                type="button"
                onClick={handleOpenAdmin}
                className="bg-transparent border border-border-muted text-text-muted px-5 py-2.5 font-bold text-xs uppercase tracking-widest hover:border-primary hover:text-primary transition-all"
              >
                Abrir Admin
              </button>
            </div>
          </section>
        ) : schedules.length === 0 ? (
          <section className="max-w-xl mx-auto my-12 bg-card-dark border border-border-muted p-6 sm:p-8 text-center space-y-4">
            <span className="material-symbols-outlined text-4xl text-text-muted">event_busy</span>
            <h2 className="text-xl font-black uppercase tracking-tighter text-text-main">
              Nenhuma escala cadastrada
            </h2>
            <p className="text-sm text-text-muted leading-relaxed">
              Ainda não há uma escala salva no banco. Peça ao administrador para acessar o painel Admin e gerar a escala da temporada.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={handleOpenAdmin}
                className="bg-primary text-background-dark px-5 py-2.5 font-black text-xs uppercase tracking-widest hover:brightness-110 transition-all neon-glow"
              >
                Abrir Admin
              </button>
            </div>
          </section>
        ) : (
          <>
            {isSearchActive ? (
              <SearchModeView
                searchResults={searchResults}
                searchUpcoming={searchUpcoming}
                searchPast={searchPast}
                showPast={showPast}
                onTogglePast={handleTogglePast}
                pastSectionRef={pastSectionRef}
                activeQuery={searchQuery}
                selectedMember={selectedMember}
                currentSchedule={currentSchedule}
                today={today}
              />
            ) : (
              <NormalModeView
                schedules={schedules}
                currentSchedule={currentSchedule}
                upcomingSchedules={upcomingSchedules}
                pastSchedules={pastSchedules}
                displayedUpcoming={displayedUpcoming}
                today={today}
                filterCriterion={filterCriterion}
                showPast={showPast}
                onTogglePast={handleTogglePast}
                pastSectionRef={pastSectionRef}
                onFilterChange={handleFilterChange}
                activeQuery={searchQuery}
                selectedMember={selectedMember}
                isPending={isPending}
              />
            )}
          </>
        )}
      </main>

      <MemberSelector
        isOpen={selectorOpen}
        members={allMembers}
        selectedMember={selectedMember}
        onSelect={handleMemberSelect}
        onClose={handleCloseSelector}
      />

      {adminOpen && (
        <AdminConfigModal
          isOpen={adminOpen}
          currentConfig={seasonConfig}
          onClose={handleCloseAdmin}
          onApply={handleApplyAdminConfig}
          adminPassword={adminPassword}
          isSaving={isRegenerating}
        />
      )}

      <AppFooter />
      <PwaInstallBanner deferredInstallPrompt={deferredInstallPrompt} />
      <PwaUpdateBanner />
    </div>
  );
}

export default memo(App);
