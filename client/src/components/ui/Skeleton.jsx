// JavaScript adaptation of the shadcn/ui New York Skeleton registry component.
export function Skeleton({ className = "", ...props }) {
  return (
    <div
      className={[
        "motion-safe:animate-pulse rounded-md skeleton",
        className,
      ].join(" ")}
      {...props}
    />
  );
}
