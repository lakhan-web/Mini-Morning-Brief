import Link from 'next/link';

export function ErrorPanel({ title, message, action }: { title: string; message: string; action?: { href: string; label: string } }) {
  return (
    <div className="panel panel--error" role="alert">
      <h2>{title}</h2>
      <p>{message}</p>
      {action && <Link className="button" href={action.href}>{action.label}</Link>}
    </div>
  );
}
