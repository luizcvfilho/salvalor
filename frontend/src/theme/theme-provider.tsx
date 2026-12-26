"use client";

import CssBaseline from "@mui/material/CssBaseline";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import type { ReactNode } from "react";

const theme = createTheme({
  cssVariables: { colorSchemeSelector: '[data-theme="%s"]' },
  colorSchemes: {
    light: {
      palette: {
        primary: { main: "#111827" },
        secondary: { main: "#176440" },
      },
    },
    dark: {
      palette: {
        primary: { main: "#f5f7fa" },
        secondary: { main: "#8ae0ae" },
      },
    },
  },
  typography: {
    fontFamily: '"Inter Variable", system-ui, sans-serif',
    h1: { fontSize: "clamp(1.75rem, 3vw, 1.9375rem)", lineHeight: 1.15, fontWeight: 650, letterSpacing: "-.035em" },
    h2: { fontFamily: '"Inter Variable", system-ui, sans-serif', fontSize: "clamp(1.25rem, 3vw, 1.5rem)", lineHeight: 1.25, fontWeight: 600 },
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          minHeight: 36,
          borderRadius: 8,
          textTransform: "none",
          fontWeight: 600,
          boxShadow: "none",
          "&.Mui-focusVisible": { outline: "2px solid var(--secondary)", outlineOffset: 3 },
          "@media (pointer: coarse)": { minHeight: 44 },
          "&.report-button": {
            alignSelf: "end",
            color: "var(--primary)",
            backgroundColor: "var(--surface-muted)",
            borderColor: "var(--control-line)",
          },
          "&.report-button-primary, .catalog-dialog-actions &[type=submit]": {
            color: "var(--green)",
            backgroundColor: "var(--green-soft)",
            borderColor: "var(--green-border)",
          },
          "&.catalog-delete": {
            color: "var(--red)",
            backgroundColor: "var(--red-soft)",
            borderColor: "var(--red)",
          },
          "&.Mui-disabled": { opacity: 0.6 },
        },
      },
    },
    MuiTextField: {
      defaultProps: { size: "small" },
      styleOverrides: {
        root: {
          "& .MuiOutlinedInput-root": {
            minHeight: 36,
            backgroundColor: "var(--surface)",
            borderRadius: "var(--radius-button)",
            "@media (pointer: coarse)": { minHeight: 44 },
          },
          "& .MuiOutlinedInput-input": {
            padding: "8px 10px",
            fontSize: "0.875rem",
            "@media (pointer: coarse)": { fontSize: "1rem" },
          },
        },
      },
    },
    MuiInputBase: {
      styleOverrides: {
        root: {
          "&.report-input": {
            minWidth: 0,
            minHeight: 36,
            backgroundColor: "var(--surface)",
            border: "1px solid var(--control-line)",
            borderRadius: "var(--radius-button)",
            "&.Mui-focused": { outline: "2px solid var(--secondary)", outlineOffset: 2 },
            "&.Mui-disabled": { opacity: 0.6 },
            "@media (pointer: coarse)": { minHeight: 44 },
          },
          "&.report-input .MuiInputBase-input": {
            boxSizing: "border-box",
            height: "auto",
            minWidth: 0,
            width: "100%",
            padding: "6px 10px",
            fontSize: "0.875rem",
            "@media (pointer: coarse)": { fontSize: "1rem" },
          },
        },
      },
    },
    MuiNativeSelect: { defaultProps: { disableUnderline: true, fullWidth: true } },
    MuiCssBaseline: {
      styleOverrides: {
        body: { backgroundColor: "var(--background)", color: "var(--text-primary)" },
        ":focus-visible": { outline: "2px solid var(--secondary)", outlineOffset: 4 },
        ".sr-only": {
          position: "absolute",
          width: 1,
          height: 1,
          padding: 0,
          margin: -1,
          overflow: "hidden",
          clipPath: "inset(50%)",
          whiteSpace: "nowrap",
        },
      },
    },
    MuiLinearProgress: {
      defaultProps: { color: "secondary", variant: "determinate" },
      styleOverrides: {
        root: { height: 6, borderRadius: 999, backgroundColor: "var(--surface-muted)" },
        bar: { borderRadius: 999, transition: "none" },
      },
    },
  },
});

export function SalValorThemeProvider({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {children}
    </ThemeProvider>
  );
}
