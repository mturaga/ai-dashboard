import { useId, type ReactNode } from "react";

// The shared widget card. Every widget renders through it, and shows loading, empty,
// error and "not configured" through WidgetState, so they look and announce the same everywhere.
export function Widget({ title, wide, children }: { title: string; wide?: boolean; children: ReactNode }) {
  const id = useId();
  return (
    <section className={wide ? "widget widget--wide" : "widget"} aria-labelledby={id}>
      <h2 id={id} className="widget-title">
        {title}
      </h2>
      <div className="widget-body">{children}</div>
    </section>
  );
}

export type WidgetStateProps =
  | { kind: "loading" }
  | { kind: "empty"; children: ReactNode }
  | { kind: "error"; children: ReactNode }
  | { kind: "not-configured"; variable: string };

// One state line inside a widget. Error is announced, and sits beside whatever the widget
// still shows (a list, cached data) rather than replacing the card.
export function WidgetState(props: WidgetStateProps) {
  const className = `widget-state widget-state--${props.kind}`;
  switch (props.kind) {
    case "loading":
      return <p className={className}>Loading…</p>;
    case "empty":
      return <p className={className}>{props.children}</p>;
    case "error":
      return (
        <p className={className} role="alert">
          {props.children}
        </p>
      );
    case "not-configured":
      return (
        <p className={className}>
          Add <code>{props.variable}</code> to .env to turn this on.
        </p>
      );
  }
}
