import { Cpu, Gauge, HardDrive, Zap } from 'lucide-react';
import type { ReactNode } from 'react';
import { effectiveMemoryGB, type DeviceProfile } from '../lib/device';
import { formatBytes } from '../lib/format';

function Spec({ icon, label, value, note, tone }: { icon: ReactNode; label: string; value: string; note: string; tone?: 'good' | 'warn' }) {
  return (
    <div className="flex items-start gap-3 px-4 py-3">
      <span className={`mt-0.5 ${tone === 'good' ? 'text-good' : tone === 'warn' ? 'text-warn' : 'text-muted'}`}>{icon}</span>
      <div>
        <div className="text-[13px] text-muted">{label}</div>
        <div className="font-semibold tracking-tight tabular">{value}</div>
        <div className="text-xs text-faint">{note}</div>
      </div>
    </div>
  );
}

export function DeviceSummary({ device }: { device: DeviceProfile | null }) {
  if (!device) {
    return (
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line" aria-busy="true">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-[84px] bg-panel p-4">
            <div className="h-3 w-16 rounded bg-sunken" />
            <div className="mt-2 h-4 w-24 rounded bg-sunken" />
          </div>
        ))}
      </div>
    );
  }
  const mem = effectiveMemoryGB(device);
  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line [&>*]:bg-panel">
      <Spec
        icon={<Zap size={18} />}
        label="Acceleration"
        value={device.webgpu ? 'GPU' : 'CPU only'}
        note={device.webgpu ? 'WebGPU available' : 'Slower, still works'}
        tone={device.webgpu ? 'good' : 'warn'}
      />
      <Spec
        icon={<Gauge size={18} />}
        label="Memory"
        value={device.memoryGB != null ? `${device.memoryGB >= 8 ? '8+' : device.memoryGB} GB` : `~${mem} GB`}
        note={device.memoryGB != null ? 'Reported by browser' : 'Estimated for this browser'}
      />
      <Spec
        icon={<HardDrive size={18} />}
        label="Free storage"
        value={device.storageFreeBytes != null ? formatBytes(device.storageFreeBytes) : 'Unknown'}
        note="Available to this app"
      />
      <Spec
        icon={<Cpu size={18} />}
        label="Processor"
        value={`${device.cores} cores`}
        note={device.threads ? 'Multi-threaded' : 'Single-threaded'}
      />
    </div>
  );
}
