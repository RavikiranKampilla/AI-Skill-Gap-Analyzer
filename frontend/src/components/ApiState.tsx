import type { ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';

export function LoadingPanel({ text = 'Loading data...' }: { text?: string }) {
  return (
    <div
      className="panel"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '10px',
        padding: '44px 20px',
        color: '#77776f',
        fontSize: '13px',
      }}
    >
      <Loader2 size={18} style={{ animation: 'spin 0.9s linear infinite' }} />
      <span>{text}</span>
    </div>
  );
}

export function ErrorNotice({ message }: { message: string }) {
  return (
    <div
      role="alert"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '9px',
        padding: '12px 15px',
        borderRadius: '8px',
        background: '#f8ecea',
        border: '1px solid #e6c6bf',
        color: '#8e3b2e',
        fontSize: '13px',
        marginBottom: '16px',
      }}
    >
      <AlertCircle size={17} style={{ flexShrink: 0 }} />
      <span>{message}</span>
    </div>
  );
}

export function SuccessNotice({ message }: { message: string }) {
  return (
    <div
      role="status"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '9px',
        padding: '12px 15px',
        borderRadius: '8px',
        background: '#eef3e8',
        border: '1px solid #cbd9bc',
        color: '#3f5f28',
        fontSize: '13px',
        marginBottom: '16px',
      }}
    >
      <CheckCircle2 size={17} style={{ flexShrink: 0 }} />
      <span>{message}</span>
    </div>
  );
}

export function EmptyPanel({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="panel placeholder-panel">
      {icon && <div className="placeholder-icon">{icon}</div>}
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}
