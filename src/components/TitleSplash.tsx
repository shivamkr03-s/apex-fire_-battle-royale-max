import React from 'react';
import { ArrowRight, ShieldCheck, MapPin, Gamepad2 } from 'lucide-react';
import { LaunchIdentity, type launchDetails } from './LaunchPresentation';

export const TitleSplash: React.FC<{ onStart: () => void; details: ReturnType<typeof launchDetails> }> = ({ onStart,details }) => (
  <div className="launch-title">
    <header><LaunchIdentity/><span className="launch-local"><ShieldCheck size={16}/> Local play available</span></header>
    <main>
      <div className="launch-kicker"><i/> COASTAL COMMAND</div>
      <h1 aria-label="Apex Fire" className="launch-wordmark">APEX<span>FIRE</span></h1>
      <p className="launch-edition">A new front. Your next mission.</p>
      <div className="launch-route">
        <span><MapPin size={16}/><small>Selected map</small><strong>{details.map}</strong></span>
        <span><Gamepad2 size={16}/><small>Selected mode</small><strong>{details.mode}</strong></span>
      </div>
      <button type="button" data-start="true" onClick={onStart} className="launch-enter">Enter lobby <ArrowRight size={26}/></button>
      <p className="launch-note">Choose operators, customize your collection and deploy into a local bot match.</p>
    </main>
    <footer><span className="launch-key-hint"><kbd>Enter</kbd> or <kbd>Space</kbd> to start</span><span>V4 Visual Preview · {details.quality} preset selected</span></footer>
  </div>
);
