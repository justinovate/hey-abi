import React from 'react';
import { Play, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { CommandId, VoiceCommandConfig } from '../types/abi';

interface CommandsPageProps {
  commands: VoiceCommandConfig[];
  onToggleCommand: (id: CommandId) => void;
  onUpdateTriggers: (id: CommandId, triggers: string[]) => void;
  onResetCommands: () => void;
  onTestCommand: (id: CommandId) => void;
}

export const CommandsPage: React.FC<CommandsPageProps> = ({
  commands,
  onToggleCommand,
  onUpdateTriggers,
  onResetCommands,
  onTestCommand,
}) => {
  return (
    <section className="page-card" aria-label="Voice Command Settings">
      <div className="page-head">
        <h1 className="page-title">
          <SlidersHorizontal size={20} color="#0F766E" aria-hidden="true" />
          <span>Voice Commands</span>
        </h1>

        <button type="button" className="btn btn-outline btn-sm" onClick={onResetCommands}>
          <RotateCcw size={14} aria-hidden="true" />
          <span>Reset Defaults</span>
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {commands.map((cmd) => (
          <div
            key={cmd.id}
            className="command-row-card"
            style={{ opacity: cmd.enabled ? 1 : 0.6 }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                <strong style={{ fontSize: 15, color: '#1E293B' }}>{cmd.label}</strong>
                <span className="term-chip">{cmd.enabled ? 'ON' : 'OFF'}</span>
              </div>

              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
                <button
                  type="button"
                  className="icon-btn"
                  disabled={!cmd.enabled}
                  onClick={() => onTestCommand(cmd.id)}
                  aria-label={`Test ${cmd.label}`}
                  title="Run command"
                >
                  <Play size={14} aria-hidden="true" />
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={cmd.enabled}
                  aria-label={`Toggle ${cmd.label}`}
                  className={`toggle-switch ${cmd.enabled ? 'on' : ''}`}
                  onClick={() => onToggleCommand(cmd.id)}
                >
                  <span className="toggle-knob" />
                </button>
              </div>
            </div>

            <div className="form-field">
              <label htmlFor={`cmd-trigger-${cmd.id}`}>Trigger Phrases (comma-separated)</label>
              <input
                id={`cmd-trigger-${cmd.id}`}
                type="text"
                className="form-input"
                disabled={!cmd.enabled}
                value={cmd.triggers.join(', ')}
                onChange={(e) => {
                  const next = e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean);
                  onUpdateTriggers(cmd.id, next);
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
