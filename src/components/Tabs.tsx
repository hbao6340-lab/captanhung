"use client";

import * as React from "react";

type Orientation = "horizontal" | "vertical";

interface TabsContextValue {
  value: string;
  onValueChange: (value: string) => void;
  orientation: Orientation;
  dir: "ltr" | "rtl";
}

const TabsContext = React.createContext<TabsContextValue | null>(null);

function useTabs() {
  const ctx = React.useContext(TabsContext);
  if (!ctx) {
    throw new Error("Tabs components must be rendered inside a <Tabs> component.");
  }
  return ctx;
}

interface TabsProps {
  children: React.ReactNode;
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  orientation?: Orientation;
  className?: string;
}

export function Tabs({
  children,
  defaultValue = "",
  value,
  onValueChange,
  orientation = "horizontal",
  className,
}: TabsProps) {
  const [internalValue, setInternalValue] = React.useState(defaultValue);
  const controlled = value !== undefined;
  const current = controlled ? value : internalValue;

  const handleChange = React.useCallback(
    (next: string) => {
      if (!controlled) setInternalValue(next);
      onValueChange?.(next);
    },
    [controlled, onValueChange]
  );

  const contextValue = React.useMemo<TabsContextValue>(
    () => ({ value: current, onValueChange: handleChange, orientation, dir: "ltr" }),
    [current, handleChange, orientation]
  );

  return (
    <TabsContext.Provider value={contextValue}>
      <div role="tablist" className={className}>
        {children}
      </div>
    </TabsContext.Provider>
  );
}

interface TabsListProps {
  children: React.ReactNode;
  className?: string;
}

export function TabsList({ children, className }: TabsListProps) {
  return <div className={className}>{children}</div>;
}

interface TabsTriggerProps {
  value: string;
  className?: string;
  disabled?: boolean;
  children: React.ReactNode;
}

export function TabsTrigger({ value, className, disabled, children }: TabsTriggerProps) {
  const { value: selected, onValueChange, orientation, dir } = useTabs();
  const id = React.useId();
  const ref = React.useRef<HTMLButtonElement>(null);
  const active = selected === value;

  const select = () => {
    if (!disabled) onValueChange(value);
  };

  // Roving tabindex: only the active tab is focusable.
  React.useEffect(() => {
    if (ref.current) {
      ref.current.tabIndex = active ? 0 : -1;
      ref.current.setAttribute("aria-selected", String(active));
    }
  }, [active]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const list = ref.current?.parentElement;
    const tabs = Array.from((list?.querySelectorAll('[role="tab"]') ?? []) as HTMLElement[]);
    const index = tabs.indexOf(ref.current!);
    const isVertical = orientation === "vertical";
    const next = (idx: number) => (idx + tabs.length) % tabs.length;
    const isRtl = dir === "rtl";

    let nextIndex = index;
    switch (e.key) {
      case "ArrowRight":
        e.preventDefault();
        nextIndex = isRtl ? next(index - 1) : next(index + 1);
        break;
      case "ArrowLeft":
        e.preventDefault();
        nextIndex = isRtl ? next(index + 1) : next(index - 1);
        break;
      case "ArrowDown":
        if (isVertical) {
          e.preventDefault();
          nextIndex = next(index + 1);
        }
        break;
      case "ArrowUp":
        if (isVertical) {
          e.preventDefault();
          nextIndex = next(index - 1);
        }
        break;
      case "Home":
        e.preventDefault();
        nextIndex = 0;
        break;
      case "End":
        e.preventDefault();
        nextIndex = tabs.length - 1;
        break;
    }

    if (nextIndex !== index) {
      tabs[nextIndex]?.focus();
    }
  };

  return (
    <button
      ref={ref}
      role="tab"
      aria-controls={`tabpanel-${id}`}
      id={`tab-${id}`}
      aria-selected={active}
      tabIndex={active ? 0 : -1}
      disabled={disabled}
      onClick={select}
      onKeyDown={handleKeyDown}
      type="button"
      className={`${
        active
          ? "text-indigo-600 border-indigo-600"
          : "text-gray-500 border-transparent hover:text-gray-700 hover:border-gray-300"
      } ${className}`}
    >
      {children}
    </button>
  );
}

interface TabsContentProps {
  value: string;
  className?: string;
  children: React.ReactNode;
}

export function TabsContent({ value, className, children }: TabsContentProps) {
  const { value: selected, dir } = useTabs();
  const id = React.useId();
  const active = selected === value;

  return (
    <div
      role="tabpanel"
      id={`tabpanel-${id}`}
      aria-labelledby={`tab-${id}`}
      tabIndex={active ? 0 : -1}
      hidden={!active}
      className={className}
    >
      {active ? children : null}
    </div>
  );
}
