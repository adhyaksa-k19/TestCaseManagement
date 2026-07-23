import { ChevronDown, Layers3, ListTree } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type ParentTreeOption = {
  id: string;
  value: string;
  label: string;
  code?: string;
  type: "suite" | "scenario";
  depth: number;
};

export function ParentTreeSelect({
  options,
  value,
  onChange
}: {
  options: ParentTreeOption[];
  value: string;
  onChange: (value: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const selectedOption = options.find((option) => option.value === value);

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  return (
    <div className="relative" ref={containerRef}>
      <button
        aria-expanded={isOpen}
        className="flex min-h-10 w-full items-center justify-between gap-3 rounded-md border border-border bg-card px-3 py-2 text-left text-sm outline-none transition focus:border-primary"
        type="button"
        onClick={() => setIsOpen((current) => !current)}
      >
        <span className="min-w-0">
          <span className="block truncate font-medium">{selectedOption?.label ?? "Main"}</span>
          {selectedOption ? (
            <span className="block truncate text-xs text-muted-foreground">
              {selectedOption.type === "suite" ? "Test suite" : "Test scenario"}
            </span>
          ) : null}
        </span>
        <ChevronDown className={cn("shrink-0 text-muted-foreground transition", isOpen && "rotate-180")} size={16} />
      </button>

      {isOpen ? (
        <div className="absolute left-0 right-0 z-50 mt-1 max-h-96 overflow-y-auto rounded-md border border-border bg-card p-1 shadow-xl">
          <TreeRow
            active={!value}
            depth={0}
            icon={<ListTree size={16} />}
            label="Main"
            sublabel="Root"
            onClick={() => {
              onChange("");
              setIsOpen(false);
            }}
          />
          {options.map((option) => (
            <TreeRow
              active={option.value === value}
              depth={option.depth}
              icon={option.type === "suite" ? <Layers3 size={16} /> : <ListTree size={16} />}
              key={option.value}
              label={option.label}
              sublabel={option.type === "suite" ? "Suite" : "Scenario"}
              onClick={() => {
                onChange(option.value);
                setIsOpen(false);
              }}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function TreeRow({
  active,
  depth,
  icon,
  label,
  onClick,
  sublabel
}: {
  active: boolean;
  depth: number;
  icon: ReactNode;
  label: string;
  onClick: () => void;
  sublabel: string;
}) {
  return (
    <button
      className={cn(
        "relative flex min-h-10 w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-muted",
        active && "bg-muted text-primary"
      )}
      style={{ paddingLeft: `${depth * 22 + 8}px` }}
      type="button"
      onClick={onClick}
    >
      {depth > 0 ? (
        <span
          aria-hidden="true"
          className="absolute top-0 h-full border-l border-border"
          style={{ left: `${depth * 22 - 8}px` }}
        />
      ) : null}
      {depth > 0 ? (
        <span
          aria-hidden="true"
          className="absolute top-1/2 w-4 border-t border-border"
          style={{ left: `${depth * 22 - 8}px` }}
        />
      ) : null}
      <span className="grid size-7 shrink-0 place-items-center rounded border border-border bg-background text-muted-foreground">
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block truncate font-medium">{label}</span>
        <span className="block truncate text-xs text-muted-foreground">{sublabel}</span>
      </span>
    </button>
  );
}
