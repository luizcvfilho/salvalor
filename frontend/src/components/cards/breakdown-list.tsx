import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { ReactNode } from "react";

export type BreakdownRow = {
  key: string;
  label: ReactNode;
  value: ReactNode;
};

export function BreakdownList({ rows, aligned = false }: { rows: BreakdownRow[]; aligned?: boolean }) {
  return (
    <Box component="dl" sx={{ m: 0, mt: 1 }}>
      {rows.map(({ key, label, value }) => (
        <Box
          key={key}
          sx={{
            display: aligned ? "grid" : "flex",
            ...(aligned && { gridTemplateColumns: "minmax(0, 1fr) minmax(0, auto)" }),
            flexWrap: "wrap",
            alignItems: "baseline",
            justifyContent: "space-between",
            gap: "2px 12px",
            py: 1,
            "&:not(:last-child)": { borderBottom: "1px solid var(--border)" },
            "&:last-child": { pb: 0 },
          }}
        >
          <Typography component="dt" variant="body2" color="var(--card-detail-color)" sx={{ minWidth: 0, overflowWrap: "anywhere", fontSize: "var(--card-data-size)" }}>{label}</Typography>
          <Typography component="dd" variant="body2" sx={{ m: 0, minWidth: 0, overflowWrap: "anywhere", marginInlineStart: "auto", textAlign: "end", color: "var(--card-data-color)", fontSize: "var(--card-data-size)", fontVariantNumeric: "tabular-nums", fontWeight: "var(--card-data-weight)" }}>
            {value}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}
