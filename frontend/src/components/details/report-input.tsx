import InputBase from "@mui/material/InputBase";
import { Children, cloneElement, isValidElement, type InputHTMLAttributes, type ReactNode, useId } from "react";

export function ReportInput({ disabled, ...inputProps }: InputHTMLAttributes<HTMLInputElement>) {
  return <InputBase className="report-input" fullWidth disabled={disabled} inputProps={inputProps} />;
}

export function ReportField({ children, className }: { children: ReactNode; className?: string }) {
  const id = useId();
  const items = Children.toArray(children);
  const field = items.find(child => isValidElement<InputHTMLAttributes<HTMLInputElement>>(child) && child.type === ReportInput);
  const help = items.filter(child => isValidElement(child) && child.type === "small");
  return <div className={className}>
    <label htmlFor={id}>{items.filter(child => child !== field && !help.includes(child))}</label>
    {isValidElement<InputHTMLAttributes<HTMLInputElement>>(field) && cloneElement(field, { id })}
    {help}
  </div>;
}
