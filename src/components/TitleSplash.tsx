import React from 'react';

export const TitleSplash: React.FC<{ onStart: () => void }> = ({ onStart }) => (
  <div className="title-scene fixed inset-0 pointer-events-none select-none">
    <header className="flex items-center gap-3 text-xs font-bold tracking-[.22em] uppercase">
      <svg viewBox="0 0 42 38" width="40" height="38" fill="#ffba43" aria-hidden="true">
        <path d="M0 36 21 0l21 36H30L21 19l-5 9h6l4 8Z" />
      </svg>
      <span>Ember Coast</span>
      <span className="opacity-50">/</span>
      <span className="text-amber-300">Operations</span>
    </header>
    <main>
      <h1 aria-label="Apex Fire" className="title-wordmark">
        APEX<br /><span>FIRE</span>
      </h1>
      <div className="title-edition">Battle Royale</div>
      <button type="button" data-start="true" onClick={onStart}
        className="title-enter pointer-events-auto cursor-pointer hover:brightness-110 active:translate-y-0.5">
        Enter lobby
        <svg width="27" height="22" viewBox="0 0 27 22" fill="currentColor" aria-hidden="true">
          <path d="M0 1h7l8 10-8 10H0l8-10ZM11 1h7l8 10-8 10h-7l8-10Z"/>
        </svg>
      </button>
    </main>
    <footer className="flex justify-between uppercase text-[11px] font-bold tracking-[.16em] text-white/80">
      <span className="hidden sm:block">Enter / Space to start</span>
      <span>Oasis Outpost</span>
    </footer>
  </div>
);
