import React from 'react';
import {
  Activity,
  AlignLeft,
  BrainCircuit,
  CheckCheck,
  FileText,
  Languages,
  MessageSquarePlus,
  PanelLeftClose,
  PanelLeftOpen,
  Scissors,
  ShieldCheck,
  Sparkles,
  Wrench,
  type LucideIcon,
} from 'lucide-react';

export type StudioSuiteTool =
  | 'paraphrase'
  | 'grammar'
  | 'humanizer'
  | 'summarizer'
  | 'translator'
  | 'plagiarism';

export interface StudioSidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  activeTool: StudioSuiteTool;
  onSelectTool: (tool: StudioSuiteTool) => void;
  heatmapActive: boolean;
  onToggleHeatmap: () => void;
  coWriterOpen?: boolean;
  onToggleCoWriter?: () => void;
  onNavigateTool: (path: string) => void;
  isDark?: boolean;
}

export const StudioSidebar: React.FC<StudioSidebarProps> = ({
  collapsed,
  onToggleCollapse,
  activeTool,
  onSelectTool,
  heatmapActive,
  onToggleHeatmap,
  coWriterOpen = false,
  onToggleCoWriter,
  onNavigateTool,
  isDark = false,
}) => {
  const coreTools: Array<{
    id: StudioSuiteTool;
    label: string;
    color: string;
    Icon: LucideIcon;
  }> = [
    { id: 'paraphrase', label: 'Paraphraser', color: 'var(--rb-primary)', Icon: Sparkles },
    { id: 'grammar', label: 'Grammar', color: '#ea580c', Icon: CheckCheck },
    { id: 'humanizer', label: 'AI Humanizer', color: '#a855f7', Icon: BrainCircuit },
    { id: 'summarizer', label: 'Summarizer', color: '#2563eb', Icon: AlignLeft },
    { id: 'translator', label: 'Translator', color: '#059669', Icon: Languages },
    { id: 'plagiarism', label: 'Plagiarism Guard', color: '#16a34a', Icon: ShieldCheck },
  ];

  return (
    <aside
      aria-label="Studio tools sidebar"
      className="studio-left-sidebar"
      style={{
        width: collapsed ? '60px' : '206px',
        flexShrink: 0,
        background: 'var(--rb-surface)',
        borderRight: '1px solid var(--rb-border)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        transition: 'width 0.18s cubic-bezier(0.22, 1, 0.36, 1)',
        overflowY: 'auto',
        overflowX: 'hidden',
        padding: collapsed ? '10px 8px' : '12px 10px',
        userSelect: 'none',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* Collapse Toggle Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: collapsed ? 'center' : 'space-between',
            padding: collapsed ? '2px 0' : '2px 6px',
          }}
        >
          {!collapsed && (
            <span
              style={{
                fontSize: '10.5px',
                fontWeight: 700,
                letterSpacing: '0.09em',
                textTransform: 'uppercase',
                color: 'var(--rb-text-muted)',
              }}
            >
              Writing Suite
            </span>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            style={{
              width: '28px',
              height: '28px',
              borderRadius: '7px',
              border: '1px solid var(--rb-border)',
              background: 'var(--rb-surface-cream)',
              color: 'var(--rb-text-secondary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            {collapsed ? <PanelLeftOpen size={14} /> : <PanelLeftClose size={14} />}
          </button>
        </div>

        {/* Group 1: Core Writing Tools */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          {coreTools.map((tool) => {
            const active = activeTool === tool.id;
            const Icon = tool.Icon;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => onSelectTool(tool.id)}
                title={tool.label}
                style={{
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: collapsed ? 'center' : 'flex-start',
                  gap: '10px',
                  width: '100%',
                  padding: collapsed ? '9px 0' : '8px 10px',
                  borderRadius: '9px',
                  border: active ? '1px solid var(--rb-primary-border)' : '1px solid transparent',
                  background: active ? 'var(--rb-primary-light)' : 'transparent',
                  color: active ? 'var(--rb-primary)' : 'var(--rb-text-secondary)',
                  fontSize: '13px',
                  fontWeight: active ? 700 : 500,
                  cursor: 'pointer',
                  transition: 'all 0.14s ease',
                  textAlign: 'left',
                  whiteSpace: 'nowrap',
                }}
              >
                <Icon size={16} color={active ? tool.color : undefined} />
                {!collapsed && <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{tool.label}</span>}
              </button>
            );
          })}
        </div>

        {/* Divider */}
        <div style={{ height: '1px', background: 'var(--rb-border-light)', margin: '0 4px' }} />

        {/* Group 2: Smart Studio Assistants */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          {!collapsed && (
            <span
              style={{
                fontSize: '10.5px',
                fontWeight: 700,
                letterSpacing: '0.09em',
                textTransform: 'uppercase',
                color: 'var(--rb-text-muted)',
                padding: '0 6px 4px',
              }}
            >
              AI Inspection
            </span>
          )}

          <button
            type="button"
            onClick={onToggleHeatmap}
            title="AI Risk Sentence Heatmap"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: collapsed ? 'center' : 'flex-start',
              gap: '10px',
              width: '100%',
              padding: collapsed ? '9px 0' : '8px 10px',
              borderRadius: '9px',
              border: heatmapActive
                ? `1px solid ${isDark ? 'rgba(186, 215, 151, 0.45)' : '#cbe6ac'}`
                : '1px solid transparent',
              background: heatmapActive
                ? isDark
                  ? 'rgba(186, 215, 151, 0.15)'
                  : '#f2f8eb'
                : 'transparent',
              color: heatmapActive ? (isDark ? '#cbe6ac' : '#2d5a1e') : 'var(--rb-text-secondary)',
              fontSize: '13px',
              fontWeight: heatmapActive ? 700 : 500,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            <Activity size={16} color={heatmapActive ? (isDark ? '#BAD797' : '#3b6f28') : '#d97706'} />
            {!collapsed && <span>AI Heatmap</span>}
          </button>

          {onToggleCoWriter && (
            <button
              type="button"
              onClick={onToggleCoWriter}
              title="AI Chat Co-Writer"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: collapsed ? 'center' : 'flex-start',
                gap: '10px',
                width: '100%',
                padding: collapsed ? '9px 0' : '8px 10px',
                borderRadius: '9px',
                border: coWriterOpen ? '1px solid var(--rb-primary-border)' : '1px solid transparent',
                background: coWriterOpen ? 'var(--rb-primary-light)' : 'transparent',
                color: coWriterOpen ? 'var(--rb-primary)' : 'var(--rb-text-secondary)',
                fontSize: '13px',
                fontWeight: coWriterOpen ? 700 : 500,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              <MessageSquarePlus size={16} color={coWriterOpen ? 'var(--rb-primary)' : '#7c3aed'} />
              {!collapsed && <span>Co-Writer Chat</span>}
            </button>
          )}
        </div>
      </div>

      {/* Group 3: Public Utility Shortcuts (Opens Dedicated Micro-Tools Hub) */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '4px',
          paddingTop: '12px',
          borderTop: '1px solid var(--rb-border-light)',
          marginTop: '12px',
        }}
      >
        {!collapsed && (
          <span
            style={{
              fontSize: '10.5px',
              fontWeight: 700,
              letterSpacing: '0.09em',
              textTransform: 'uppercase',
              color: 'var(--rb-text-muted)',
              padding: '0 6px 4px',
            }}
          >
            Utilities
          </span>
        )}
        <button
          type="button"
          onClick={() => onNavigateTool('/tools')}
          title="Free PDF & Writing Micro-Tools"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: collapsed ? 'center' : 'flex-start',
            gap: '10px',
            width: '100%',
            padding: collapsed ? '9px 0' : '8px 10px',
            borderRadius: '9px',
            border: '1px solid transparent',
            background: 'transparent',
            color: 'var(--rb-text-secondary)',
            fontSize: '12.5px',
            fontWeight: 600,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          <Wrench size={15} />
          {!collapsed && <span>All Micro-Tools</span>}
        </button>
        {!collapsed && (
          <>
            <button
              type="button"
              onClick={() => onNavigateTool('/tools/word-counter')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                width: '100%',
                padding: '6px 10px',
                borderRadius: '8px',
                border: 'none',
                background: 'transparent',
                color: 'var(--rb-text-muted)',
                fontSize: '12px',
                fontWeight: 500,
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <FileText size={14} />
              <span>Word Counter</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTool('/tools/pdf-merge-split')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                width: '100%',
                padding: '6px 10px',
                borderRadius: '8px',
                border: 'none',
                background: 'transparent',
                color: 'var(--rb-text-muted)',
                fontSize: '12px',
                fontWeight: 500,
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <Scissors size={14} />
              <span>PDF Merge & Split</span>
            </button>
          </>
        )}
      </div>
    </aside>
  );
};
