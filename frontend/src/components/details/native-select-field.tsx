import NativeSelect, { type NativeSelectProps } from "@mui/material/NativeSelect";
import { type ReactNode, useId } from "react";
import { useControlReady } from "./use-control-ready";

export function NativeSelectField({ label, className = "report-field", disabled, ...props }: NativeSelectProps & { label: ReactNode }) {
  const id = useId();
  const ready = useControlReady();
  return <div className={className}>
    <label htmlFor={id}>{label}</label>
    <NativeSelect {...props} id={id} disabled={disabled || !ready} />
  </div>;
}
