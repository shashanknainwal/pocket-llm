import { useCallback, useEffect, useRef, useState } from 'react';
import { ChatScreen } from './components/ChatScreen';
import { HistoryPanel } from './components/HistoryPanel';
import { ModelSheet } from './components/ModelSheet';
import { SettingsSheet } from './components/SettingsSheet';
import { SetupScreen } from './components/SetupScreen';
import { ConfirmDialog, Logo, Toast } from './components/ui';
import { useChats } from './hooks/useChats';
import { useLLM } from './hooks/useLLM';
import { getModel, type ModelSpec } from './lib/models';
import { loadSettings, saveSettings, type Settings } from './lib/store';
import { useTheme } from './lib/theme';

export default function App() {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const llm = useLLM();
  const theme = useTheme();
  const chats = useChats(settings, settings.modelId);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [modelsOpen, setModelsOpen] = useState(false);
  const [confirm, setConfirm] = useState<null | { kind: 'chat'; id: string } | { kind: 'all' }>(null);
  const [toast, setToast] = useState<string | null>(null);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setSettings((s) => {
      const next = { ...s, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 1800);
  }, []);

  const loadOpts = { contextSize: settings.contextSize, preferGPU: settings.preferGPU };
  const model = getModel(settings.modelId);
  const hasModel = !!model && model.id in llm.cached;

  // Install or switch: download if needed, load, then remember the choice.
  const useModel = useCallback(
    async (m: ModelSpec) => {
      if (chats.streamingId) chats.stop();
      const ok = m.id in llm.cached ? await llm.load(m, loadOpts) : await llm.install(m, loadOpts);
      if (ok) {
        updateSettings({ modelId: m.id });
        setModelsOpen(false);
        showToast(`${m.name} is ready`);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [llm.cached, llm.load, llm.install, settings.contextSize, settings.preferGPU, chats.streamingId],
  );

  // On launch, start the last-used model automatically if it's on the device.
  const booted = useRef(false);
  useEffect(() => {
    if (booted.current || !llm.cacheLoaded) return;
    booted.current = true;
    if (model && hasModel) llm.load(model, loadOpts);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [llm.cacheLoaded]);

  // Reload when settings that affect the loaded model change.
  const prevLoadKey = useRef(`${settings.contextSize}|${settings.preferGPU}`);
  useEffect(() => {
    const key = `${settings.contextSize}|${settings.preferGPU}`;
    if (key === prevLoadKey.current) return;
    prevLoadKey.current = key;
    if (model && llm.phase.name === 'ready') llm.load(model, loadOpts);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.contextSize, settings.preferGPU]);

  const copy = useCallback(
    async (text: string) => {
      try {
        await navigator.clipboard.writeText(text);
        showToast('Copied');
      } catch {
        showToast('Copy not allowed here');
      }
    },
    [showToast],
  );

  if (!llm.cacheLoaded) {
    return (
      <div className="grid h-full place-items-center" aria-busy="true">
        <div className="animate-pulse">
          <Logo size={44} />
        </div>
      </div>
    );
  }

  return (
    <>
      {!hasModel ? (
        <SetupScreen llm={llm} onInstall={useModel} preselectId={settings.modelId} theme={theme} />
      ) : (
        <div className="flex h-full">
          <aside className="hidden w-72 shrink-0 border-r border-line lg:block">
            <HistoryPanel chats={chats} onDelete={(id) => setConfirm({ kind: 'chat', id })} />
          </aside>
          <main className="min-w-0 flex-1">
            <ChatScreen
              chats={chats}
              phase={llm.phase}
              model={model}
              onOpenHistory={() => setHistoryOpen(true)}
              onOpenSettings={() => setSettingsOpen(true)}
              onOpenModels={() => setModelsOpen(true)}
              onRetryLoad={() => model && llm.load(model, loadOpts)}
              onCopy={copy}
              theme={theme}
            />
          </main>
        </div>
      )}

      {historyOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="anim-fade absolute inset-0 bg-black/40" onClick={() => setHistoryOpen(false)} />
          <div className="anim-drawer absolute inset-y-0 left-0 w-[84%] max-w-80 border-r border-line shadow-panel">
            <HistoryPanel chats={chats} onNavigate={() => setHistoryOpen(false)} onDelete={(id) => setConfirm({ kind: 'chat', id })} />
          </div>
        </div>
      )}

      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onChange={updateSettings}
        theme={theme}
        cached={llm.cached}
        webgpu={!!llm.device?.webgpu}
        chatCount={chats.chats.filter((c) => c.messages.length).length}
        onManageModels={() => {
          setSettingsOpen(false);
          setModelsOpen(true);
        }}
        onClearChats={() => setConfirm({ kind: 'all' })}
      />

      <ModelSheet open={modelsOpen} onClose={() => setModelsOpen(false)} llm={llm} activeId={settings.modelId} onUse={useModel} />

      <ConfirmDialog
        open={!!confirm}
        title={confirm?.kind === 'all' ? 'Delete all chats?' : 'Delete this chat?'}
        body="This can’t be undone. Downloaded models are not affected."
        confirmLabel="Delete"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm?.kind === 'all') {
            chats.clearAll();
            setSettingsOpen(false);
          } else if (confirm) chats.remove(confirm.id);
          setConfirm(null);
        }}
      />

      <Toast message={toast} />
    </>
  );
}
