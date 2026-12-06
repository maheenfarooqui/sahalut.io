import { Inbox } from "lucide-react";

export default function EmptyState({ icon: Icon = Inbox, title, text, action }) {
  return (
    <div className="grid place-items-center px-6 py-14 text-center">
      <div className="mb-4 grid size-14 place-items-center rounded-full bg-mist-100 text-brand-400">
        <Icon className="size-6" aria-hidden="true" />
      </div>
      <h3 className="text-lg font-bold text-heading">{title}</h3>
      {text && <p className="mt-1 max-w-sm text-sm text-muted">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
