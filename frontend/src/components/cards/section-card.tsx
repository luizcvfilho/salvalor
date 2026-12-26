import Card from "@mui/material/Card";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import type { ReactNode } from "react";

type Props = {
  id: string;
  title: string;
  description?: string;
  action?: ReactNode;
  href?: string;
  linkLabel?: string;
  className?: string;
  linkSurface?: boolean;
  highlighted?: boolean;
  flushContent?: boolean;
  children: ReactNode;
};

export function SectionCard({ id, title, description, action, href, linkLabel, className, linkSurface, highlighted = false, flushContent = false, children }: Props) {
  const titleId = `${id}-title`;

  return (
    <Card
      component="section"
      id={id}
      className={className}
      aria-labelledby={titleId}
      variant="outlined"
      sx={{
        minWidth: 0,
        fontSize: "var(--card-data-size)",
        lineHeight: 1.5,
        p: flushContent ? 0 : "var(--panel-padding)",
        color: "var(--text-primary)",
        bgcolor: highlighted ? "var(--surface)" : "var(--panel-surface)",
        borderColor: "var(--border)",
        borderRadius: "var(--radius-card)",
        backgroundImage: "none",
        ...(href && linkSurface && {
          position: "relative",
          "& .card-detail-link::after": { content: '""', position: "absolute", inset: 0 },
          "& a:not(.card-detail-link)": { position: "relative" },
        }),
      }}
    >
      <Stack
        direction="row"
        useFlexGap
        spacing={1}
        className="financial-panel-heading"
        sx={{
          mb: flushContent ? 0 : 1,
          p: flushContent ? "var(--panel-padding)" : undefined,
          alignItems: "flex-start",
          justifyContent: "space-between",
          flexWrap: "wrap",
        }}
      >
        <div>
          <Typography id={titleId} variant="h2" color="var(--card-data-color)"
            sx={{ fontSize: "var(--card-title-size)", fontWeight: "var(--card-title-weight)", letterSpacing: "-.025em" }}>{title}</Typography>
          {description && (
            <Typography variant="body2" color="var(--card-detail-color)" sx={{ mt: 0.5, fontSize: "var(--card-data-size)" }}>{description}</Typography>
          )}
        </div>
        {(action || href) && (
          <Stack direction="row" useFlexGap spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
            {action}
            {href && (
              <Link className="card-detail-link report-link financial-panel-link" aria-label={linkLabel ?? `Ver detalhes de ${title}`} href={href}>
                {linkLabel ?? "Ver detalhes"} <span aria-hidden="true">→</span>
              </Link>
            )}
          </Stack>
        )}
      </Stack>
      {children}
    </Card>
  );
}
